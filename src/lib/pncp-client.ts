const CONSULTA_BASE = "https://pncp.gov.br/api/consulta/v1";
const PNCP_BASE = "https://pncp.gov.br/api/pncp/v1";

const DEFAULT_HEADERS = {
    Accept: "application/json",
    "User-Agent": "PortalTransparenciaSaoTomeRN/1.0",
};

export type PncpPageResponse<T = any> = {
    data: T[];
    totalRegistros: number;
    totalPaginas: number;
    numeroPagina: number;
    paginasRestantes: number;
    empty: boolean;
};

function parseRetryAfterMs(header: string | null): number | null {
    if (!header) return null;
    const seconds = Number(header);
    if (!Number.isNaN(seconds) && seconds > 0) return Math.min(seconds * 1000, 15000);
    const dateMs = Date.parse(header);
    if (!Number.isNaN(dateMs)) {
        const diff = dateMs - Date.now();
        if (diff > 0) return Math.min(diff, 15000);
    }
    return null;
}

function sleep(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function pncpFetchJson<T>(
    url: string,
    opts?: { timeoutMs?: number; maxRetries?: number }
): Promise<{ status: number; data: T | null; error?: string }> {
    const timeoutMs = opts?.timeoutMs ?? 15000;
    const maxRetries = opts?.maxRetries ?? 3;
    let lastError = "";

    for (let attempt = 0; attempt < maxRetries; attempt++) {
        try {
            const res = await fetch(url, {
                headers: DEFAULT_HEADERS,
                signal: AbortSignal.timeout(timeoutMs),
                cache: "no-store",
            });

            if (res.status === 204) {
                return { status: 204, data: null };
            }

            if (res.status === 429 || res.status >= 500) {
                lastError = `HTTP ${res.status}`;
                if (attempt + 1 < maxRetries) {
                    const retryAfter = parseRetryAfterMs(res.headers.get("retry-after"));
                    const backoff = retryAfter ?? 1000 * Math.pow(2, attempt);
                    await sleep(backoff);
                    continue;
                }
                return { status: res.status, data: null, error: lastError };
            }

            if (!res.ok) {
                const body = await res.text().catch(() => "");
                return { status: res.status, data: null, error: `HTTP ${res.status}: ${body.slice(0, 180)}` };
            }

            const text = await res.text();
            if (!text.trim()) return { status: res.status, data: null };
            return { status: res.status, data: JSON.parse(text) as T };
        } catch (err) {
            lastError = err instanceof Error ? err.message : "Erro de rede";
            if (attempt + 1 < maxRetries) {
                await sleep(1000 * Math.pow(2, attempt));
                continue;
            }
        }
    }

    return { status: 0, data: null, error: lastError || "Falha na consulta ao PNCP" };
}

export function formatPncpDateParam(date: Date): string {
    const y = date.getUTCFullYear();
    const m = String(date.getUTCMonth() + 1).padStart(2, "0");
    const d = String(date.getUTCDate()).padStart(2, "0");
    return `${y}${m}${d}`;
}

export async function fetchOrgaoPncp(cnpj: string) {
    return pncpFetchJson<any>(`${PNCP_BASE}/orgaos/${cnpj}`);
}

export async function fetchUnidadesOrgaoPncp(cnpj: string) {
    return pncpFetchJson<any[]>(`${PNCP_BASE}/orgaos/${cnpj}/unidades`);
}

export async function fetchContratacoesPorJanela(params: {
    modo: "publicacao" | "atualizacao";
    dataInicial: string;
    dataFinal: string;
    codigoModalidadeContratacao: number;
    cnpj: string;
    pagina: number;
    tamanhoPagina?: number;
}) {
    const qs = new URLSearchParams({
        dataInicial: params.dataInicial,
        dataFinal: params.dataFinal,
        codigoModalidadeContratacao: String(params.codigoModalidadeContratacao),
        cnpj: params.cnpj,
        pagina: String(params.pagina),
        tamanhoPagina: String(params.tamanhoPagina ?? 50),
    });
    return pncpFetchJson<PncpPageResponse>(`${CONSULTA_BASE}/contratacoes/${params.modo}?${qs.toString()}`, {
        timeoutMs: 20000,
    });
}

export async function fetchCompraDetalhe(cnpj: string, ano: number, sequencial: number) {
    return pncpFetchJson<any>(`${CONSULTA_BASE}/orgaos/${cnpj}/compras/${ano}/${sequencial}`);
}

export async function fetchCompraItens(cnpj: string, ano: number, sequencial: number) {
    return pncpFetchJson<any[]>(`${PNCP_BASE}/orgaos/${cnpj}/compras/${ano}/${sequencial}/itens?tamanhoPagina=500`);
}

export async function fetchCompraItemResultados(cnpj: string, ano: number, sequencial: number, numeroItem: number) {
    return pncpFetchJson<any[]>(
        `${PNCP_BASE}/orgaos/${cnpj}/compras/${ano}/${sequencial}/itens/${numeroItem}/resultados`
    );
}

export async function fetchCompraArquivos(cnpj: string, ano: number, sequencial: number) {
    return pncpFetchJson<any[]>(`${PNCP_BASE}/orgaos/${cnpj}/compras/${ano}/${sequencial}/arquivos`);
}

export async function fetchAtasPorJanela(params: {
    modo: "atas" | "atualizacao";
    dataInicial: string;
    dataFinal: string;
    cnpj: string;
    pagina: number;
    tamanhoPagina?: number;
}) {
    const qs = new URLSearchParams({
        dataInicial: params.dataInicial,
        dataFinal: params.dataFinal,
        cnpj: params.cnpj,
        pagina: String(params.pagina),
        tamanhoPagina: String(params.tamanhoPagina ?? 50),
    });
    const path = params.modo === "atualizacao" ? "atas/atualizacao" : "atas";
    return pncpFetchJson<PncpPageResponse>(`${CONSULTA_BASE}/${path}?${qs.toString()}`, { timeoutMs: 20000 });
}

export async function fetchAtaArquivos(cnpj: string, anoCompra: number, seqCompra: number, seqAta: number) {
    return pncpFetchJson<any[]>(
        `${PNCP_BASE}/orgaos/${cnpj}/compras/${anoCompra}/${seqCompra}/atas/${seqAta}/arquivos`
    );
}

export async function fetchContratosPorJanela(params: {
    modo: "contratos" | "atualizacao";
    dataInicial: string;
    dataFinal: string;
    cnpjOrgao: string;
    pagina: number;
    tamanhoPagina?: number;
}) {
    const qs = new URLSearchParams({
        dataInicial: params.dataInicial,
        dataFinal: params.dataFinal,
        cnpjOrgao: params.cnpjOrgao,
        pagina: String(params.pagina),
        tamanhoPagina: String(params.tamanhoPagina ?? 50),
    });
    const path = params.modo === "atualizacao" ? "contratos/atualizacao" : "contratos";
    return pncpFetchJson<PncpPageResponse>(`${CONSULTA_BASE}/${path}?${qs.toString()}`, { timeoutMs: 20000 });
}

export async function fetchContratoTermos(cnpj: string, ano: number, sequencial: number) {
    return pncpFetchJson<any[]>(`${PNCP_BASE}/orgaos/${cnpj}/contratos/${ano}/${sequencial}/termos`);
}

export async function fetchContratoArquivos(cnpj: string, ano: number, sequencial: number) {
    return pncpFetchJson<any[]>(`${PNCP_BASE}/orgaos/${cnpj}/contratos/${ano}/${sequencial}/arquivos`);
}

export async function fetchPcaPorJanela(params: {
    dataInicio: string;
    dataFim: string;
    cnpj: string;
    pagina: number;
    tamanhoPagina?: number;
}) {
    const qs = new URLSearchParams({
        dataInicio: params.dataInicio,
        dataFim: params.dataFim,
        cnpj: params.cnpj,
        pagina: String(params.pagina),
        tamanhoPagina: String(params.tamanhoPagina ?? 50),
    });
    return pncpFetchJson<PncpPageResponse>(`${CONSULTA_BASE}/pca/atualizacao?${qs.toString()}`, {
        timeoutMs: 20000,
    });
}

export async function verificarLinkPncp(url: string): Promise<{ ok: boolean; statusCode: number; error?: string }> {
    try {
        const res = await fetch(url, {
            method: "HEAD",
            headers: { "User-Agent": DEFAULT_HEADERS["User-Agent"] },
            signal: AbortSignal.timeout(8000),
            redirect: "follow",
        });
        if (res.status === 405 || res.status === 501) {
            const getRes = await fetch(url, {
                method: "GET",
                headers: { "User-Agent": DEFAULT_HEADERS["User-Agent"], Range: "bytes=0-1024" },
                signal: AbortSignal.timeout(8000),
                redirect: "follow",
            });
            return { ok: getRes.ok, statusCode: getRes.status, error: getRes.ok ? undefined : `HTTP ${getRes.status}` };
        }
        return { ok: res.ok, statusCode: res.status, error: res.ok ? undefined : `HTTP ${res.status}` };
    } catch (err) {
        return { ok: false, statusCode: 0, error: err instanceof Error ? err.message : "Erro ao verificar link" };
    }
}
