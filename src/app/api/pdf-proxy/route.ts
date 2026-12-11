export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import net from "node:net";

const MAX_REDIRECTS = 2;
const FETCH_TIMEOUT_MS = 15_000;

const ALLOWED_HOST_SUFFIXES = [
    "saotome.rn.gov.br",
    "gov.br",
    "r2.dev",
    "public.blob.vercel-storage.com",
    "femurn.org.br",
];

const GOOGLE_DRIVE_HOSTS = new Set(["drive.google.com", "docs.google.com"]);

const SAFE_RASTER_IMAGE_TYPES = new Set([
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
    "image/gif",
]);

function getConfiguredR2Host(): string | null {
    const raw = process.env.R2_PUBLIC_URL;
    if (!raw) return null;
    try {
        return new URL(raw).hostname.toLowerCase();
    } catch {
        return null;
    }
}

function isPrivateOrDisallowedIp(ip: string): boolean {
    const normalized = ip.toLowerCase().replace(/^\[|\]$/g, "");
    if (net.isIPv4(normalized)) {
        const parts = normalized.split(".").map(Number);
        if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
        const [a, b] = parts;
        if (a === 0 || a === 10 || a === 127) return true;
        if (a === 169 && b === 254) return true;
        if (a === 172 && b >= 16 && b <= 31) return true;
        if (a === 192 && b === 168) return true;
        if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
        return false;
    }
    if (net.isIPv6(normalized)) {
        if (normalized === "::" || normalized === "::1") return true;
        if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true; // ULA
        if (normalized.startsWith("fe80")) return true; // link-local
        if (normalized.startsWith("::ffff:")) {
            return isPrivateOrDisallowedIp(normalized.slice(7));
        }
        return false;
    }
    return false;
}

function isAllowedExternalHost(hostname: string, siteOriginHostname: string): boolean {
    const host = hostname.toLowerCase().replace(/\.$/, "");
    if (!host || !host.includes(".")) return false;
    if (net.isIP(host.replace(/^\[|\]$/g, "")) !== 0) return false;
    if (isPrivateOrDisallowedIp(host)) return false;

    if (host === siteOriginHostname.toLowerCase()) return true;
    if (GOOGLE_DRIVE_HOSTS.has(host)) return true;

    const r2Host = getConfiguredR2Host();
    if (r2Host && host === r2Host) return true;

    return ALLOWED_HOST_SUFFIXES.some(
        (suffix) => host === suffix || host.endsWith(`.${suffix}`)
    );
}

function validateExternalUrl(rawUrl: string, origin: string): URL | null {
    let parsed: URL;
    try {
        parsed = new URL(rawUrl, origin);
    } catch {
        return null;
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    if (parsed.username || parsed.password) return null;

    const originHost = new URL(origin).hostname;
    if (!isAllowedExternalHost(parsed.hostname, originHost)) return null;
    return parsed;
}

export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const url = searchParams.get("url");

    if (!url) {
        return NextResponse.json({ error: "URL não fornecida" }, { status: 400 });
    }

    // Suporte estrito para PDFs salvos em Base64 (bloqueia data:text/html e demais MIMEs)
    if (url.startsWith("data:")) {
        if (!/^data:application\/pdf;base64,/i.test(url)) {
            return NextResponse.json(
                { error: "Apenas data URIs application/pdf;base64 são permitidas" },
                { status: 403 }
            );
        }
        try {
            const commaIdx = url.indexOf(",");
            const base64Data = commaIdx >= 0 ? url.slice(commaIdx + 1) : "";
            if (!base64Data) {
                return NextResponse.json({ error: "Dados do arquivo corrompidos" }, { status: 400 });
            }
            const buffer = Buffer.from(base64Data, "base64");
            if (buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
                return NextResponse.json({ error: "Conteúdo Base64 não é um PDF válido" }, { status: 415 });
            }
            return new NextResponse(buffer, {
                status: 200,
                headers: {
                    "Content-Type": "application/pdf",
                    "Content-Disposition": "inline",
                    "X-Content-Type-Options": "nosniff",
                    "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000",
                },
            });
        } catch {
            return NextResponse.json({ error: "Erro ao decodificar arquivo base64" }, { status: 400 });
        }
    }

    const requestUrl = new URL(req.url);
    const origin = requestUrl.origin;

    const initialUrl = validateExternalUrl(url, origin);
    if (!initialUrl) {
        return NextResponse.json({ error: "URL ou domínio não autorizado pelo proxy" }, { status: 403 });
    }

    // Se for link validado do Google Drive, redireciona para o preview seguro
    if (GOOGLE_DRIVE_HOSTS.has(initialUrl.hostname.toLowerCase())) {
        const fileDMatch = initialUrl.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
        if (fileDMatch?.[1]) {
            return NextResponse.redirect(`https://drive.google.com/file/d/${fileDMatch[1]}/preview`);
        }
        const idParam = initialUrl.searchParams.get("id");
        if (idParam && /^[a-zA-Z0-9_-]+$/.test(idParam)) {
            return NextResponse.redirect(`https://drive.google.com/file/d/${idParam}/preview`);
        }
    }

    // Se a URL pertence à mesma origem (arquivo local), redireciona para o arquivo estático
    if (initialUrl.origin === origin) {
        return NextResponse.redirect(initialUrl.toString());
    }

    try {
        let targetUrl = initialUrl;
        let response: Response | null = null;

        for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
            response = await fetch(targetUrl.toString(), {
                redirect: "manual",
                signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
            });

            if (response.status >= 300 && response.status < 400) {
                const location = response.headers.get("location");
                if (!location || hop === MAX_REDIRECTS) {
                    return NextResponse.json({ error: "Redirecionamento não permitido" }, { status: 403 });
                }
                const nextUrl = validateExternalUrl(location, targetUrl.origin);
                if (!nextUrl) {
                    return NextResponse.json({ error: "Destino de redirecionamento não autorizado" }, { status: 403 });
                }
                targetUrl = nextUrl;
                continue;
            }
            break;
        }

        if (!response || !response.ok) {
            return NextResponse.json(
                { error: "Arquivo não encontrado ou inacessível" },
                { status: response?.status || 502 }
            );
        }

        const rawContentType = response.headers.get("content-type")?.toLowerCase() || "";
        const mimeOnly = rawContentType.split(";")[0].trim();
        const isPdf = mimeOnly === "application/pdf";
        const isSafeImage = SAFE_RASTER_IMAGE_TYPES.has(mimeOnly);
        const isOctetStream =
            mimeOnly === "application/octet-stream" ||
            mimeOnly === "application/force-download" ||
            mimeOnly === "application/download";

        if (!isPdf && !isSafeImage && !isOctetStream) {
            return NextResponse.json(
                { error: `Tipo de conteúdo não suportado pelo visualizador (${mimeOnly || "desconhecido"})` },
                { status: 415 }
            );
        }

        const buffer = await response.arrayBuffer();
        const outContentType = isPdf
            ? "application/pdf"
            : isSafeImage
            ? mimeOnly
            : "application/pdf";

        return new NextResponse(buffer, {
            status: 200,
            headers: {
                "Content-Type": outContentType,
                "Content-Disposition": "inline",
                "X-Content-Type-Options": "nosniff",
                "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000",
            },
        });
    } catch (error) {
        console.error("Erro ao fazer proxy do PDF:", error);
        return NextResponse.json({ error: "Erro ao carregar arquivo" }, { status: 502 });
    }
}
