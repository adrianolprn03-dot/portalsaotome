export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { r2Client } from "@/lib/r2";
import sharp from "sharp";
import { requireServerAuth } from "@/lib/rbac";

// Tipos de imagem raster seguros que serão comprimidos para WebP (SVG excluído propositalmente)
const IMAGE_TYPES = new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "image/bmp",
    "image/tiff",
]);

const ALLOWED_MIMES = new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "image/bmp",
    "image/tiff",
    "application/pdf",
    "text/csv",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.oasis.opendocument.text",
    "application/vnd.oasis.opendocument.spreadsheet",
    "application/json",
    "application/zip",
]);

const ALLOWED_EXTENSIONS = new Set([
    "jpg",
    "jpeg",
    "png",
    "webp",
    "gif",
    "bmp",
    "tiff",
    "pdf",
    "csv",
    "xls",
    "xlsx",
    "doc",
    "docx",
    "odt",
    "ods",
    "json",
    "zip",
]);

const MAX_UPLOAD_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB
const MAX_WIDTH = 1920;
const WEBP_QUALITY = 82;

export async function POST(req: NextRequest) {
    const auth = await requireServerAuth();
    if (!auth.authorized) return auth.response;

    try {
        const formData = await req.formData();
        const file = formData.get("file") as File | null;

        if (!file) {
            return NextResponse.json({ error: "Nenhum arquivo enviado" }, { status: 400 });
        }

        if (file.size <= 0 || file.size > MAX_UPLOAD_SIZE_BYTES) {
            return NextResponse.json({ error: "Arquivo inválido ou excede o limite máximo de 50 MB." }, { status: 400 });
        }

        const mimeType = (file.type || "").toLowerCase().trim();
        if (!mimeType || !ALLOWED_MIMES.has(mimeType)) {
            return NextResponse.json(
                { error: `Tipo de arquivo não permitido (${mimeType || "ausente"}). Envie PDF, Planilha, Documento ou Imagem segura.` },
                { status: 400 }
            );
        }

        const extMatch = file.name.toLowerCase().match(/\.([a-z0-9]+)$/);
        const ext = extMatch?.[1] || "";
        if (!ext || !ALLOWED_EXTENSIONS.has(ext)) {
            return NextResponse.json(
                { error: `Extensão de arquivo não permitida (.${ext || "desconhecida"}).` },
                { status: 400 }
            );
        }

        let buffer = Buffer.from(await file.arrayBuffer());
        let contentType = mimeType;

        if (mimeType === "application/pdf" && buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
            return NextResponse.json(
                { error: "O arquivo enviado não corresponde a um documento PDF válido." },
                { status: 400 }
            );
        }

        const safeName = file.name
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[^a-z0-9.]/g, "_")
            .replace(/_+/g, "_");

        let finalName: string;

        if (IMAGE_TYPES.has(mimeType)) {
            const nameWithoutExt = safeName.replace(/\.[^.]+$/, "");
            finalName = `uploads/${Date.now()}-${nameWithoutExt}.webp`;

            buffer = Buffer.from(
                await sharp(buffer)
                    .resize({ width: MAX_WIDTH, withoutEnlargement: true })
                    .webp({ quality: WEBP_QUALITY })
                    .toBuffer()
            );
            contentType = "image/webp";
        } else {
            finalName = `uploads/${Date.now()}-${safeName}`;
        }

        await r2Client.send(
            new PutObjectCommand({
                Bucket: process.env.R2_BUCKET_NAME,
                Key: finalName,
                Body: buffer,
                ContentType: contentType,
            })
        );

        const baseUrl = process.env.R2_PUBLIC_URL?.replace(/\/$/, "") || "";
        const publicUrl = `${baseUrl}/${finalName}`;

        return NextResponse.json({ url: publicUrl });
    } catch (error) {
        console.error("Erro crítico no upload:", error);
        return NextResponse.json(
            { error: "Erro no servidor ao realizar upload." },
            { status: 500 }
        );
    }
}
