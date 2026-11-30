import { prisma } from "@/lib/prisma";

export type UnidadeAutorizada = {
    codigoUnidade: string;
    nomeUnidade: string;
    ativo: boolean;
};

export const PNCP_ORGAO_PADRAO = {
    cnpj: "08080210000149",
    razaoSocial: "MUNICIPIO DE SAO TOME",
    codigoIbge: "2412906",
    uf: "RN",
    unidades: [
        { codigoUnidade: "000000001", nomeUnidade: "MUNICIPIO DE SAO TOME", ativo: true },
        { codigoUnidade: "08080210000149", nomeUnidade: "Prefeitura", ativo: true },
        { codigoUnidade: "1", nomeUnidade: "Prefeitura Municipal de São tome", ativo: true },
        { codigoUnidade: "2", nomeUnidade: "Prefeitura Municipal de São Tome", ativo: true },
        { codigoUnidade: "3663", nomeUnidade: "Prefeitura Municipal de São tome", ativo: true },
        { codigoUnidade: "981855", nomeUnidade: "PREFEITURA MUNICIPAL DE SÃO TOMÉ - RN", ativo: true },
    ] satisfies UnidadeAutorizada[],
};

export const PNCP_MODALIDADES: ReadonlyArray<{ id: number; slug: string; nome: string }> = [
    { id: 1, slug: "leilao", nome: "Leilão - Eletrônico" },
    { id: 2, slug: "dialogo-competitivo", nome: "Diálogo Competitivo" },
    { id: 3, slug: "concurso", nome: "Concurso" },
    { id: 4, slug: "concorrencia", nome: "Concorrência - Eletrônica" },
    { id: 5, slug: "concorrencia", nome: "Concorrência - Presencial" },
    { id: 6, slug: "pregao", nome: "Pregão - Eletrônico" },
    { id: 7, slug: "pregao", nome: "Pregão - Presencial" },
    { id: 8, slug: "dispensa", nome: "Dispensa de Licitação" },
    { id: 9, slug: "inexigibilidade", nome: "Inexigibilidade" },
    { id: 10, slug: "manifestacao-interesse", nome: "Manifestação de Interesse" },
    { id: 11, slug: "pre-qualificacao", nome: "Pré-qualificação" },
    { id: 12, slug: "credenciamento", nome: "Credenciamento" },
    { id: 13, slug: "leilao", nome: "Leilão - Presencial" },
];

export const PNCP_ENDPOINTS_UTILIZADOS = [
    {
        recurso: "Órgão e Unidades Compradoras",
        endpoint: "GET https://pncp.gov.br/api/pncp/v1/orgaos/{cnpj} e /unidades",
        dados: "Razão social, validação cadastral, código IBGE, UF e unidades compradoras autorizadas.",
    },
    {
        recurso: "Contratações (Publicação e Atualização)",
        endpoint: "GET https://pncp.gov.br/api/consulta/v1/contratacoes/publicacao e /atualizacao",
        dados: "Número controle PNCP, modalidade, objeto, valores estimado/homologado, situação, datas e unidade.",
    },
    {
        recurso: "Detalhe da Contratação",
        endpoint: "GET https://pncp.gov.br/api/consulta/v1/orgaos/{cnpj}/compras/{ano}/{sequencial}",
        dados: "Reconciliação de registro específico, amparo legal, modo de disputa e dataAtualizacaoGlobal.",
    },
    {
        recurso: "Itens e Resultados da Contratação",
        endpoint: "GET https://pncp.gov.br/api/pncp/v1/orgaos/{cnpj}/compras/{ano}/{sequencial}/itens e /itens/{n}/resultados",
        dados: "Itens licitados, quantidades, valores estimados e fornecedores/valores homologados.",
    },
    {
        recurso: "Documentos e Retificações da Contratação",
        endpoint: "GET https://pncp.gov.br/api/pncp/v1/orgaos/{cnpj}/compras/{ano}/{sequencial}/arquivos",
        dados: "Editais, anexos, avisos, termos de referência, pareceres e retificações.",
    },
    {
        recurso: "Atas de Registro de Preços",
        endpoint: "GET https://pncp.gov.br/api/consulta/v1/atas e /atas/atualizacao (+ /compras/{ano}/{seq}/atas e /arquivos)",
        dados: "Atas SRP, vigência, cancelamento, objeto, unidade e arquivos da ata.",
    },
    {
        recurso: "Contratos, Termos e Documentos",
        endpoint: "GET https://pncp.gov.br/api/consulta/v1/contratos e /contratos/atualizacao (+ /termos e /arquivos)",
        dados: "Contratos, empenhos equivalentes, classificação, fornecedor, vigência, aditivos e anexos.",
    },
    {
        recurso: "Planos de Contratações Anuais (PCA)",
        endpoint: "GET https://pncp.gov.br/api/consulta/v1/pca/atualizacao (parâmetros dataInicio e dataFim)",
        dados: "Planos anuais por unidade e itens planejados (descrição, categoria, quantidade, valor).",
    },
];

export async function ensureOrgaosAutorizados() {
    const existing = await prisma.pncpOrgaoAutorizado.findMany({
        where: { ativo: true },
        orderBy: { criadoEm: "asc" },
    });
    if (existing.length > 0) return existing;

    const seeded = await prisma.pncpOrgaoAutorizado.upsert({
        where: { cnpj: PNCP_ORGAO_PADRAO.cnpj },
        update: {},
        create: {
            cnpj: PNCP_ORGAO_PADRAO.cnpj,
            razaoSocial: PNCP_ORGAO_PADRAO.razaoSocial,
            codigoIbge: PNCP_ORGAO_PADRAO.codigoIbge,
            uf: PNCP_ORGAO_PADRAO.uf,
            unidadesJson: JSON.stringify(PNCP_ORGAO_PADRAO.unidades),
            ativo: true,
        },
    });
    return [seeded];
}

export function parseUnidadesAutorizadas(unidadesJson: string): UnidadeAutorizada[] {
    try {
        const parsed = JSON.parse(unidadesJson);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

export function pertenceAoOrgaoAutorizado(
    orgao: { cnpj: string; codigoIbge: string; uf: string; unidadesJson: string },
    payload: { cnpjOrgao?: string | null; codigoIbge?: string | null; ufSigla?: string | null; codigoUnidade?: string | null }
): boolean {
    const cnpjLimpo = (payload.cnpjOrgao || "").replace(/\D/g, "");
    if (cnpjLimpo && cnpjLimpo !== orgao.cnpj.replace(/\D/g, "")) return false;
    if (payload.codigoIbge && String(payload.codigoIbge) !== String(orgao.codigoIbge)) return false;
    if (payload.ufSigla && payload.ufSigla.toUpperCase() !== orgao.uf.toUpperCase()) return false;

    const unidades = parseUnidadesAutorizadas(orgao.unidadesJson).filter((u) => u.ativo);
    if (unidades.length > 0 && payload.codigoUnidade) {
        return unidades.some((u) => String(u.codigoUnidade) === String(payload.codigoUnidade));
    }
    return true;
}
