/**
 * Padrão de apresentação pública do Portal da Prefeitura Municipal de São Tomé/RN.
 *
 * REGRA OBRIGATÓRIA PARA PÁGINAS PÚBLICAS:
 * - Nunca exibir ao cidadão numeração de critérios da Atricon (ex.: "8.1", "18.2", "19.1"),
 *   identificadores de dimensões do PNTP, etiquetas "PNTP 2026", selos técnicos de conformidade
 *   ("Transparência Ativa Certificada", "Tabela PNTP", "BASE ÚNICA") ou atalhos administrativos.
 * - Manter os metadados técnicos (ex.: `criterioPntp`, `modulo`, `dimensao`) separados
 *   internamente para rastreabilidade do painel `/admin/pntp` e filtros de API/declarações.
 * - Preservar integralmente fundamentações legais pertinentes (LAI, LRF, LGPD, Lei nº 14.133/2021,
 *   CF/88, etc.), números de processos/leis/contratos/valores e documentos oficiais aprovados.
 */

export interface MetadadosConformidadeInterna {
    /** Código interno do critério PNTP (uso exclusivo do painel administrativo e rastreio). */
    criterioPntp?: string;
    /** Dimensão interna do PNTP (não exibir na interface pública). */
    dimensaoPntp?: string;
}

export const TEXTOS_INSTITUCIONAIS_PUBLICOS = {
    tituloTransparencia: "Transparência Pública",
    resumoTransparencia:
        "Informações públicas disponibilizadas em atendimento à Lei de Responsabilidade Fiscal (LC nº 101/2000) e à Lei de Acesso à Informação (Lei nº 12.527/2011).",
    rodapeExportacaoPdf: (nomeMunicipio: string, uf: string) =>
        `Portal da Transparência – ${nomeMunicipio}/${uf}. Lei de Acesso à Informação (Lei nº 12.527/2011).`,
} as const;
