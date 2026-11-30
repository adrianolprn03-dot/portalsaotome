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

export type PncpRequestOptions = {
    timeoutMs?: number;
    maxRetries?: number;
    deadlineMs?: number;
    signal?: AbortSignal;
};

export type PncpFetchResult<T> = {
    status: number;
    data: T | null;
    error?: string;
    abortedByBudget?: boolean;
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

function getRemainingBudgetMs(deadlineMs?: number): number {
    if (deadlineMs === undefined) return Number.POSITIVE_INFINITY;
    return deadlineMs - Date.now();
}

function sleepWithSignal(ms: number, signal?: AbortSignal): Promise<boolean> {
    if (ms <= 0) return Promise.resolve(!signal?.aborted);
    if (signal?.aborted) return Promise.resolve(false);
    return new Promise((resolve) => {
        const onAbort = () => {
            clearTimeout(timer);
            resolve(false);
        };
        const timer = setTimeout(() => {
            signal?.removeEventListener("abort", onAbort);
            resolve(true);
        }, ms);
        signal?.addEventListener("abort", onAbort, { once: true });
    });
}

export async function pncpFetchJson<T>(
    url: string,
    opts?: PncpRequestOptions
): Promise<PncpFetchResult<T>> {
    const timeoutMs = opts?.timeoutMs ?? 15000;
    const maxRetries = opts?.maxRetries ?? 3;
    let lastError = "";

    for (let attempt = 0; attempt < maxRetries; attempt++) {
        const remainingBefore = getRemainingBudgetMs(opts?.deadlineMs);
        if (opts?.signal?.aborted || remainingBefore <= 250) {
            return {
                status: 0,
                data: null,
                error: "Prazo da execução esgotado antes da requisição",
                abortedByBudget: true,
            };
        }

        const effectiveTimeoutMs = Math.min(timeoutMs, Math.max(250, Math.floor(remainingBefore - 100)));
        const controller = new AbortController();
        const onOuterAbort = () => controller.abort(opts?.signal?.reason ?? new Error("aborted"));
        opts?.signal?.addEventListener("abort", onOuterAbort, { once: true });
        const timer = setTimeout(() => controller.abort(new Error("timeout")), effectiveTimeoutMs);

        try {
            const res = await fetch(url, {
                headers: DEFAULT_HEADERS,
                signal: controller.signal,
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
                    const remainingForSleep = getRemainingBudgetMs(opts?.deadlineMs);
                    if (remainingForSleep - backoff <= 400) {
                        return {
                            status: res.status,
                            data: null,
                            error: `${lastError} (sem tempo restante para aguardar retry)`,
                            abortedByBudget: true,
                        };
                    }
                    const completedSleep = await sleepWithSignal(backoff, opts?.signal);
                    if (!completedSleep) {
                        return {
                            status: res.status,
                            data: null,
                            error: "Execução cancelada durante espera de retry",
                            abortedByBudget: true,
                        };
                    }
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
            const remainingAfterErr = getRemainingBudgetMs(opts?.deadlineMs);
            if (opts?.signal?.aborted || remainingAfterErr <= 400) {
                return {
                    status: 0,
                    data: null,
                    error: "Prazo da execução esgotado durante requisição",
                    abortedByBudget: true,
                };
            }
            if (attempt + 1 < maxRetries) {
                const backoff = 1000 * Math.pow(2, attempt);
                if (remainingAfterErr - backoff <= 400) {
                    return {
                        status: 0,
                        data: null,
                        error: `${lastError} (sem tempo restante para nova tentativa)`,
                        abortedByBudget: true,
                    };
                }
                const completedSleep = await sleepWithSignal(backoff, opts?.signal);
                if (!completedSleep) {
                    return {
                        status: 0,
                        data: null,
                        error: "Execução cancelada durante espera de retry",
                        abortedByBudget: true,
                    };
                }
                continue;
            }
        } finally {
            clearTimeout(timer);
            opts?.signal?.removeEventListener("abort", onOuterAbort);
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

export async function fetchOrgaoPncp(cnpj: string, reqOpts?: PncpRequestOptions) {
    return pncpFetchJson<any>(`${PNCP_BASE}/orgaos/${cnpj}`, reqOpts);
}

export async function fetchUnidadesOrgaoPncp(cnpj: string, reqOpts?: PncpRequestOptions) {
    return pncpFetchJson<any[]>(`${PNCP_BASE}/orgaos/${cnpj}/unidades`, reqOpts);
}

export async function fetchContratacoesPorJanela(
    params: {
        modo: "publicacao" | "atualizacao";
        dataInicial: string;
        dataFinal: string;
        codigoModalidadeContratacao: number;
        cnpj: string;
        pagina: number;
        tamanhoPagina?: number;
    },
    reqOpts?: PncpRequestOptions
) {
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
        ...reqOpts,
    });
}

export async function fetchCompraDetalhe(cnpj: string, ano: number, sequencial: number, reqOpts?: PncpRequestOptions) {
    return pncpFetchJson<any>(`${CONSULTA_BASE}/orgaos/${cnpj}/compras/${ano}/${sequencial}`, reqOpts);
}

export async function fetchCompraItens(cnpj: string, ano: number, sequencial: number, reqOpts?: PncpRequestOptions) {
    return pncpFetchJson<any[]>(`${PNCP_BASE}/orgaos/${cnpj}/compras/${ano}/${sequencial}/itens?tamanhoPagina=500`, reqOpts);
}

export async function fetchCompraItemResultados(
    cnpj: string,
    ano: number,
    sequencial: number,
    numeroItem: number,
    reqOpts?: PncpRequestOptions
) {
    return pncpFetchJson<any[]>(
        `${PNCP_BASE}/orgaos/${cnpj}/compras/${ano}/${sequencial}/itens/${numeroItem}/resultados`,
        reqOpts
    );
}

export async function fetchCompraArquivos(cnpj: string, ano: number, sequencial: number, reqOpts?: PncpRequestOptions) {
    return pncpFetchJson<any[]>(`${PNCP_BASE}/orgaos/${cnpj}/compras/${ano}/${sequencial}/arquivos`, reqOpts);
}

export async function fetchAtasPorJanela(
    params: {
        modo: "atas" | "atualizacao";
        dataInicial: string;
        dataFinal: string;
        cnpj: string;
        pagina: number;
        tamanhoPagina?: number;
    },
    reqOpts?: PncpRequestOptions
) {
    const qs = new URLSearchParams({
        dataInicial: params.dataInicial,
        dataFinal: params.dataFinal,
        cnpj: params.cnpj,
        pagina: String(params.pagina),
        tamanhoPagina: String(params.tamanhoPagina ?? 50),
    });
    const path = params.modo === "atualizacao" ? "atas/atualizacao" : "atas";
    return pncpFetchJson<PncpPageResponse>(`${CONSULTA_BASE}/${path}?${qs.toString()}`, {
        timeoutMs: 20000,
        ...reqOpts,
    });
}

export async function fetchAtaArquivos(
    cnpj: string,
    anoCompra: number,
    seqCompra: number,
    seqAta: number,
    reqOpts?: PncpRequestOptions
) {
    return pncpFetchJson<any[]>(
        `${PNCP_BASE}/orgaos/${cnpj}/compras/${anoCompra}/${seqCompra}/atas/${seqAta}/arquivos`,
        reqOpts
    );
}

export async function fetchContratosPorJanela(
    params: {
        modo: "contratos" | "atualizacao";
        dataInicial: string;
        dataFinal: string;
        cnpjOrgao: string;
        pagina: number;
        tamanhoPagina?: number;
    },
    reqOpts?: PncpRequestOptions
) {
    const qs = new URLSearchParams({
        dataInicial: params.dataInicial,
        dataFinal: params.dataFinal,
        cnpjOrgao: params.cnpjOrgao,
        pagina: String(params.pagina),
        tamanhoPagina: String(params.tamanhoPagina ?? 50),
    });
    const path = params.modo === "atualizacao" ? "contratos/atualizacao" : "contratos";
    return pncpFetchJson<PncpPageResponse>(`${CONSULTA_BASE}/${path}?${qs.toString()}`, {
        timeoutMs: 20000,
        ...reqOpts,
    });
}

export async function fetchContratoTermos(cnpj: string, ano: number, sequencial: number, reqOpts?: PncpRequestOptions) {
    return pncpFetchJson<any[]>(`${PNCP_BASE}/orgaos/${cnpj}/contratos/${ano}/${sequencial}/termos`, reqOpts);
}

export async function fetchContratoArquivos(cnpj: string, ano: number, sequencial: number, reqOpts?: PncpRequestOptions) {
    return pncpFetchJson<any[]>(`${PNCP_BASE}/orgaos/${cnpj}/contratos/${ano}/${sequencial}/arquivos`, reqOpts);
}

export async function fetchPcaPorJanela(
    params: {
        dataInicio: string;
        dataFim: string;
        cnpj: string;
        pagina: number;
        tamanhoPagina?: number;
    },
    reqOpts?: PncpRequestOptions
) {
    const qs = new URLSearchParams({
        dataInicio: params.dataInicio,
        dataFim: params.dataFim,
        cnpj: params.cnpj,
        pagina: String(params.pagina),
        tamanhoPagina: String(params.tamanhoPagina ?? 50),
    });
    return pncpFetchJson<PncpPageResponse>(`${CONSULTA_BASE}/pca/atualizacao?${qs.toString()}`, {
        timeoutMs: 20000,
        ...reqOpts,
    });
}

export async function verificarLinkPncp(
    url: string,
    reqOpts?: PncpRequestOptions
): Promise<{ ok: boolean; statusCode: number; error?: string; abortedByBudget?: boolean }> {
    const runProbe = async (method: "HEAD" | "GET", headers: Record<string, string>) => {
        const remaining = getRemainingBudgetMs(reqOpts?.deadlineMs);
        if (reqOpts?.signal?.aborted || remaining <= 250) {
            return { abortedByBudget: true as const };
        }
        const effectiveTimeoutMs = Math.min(reqOpts?.timeoutMs ?? 5000, Math.max(250, Math.floor(remaining - 100)));
        const controller = new AbortController();
        const onOuterAbort = () => controller.abort(reqOpts?.signal?.reason ?? new Error("aborted"));
        reqOpts?.signal?.addEventListener("abort", onOuterAbort, { once: true });
        const timer = setTimeout(() => controller.abort(new Error("timeout")), effectiveTimeoutMs);
        try {
            const res = await fetch(url, {
                method,
                headers,
                signal: controller.signal,
                redirect: "follow",
            });
            return { abortedByBudget: false as const, res };
        } finally {
            clearTimeout(timer);
            reqOpts?.signal?.removeEventListener("abort", onOuterAbort);
        }
    };

    try {
        const headAttempt = await runProbe("HEAD", { "User-Agent": DEFAULT_HEADERS["User-Agent"] });
        if (headAttempt.abortedByBudget) {
            return { ok: false, statusCode: 0, error: "Prazo da execução esgotado", abortedByBudget: true };
        }
        const res = headAttempt.res;
        if (res.status === 405 || res.status === 501) {
            const getAttempt = await runProbe("GET", {
                "User-Agent": DEFAULT_HEADERS["User-Agent"],
                Range: "bytes=0-1024",
            });
            if (getAttempt.abortedByBudget) {
                return { ok: false, statusCode: 0, error: "Prazo da execução esgotado", abortedByBudget: true };
            }
            const getRes = getAttempt.res;
            return { ok: getRes.ok, statusCode: getRes.status, error: getRes.ok ? undefined : `HTTP ${getRes.status}` };
        }
        return { ok: res.ok, statusCode: res.status, error: res.ok ? undefined : `HTTP ${res.status}` };
    } catch (err) {
        const remaining = getRemainingBudgetMs(reqOpts?.deadlineMs);
        if (reqOpts?.signal?.aborted || remaining <= 300) {
            return { ok: false, statusCode: 0, error: "Prazo da execução esgotado", abortedByBudget: true };
        }
        return { ok: false, statusCode: 0, error: err instanceof Error ? err.message : "Erro ao verificar link" };
    }
}
