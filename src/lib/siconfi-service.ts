import { MUNICIPIO } from "@/config/municipio";

const BASE_URL = "https://apidatalake.tesouro.gov.br/ords/siconfi/tt";
const CACHE_FISCAL = 86400; // 24h para dados fiscais oficiais

export interface SiconfiItem {
    [key: string]: string | number | null | undefined;
}

export interface SiconfiRequest {
    an_exercicio: number;
    periodo: number;
    nr_anexo: string;
    periodicidade?: "Q" | "S";
}

export interface SiconfiRGFResult {
    items: SiconfiItem[];
    periodicidadeUsada: "Q" | "S";
    demonstrativoUsado: string;
}

export interface SiconfiRREOResult {
    items: SiconfiItem[];
    demonstrativoUsado: string;
}

export interface SiconfiDCAAGFRequest {
    an_exercicio: number;
    nr_periodo: number;
}

function formatAnexoNumber(nr_anexo: string): string {
    const clean = String(nr_anexo || "01").replace(/[^0-9]/g, "");
    return clean.padStart(2, "0");
}

async function fetchSiconfiJson(url: string, label: string): Promise<SiconfiItem[]> {
    try {
        const response = await fetch(url, {
            next: { revalidate: CACHE_FISCAL },
            headers: { Accept: "application/json" },
            signal: AbortSignal.timeout(15000),
        });

        if (!response.ok) {
            console.warn(`[SICONFI/${label}] HTTP ${response.status} — ${url}`);
            return [];
        }

        const data = await response.json();
        return Array.isArray(data?.items) ? data.items : [];
    } catch (error) {
        console.error(`[SICONFI/${label}] Erro de conexão:`, error);
        return [];
    }
}

// ──────────────────────────────────────────────
// RREO — Relatório Resumido da Execução Orçamentária
// ──────────────────────────────────────────────

export async function getRREOSiconfiWithMeta({
    an_exercicio,
    periodo,
    nr_anexo,
}: SiconfiRequest): Promise<SiconfiRREOResult> {
    const anexoNum = formatAnexoNumber(nr_anexo);
    const noAnexo = encodeURIComponent(`RREO-Anexo ${anexoNum}`);
    const demonstrativos = ["RREO", "RREO Simplificado"];

    for (const demo of demonstrativos) {
        const url =
            `${BASE_URL}/rreo?an_exercicio=${an_exercicio}&nr_periodo=${periodo}` +
            `&co_tipo_demonstrativo=${encodeURIComponent(demo)}&no_anexo=${noAnexo}&id_ente=${MUNICIPIO.ibge}`;
        const items = await fetchSiconfiJson(url, `RREO-${an_exercicio}-B${periodo}`);
        if (items.length > 0) {
            return { items, demonstrativoUsado: demo };
        }
    }

    return { items: [], demonstrativoUsado: "RREO" };
}

export async function getRREOSiconfi(params: SiconfiRequest): Promise<SiconfiItem[]> {
    const res = await getRREOSiconfiWithMeta(params);
    return res.items;
}

// ──────────────────────────────────────────────
// RGF — Relatório de Gestão Fiscal
// ──────────────────────────────────────────────

export async function getRGFSiconfiWithMeta({
    an_exercicio,
    periodo,
    nr_anexo,
    periodicidade = "S",
}: SiconfiRequest): Promise<SiconfiRGFResult> {
    const anexoNum = formatAnexoNumber(nr_anexo);
    const noAnexo = encodeURIComponent(`RGF-Anexo ${anexoNum}`);

    // Municípios < 50 mil hab. frequentemente entregam RGF Semestral (S: períodos 1-2) ou Quadrimestral (Q: períodos 1-3)
    const periodicidadesToTry: Array<{ inPer: "Q" | "S"; nrPer: number }> =
        periodicidade === "Q"
            ? [
                  { inPer: "Q", nrPer: Math.min(Math.max(periodo, 1), 3) },
                  { inPer: "S", nrPer: periodo >= 3 ? 2 : Math.min(Math.max(periodo, 1), 2) },
              ]
            : [
                  { inPer: "S", nrPer: Math.min(Math.max(periodo, 1), 2) },
                  { inPer: "Q", nrPer: Math.min(Math.max(periodo, 1), 3) },
              ];

    const demonstrativos = ["RGF", "RGF Simplificado"];

    for (const attempt of periodicidadesToTry) {
        for (const demo of demonstrativos) {
            const url =
                `${BASE_URL}/rgf?an_exercicio=${an_exercicio}&in_periodicidade=${attempt.inPer}` +
                `&nr_periodo=${attempt.nrPer}&co_tipo_demonstrativo=${encodeURIComponent(demo)}` +
                `&co_poder=E&no_anexo=${noAnexo}&id_ente=${MUNICIPIO.ibge}`;
            const items = await fetchSiconfiJson(url, `RGF-${an_exercicio}-${attempt.inPer}${attempt.nrPer}`);
            if (items.length > 0) {
                return {
                    items,
                    periodicidadeUsada: attempt.inPer,
                    demonstrativoUsado: demo,
                };
            }
        }
    }

    return { items: [], periodicidadeUsada: periodicidade, demonstrativoUsado: "RGF" };
}

export async function getRGFSiconfi(params: SiconfiRequest): Promise<SiconfiItem[]> {
    const res = await getRGFSiconfiWithMeta(params);
    return res.items;
}

// ──────────────────────────────────────────────
// DCA — Declaração das Contas Anuais
// ──────────────────────────────────────────────

export async function getDCASiconfi({ an_exercicio, nr_periodo }: SiconfiDCAAGFRequest): Promise<SiconfiItem[]> {
    const url = `${BASE_URL}/dca?an_exercicio=${an_exercicio}&id_ente=${MUNICIPIO.ibge}&nr_periodo=${nr_periodo}`;
    return fetchSiconfiJson(url, `DCA-${an_exercicio}`);
}

// ──────────────────────────────────────────────
// Helpers
// ──────────────────────────────────────────────

/** Retorna os períodos disponíveis de RREO para um exercício (bimestres 1–6). */
export function getRREOPeriodos(): { valor: number; label: string }[] {
    return [
        { valor: 1, label: "1º Bimestre" },
        { valor: 2, label: "2º Bimestre" },
        { valor: 3, label: "3º Bimestre" },
        { valor: 4, label: "4º Bimestre" },
        { valor: 5, label: "5º Bimestre" },
        { valor: 6, label: "6º Bimestre (Anual)" },
    ];
}

/** Retorna os períodos disponíveis de RGF para um exercício (quadrimestres 1–3). */
export function getRGFPeriodos(): { valor: number; label: string }[] {
    return [
        { valor: 1, label: "1º Quadrimestre" },
        { valor: 2, label: "2º Quadrimestre" },
        { valor: 3, label: "3º Quadrimestre (Anual)" },
    ];
}

/** Retorna a lista de exercícios disponíveis (do ano corrente até 2021 para série histórica PNTP). */
export function getExerciciosDisponiveis(): number[] {
    const atual = new Date().getFullYear();
    const anos: number[] = [];
    for (let y = atual; y >= 2021; y--) {
        anos.push(y);
    }
    return anos;
}
