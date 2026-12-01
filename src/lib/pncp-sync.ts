import { prisma } from "@/lib/prisma";
import {
    PNCP_MODALIDADES,
    ensureOrgaosAutorizados,
    parseUnidadesAutorizadas,
    pertenceAoOrgaoAutorizado,
} from "@/lib/pncp-config";
import {
    type PncpRequestOptions,
    fetchAtaArquivos,
    fetchAtasPorJanela,
    fetchCompraArquivos,
    fetchCompraItemResultados,
    fetchCompraItens,
    fetchContratacoesPorJanela,
    fetchContratoArquivos,
    fetchContratosPorJanela,
    fetchContratoTermos,
    fetchPcaPorJanela,
    fetchUnidadesOrgaoPncp,
    formatPncpDateParam,
    verificarLinkPncp,
} from "@/lib/pncp-client";

export type EscopoSync = "todos" | "contratacoes" | "atas" | "contratos" | "pca" | "documentos";

export type SyncOptions = {
    escopo?: EscopoSync;
    origemDisparo?: "n8n" | "manual" | "reprocessamento";
    dataInicioOverride?: string; // YYYY-MM-DD
    dataFimOverride?: string;    // YYYY-MM-DD
    maxDurationMs?: number;
    maxPaginasPorEscopo?: number;
    verificarLinks?: boolean;
};

export type SyncExecucaoResult = {
    execucaoId: string;
    status: "concluida" | "parcial" | "erro" | "conflito";
    escopo: string;
    consultados: number;
    incluidos: number;
    atualizados: number;
    erros: number;
    temMais: boolean;
    detalhesErros: Array<{ escopo: string; etapa: string; erro: string }>;
    resumo: Record<string, any>;
};

const MODALIDADES_PRIORITARIAS = [6, 8, 9, 4, 12, 1, 5, 7];
const MODALIDADES_PADRAO = [
    ...MODALIDADES_PRIORITARIAS,
    ...PNCP_MODALIDADES.map((m) => m.id).filter((id) => !MODALIDADES_PRIORITARIAS.includes(id)),
];

export function mapModalidadePncp(modalidadeId?: number | null, modalidadeNome?: string | null): string {
    const found = PNCP_MODALIDADES.find((m) => m.id === modalidadeId);
    if (found) return found.slug;
    const nome = (modalidadeNome || "").toLowerCase();
    if (nome.includes("preg")) return "pregao";
    if (nome.includes("dispensa")) return "dispensa";
    if (nome.includes("inexig")) return "inexigibilidade";
    if (nome.includes("concorr")) return "concorrencia";
    if (nome.includes("credenc")) return "credenciamento";
    if (nome.includes("leil")) return "leilao";
    if (nome.includes("concurs")) return "concurso";
    if (nome.includes("diálogo") || nome.includes("dialogo")) return "dialogo-competitivo";
    if (nome.includes("manifesta")) return "manifestacao-interesse";
    if (nome.includes("pré-qualifica") || nome.includes("pre-qualifica")) return "pre-qualificacao";
    const slugFallback = nome
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
    return slugFallback || "outros";
}

export function mapSituacaoPncp(situacaoNome?: string | null): { status: string; excluidoOrigem: boolean } {
    const s = (situacaoNome || "").toLowerCase();
    if (s.includes("anulad") || s.includes("revogad") || s.includes("cancelad")) {
        return { status: "cancelada", excluidoOrigem: true };
    }
    if (s.includes("desert")) return { status: "deserta", excluidoOrigem: false };
    if (s.includes("fracass")) return { status: "cancelada", excluidoOrigem: false };
    if (s.includes("homolog") || s.includes("encerr") || s.includes("adjudic") || s.includes("conclu")) {
        return { status: "concluida", excluidoOrigem: false };
    }
    if (s.includes("divulg") || s.includes("abert") || s.includes("receb")) {
        return { status: "aberta", excluidoOrigem: false };
    }
    return { status: "em-andamento", excluidoOrigem: false };
}

export function classificarFaseDocumentoPncp(tipoNome?: string | null, titulo?: string | null): "interna" | "externa" | "pendente_conferencia" {
    const texto = `${tipoNome || ""} ${titulo || ""}`.toLowerCase();
    if (
        /etp|estudo\s+t[eé]cnico|termo\s+de\s+refer[eê]ncia|projeto\s+b[aá]sico|dfd|documento\s+de\s+formaliza|mapa\s+de\s+risco|parecer|pesquisa\s+de\s+pre[cç]o|autoriza[cç][aã]o/.test(
            texto
        )
    ) {
        return "interna";
    }
    if (
        /edital|aviso|ata|homolog|adjudic|resultado|recurso|impugna|contrato|termo\s+aditivo|apostil|extrato|habilita|proposta|planilha/.test(
            texto
        )
    ) {
        return "externa";
    }
    return "pendente_conferencia";
}

function parseDateSafe(val?: string | null): Date | null {
    if (!val) return null;
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? null : d;
}

function extrairDigitosNumero(num?: string | null): string | null {
    const m = /^\s*0*(\d+)(?:\s*[/\-]\s*\d{4})?\s*/.exec(num || "");
    return m ? m[1] : null;
}

function buildWindows(startDateStr: string, endDateStr: string, maxDays = 90): Array<{ inicio: string; fim: string }> {
    const start = new Date(`${startDateStr}T00:00:00Z`);
    const end = new Date(`${endDateStr}T00:00:00Z`);
    const windows: Array<{ inicio: string; fim: string }> = [];
    let cursor = new Date(start);
    while (cursor <= end) {
        const winEnd = new Date(cursor);
        winEnd.setUTCDate(winEnd.getUTCDate() + maxDays - 1);
        const finalEnd = winEnd > end ? end : winEnd;
        windows.push({
            inicio: formatPncpDateParam(cursor),
            fim: formatPncpDateParam(finalEnd),
        });
        cursor = new Date(finalEnd);
        cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    return windows;
}

async function getConfiguracaoPncp() {
    const configs = await prisma.configuracao.findMany({
        where: { chave: { in: ["pncp_data_inicial", "pncp_sobreposicao_dias", "pncp_horario_agendamento"] } },
    });
    const map = new Map(configs.map((c) => [c.chave, c.valor]));
    return {
        dataInicial: map.get("pncp_data_inicial") || "2021-01-01",
        sobreposicaoDias: Math.max(1, parseInt(map.get("pncp_sobreposicao_dias") || "3", 10) || 3),
        horarioAgendamento: map.get("pncp_horario_agendamento") || "02:00",
    };
}

async function sincronizarUnidadesOrgaoPncp(
    orgao: { id: string; cnpj: string; codigoIbge: string; uf: string; unidadesJson: string },
    reqOpts?: PncpRequestOptions
) {
    const res = await fetchUnidadesOrgaoPncp(orgao.cnpj, {
        timeoutMs: 6000,
        maxRetries: 1,
        ...reqOpts,
    });
    if (!Array.isArray(res.data) || res.data.length === 0) return orgao;

    const existentes = parseUnidadesAutorizadas(orgao.unidadesJson);
    const mapa = new Map(existentes.map((u) => [String(u.codigoUnidade), u]));
    let alterou = false;

    for (const u of res.data) {
        const codigo = u.codigoUnidade ? String(u.codigoUnidade).trim() : "";
        if (!codigo) continue;
        const ufUnid = String(u.municipio?.uf?.siglaUF || orgao.uf).toUpperCase();
        const ibgeUnid = u.municipio?.codigoIbge ? String(u.municipio.codigoIbge) : orgao.codigoIbge;
        if (ufUnid !== orgao.uf.toUpperCase() || ibgeUnid !== String(orgao.codigoIbge)) continue;

        const nome = String(u.nomeUnidade || `Unidade ${codigo}`);
        const ativo = u.statusAtivo !== false;
        const prev = mapa.get(codigo);
        if (!prev || prev.nomeUnidade !== nome || prev.ativo !== ativo) {
            mapa.set(codigo, { codigoUnidade: codigo, nomeUnidade: nome, ativo });
            alterou = true;
        }
    }

    if (!alterou) return orgao;

    const novoJson = JSON.stringify(Array.from(mapa.values()));
    return prisma.pncpOrgaoAutorizado.update({
        where: { id: orgao.id },
        data: { unidadesJson: novoJson },
    });
}

export async function upsertPncpDocumentoComVersao(params: {
    identificadorOrigem: string;
    tipoEntidade: "contratacao" | "ata" | "contrato";
    licitacaoId?: string;
    ataId?: string;
    contratoId?: string;
    sequencialDocumento?: number | null;
    titulo: string;
    tipoDocumentoNome?: string | null;
    urlOriginal: string;
    dataPublicacaoPncp?: Date | null;
}) {
    const fase = classificarFaseDocumentoPncp(params.tipoDocumentoNome, params.titulo);
    const existente = await prisma.pncpDocumento.findUnique({
        where: { identificadorOrigem: params.identificadorOrigem },
    });

    if (!existente) {
        await prisma.pncpDocumento.create({
            data: {
                identificadorOrigem: params.identificadorOrigem,
                tipoEntidade: params.tipoEntidade,
                licitacaoId: params.licitacaoId,
                ataId: params.ataId,
                contratoId: params.contratoId,
                sequencialDocumento: params.sequencialDocumento ?? null,
                titulo: params.titulo,
                tipoDocumentoNome: params.tipoDocumentoNome ?? null,
                faseClassificada: fase,
                urlOriginal: params.urlOriginal,
                dataPublicacaoPncp: params.dataPublicacaoPncp ?? null,
                origem: "PNCP",
            },
        });
        return;
    }

    if (existente.origem === "Prefeitura") return;

    const mudouUrlOuTitulo = existente.urlOriginal !== params.urlOriginal || existente.titulo !== params.titulo;
    await prisma.pncpDocumento.update({
        where: { id: existente.id },
        data: {
            titulo: params.titulo,
            tipoDocumentoNome: params.tipoDocumentoNome ?? existente.tipoDocumentoNome,
            urlOriginal: params.urlOriginal,
            dataPublicacaoPncp: params.dataPublicacaoPncp ?? existente.dataPublicacaoPncp,
            versao: mudouUrlOuTitulo ? existente.versao + 1 : existente.versao,
            versaoAnteriorId: mudouUrlOuTitulo ? existente.id : existente.versaoAnteriorId,
            linkStatus: mudouUrlOuTitulo ? "pendente" : existente.linkStatus,
        },
    });
}

export async function upsertContratacaoPncp(
    orgao: { cnpj: string; codigoIbge: string; uf: string; unidadesJson: string },
    item: any
): Promise<{ acao: "incluido" | "atualizado" | "ignorado"; licitacaoId?: string }> {
    const cnpjOrgao = (item.orgaoEntidade?.cnpj || orgao.cnpj).replace(/\D/g, "");
    const codigoUnidade = item.unidadeOrgao?.codigoUnidade ? String(item.unidadeOrgao.codigoUnidade) : null;
    if (
        !pertenceAoOrgaoAutorizado(orgao, {
            cnpjOrgao,
            codigoIbge: item.unidadeOrgao?.codigoIbge,
            ufSigla: item.unidadeOrgao?.ufSigla,
            codigoUnidade,
        })
    ) {
        return { acao: "ignorado" };
    }

    const ncp = String(item.numeroControlePNCP);
    const ano = Number(item.anoCompra) || new Date().getFullYear();
    const sequencial = Number(item.sequencialCompra) || 0;
    const numeroCompra = String(item.numeroCompra || sequencial || ncp);
    const numeroFormatado = numeroCompra.includes("/") ? numeroCompra : `${numeroCompra}/${ano}`;
    const modalidade = mapModalidadePncp(item.modalidadeId, item.modalidadeNome);
    const { status, excluidoOrigem } = mapSituacaoPncp(item.situacaoCompraNome);
    const dataAtualizacaoOrigem = parseDateSafe(item.dataAtualizacaoGlobal || item.dataAtualizacao);
    const linkPncp = `https://pncp.gov.br/app/editais/${cnpjOrgao}/${ano}/${sequencial}`;
    const agora = new Date();

    const valorEstimado = typeof item.valorTotalEstimado === "number" ? item.valorTotalEstimado : null;
    const valorHomologado = typeof item.valorTotalHomologado === "number" ? item.valorTotalHomologado : null;

    const existing = await prisma.licitacao.findUnique({
        where: { numeroControlePncp: ncp },
        select: { id: true, editalUrl: true, objeto: true, versao: true },
    });

    if (existing) {
        await prisma.licitacao.update({
            where: { id: existing.id },
            data: {
                valorEstimado: valorEstimado ?? undefined,
                valorHomologado: valorHomologado ?? undefined,
                valor: valorEstimado ?? undefined,
                status,
                situacaoPncp: item.situacaoCompraNome || null,
                excluidoOrigem,
                modoDisputa: item.modoDisputaNome || null,
                amparoLegal: item.amparoLegal?.nome || undefined,
                dataPublicacao: parseDateSafe(item.dataPublicacaoPncp) ?? undefined,
                dataAbertura: parseDateSafe(item.dataAberturaProposta) ?? undefined,
                dataEncerramento: parseDateSafe(item.dataEncerramentoProposta) ?? undefined,
                codigoUnidade,
                nomeUnidade: item.unidadeOrgao?.nomeUnidade || null,
                cnpjOrgao,
                pncpAno: ano,
                pncpSequencial: sequencial,
                linkPncp,
                dataAtualizacaoOrigem,
                ultimaSincronizacao: agora,
                dataAtualizacaoEfetiva: agora,
                ataRegistroPreco: Boolean(item.srp),
            },
        });
        return { acao: "atualizado", licitacaoId: existing.id };
    }

    // Preservação do acervo existente: verifica correspondência em cadastros locais do mesmo exercício
    const digitosAlvo = extrairDigitosNumero(numeroCompra);
    if (digitosAlvo) {
        const candidatos = await prisma.licitacao.findMany({
            where: { ano, numeroControlePncp: null },
            select: { id: true, numero: true, modalidade: true, editalUrl: true },
        });
        const matchExato = candidatos.find(
            (c) => extrairDigitosNumero(c.numero) === digitosAlvo && c.modalidade.toLowerCase() === modalidade
        );
        if (matchExato) {
            await prisma.licitacao.update({
                where: { id: matchExato.id },
                data: {
                    numeroControlePncp: ncp,
                    pncpAno: ano,
                    pncpSequencial: sequencial,
                    cnpjOrgao,
                    codigoUnidade,
                    nomeUnidade: item.unidadeOrgao?.nomeUnidade || null,
                    numeroProcesso: item.processo || undefined,
                    valorEstimado,
                    valorHomologado,
                    valor: valorEstimado ?? undefined,
                    status,
                    situacaoPncp: item.situacaoCompraNome || null,
                    excluidoOrigem,
                    modoDisputa: item.modoDisputaNome || null,
                    amparoLegal: item.amparoLegal?.nome || undefined,
                    dataPublicacao: parseDateSafe(item.dataPublicacaoPncp) ?? undefined,
                    dataAbertura: parseDateSafe(item.dataAberturaProposta) ?? undefined,
                    dataEncerramento: parseDateSafe(item.dataEncerramentoProposta) ?? undefined,
                    linkPncp,
                    dataAtualizacaoOrigem,
                    ultimaSincronizacao: agora,
                    ataRegistroPreco: Boolean(item.srp),
                },
            });
            return { acao: "atualizado", licitacaoId: matchExato.id };
        }

        const matchIncerto = candidatos.find((c) => extrairDigitosNumero(c.numero) === digitosAlvo);
        if (matchIncerto) {
            await prisma.pncpCorrespondencia.upsert({
                where: {
                    tipoEntidade_registroLocalId_numeroControlePncp: {
                        tipoEntidade: "licitacao",
                        registroLocalId: matchIncerto.id,
                        numeroControlePncp: ncp,
                    },
                },
                update: {},
                create: {
                    tipoEntidade: "licitacao",
                    registroLocalId: matchIncerto.id,
                    numeroControlePncp: ncp,
                    scoreConfianca: 0.7,
                    motivo: `Mesmo número (${digitosAlvo}/${ano}) com modalidade divergente (${matchIncerto.modalidade} vs ${modalidade})`,
                    status: "pendente",
                },
            });
        }
    }

    const created = await prisma.licitacao.create({
        data: {
            numeroControlePncp: ncp,
            pncpAno: ano,
            pncpSequencial: sequencial,
            cnpjOrgao,
            codigoUnidade,
            nomeUnidade: item.unidadeOrgao?.nomeUnidade || null,
            numero: numeroFormatado,
            numeroProcesso: item.processo || null,
            ano,
            modalidade,
            objeto: item.objetoCompra || "Objeto não informado no PNCP",
            valor: valorEstimado,
            valorEstimado,
            valorHomologado,
            status,
            situacaoPncp: item.situacaoCompraNome || null,
            excluidoOrigem,
            modoDisputa: item.modoDisputaNome || null,
            dataAbertura: parseDateSafe(item.dataAberturaProposta),
            dataEncerramento: parseDateSafe(item.dataEncerramentoProposta),
            dataPublicacao: parseDateSafe(item.dataPublicacaoPncp),
            secretaria: item.unidadeOrgao?.nomeUnidade || "Prefeitura Municipal de São Tomé",
            unidadeResponsavel: item.unidadeOrgao?.nomeUnidade || null,
            amparoLegal: item.amparoLegal?.nome || "Lei Federal nº 14.133/2021",
            editalUrl: item.linkSistemaOrigem || linkPncp,
            ataRegistroPreco: Boolean(item.srp),
            fonteOrigem: "PNCP - Portal Nacional de Contratações Públicas",
            situacaoPublicacao: "publicado",
            criterioPntp: modalidade === "dispensa" || modalidade === "inexigibilidade" ? "8.4" : "8.1",
            linkPncp,
            dataAtualizacaoOrigem,
            ultimaSincronizacao: agora,
        },
        select: { id: true },
    });
    return { acao: "incluido", licitacaoId: created.id };
}

function prazoEsgotado(reqOpts?: PncpRequestOptions, minMs = 400): boolean {
    if (reqOpts?.signal?.aborted) return true;
    if (reqOpts?.deadlineMs !== undefined && reqOpts.deadlineMs - Date.now() <= minMs) return true;
    return false;
}

async function sincronizarDependentesContratacao(
    licitacaoId: string,
    cnpj: string,
    ano: number,
    seq: number,
    ncp: string,
    temResultado?: boolean,
    reqOpts?: PncpRequestOptions,
    resumeOpts?: {
        resumeAfterItemNumero?: number | null;
        onItemCompleted?: (numeroItem: number) => Promise<void>;
    }
): Promise<{ interrompidoPorPrazo: boolean; ultimoItemConcluido: number | null }> {
    let ultimoItemConcluido: number | null = resumeOpts?.resumeAfterItemNumero ?? null;
    const persistPartialItem = async () => {
        if (ultimoItemConcluido !== null && resumeOpts?.onItemCompleted) {
            await resumeOpts.onItemCompleted(ultimoItemConcluido);
        }
    };

    if (prazoEsgotado(reqOpts)) {
        await persistPartialItem();
        return { interrompidoPorPrazo: true, ultimoItemConcluido };
    }

    // 1. Documentos/retificações (executa quando não está retomando no meio dos itens)
    if (resumeOpts?.resumeAfterItemNumero == null) {
        const arqs = await fetchCompraArquivos(cnpj, ano, seq, reqOpts);
        if (arqs.abortedByBudget) {
            return { interrompidoPorPrazo: true, ultimoItemConcluido };
        }
        if (Array.isArray(arqs.data)) {
            let primeiroEditalUrl: string | null = null;
            for (const doc of arqs.data) {
                const seqDoc = Number(doc.sequencialDocumento) || 0;
                const url = String(doc.url || doc.uri || "");
                if (!url) continue;
                const tipoNome = doc.tipoDocumentoNome || null;
                if (!primeiroEditalUrl && /edital|aviso/i.test(`${tipoNome || ""} ${doc.titulo || ""}`)) {
                    primeiroEditalUrl = url;
                }
                await upsertPncpDocumentoComVersao({
                    identificadorOrigem: `contratacao:${ncp}:${seqDoc}`,
                    tipoEntidade: "contratacao",
                    licitacaoId,
                    sequencialDocumento: seqDoc,
                    titulo: String(doc.titulo || tipoNome || `Documento ${seqDoc}`),
                    tipoDocumentoNome: tipoNome,
                    urlOriginal: url,
                    dataPublicacaoPncp: parseDateSafe(doc.dataPublicacaoPncp),
                });
            }
            if (primeiroEditalUrl) {
                const atual = await prisma.licitacao.findUnique({ where: { id: licitacaoId }, select: { editalUrl: true } });
                if (atual && (!atual.editalUrl || atual.editalUrl.includes("pncp.gov.br/app/editais"))) {
                    await prisma.licitacao.update({ where: { id: licitacaoId }, data: { editalUrl: primeiroEditalUrl } });
                }
            }
        }
    }

    if (prazoEsgotado(reqOpts)) {
        await persistPartialItem();
        return { interrompidoPorPrazo: true, ultimoItemConcluido };
    }

    // 2. Itens e Resultados (ordenados por numeroItem para retomada determinística)
    const itensRes = await fetchCompraItens(cnpj, ano, seq, reqOpts);
    if (itensRes.abortedByBudget) {
        await persistPartialItem();
        return { interrompidoPorPrazo: true, ultimoItemConcluido };
    }
    if (Array.isArray(itensRes.data)) {
        const itensOrdenados = [...itensRes.data].sort(
            (a, b) => Number(a.numeroItem || 0) - Number(b.numeroItem || 0)
        );
        for (const it of itensOrdenados) {
            const numeroItem = Number(it.numeroItem);
            if (!numeroItem) continue;
            if (resumeOpts?.resumeAfterItemNumero != null && numeroItem <= resumeOpts.resumeAfterItemNumero) {
                continue;
            }
            if (prazoEsgotado(reqOpts)) {
                await persistPartialItem();
                return { interrompidoPorPrazo: true, ultimoItemConcluido };
            }
            await prisma.pncpContratacaoItem.upsert({
                where: { licitacaoId_numeroItem: { licitacaoId, numeroItem } },
                update: {
                    descricao: String(it.descricao || ""),
                    materialOuServico: it.materialOuServico || null,
                    unidadeMedida: it.unidadeMedida || null,
                    quantidade: typeof it.quantidade === "number" ? it.quantidade : null,
                    valorUnitarioEstimado: typeof it.valorUnitarioEstimado === "number" ? it.valorUnitarioEstimado : null,
                    valorTotal: typeof it.valorTotal === "number" ? it.valorTotal : null,
                    situacaoCompraItemNome: it.situacaoCompraItemNome || null,
                    dataAtualizacaoOrigem: parseDateSafe(it.dataAtualizacao),
                    ultimaSincronizacao: new Date(),
                },
                create: {
                    licitacaoId,
                    numeroControlePncp: ncp,
                    numeroItem,
                    descricao: String(it.descricao || ""),
                    materialOuServico: it.materialOuServico || null,
                    unidadeMedida: it.unidadeMedida || null,
                    quantidade: typeof it.quantidade === "number" ? it.quantidade : null,
                    valorUnitarioEstimado: typeof it.valorUnitarioEstimado === "number" ? it.valorUnitarioEstimado : null,
                    valorTotal: typeof it.valorTotal === "number" ? it.valorTotal : null,
                    situacaoCompraItemNome: it.situacaoCompraItemNome || null,
                    dataAtualizacaoOrigem: parseDateSafe(it.dataAtualizacao),
                },
            });

            if (temResultado || it.temResultado) {
                if (prazoEsgotado(reqOpts)) {
                    await persistPartialItem();
                    return { interrompidoPorPrazo: true, ultimoItemConcluido };
                }
                const resItem = await fetchCompraItemResultados(cnpj, ano, seq, numeroItem, reqOpts);
                if (resItem.abortedByBudget) {
                    await persistPartialItem();
                    return { interrompidoPorPrazo: true, ultimoItemConcluido };
                }
                if (Array.isArray(resItem.data)) {
                    for (const r of resItem.data) {
                        const ordem = Number(r.ordemClassificacaoSrp || 1);
                        await prisma.pncpContratacaoResultado.upsert({
                            where: {
                                licitacaoId_numeroItem_ordemClassificacao: {
                                    licitacaoId,
                                    numeroItem,
                                    ordemClassificacao: ordem,
                                },
                            },
                            update: {
                                nomeRazaoSocialFornecedor: r.nomeRazaoSocialFornecedor || null,
                                niFornecedor: r.niFornecedor || null,
                                tipoPessoa: r.tipoPessoa || null,
                                quantidadeHomologada: typeof r.quantidadeHomologada === "number" ? r.quantidadeHomologada : null,
                                valorUnitarioHomologado: typeof r.valorUnitarioHomologado === "number" ? r.valorUnitarioHomologado : null,
                                valorTotalHomologado: typeof r.valorTotalHomologado === "number" ? r.valorTotalHomologado : null,
                                situacaoCompraItemResultadoNome: r.situacaoCompraItemResultadoNome || null,
                                dataResultado: parseDateSafe(r.dataResultado),
                                dataAtualizacaoOrigem: parseDateSafe(r.dataAtualizacao),
                                ultimaSincronizacao: new Date(),
                            },
                            create: {
                                licitacaoId,
                                numeroControlePncp: ncp,
                                numeroItem,
                                ordemClassificacao: ordem,
                                nomeRazaoSocialFornecedor: r.nomeRazaoSocialFornecedor || null,
                                niFornecedor: r.niFornecedor || null,
                                tipoPessoa: r.tipoPessoa || null,
                                quantidadeHomologada: typeof r.quantidadeHomologada === "number" ? r.quantidadeHomologada : null,
                                valorUnitarioHomologado: typeof r.valorUnitarioHomologado === "number" ? r.valorUnitarioHomologado : null,
                                valorTotalHomologado: typeof r.valorTotalHomologado === "number" ? r.valorTotalHomologado : null,
                                situacaoCompraItemResultadoNome: r.situacaoCompraItemResultadoNome || null,
                                dataResultado: parseDateSafe(r.dataResultado),
                                dataAtualizacaoOrigem: parseDateSafe(r.dataAtualizacao),
                            },
                        });
                    }
                }
            }
            ultimoItemConcluido = numeroItem;
        }
    }
    return { interrompidoPorPrazo: false, ultimoItemConcluido };
}

export async function upsertAtaPncp(
    orgao: { cnpj: string; codigoIbge: string; uf: string; unidadesJson: string },
    item: any,
    reqOpts?: PncpRequestOptions
): Promise<{ acao: "incluido" | "atualizado" | "ignorado"; ataId?: string; interrompidoPorPrazo?: boolean }> {
    const cnpjOrgao = (item.cnpjOrgao || orgao.cnpj).replace(/\D/g, "");
    const codigoUnidade = item.codigoUnidadeOrgao ? String(item.codigoUnidadeOrgao) : null;
    if (!pertenceAoOrgaoAutorizado(orgao, { cnpjOrgao, codigoUnidade })) return { acao: "ignorado" };

    const ncpAta = String(item.numeroControlePNCPAta);
    const ncpCompra = item.numeroControlePNCPCompra ? String(item.numeroControlePNCPCompra) : null;
    const licitacao = ncpCompra
        ? await prisma.licitacao.findUnique({ where: { numeroControlePncp: ncpCompra }, select: { id: true } })
        : null;

    const existing = await prisma.pncpAtaRegistroPreco.findUnique({ where: { numeroControlePncpAta: ncpAta }, select: { id: true } });
    const dataAtualizacaoOrigem = parseDateSafe(item.dataAtualizacaoGlobal || item.dataAtualizacao);
    const mCompra = /-1-(\d+)\/(\d{4})$/.exec(ncpCompra || "");
    const seqAtaMatch = /-(\d+)$/.exec(ncpAta);
    const linkPncp = mCompra && seqAtaMatch
        ? `https://pncp.gov.br/app/atas/${cnpjOrgao}/${mCompra[2]}/${Number(mCompra[1])}/${Number(seqAtaMatch[1])}`
        : null;

    const payload = {
        numeroControlePncpCompra: ncpCompra,
        licitacaoId: licitacao?.id ?? null,
        numeroAta: String(item.numeroAtaRegistroPreco || ""),
        anoAta: Number(item.anoAta) || new Date().getFullYear(),
        objeto: String(item.objetoContratacao || "Ata de Registro de Preços"),
        cnpjOrgao,
        codigoUnidade,
        nomeUnidade: item.nomeUnidadeOrgao || null,
        dataAssinatura: parseDateSafe(item.dataAssinatura),
        vigenciaInicio: parseDateSafe(item.vigenciaInicio),
        vigenciaFim: parseDateSafe(item.vigenciaFim),
        cancelado: Boolean(item.cancelado),
        dataCancelamento: parseDateSafe(item.dataCancelamento),
        linkPncp,
        dataPublicacaoPncp: parseDateSafe(item.dataPublicacaoPncp),
        dataAtualizacaoOrigem,
        ultimaSincronizacao: new Date(),
    };

    const ata = existing
        ? await prisma.pncpAtaRegistroPreco.update({ where: { id: existing.id }, data: payload, select: { id: true } })
        : await prisma.pncpAtaRegistroPreco.create({ data: { numeroControlePncpAta: ncpAta, ...payload }, select: { id: true } });

    let interrompidoPorPrazo = false;
    if (mCompra && seqAtaMatch) {
        if (prazoEsgotado(reqOpts)) {
            interrompidoPorPrazo = true;
        } else {
            const arqs = await fetchAtaArquivos(
                cnpjOrgao,
                Number(mCompra[2]),
                Number(mCompra[1]),
                Number(seqAtaMatch[1]),
                reqOpts
            );
            if (arqs.abortedByBudget) {
                interrompidoPorPrazo = true;
            } else if (Array.isArray(arqs.data)) {
                for (const doc of arqs.data) {
                    const seqDoc = Number(doc.sequencialDocumento) || 0;
                    const url = String(doc.url || doc.uri || "");
                    if (!url) continue;
                    await upsertPncpDocumentoComVersao({
                        identificadorOrigem: `ata:${ncpAta}:${seqDoc}`,
                        tipoEntidade: "ata",
                        ataId: ata.id,
                        sequencialDocumento: seqDoc,
                        titulo: String(doc.titulo || doc.tipoDocumentoNome || `Ata ${payload.numeroAta}`),
                        tipoDocumentoNome: doc.tipoDocumentoNome || "Ata de Registro de Preços",
                        urlOriginal: url,
                        dataPublicacaoPncp: parseDateSafe(doc.dataPublicacaoPncp),
                    });
                }
            }
        }
    }

    return { acao: existing ? "atualizado" : "incluido", ataId: ata.id, interrompidoPorPrazo };
}

export async function upsertContratoPncp(
    orgao: { cnpj: string; codigoIbge: string; uf: string; unidadesJson: string },
    item: any,
    reqOpts?: PncpRequestOptions
): Promise<{ acao: "incluido" | "atualizado" | "ignorado"; contratoId?: string; interrompidoPorPrazo?: boolean }> {
    const cnpjOrgao = (item.orgaoEntidade?.cnpj || orgao.cnpj).replace(/\D/g, "");
    const codigoUnidade = item.unidadeOrgao?.codigoUnidade ? String(item.unidadeOrgao.codigoUnidade) : null;
    if (
        !pertenceAoOrgaoAutorizado(orgao, {
            cnpjOrgao,
            codigoIbge: item.unidadeOrgao?.codigoIbge,
            ufSigla: item.unidadeOrgao?.ufSigla,
            codigoUnidade,
        })
    ) {
        return { acao: "ignorado" };
    }

    const ncp = String(item.numeroControlePNCP);
    const ano = Number(item.anoContrato) || new Date().getFullYear();
    const seq = Number(item.sequencialContrato) || 0;
    const numero = String(item.numeroContratoEmpenho || `${seq}/${ano}`);
    const ncpCompra = item.numeroControlePncpCompra ? String(item.numeroControlePncpCompra) : null;
    const licitacao = ncpCompra
        ? await prisma.licitacao.findUnique({ where: { numeroControlePncp: ncpCompra }, select: { id: true } })
        : null;

    const dataVigFim = parseDateSafe(item.dataVigenciaFim) || new Date(`${ano}-12-31T12:00:00Z`);
    const dataVigIni = parseDateSafe(item.dataVigenciaInicio) || parseDateSafe(item.dataAssinatura) || new Date();
    const status = item.dataVigenciaFim && new Date(item.dataVigenciaFim) < new Date() ? "encerrado" : "vigente";
    const linkPncp = `https://pncp.gov.br/app/contratos/${cnpjOrgao}/${ano}/${seq}`;
    const agora = new Date();
    const valor = Number(item.valorGlobal ?? item.valorInicial ?? 0);

    const existing = await prisma.contrato.findUnique({
        where: { numeroControlePncp: ncp },
        select: { id: true },
    });

    const dadosBase = {
        numeroControlePncpCompra: ncpCompra,
        pncpAno: ano,
        pncpSequencial: seq,
        tipoContratoNome: item.tipoContrato?.nome || null,
        cnpjOrgao,
        codigoUnidade,
        nomeUnidade: item.unidadeOrgao?.nomeUnidade || null,
        linkPncp,
        dataAtualizacaoOrigem: parseDateSafe(item.dataAtualizacaoGlobal || item.dataAtualizacao),
        ultimaSincronizacao: agora,
        licitacaoId: licitacao?.id ?? undefined,
        valor,
        status,
        dataInicio: dataVigIni,
        dataFim: dataVigFim,
        dataAssinatura: parseDateSafe(item.dataAssinatura),
    };

    const contrato = existing
        ? await prisma.contrato.update({
              where: { id: existing.id },
              data: {
                  ...dadosBase,
                  dataAtualizacaoEfetiva: agora,
              },
              select: { id: true },
          })
        : await prisma.contrato.create({
              data: {
                  numeroControlePncp: ncp,
                  numero,
                  ano,
                  modalidadeOrigem: item.categoriaProcesso?.nome || item.tipoContrato?.nome || "Contrato PNCP",
                  objeto: String(item.objetoContrato || "Objeto não informado"),
                  fornecedor: String(item.nomeRazaoSocialFornecedor || "Fornecedor não informado"),
                  cnpjFornecedor: item.niFornecedor || null,
                  secretaria: item.unidadeOrgao?.nomeUnidade || "Prefeitura Municipal de São Tomé",
                  unidadeResponsavel: item.unidadeOrgao?.nomeUnidade || null,
                  fonteOrigem: "PNCP - Portal Nacional de Contratações Públicas",
                  situacaoPublicacao: "publicado",
                  criterioPntp: "9.1",
                  ...dadosBase,
              },
              select: { id: true },
          });

    if (prazoEsgotado(reqOpts)) {
        return { acao: existing ? "atualizado" : "incluido", contratoId: contrato.id, interrompidoPorPrazo: true };
    }

    const [termosRes, arqsRes] = await Promise.all([
        fetchContratoTermos(cnpjOrgao, ano, seq, reqOpts),
        fetchContratoArquivos(cnpjOrgao, ano, seq, reqOpts),
    ]);
    if (termosRes.abortedByBudget || arqsRes.abortedByBudget) {
        return { acao: existing ? "atualizado" : "incluido", contratoId: contrato.id, interrompidoPorPrazo: true };
    }

    if (Array.isArray(termosRes.data)) {
        for (const t of termosRes.data) {
            const seqTermo = Number(t.sequencialTermoContrato) || 0;
            if (!seqTermo) continue;
            await prisma.pncpContratoTermo.upsert({
                where: { contratoId_sequencialTermo: { contratoId: contrato.id, sequencialTermo: seqTermo } },
                update: {
                    tipoTermoNome: t.tipoTermoContratoNome || null,
                    numeroTermo: t.numeroTermoContrato || null,
                    objetoTermo: t.objetoTermoContrato || null,
                    valorAcrescido: typeof t.valorAcrescido === "number" ? t.valorAcrescido : null,
                    dataAssinatura: parseDateSafe(t.dataAssinatura),
                    vigenciaInicio: parseDateSafe(t.dataVigenciaInicio),
                    vigenciaFim: parseDateSafe(t.dataVigenciaFim),
                    dataAtualizacaoOrigem: parseDateSafe(t.dataAtualizacao),
                    ultimaSincronizacao: agora,
                },
                create: {
                    contratoId: contrato.id,
                    numeroControlePncp: ncp,
                    sequencialTermo: seqTermo,
                    tipoTermoNome: t.tipoTermoContratoNome || null,
                    numeroTermo: t.numeroTermoContrato || null,
                    objetoTermo: t.objetoTermoContrato || null,
                    valorAcrescido: typeof t.valorAcrescido === "number" ? t.valorAcrescido : null,
                    dataAssinatura: parseDateSafe(t.dataAssinatura),
                    vigenciaInicio: parseDateSafe(t.dataVigenciaInicio),
                    vigenciaFim: parseDateSafe(t.dataVigenciaFim),
                    dataAtualizacaoOrigem: parseDateSafe(t.dataAtualizacao),
                },
            });
        }
    }

    if (Array.isArray(arqsRes.data)) {
        for (const doc of arqsRes.data) {
            const seqDoc = Number(doc.sequencialDocumento) || 0;
            const url = String(doc.url || doc.uri || "");
            if (!url) continue;
            await upsertPncpDocumentoComVersao({
                identificadorOrigem: `contrato:${ncp}:${seqDoc}`,
                tipoEntidade: "contrato",
                contratoId: contrato.id,
                sequencialDocumento: seqDoc,
                titulo: String(doc.titulo || doc.tipoDocumentoNome || `Contrato ${numero}`),
                tipoDocumentoNome: doc.tipoDocumentoNome || "Contrato",
                urlOriginal: url,
                dataPublicacaoPncp: parseDateSafe(doc.dataPublicacaoPncp),
            });
        }
    }

    return { acao: existing ? "atualizado" : "incluido", contratoId: contrato.id };
}

export async function upsertPcaPncp(
    orgao: { cnpj: string; codigoIbge: string; uf: string; unidadesJson: string },
    item: any
): Promise<{ acao: "incluido" | "atualizado" | "ignorado" }> {
    const cnpjOrgao = (item.orgaoEntidadeCnpj || item.cnpjOrgao || orgao.cnpj).replace(/\D/g, "");
    if (!pertenceAoOrgaoAutorizado(orgao, { cnpjOrgao, codigoUnidade: item.codigoUnidade })) {
        return { acao: "ignorado" };
    }
    const idPcaPncp = String(item.idPcaPncp);
    const anoPca = Number(item.anoPca) || new Date().getFullYear();
    const existing = await prisma.pncpPca.findUnique({ where: { idPcaPncp }, select: { id: true } });

    const pca = existing
        ? await prisma.pncpPca.update({
              where: { id: existing.id },
              data: {
                  anoPca,
                  codigoUnidade: item.codigoUnidade || null,
                  nomeUnidade: item.nomeUnidade || null,
                  dataPublicacaoPncp: parseDateSafe(item.dataPublicacaoPNCP),
                  dataAtualizacaoOrigem: parseDateSafe(item.dataAtualizacaoGlobal || item.dataAtualizacao),
                  ultimaSincronizacao: new Date(),
              },
              select: { id: true },
          })
        : await prisma.pncpPca.create({
              data: {
                  idPcaPncp,
                  anoPca,
                  cnpjOrgao,
                  codigoUnidade: item.codigoUnidade || null,
                  nomeUnidade: item.nomeUnidade || null,
                  dataPublicacaoPncp: parseDateSafe(item.dataPublicacaoPNCP),
                  dataAtualizacaoOrigem: parseDateSafe(item.dataAtualizacaoGlobal || item.dataAtualizacao),
                  linkPncp: `https://pncp.gov.br/app/pca/${cnpjOrgao}/${anoPca}`,
              },
              select: { id: true },
          });

    if (Array.isArray(item.itens)) {
        for (const it of item.itens) {
            const numeroItem = Number(it.numeroItem);
            if (!numeroItem) continue;
            await prisma.pncpPcaItem.upsert({
                where: { pcaId_numeroItem: { pcaId: pca.id, numeroItem } },
                update: {
                    categoriaItemPcaNome: it.categoriaItemPcaNome || null,
                    classificacaoCatalogo: it.classificacaoCatalogoNome || null,
                    codigoClasse: it.codigoClasse || null,
                    descricao: String(it.descricao || ""),
                    unidadeFornecimento: it.unidadeFornecimento || null,
                    quantidadeEstimada: typeof it.quantidadeEstimada === "number" ? it.quantidadeEstimada : null,
                    valorUnitario: typeof it.valorUnitario === "number" ? it.valorUnitario : null,
                    valorTotal: typeof it.valorTotal === "number" ? it.valorTotal : null,
                    valorOrcamentoExercicio: typeof it.valorOrcamentoExercicio === "number" ? it.valorOrcamentoExercicio : null,
                    dataDesejada: parseDateSafe(it.dataDesejada),
                    unidadeRequisitante: it.unidadeRequisitante || null,
                },
                create: {
                    pcaId: pca.id,
                    numeroItem,
                    categoriaItemPcaNome: it.categoriaItemPcaNome || null,
                    classificacaoCatalogo: it.classificacaoCatalogoNome || null,
                    codigoClasse: it.codigoClasse || null,
                    descricao: String(it.descricao || ""),
                    unidadeFornecimento: it.unidadeFornecimento || null,
                    quantidadeEstimada: typeof it.quantidadeEstimada === "number" ? it.quantidadeEstimada : null,
                    valorUnitario: typeof it.valorUnitario === "number" ? it.valorUnitario : null,
                    valorTotal: typeof it.valorTotal === "number" ? it.valorTotal : null,
                    valorOrcamentoExercicio: typeof it.valorOrcamentoExercicio === "number" ? it.valorOrcamentoExercicio : null,
                    dataDesejada: parseDateSafe(it.dataDesejada),
                    unidadeRequisitante: it.unidadeRequisitante || null,
                },
            });
        }
    }
    return { acao: existing ? "atualizado" : "incluido" };
}

const CICLO_INCREMENTAL_COOLDOWN_MS = 15 * 60 * 1000;

export type FilaDocumentosStats = {
    total: number;
    verificadosOk: number;
    pendentes: number;
    comFalha: number;
    previstosNovaTentativa: number;
    esgotados: number;
};

function toIsoDateStr(d?: string | null): string {
    if (!d) return "";
    const clean = d.replace(/\D/g, "");
    if (clean.length === 8) return `${clean.slice(0, 4)}-${clean.slice(4, 6)}-${clean.slice(6, 8)}`;
    return d;
}

function temCursorEmAndamento(
    c: {
        ultimaPaginaConcluida: number;
        modalidadeAtual: number | null;
        ultimoRegistroId?: string | null;
        ultimoItemNumero?: number | null;
    } | null | undefined
): boolean {
    if (!c) return false;
    return (
        c.modalidadeAtual !== null ||
        c.ultimaPaginaConcluida > 0 ||
        Boolean(c.ultimoRegistroId) ||
        (c.ultimoItemNumero !== null && c.ultimoItemNumero !== undefined)
    );
}

export async function obterEstatisticasFilaDocumentos(): Promise<FilaDocumentosStats> {
    const [grouped, previstosNovaTentativa, esgotados] = await Promise.all([
        prisma.pncpDocumento.groupBy({
            by: ["linkStatus"],
            where: { origem: "PNCP" },
            _count: { _all: true },
        }),
        prisma.pncpDocumento.count({
            where: {
                origem: "PNCP",
                linkStatus: { in: ["pendente", "erro"] },
                tentativasDownload: { lt: 5 },
            },
        }),
        prisma.pncpDocumento.count({
            where: {
                origem: "PNCP",
                linkStatus: { in: ["pendente", "erro"] },
                tentativasDownload: { gte: 5 },
            },
        }),
    ]);

    let total = 0;
    let verificadosOk = 0;
    let pendentes = 0;
    let comFalha = 0;
    for (const g of grouped) {
        const count = g._count._all;
        total += count;
        if (g.linkStatus === "ok") verificadosOk += count;
        else if (g.linkStatus === "pendente") pendentes += count;
        else if (g.linkStatus === "erro") comFalha += count;
    }

    return { total, verificadosOk, pendentes, comFalha, previstosNovaTentativa, esgotados };
}

export async function verificarDocumentosPendentes(
    limite = 20,
    reqOpts?: PncpRequestOptions
): Promise<{ verificados: number; erros: number; interrompidoPorPrazo: boolean; fila: FilaDocumentosStats }> {
    const pendentes = await prisma.pncpDocumento.findMany({
        where: {
            origem: "PNCP",
            linkStatus: { in: ["pendente", "erro"] },
            tentativasDownload: { lt: 5 },
        },
        take: limite,
        orderBy: { criadoEm: "desc" },
    });

    if (pendentes.length === 0) {
        const fila = await obterEstatisticasFilaDocumentos();
        return { verificados: 0, erros: 0, interrompidoPorPrazo: false, fila };
    }

    let verificados = 0;
    let erros = 0;
    let interrompido = false;
    for (const doc of pendentes) {
        if (prazoEsgotado(reqOpts, 500)) {
            interrompido = true;
            break;
        }
        const res = await verificarLinkPncp(doc.urlOriginal, reqOpts);
        if (res.abortedByBudget) {
            interrompido = true;
            break;
        }
        verificados++;
        if (!res.ok) erros++;
        await prisma.pncpDocumento.update({
            where: { id: doc.id },
            data: {
                linkStatus: res.ok ? "ok" : "erro",
                linkStatusCode: res.statusCode || null,
                tentativasDownload: doc.tentativasDownload + 1,
                ultimoErro: res.error || null,
                ultimaVerificacao: new Date(),
            },
        });
    }
    const fila = await obterEstatisticasFilaDocumentos();
    const interrompidoPorPrazo = (interrompido || fila.previstosNovaTentativa > 0) && fila.previstosNovaTentativa > 0;
    return { verificados, erros, interrompidoPorPrazo, fila };
}

export async function executarSincronizacaoPncp(options: SyncOptions = {}): Promise<SyncExecucaoResult> {
    const escopo: EscopoSync = options.escopo || "todos";
    const origemDisparo = options.origemDisparo || "manual";
    const startMs = Date.now();
    const maxDurationMs = Math.max(5000, options.maxDurationMs ?? 45000);
    const reserveMs = Math.min(3500, Math.floor(maxDurationMs * 0.15));
    const hardDeadlineMs = startMs + maxDurationMs;
    const workDeadlineMs = hardDeadlineMs - reserveMs;
    const maxPaginasPorEscopo = options.maxPaginasPorEscopo ?? (escopo === "todos" ? 6 : 14);

    const agora = new Date();
    const ativa = await prisma.pncpSyncExecucao.findFirst({
        where: {
            escopo,
            status: "executando",
            leaseExpiraEm: { gt: agora },
        },
    });
    if (ativa) {
        return {
            execucaoId: ativa.id,
            status: "conflito",
            escopo,
            consultados: 0,
            incluidos: 0,
            atualizados: 0,
            erros: 0,
            temMais: false,
            detalhesErros: [{ escopo, etapa: "lease", erro: "Já existe execução ativa em andamento para este escopo." }],
            resumo: { leaseExpiraEm: ativa.leaseExpiraEm },
        };
    }

    const execucao = await prisma.pncpSyncExecucao.create({
        data: {
            escopo,
            origemDisparo,
            status: "executando",
            leaseExpiraEm: new Date(Date.now() + 3 * 60 * 1000),
        },
    });

    const orgaosRaw = await ensureOrgaosAutorizados();
    const orgaos = await Promise.all(
        orgaosRaw.map((o) => sincronizarUnidadesOrgaoPncp(o, { deadlineMs: Math.min(workDeadlineMs, Date.now() + 5000) }))
    );
    const config = await getConfiguracaoPncp();
    const hojeStr = new Date().toISOString().slice(0, 10);
    const detalhesErros: Array<{ escopo: string; etapa: string; erro: string }> = [];
    let consultados = 0;
    let incluidos = 0;
    let atualizados = 0;
    let erros = 0;
    let temMais = false;
    let etapaAtual = "inicializacao";
    const checkpointsLog: Record<string, { inicial: unknown; final: unknown }> = {};
    const resumo: Record<string, any> = {};

    // Reserva tempo dedicado para fila de documentos apenas quando existem documentos pendentes/reprocessáveis
    const verificaDocs = Boolean(options.verificarLinks || escopo === "documentos");
    const filaDocsInicial = verificaDocs ? await obterEstatisticasFilaDocumentos() : null;
    const temDocsPendentesInicial = Boolean(filaDocsInicial && filaDocsInicial.previstosNovaTentativa > 0);
    const docReserveMs =
        escopo !== "documentos" && temDocsPendentesInicial
            ? Math.min(4000, Math.floor((workDeadlineMs - startMs) * 0.18))
            : 0;
    const scopesDeadlineMs = workDeadlineMs - docReserveMs;

    const tempoRestanteWorkMs = (deadline = scopesDeadlineMs) => deadline - Date.now();
    const dentroDoTempo = (minBufferMs = 400, deadline = scopesDeadlineMs) => tempoRestanteWorkMs(deadline) > minBufferMs;
    const snapshotCheckpoint = (
        c: {
            modo: string;
            dataInicioJanela: string;
            dataFimJanela: string;
            ultimaPaginaConcluida: number;
            modalidadeAtual: number | null;
            ultimoRegistroId?: string | null;
            ultimoItemNumero?: number | null;
            concluidoCargaInicial: boolean;
            ultimaAtualizacaoSucesso?: Date | null;
        } | null,
        cicloConcluido?: boolean
    ) =>
        c
            ? {
                  modo: c.modo,
                  janela: `${c.dataInicioJanela}-${c.dataFimJanela}`,
                  pagina: c.ultimaPaginaConcluida,
                  modalidade: c.modalidadeAtual,
                  ultimoRegistroId: c.ultimoRegistroId ?? null,
                  ultimoItemNumero: c.ultimoItemNumero ?? null,
                  cargaInicialConcluida: c.concluidoCargaInicial,
                  cicloIncrementalConcluido:
                      cicloConcluido !== undefined
                          ? cicloConcluido
                          : c.concluidoCargaInicial && !temCursorEmAndamento(c),
                  ultimaAtualizacaoSucesso: c.ultimaAtualizacaoSucesso?.toISOString() ?? null,
              }
            : null;

    const salvarCheckpoint = async (
        sub: string,
        data: {
            modo: "inicial" | "incremental";
            dataInicioJanela: string;
            dataFimJanela: string;
            ultimaPaginaConcluida: number;
            modalidadeAtual: number | null;
            ultimoRegistroId?: string | null;
            ultimoItemNumero?: number | null;
            concluidoCargaInicial?: boolean;
            ultimaAtualizacaoSucesso?: Date;
        }
    ) => {
        const ultimoRegistroId = data.ultimoRegistroId !== undefined ? data.ultimoRegistroId : null;
        const ultimoItemNumero = data.ultimoItemNumero !== undefined ? data.ultimoItemNumero : null;
        return prisma.pncpSyncCheckpoint.upsert({
            where: { escopo: sub },
            update: {
                modo: data.modo,
                dataInicioJanela: data.dataInicioJanela,
                dataFimJanela: data.dataFimJanela,
                ultimaPaginaConcluida: data.ultimaPaginaConcluida,
                modalidadeAtual: data.modalidadeAtual,
                ultimoRegistroId,
                ultimoItemNumero,
                ...(data.concluidoCargaInicial !== undefined ? { concluidoCargaInicial: data.concluidoCargaInicial } : {}),
                ...(data.ultimaAtualizacaoSucesso ? { ultimaAtualizacaoSucesso: data.ultimaAtualizacaoSucesso } : {}),
            },
            create: {
                escopo: sub,
                modo: data.modo,
                dataInicioJanela: data.dataInicioJanela,
                dataFimJanela: data.dataFimJanela,
                ultimaPaginaConcluida: data.ultimaPaginaConcluida,
                modalidadeAtual: data.modalidadeAtual,
                ultimoRegistroId,
                ultimoItemNumero,
                concluidoCargaInicial: Boolean(data.concluidoCargaInicial),
                ultimaAtualizacaoSucesso: data.ultimaAtualizacaoSucesso ?? null,
            },
        });
    };

    const resolvePageResume = <T,>(
        list: T[],
        getId: (item: T) => string,
        isSamePage: boolean,
        ultimoRegistroId?: string | null,
        ultimoItemNumero?: number | null
    ): { startIdx: number; resumeItemNumeroForStartIdx: number | null } => {
        if (!isSamePage || !ultimoRegistroId) {
            return { startIdx: 0, resumeItemNumeroForStartIdx: null };
        }
        const resumeIdx = list.findIndex((x) => getId(x) === ultimoRegistroId);
        if (resumeIdx < 0) {
            return { startIdx: 0, resumeItemNumeroForStartIdx: null };
        }
        if (ultimoItemNumero !== null && ultimoItemNumero !== undefined) {
            return { startIdx: resumeIdx, resumeItemNumeroForStartIdx: ultimoItemNumero };
        }
        return { startIdx: resumeIdx + 1, resumeItemNumeroForStartIdx: null };
    };

    try {
        const baseSubEscopos: Array<"contratacoes" | "atas" | "contratos" | "pca"> =
            escopo === "todos"
                ? ["contratacoes", "atas", "contratos", "pca"]
                : escopo === "documentos"
                ? []
                : [escopo];

        const modoForcado = Boolean(options.dataInicioOverride && options.dataFimOverride);
        const cpsList =
            baseSubEscopos.length > 0
                ? await prisma.pncpSyncCheckpoint.findMany({ where: { escopo: { in: baseSubEscopos } } })
                : [];
        const cpMap = new Map(cpsList.map((c) => [c.escopo, c]));

        const isFreshInCycle = (sub: string) => {
            if (modoForcado) return false;
            const c = cpMap.get(sub);
            if (!c || !c.concluidoCargaInicial || temCursorEmAndamento(c) || !c.ultimaAtualizacaoSucesso) return false;
            return Date.now() - c.ultimaAtualizacaoSucesso.getTime() < CICLO_INCREMENTAL_COOLDOWN_MS;
        };

        // Quando há escopos com pendência neste ciclo (ou em carga inicial), pula os já concluídos recentemente no mesmo ciclo
        const subEscoposComPendencia = baseSubEscopos.filter((s) => !isFreshInCycle(s));
        const pularConcluidosNoCiclo =
            escopo === "todos" && !modoForcado && subEscoposComPendencia.length > 0 && subEscoposComPendencia.length < baseSubEscopos.length;

        const subEscoposAtivos = pularConcluidosNoCiclo ? [...subEscoposComPendencia] : [...baseSubEscopos];
        for (const sub of baseSubEscopos) {
            if (pularConcluidosNoCiclo && !subEscoposAtivos.includes(sub)) {
                const ckSkip = cpMap.get(sub) ?? null;
                const snap = snapshotCheckpoint(ckSkip, true);
                resumo[sub] = {
                    modo: "incremental",
                    statusCiclo: "ja_concluido_no_ciclo",
                    janelas: 0,
                    consultados: 0,
                    incluidos: 0,
                    atualizados: 0,
                    janelasProcessadas: [],
                };
                checkpointsLog[sub] = { inicial: snap, final: snap };
            }
        }

        // Prioriza escopos com cursor em andamento, depois escopos rápidos (1 endpoint) e por fim contratações (8 modalidades)
        const ordemBase: Record<string, number> = { atas: 1, contratos: 2, pca: 3, contratacoes: 4 };
        subEscoposAtivos.sort((a, b) => {
            const aMid = temCursorEmAndamento(cpMap.get(a)) ? 0 : 1;
            const bMid = temCursorEmAndamento(cpMap.get(b)) ? 0 : 1;
            if (aMid !== bMid) return aMid - bMid;
            const aDone = cpMap.get(a)?.concluidoCargaInicial ? 0 : 1;
            const bDone = cpMap.get(b)?.concluidoCargaInicial ? 0 : 1;
            if (aDone !== bDone) return aDone - bDone;
            return (ordemBase[a] ?? 9) - (ordemBase[b] ?? 9);
        });

        const trabalhoRestante: Array<Record<string, unknown>> = [];

        for (let sIdx = 0; sIdx < subEscoposAtivos.length; sIdx++) {
            const sub = subEscoposAtivos[sIdx];
            if (!dentroDoTempo(600)) {
                temMais = true;
                for (let rem = sIdx; rem < subEscoposAtivos.length; rem++) {
                    const remSub = subEscoposAtivos[rem];
                    const remCk = await prisma.pncpSyncCheckpoint.findUnique({ where: { escopo: remSub } });
                    const snap = snapshotCheckpoint(remCk, false);
                    checkpointsLog[remSub] = { inicial: snap, final: snap };
                    trabalhoRestante.push({
                        escopo: remSub,
                        etapaPendente: `${remSub}:aguardando_proximo_lote`,
                        motivo: "orcamento_esgotado",
                        ...(snap || {}),
                    });
                }
                break;
            }

            // Cada escopo ativo recebe o restante de scopesDeadlineMs para suportar respostas lentas (24-28s) do PNCP
            const scopeDeadlineMs = scopesDeadlineMs;
            const scopeReqOpts: PncpRequestOptions = { deadlineMs: scopeDeadlineMs };

            let ck = await prisma.pncpSyncCheckpoint.findUnique({ where: { escopo: sub } });
            const emAndamentoInicial = temCursorEmAndamento(ck);
            const checkpointInicial = snapshotCheckpoint(ck, Boolean(ck?.concluidoCargaInicial && !emAndamentoInicial));
            const modoSub: "inicial" | "incremental" = !modoForcado && ck?.concluidoCargaInicial ? "incremental" : "inicial";
            const cargaInicialFlag = Boolean(ck?.concluidoCargaInicial);

            let inicioStr = options.dataInicioOverride || config.dataInicial;
            const fimStr = options.dataFimOverride || (modoSub === "incremental" && emAndamentoInicial && ck?.dataFimJanela ? toIsoDateStr(ck.dataFimJanela) : hojeStr);
            if (modoSub === "incremental" && !modoForcado && ck) {
                if (emAndamentoInicial && ck.dataInicioJanela) {
                    inicioStr = toIsoDateStr(ck.dataInicioJanela);
                } else if (ck.ultimaAtualizacaoSucesso) {
                    const overlap = new Date(ck.ultimaAtualizacaoSucesso);
                    overlap.setUTCDate(overlap.getUTCDate() - config.sobreposicaoDias);
                    inicioStr = overlap.toISOString().slice(0, 10);
                }
            }

            const windows = buildWindows(inicioStr, fimStr, 180);
            resumo[sub] = {
                modo: modoSub,
                janelas: windows.length,
                consultados: 0,
                incluidos: 0,
                atualizados: 0,
                janelasProcessadas: [] as string[],
            };

            let paginasExecutadas = 0;
            let subInterrompido = false;
            let etapaInterrupcao: string | null = null;
            let motivoInterrupcao: "orcamento_esgotado" | "erro_consulta" | "limite_paginas" | null = null;
            let errosSub = 0;

            const marcarInterrupcao = (motivo: "orcamento_esgotado" | "erro_consulta" | "limite_paginas", etapa?: string) => {
                subInterrompido = true;
                temMais = true;
                etapaInterrupcao = etapa || etapaAtual;
                if (!motivoInterrupcao || motivo === "erro_consulta") {
                    motivoInterrupcao = motivo;
                }
            };

            for (let wIdx = 0; wIdx < windows.length; wIdx++) {
                const win = windows[wIdx];
                if (!dentroDoTempo(400, scopeDeadlineMs) || paginasExecutadas >= maxPaginasPorEscopo) {
                    marcarInterrupcao(
                        paginasExecutadas >= maxPaginasPorEscopo ? "limite_paginas" : "orcamento_esgotado",
                        `${sub}:${win.inicio}-${win.fim}`
                    );
                    break;
                }

                // Pula janelas já concluídas dentro de um ciclo em andamento (inicial ou incremental)
                if (!modoForcado && ck && (!ck.concluidoCargaInicial || temCursorEmAndamento(ck)) && ck.dataInicioJanela > win.inicio) {
                    continue;
                }

                resumo[sub].janelasProcessadas.push(`${win.inicio}-${win.fim}`);

                for (const orgao of orgaos) {
                    if (sub === "contratacoes") {
                        let modStartIdx = 0;
                        if (!modoForcado && ck && ck.dataInicioJanela === win.inicio && ck.modalidadeAtual !== null) {
                            const idx = MODALIDADES_PADRAO.indexOf(ck.modalidadeAtual);
                            if (idx >= 0) modStartIdx = idx;
                        }

                        for (let mIdx = modStartIdx; mIdx < MODALIDADES_PADRAO.length; mIdx++) {
                            const modId = MODALIDADES_PADRAO[mIdx];
                            if (!dentroDoTempo(400, scopeDeadlineMs) || paginasExecutadas >= maxPaginasPorEscopo) {
                                marcarInterrupcao(
                                    paginasExecutadas >= maxPaginasPorEscopo ? "limite_paginas" : "orcamento_esgotado",
                                    `${sub}:${win.inicio}-${win.fim}:mod=${modId}`
                                );
                                break;
                            }

                            let pagina =
                                !modoForcado &&
                                ck &&
                                ck.dataInicioJanela === win.inicio &&
                                ck.modalidadeAtual === modId
                                    ? ck.ultimaPaginaConcluida + 1
                                    : 1;

                            let modConcluida = false;
                            while (dentroDoTempo(400, scopeDeadlineMs) && paginasExecutadas < maxPaginasPorEscopo) {
                                etapaAtual = `${sub}:${win.inicio}-${win.fim}:mod=${modId}:pag=${pagina}`;
                                const modoConsulta = modoSub === "incremental" ? "atualizacao" : "publicacao";
                                const res = await fetchContratacoesPorJanela(
                                    {
                                        modo: modoConsulta,
                                        dataInicial: win.inicio,
                                        dataFinal: win.fim,
                                        codigoModalidadeContratacao: modId,
                                        cnpj: orgao.cnpj,
                                        pagina,
                                        tamanhoPagina: 20,
                                    },
                                    scopeReqOpts
                                );
                                paginasExecutadas++;
                                if (res.abortedByBudget) {
                                    // Grava modalidade/página atual para retomar daqui no próximo lote sem voltar a mod=6
                                    if (!modoForcado) {
                                        ck = await salvarCheckpoint(sub, {
                                            modo: modoSub,
                                            dataInicioJanela: win.inicio,
                                            dataFimJanela: win.fim,
                                            ultimaPaginaConcluida: Math.max(0, pagina - 1),
                                            modalidadeAtual: modId,
                                            ultimoRegistroId:
                                                ck && ck.dataInicioJanela === win.inicio && ck.modalidadeAtual === modId && ck.ultimaPaginaConcluida + 1 === pagina
                                                    ? ck.ultimoRegistroId
                                                    : null,
                                            ultimoItemNumero:
                                                ck && ck.dataInicioJanela === win.inicio && ck.modalidadeAtual === modId && ck.ultimaPaginaConcluida + 1 === pagina
                                                    ? ck.ultimoItemNumero
                                                    : null,
                                            concluidoCargaInicial: cargaInicialFlag,
                                        });
                                    }
                                    marcarInterrupcao("orcamento_esgotado", etapaAtual);
                                    break;
                                }
                                if (res.error) {
                                    erros++;
                                    errosSub++;
                                    detalhesErros.push({ escopo: sub, etapa: `${win.inicio}-${win.fim},mod=${modId},pag=${pagina}`, erro: res.error });
                                    if (!modoForcado) {
                                        ck = await salvarCheckpoint(sub, {
                                            modo: modoSub,
                                            dataInicioJanela: win.inicio,
                                            dataFimJanela: win.fim,
                                            ultimaPaginaConcluida: Math.max(0, pagina - 1),
                                            modalidadeAtual: modId,
                                            ultimoRegistroId: null,
                                            ultimoItemNumero: null,
                                            concluidoCargaInicial: cargaInicialFlag,
                                        });
                                    }
                                    marcarInterrupcao("erro_consulta", etapaAtual);
                                    break;
                                }
                                const list = res.data?.data || [];
                                const isResumingPage =
                                    !modoForcado &&
                                    Boolean(
                                        ck &&
                                            ck.dataInicioJanela === win.inicio &&
                                            ck.modalidadeAtual === modId &&
                                            ck.ultimaPaginaConcluida + 1 === pagina
                                    );
                                const { startIdx, resumeItemNumeroForStartIdx } = resolvePageResume(
                                    list,
                                    (x) => String(x.numeroControlePNCP),
                                    isResumingPage,
                                    ck?.ultimoRegistroId,
                                    ck?.ultimoItemNumero
                                );

                                let interrompidoMidPage = false;
                                for (let idx = startIdx; idx < list.length; idx++) {
                                    const item = list[idx];
                                    const itemId = String(item.numeroControlePNCP);
                                    if (!dentroDoTempo(400, scopeDeadlineMs)) {
                                        interrompidoMidPage = true;
                                        marcarInterrupcao("orcamento_esgotado", `${etapaAtual}:item=${itemId}`);
                                        break;
                                    }
                                    consultados++;
                                    resumo[sub].consultados++;
                                    const r = await upsertContratacaoPncp(orgao, item);
                                    if (r.acao === "incluido") { incluidos++; resumo[sub].incluidos++; }
                                    if (r.acao === "atualizado") { atualizados++; resumo[sub].atualizados++; }
                                    if (r.licitacaoId && item.anoCompra && item.sequencialCompra) {
                                        const dep = await sincronizarDependentesContratacao(
                                            r.licitacaoId,
                                            orgao.cnpj,
                                            Number(item.anoCompra),
                                            Number(item.sequencialCompra),
                                            itemId,
                                            Boolean(item.existeResultado),
                                            scopeReqOpts,
                                            {
                                                resumeAfterItemNumero: idx === startIdx ? resumeItemNumeroForStartIdx : null,
                                                onItemCompleted: async (numeroItem) => {
                                                    if (!modoForcado) {
                                                        ck = await salvarCheckpoint(sub, {
                                                            modo: modoSub,
                                                            dataInicioJanela: win.inicio,
                                                            dataFimJanela: win.fim,
                                                            ultimaPaginaConcluida: pagina - 1,
                                                            modalidadeAtual: modId,
                                                            ultimoRegistroId: itemId,
                                                            ultimoItemNumero: numeroItem,
                                                            concluidoCargaInicial: cargaInicialFlag,
                                                        });
                                                    }
                                                },
                                            }
                                        );
                                        if (dep.interrompidoPorPrazo) {
                                            interrompidoMidPage = true;
                                            marcarInterrupcao("orcamento_esgotado", `${etapaAtual}:item=${itemId}`);
                                            break;
                                        }
                                    }
                                    if (!modoForcado) {
                                        ck = await salvarCheckpoint(sub, {
                                            modo: modoSub,
                                            dataInicioJanela: win.inicio,
                                            dataFimJanela: win.fim,
                                            ultimaPaginaConcluida: pagina - 1,
                                            modalidadeAtual: modId,
                                            ultimoRegistroId: itemId,
                                            ultimoItemNumero: null,
                                            concluidoCargaInicial: cargaInicialFlag,
                                        });
                                    }
                                }
                                if (interrompidoMidPage) break;

                                const totalPaginas = res.data?.totalPaginas ?? 1;
                                const ultimaPaginaDaMod = list.length === 0 || pagina >= totalPaginas;
                                if (ultimaPaginaDaMod) {
                                    modConcluida = true;
                                    const proxMod = mIdx + 1 < MODALIDADES_PADRAO.length ? MODALIDADES_PADRAO[mIdx + 1] : null;
                                    const proxWin = proxMod === null && wIdx + 1 < windows.length ? windows[wIdx + 1] : win;
                                    if (!modoForcado) {
                                        ck = await salvarCheckpoint(sub, {
                                            modo: modoSub,
                                            dataInicioJanela: proxWin.inicio,
                                            dataFimJanela: proxWin.fim,
                                            ultimaPaginaConcluida: 0,
                                            modalidadeAtual: proxMod,
                                            ultimoRegistroId: null,
                                            ultimoItemNumero: null,
                                            concluidoCargaInicial: cargaInicialFlag,
                                        });
                                    }
                                    break;
                                } else {
                                    if (!modoForcado) {
                                        ck = await salvarCheckpoint(sub, {
                                            modo: modoSub,
                                            dataInicioJanela: win.inicio,
                                            dataFimJanela: win.fim,
                                            ultimaPaginaConcluida: pagina,
                                            modalidadeAtual: modId,
                                            ultimoRegistroId: null,
                                            ultimoItemNumero: null,
                                            concluidoCargaInicial: cargaInicialFlag,
                                        });
                                    }
                                    pagina++;
                                }
                            }

                            if (!modConcluida && !subInterrompido) {
                                if (!modoForcado) {
                                    ck = await salvarCheckpoint(sub, {
                                        modo: modoSub,
                                        dataInicioJanela: win.inicio,
                                        dataFimJanela: win.fim,
                                        ultimaPaginaConcluida: Math.max(0, pagina - 1),
                                        modalidadeAtual: modId,
                                        ultimoRegistroId:
                                            ck && ck.dataInicioJanela === win.inicio && ck.modalidadeAtual === modId && ck.ultimaPaginaConcluida + 1 === pagina
                                                ? ck.ultimoRegistroId
                                                : null,
                                        ultimoItemNumero:
                                            ck && ck.dataInicioJanela === win.inicio && ck.modalidadeAtual === modId && ck.ultimaPaginaConcluida + 1 === pagina
                                                ? ck.ultimoItemNumero
                                                : null,
                                        concluidoCargaInicial: cargaInicialFlag,
                                    });
                                }
                                marcarInterrupcao(
                                    paginasExecutadas >= maxPaginasPorEscopo ? "limite_paginas" : "orcamento_esgotado",
                                    `${sub}:${win.inicio}-${win.fim}:mod=${modId}:pag=${pagina}`
                                );
                            }
                            if (subInterrompido) break;
                        }
                    } else if (sub === "atas") {
                        let pagina =
                            !modoForcado && ck && ck.dataInicioJanela === win.inicio
                                ? ck.ultimaPaginaConcluida + 1
                                : 1;
                        let janelaConcluida = false;
                        while (dentroDoTempo(400, scopeDeadlineMs) && paginasExecutadas < maxPaginasPorEscopo) {
                            etapaAtual = `${sub}:${win.inicio}-${win.fim}:pag=${pagina}`;
                            const res = await fetchAtasPorJanela(
                                {
                                    modo: modoSub === "incremental" ? "atualizacao" : "atas",
                                    dataInicial: win.inicio,
                                    dataFinal: win.fim,
                                    cnpj: orgao.cnpj,
                                    pagina,
                                    tamanhoPagina: 20,
                                },
                                scopeReqOpts
                            );
                            paginasExecutadas++;
                            if (res.abortedByBudget) {
                                if (!modoForcado) {
                                    ck = await salvarCheckpoint(sub, {
                                        modo: modoSub,
                                        dataInicioJanela: win.inicio,
                                        dataFimJanela: win.fim,
                                        ultimaPaginaConcluida: Math.max(0, pagina - 1),
                                        modalidadeAtual: null,
                                        ultimoRegistroId: ck && ck.dataInicioJanela === win.inicio && ck.ultimaPaginaConcluida + 1 === pagina ? ck.ultimoRegistroId : null,
                                        ultimoItemNumero: null,
                                        concluidoCargaInicial: cargaInicialFlag,
                                    });
                                }
                                marcarInterrupcao("orcamento_esgotado", etapaAtual);
                                break;
                            }
                            if (res.error) {
                                erros++;
                                errosSub++;
                                detalhesErros.push({ escopo: sub, etapa: `${win.inicio}-${win.fim},pag=${pagina}`, erro: res.error });
                                marcarInterrupcao("erro_consulta", etapaAtual);
                                break;
                            }
                            const list = res.data?.data || [];
                            const isResumingPage =
                                !modoForcado &&
                                Boolean(ck && ck.dataInicioJanela === win.inicio && ck.ultimaPaginaConcluida + 1 === pagina);
                            const { startIdx } = resolvePageResume(
                                list,
                                (x) => String(x.numeroControlePNCPAta),
                                isResumingPage,
                                ck?.ultimoRegistroId
                            );
                            let interrompidoMidPage = false;
                            for (let idx = startIdx; idx < list.length; idx++) {
                                const item = list[idx];
                                const itemId = String(item.numeroControlePNCPAta);
                                if (!dentroDoTempo(400, scopeDeadlineMs)) {
                                    interrompidoMidPage = true;
                                    marcarInterrupcao("orcamento_esgotado", `${etapaAtual}:item=${itemId}`);
                                    break;
                                }
                                consultados++;
                                resumo[sub].consultados++;
                                const r = await upsertAtaPncp(orgao, item, scopeReqOpts);
                                if (r.acao === "incluido") { incluidos++; resumo[sub].incluidos++; }
                                if (r.acao === "atualizado") { atualizados++; resumo[sub].atualizados++; }
                                if (r.interrompidoPorPrazo) {
                                    interrompidoMidPage = true;
                                    marcarInterrupcao("orcamento_esgotado", `${etapaAtual}:item=${itemId}`);
                                    break;
                                }
                                if (!modoForcado) {
                                    ck = await salvarCheckpoint(sub, {
                                        modo: modoSub,
                                        dataInicioJanela: win.inicio,
                                        dataFimJanela: win.fim,
                                        ultimaPaginaConcluida: pagina - 1,
                                        modalidadeAtual: null,
                                        ultimoRegistroId: itemId,
                                        ultimoItemNumero: null,
                                        concluidoCargaInicial: cargaInicialFlag,
                                    });
                                }
                            }
                            if (interrompidoMidPage) break;

                            const totalPaginas = res.data?.totalPaginas ?? 1;
                            const fimJanela = list.length === 0 || pagina >= totalPaginas;
                            if (fimJanela) {
                                janelaConcluida = true;
                                const proxWin = wIdx + 1 < windows.length ? windows[wIdx + 1] : win;
                                if (!modoForcado) {
                                    ck = await salvarCheckpoint(sub, {
                                        modo: modoSub,
                                        dataInicioJanela: proxWin.inicio,
                                        dataFimJanela: proxWin.fim,
                                        ultimaPaginaConcluida: 0,
                                        modalidadeAtual: null,
                                        ultimoRegistroId: null,
                                        ultimoItemNumero: null,
                                        concluidoCargaInicial: cargaInicialFlag,
                                    });
                                }
                                break;
                            }
                            if (!modoForcado) {
                                ck = await salvarCheckpoint(sub, {
                                    modo: modoSub,
                                    dataInicioJanela: win.inicio,
                                    dataFimJanela: win.fim,
                                    ultimaPaginaConcluida: pagina,
                                    modalidadeAtual: null,
                                    ultimoRegistroId: null,
                                    ultimoItemNumero: null,
                                    concluidoCargaInicial: cargaInicialFlag,
                                });
                            }
                            pagina++;
                        }
                        if (!janelaConcluida && !subInterrompido) {
                            marcarInterrupcao(
                                paginasExecutadas >= maxPaginasPorEscopo ? "limite_paginas" : "orcamento_esgotado",
                                `${sub}:${win.inicio}-${win.fim}:pag=${pagina}`
                            );
                        }
                    } else if (sub === "contratos") {
                        let pagina =
                            !modoForcado && ck && ck.dataInicioJanela === win.inicio
                                ? ck.ultimaPaginaConcluida + 1
                                : 1;
                        let janelaConcluida = false;
                        while (dentroDoTempo(400, scopeDeadlineMs) && paginasExecutadas < maxPaginasPorEscopo) {
                            etapaAtual = `${sub}:${win.inicio}-${win.fim}:pag=${pagina}`;
                            const res = await fetchContratosPorJanela(
                                {
                                    modo: modoSub === "incremental" ? "atualizacao" : "contratos",
                                    dataInicial: win.inicio,
                                    dataFinal: win.fim,
                                    cnpjOrgao: orgao.cnpj,
                                    pagina,
                                    tamanhoPagina: 20,
                                },
                                scopeReqOpts
                            );
                            paginasExecutadas++;
                            if (res.abortedByBudget) {
                                if (!modoForcado) {
                                    ck = await salvarCheckpoint(sub, {
                                        modo: modoSub,
                                        dataInicioJanela: win.inicio,
                                        dataFimJanela: win.fim,
                                        ultimaPaginaConcluida: Math.max(0, pagina - 1),
                                        modalidadeAtual: null,
                                        ultimoRegistroId: ck && ck.dataInicioJanela === win.inicio && ck.ultimaPaginaConcluida + 1 === pagina ? ck.ultimoRegistroId : null,
                                        ultimoItemNumero: null,
                                        concluidoCargaInicial: cargaInicialFlag,
                                    });
                                }
                                marcarInterrupcao("orcamento_esgotado", etapaAtual);
                                break;
                            }
                            if (res.error) {
                                erros++;
                                errosSub++;
                                detalhesErros.push({ escopo: sub, etapa: `${win.inicio}-${win.fim},pag=${pagina}`, erro: res.error });
                                marcarInterrupcao("erro_consulta", etapaAtual);
                                break;
                            }
                            const list = res.data?.data || [];
                            const isResumingPage =
                                !modoForcado &&
                                Boolean(ck && ck.dataInicioJanela === win.inicio && ck.ultimaPaginaConcluida + 1 === pagina);
                            const { startIdx } = resolvePageResume(
                                list,
                                (x) => String(x.numeroControlePNCP),
                                isResumingPage,
                                ck?.ultimoRegistroId
                            );
                            let interrompidoMidPage = false;
                            for (let idx = startIdx; idx < list.length; idx++) {
                                const item = list[idx];
                                const itemId = String(item.numeroControlePNCP);
                                if (!dentroDoTempo(400, scopeDeadlineMs)) {
                                    interrompidoMidPage = true;
                                    marcarInterrupcao("orcamento_esgotado", `${etapaAtual}:item=${itemId}`);
                                    break;
                                }
                                consultados++;
                                resumo[sub].consultados++;
                                const r = await upsertContratoPncp(orgao, item, scopeReqOpts);
                                if (r.acao === "incluido") { incluidos++; resumo[sub].incluidos++; }
                                if (r.acao === "atualizado") { atualizados++; resumo[sub].atualizados++; }
                                if (r.interrompidoPorPrazo) {
                                    interrompidoMidPage = true;
                                    marcarInterrupcao("orcamento_esgotado", `${etapaAtual}:item=${itemId}`);
                                    break;
                                }
                                if (!modoForcado) {
                                    ck = await salvarCheckpoint(sub, {
                                        modo: modoSub,
                                        dataInicioJanela: win.inicio,
                                        dataFimJanela: win.fim,
                                        ultimaPaginaConcluida: pagina - 1,
                                        modalidadeAtual: null,
                                        ultimoRegistroId: itemId,
                                        ultimoItemNumero: null,
                                        concluidoCargaInicial: cargaInicialFlag,
                                    });
                                }
                            }
                            if (interrompidoMidPage) break;

                            const totalPaginas = res.data?.totalPaginas ?? 1;
                            const fimJanela = list.length === 0 || pagina >= totalPaginas;
                            if (fimJanela) {
                                janelaConcluida = true;
                                const proxWin = wIdx + 1 < windows.length ? windows[wIdx + 1] : win;
                                if (!modoForcado) {
                                    ck = await salvarCheckpoint(sub, {
                                        modo: modoSub,
                                        dataInicioJanela: proxWin.inicio,
                                        dataFimJanela: proxWin.fim,
                                        ultimaPaginaConcluida: 0,
                                        modalidadeAtual: null,
                                        ultimoRegistroId: null,
                                        ultimoItemNumero: null,
                                        concluidoCargaInicial: cargaInicialFlag,
                                    });
                                }
                                break;
                            }
                            if (!modoForcado) {
                                ck = await salvarCheckpoint(sub, {
                                    modo: modoSub,
                                    dataInicioJanela: win.inicio,
                                    dataFimJanela: win.fim,
                                    ultimaPaginaConcluida: pagina,
                                    modalidadeAtual: null,
                                    ultimoRegistroId: null,
                                    ultimoItemNumero: null,
                                    concluidoCargaInicial: cargaInicialFlag,
                                });
                            }
                            pagina++;
                        }
                        if (!janelaConcluida && !subInterrompido) {
                            marcarInterrupcao(
                                paginasExecutadas >= maxPaginasPorEscopo ? "limite_paginas" : "orcamento_esgotado",
                                `${sub}:${win.inicio}-${win.fim}:pag=${pagina}`
                            );
                        }
                    } else if (sub === "pca") {
                        let pagina =
                            !modoForcado && ck && ck.dataInicioJanela === win.inicio
                                ? ck.ultimaPaginaConcluida + 1
                                : 1;
                        let janelaConcluida = false;
                        while (dentroDoTempo(400, scopeDeadlineMs) && paginasExecutadas < maxPaginasPorEscopo) {
                            etapaAtual = `${sub}:${win.inicio}-${win.fim}:pag=${pagina}`;
                            const res = await fetchPcaPorJanela(
                                {
                                    dataInicio: win.inicio,
                                    dataFim: win.fim,
                                    cnpj: orgao.cnpj,
                                    pagina,
                                    tamanhoPagina: 20,
                                },
                                scopeReqOpts
                            );
                            paginasExecutadas++;
                            if (res.abortedByBudget) {
                                if (!modoForcado) {
                                    ck = await salvarCheckpoint(sub, {
                                        modo: modoSub,
                                        dataInicioJanela: win.inicio,
                                        dataFimJanela: win.fim,
                                        ultimaPaginaConcluida: Math.max(0, pagina - 1),
                                        modalidadeAtual: null,
                                        ultimoRegistroId: ck && ck.dataInicioJanela === win.inicio && ck.ultimaPaginaConcluida + 1 === pagina ? ck.ultimoRegistroId : null,
                                        ultimoItemNumero: null,
                                        concluidoCargaInicial: cargaInicialFlag,
                                    });
                                }
                                marcarInterrupcao("orcamento_esgotado", etapaAtual);
                                break;
                            }
                            if (res.error) {
                                erros++;
                                errosSub++;
                                detalhesErros.push({ escopo: sub, etapa: `${win.inicio}-${win.fim},pag=${pagina}`, erro: res.error });
                                marcarInterrupcao("erro_consulta", etapaAtual);
                                break;
                            }
                            const list = res.data?.data || [];
                            const isResumingPage =
                                !modoForcado &&
                                Boolean(ck && ck.dataInicioJanela === win.inicio && ck.ultimaPaginaConcluida + 1 === pagina);
                            const getPcaId = (x: any) =>
                                String(x.idPncp || x.numeroControlePNCP || `${orgao.cnpj}-${x.anoPca}-${x.codigoUnidade || ""}`);
                            const { startIdx } = resolvePageResume(
                                list,
                                getPcaId,
                                isResumingPage,
                                ck?.ultimoRegistroId
                            );
                            let interrompidoMidPage = false;
                            for (let idx = startIdx; idx < list.length; idx++) {
                                const item = list[idx];
                                const itemId = getPcaId(item);
                                if (!dentroDoTempo(400, scopeDeadlineMs)) {
                                    interrompidoMidPage = true;
                                    marcarInterrupcao("orcamento_esgotado", `${etapaAtual}:item=${itemId}`);
                                    break;
                                }
                                consultados++;
                                resumo[sub].consultados++;
                                const r = await upsertPcaPncp(orgao, item);
                                if (r.acao === "incluido") { incluidos++; resumo[sub].incluidos++; }
                                if (r.acao === "atualizado") { atualizados++; resumo[sub].atualizados++; }
                                if (!modoForcado) {
                                    ck = await salvarCheckpoint(sub, {
                                        modo: modoSub,
                                        dataInicioJanela: win.inicio,
                                        dataFimJanela: win.fim,
                                        ultimaPaginaConcluida: pagina - 1,
                                        modalidadeAtual: null,
                                        ultimoRegistroId: itemId,
                                        ultimoItemNumero: null,
                                        concluidoCargaInicial: cargaInicialFlag,
                                    });
                                }
                            }
                            if (interrompidoMidPage) break;

                            const totalPaginas = res.data?.totalPaginas ?? 1;
                            const fimJanela = list.length === 0 || pagina >= totalPaginas;
                            if (fimJanela) {
                                janelaConcluida = true;
                                const proxWin = wIdx + 1 < windows.length ? windows[wIdx + 1] : win;
                                if (!modoForcado) {
                                    ck = await salvarCheckpoint(sub, {
                                        modo: modoSub,
                                        dataInicioJanela: proxWin.inicio,
                                        dataFimJanela: proxWin.fim,
                                        ultimaPaginaConcluida: 0,
                                        modalidadeAtual: null,
                                        ultimoRegistroId: null,
                                        ultimoItemNumero: null,
                                        concluidoCargaInicial: cargaInicialFlag,
                                    });
                                }
                                break;
                            }
                            if (!modoForcado) {
                                ck = await salvarCheckpoint(sub, {
                                    modo: modoSub,
                                    dataInicioJanela: win.inicio,
                                    dataFimJanela: win.fim,
                                    ultimaPaginaConcluida: pagina,
                                    modalidadeAtual: null,
                                    ultimoRegistroId: null,
                                    ultimoItemNumero: null,
                                    concluidoCargaInicial: cargaInicialFlag,
                                });
                            }
                            pagina++;
                        }
                        if (!janelaConcluida && !subInterrompido) {
                            marcarInterrupcao(
                                paginasExecutadas >= maxPaginasPorEscopo ? "limite_paginas" : "orcamento_esgotado",
                                `${sub}:${win.inicio}-${win.fim}:pag=${pagina}`
                            );
                        }
                    }
                    if (subInterrompido) break;
                }
                if (subInterrompido) break;
            }

            const cicloConcluidoNesteLote = !subInterrompido && errosSub === 0 && windows.length > 0 && !modoForcado;
            if (cicloConcluidoNesteLote) {
                const ultimaWin = windows[windows.length - 1];
                ck = await salvarCheckpoint(sub, {
                    modo: "incremental",
                    dataInicioJanela: ultimaWin.inicio,
                    dataFimJanela: ultimaWin.fim,
                    ultimaPaginaConcluida: 0,
                    modalidadeAtual: null,
                    ultimoRegistroId: null,
                    ultimoItemNumero: null,
                    concluidoCargaInicial: true,
                    ultimaAtualizacaoSucesso: new Date(),
                });
            }

            if (subInterrompido || errosSub > 0 || (!modoForcado && !ck?.concluidoCargaInicial)) {
                trabalhoRestante.push({
                    escopo: sub,
                    etapaPendente: etapaInterrupcao || `${sub}:carga_pendente`,
                    motivo: motivoInterrupcao || (errosSub > 0 ? "erro_consulta" : "orcamento_esgotado"),
                    ...(snapshotCheckpoint(ck ?? null, false) || {}),
                });
            }

            checkpointsLog[sub] = {
                inicial: checkpointInicial,
                final: snapshotCheckpoint(ck ?? null, cicloConcluidoNesteLote),
            };
        }

        if (verificaDocs) {
            const filaAtual = filaDocsInicial ?? (await obterEstatisticasFilaDocumentos());
            if (filaAtual.previstosNovaTentativa === 0 && escopo !== "documentos") {
                resumo.documentos = {
                    verificados: 0,
                    erros: 0,
                    interrompidoPorPrazo: false,
                    fila: filaAtual,
                };
            } else if (dentroDoTempo(600, workDeadlineMs)) {
                etapaAtual = "documentos:verificar";
                const docRes = await verificarDocumentosPendentes(20, { deadlineMs: workDeadlineMs });
                resumo.documentos = docRes;
                if (docRes.interrompidoPorPrazo) {
                    temMais = true;
                    trabalhoRestante.push({
                        escopo: "documentos",
                        etapaPendente: "documentos:verificar",
                        motivo: "fila_documentos_pendente",
                        previstosNovaTentativa: docRes.fila.previstosNovaTentativa,
                    });
                }
            } else {
                const filaFim = await obterEstatisticasFilaDocumentos();
                const temPendentes = filaFim.previstosNovaTentativa > 0;
                resumo.documentos = {
                    verificados: 0,
                    erros: 0,
                    interrompidoPorPrazo: temPendentes,
                    fila: filaFim,
                };
                if (temPendentes) {
                    temMais = true;
                    trabalhoRestante.push({
                        escopo: "documentos",
                        etapaPendente: "documentos:verificar",
                        motivo: "orcamento_esgotado_com_fila_pendente",
                        previstosNovaTentativa: filaFim.previstosNovaTentativa,
                    });
                }
            }
        }

        if (trabalhoRestante.length > 0) {
            temMais = true;
        }

        etapaAtual = "finalizacao";
        const duracaoMs = Date.now() - startMs;
        resumo.observabilidade = {
            duracaoMs,
            maxDurationMs,
            reserveMs,
            docReserveMs,
            etapaFinal: etapaAtual,
            checkpoints: checkpointsLog,
            trabalhoRestante,
        };

        const statusFinal: "concluida" | "parcial" = temMais || erros > 0 ? "parcial" : "concluida";
        await prisma.pncpSyncExecucao.update({
            where: { id: execucao.id },
            data: {
                status: statusFinal,
                finalizadoEm: new Date(),
                consultados,
                incluidos,
                atualizados,
                erros,
                detalhesErrosJson: JSON.stringify(detalhesErros),
                resumoJson: JSON.stringify(resumo),
            },
        });

        console.info(
            "[pncp-sync]",
            JSON.stringify({
                execucaoId: execucao.id,
                escopo,
                status: statusFinal,
                duracaoMs,
                temMais,
                etapaFinal: etapaAtual,
                checkpoints: checkpointsLog,
            })
        );

        return {
            execucaoId: execucao.id,
            status: statusFinal,
            escopo,
            consultados,
            incluidos,
            atualizados,
            erros,
            temMais,
            detalhesErros,
            resumo,
        };
    } catch (err) {
        const msg = err instanceof Error ? err.message : "Erro inesperado";
        const duracaoMs = Date.now() - startMs;
        detalhesErros.push({ escopo, etapa: etapaAtual, erro: msg });
        resumo.observabilidade = {
            duracaoMs,
            maxDurationMs,
            reserveMs,
            etapaFinal: etapaAtual,
            checkpoints: checkpointsLog,
        };
        await prisma.pncpSyncExecucao.update({
            where: { id: execucao.id },
            data: {
                status: "erro",
                finalizadoEm: new Date(),
                consultados,
                incluidos,
                atualizados,
                erros: erros + 1,
                detalhesErrosJson: JSON.stringify(detalhesErros),
                resumoJson: JSON.stringify(resumo),
            },
        });
        console.error(
            "[pncp-sync]",
            JSON.stringify({
                execucaoId: execucao.id,
                escopo,
                status: "erro",
                duracaoMs,
                etapaFinal: etapaAtual,
                erro: msg,
            })
        );
        return {
            execucaoId: execucao.id,
            status: "erro",
            escopo,
            consultados,
            incluidos,
            atualizados,
            erros: erros + 1,
            temMais: true,
            detalhesErros,
            resumo,
        };
    }
}
