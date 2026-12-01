export const dynamic = "force-dynamic";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { PNCP_ORGAO_PADRAO } from "@/lib/pncp-config";
import { jsonNoStore } from "@/lib/revalidate-site";

export interface PNCPArquivo {
    id?: string;
    uri: string;
    url: string;
    statusAtivo: boolean;
    cnpj?: string;
    anoCompra?: number;
    sequencialCompra?: number;
    sequencialDocumento: number;
    titulo: string;
    tipoDocumentoId?: number;
    tipoDocumentoNome: string;
    tipoDocumentoDescricao?: string;
    faseClassificada?: string | null;
    dataPublicacaoPncp: string | null;
    origem?: string;
    linkStatus?: string;
}

function extrairAnoSeqDeControle(numeroControlePncp?: string | null): { cnpj?: string; ano?: number; seq?: number } {
    if (!numeroControlePncp) return {};
    const m = /^(\d{14})-1-(\d+)\/(\d{4})$/.exec(numeroControlePncp.trim());
    if (!m) return {};
    return { cnpj: m[1], seq: Number(m[2]), ano: Number(m[3]) };
}

export async function GET(request: NextRequest) {
    const { searchParams } = new URL(request.url);
    const licitacaoId = searchParams.get("licitacaoId")?.trim() || undefined;
    const numeroControleParam = searchParams.get("numeroControlePncp")?.trim() || undefined;
    const cnpjParam = (searchParams.get("cnpj") || "").replace(/\D/g, "");
    const anoParam = searchParams.get("ano");
    const seqParam = searchParams.get("seq");

    const parsedControle = extrairAnoSeqDeControle(numeroControleParam);
    const anoNum = anoParam ? Number(anoParam) : parsedControle.ano ?? 0;
    const seqNum = seqParam ? Number(seqParam) : parsedControle.seq ?? 0;

    // Valida CNPJ contra os órgãos autorizados do município (padrão: Prefeitura de São Tomé/RN)
    let cnpjOrgao = PNCP_ORGAO_PADRAO.cnpj;
    const candidatoCnpj = cnpjParam || parsedControle.cnpj;
    if (candidatoCnpj && /^\d{14}$/.test(candidatoCnpj)) {
        if (candidatoCnpj === PNCP_ORGAO_PADRAO.cnpj) {
            cnpjOrgao = candidatoCnpj;
        } else {
            const autorizado = await prisma.pncpOrgaoAutorizado.findFirst({
                where: { cnpj: candidatoCnpj, ativo: true },
                select: { cnpj: true },
            });
            if (autorizado) {
                cnpjOrgao = autorizado.cnpj;
            }
        }
    }

    if (!licitacaoId && !numeroControleParam && (!anoNum || !seqNum)) {
        return jsonNoStore(
            {
                error: "Informe 'licitacaoId', 'numeroControlePncp' ou os parâmetros 'ano' e 'seq'.",
                documentos: [],
                fonteConsultada: false,
            },
            { status: 400 }
        );
    }

    try {
        const selectInclude = {
            pncpDocumentos: { orderBy: [{ faseClassificada: "asc" as const }, { sequencialDocumento: "asc" as const }] },
        };

        let lic = licitacaoId
            ? await prisma.licitacao.findFirst({
                  where: { id: licitacaoId, situacaoPublicacao: "publicado" },
                  include: selectInclude,
              })
            : null;

        if (!lic && numeroControleParam) {
            lic = await prisma.licitacao.findFirst({
                where: { numeroControlePncp: numeroControleParam, situacaoPublicacao: "publicado" },
                include: selectInclude,
            });
        }

        if (!lic && anoNum > 0 && seqNum > 0) {
            lic = await prisma.licitacao.findFirst({
                where: {
                    situacaoPublicacao: "publicado",
                    pncpAno: anoNum,
                    pncpSequencial: seqNum,
                    OR: [{ cnpjOrgao }, { cnpjOrgao: null }],
                },
                include: selectInclude,
            });
        }

        const cnpjResolvido = lic?.cnpjOrgao?.replace(/\D/g, "") || cnpjOrgao;
        const anoResolvido = lic?.pncpAno || (anoNum > 0 ? anoNum : undefined);
        const seqResolvido = lic?.pncpSequencial || (seqNum > 0 ? seqNum : undefined);
        const linkPncpResolvido =
            lic?.linkPncp ||
            (anoResolvido && seqResolvido
                ? `https://pncp.gov.br/app/editais/${cnpjResolvido}/${anoResolvido}/${seqResolvido}`
                : null);

        const documentosLocais: PNCPArquivo[] = [];
        const urlsVistas = new Set<string>();

        if (lic) {
            for (const doc of lic.pncpDocumentos) {
                const urlFinal = doc.urlCopiaLocal || doc.urlOriginal;
                if (!urlFinal) continue;
                urlsVistas.add(urlFinal);
                documentosLocais.push({
                    id: doc.id,
                    uri: doc.urlOriginal,
                    url: urlFinal,
                    statusAtivo: true,
                    cnpj: cnpjResolvido,
                    anoCompra: anoResolvido,
                    sequencialCompra: seqResolvido,
                    sequencialDocumento: doc.sequencialDocumento ?? documentosLocais.length + 1,
                    titulo: doc.titulo,
                    tipoDocumentoNome: doc.tipoDocumentoNome || "Documento",
                    tipoDocumentoDescricao: doc.tipoDocumentoNome || "Documento oficial",
                    faseClassificada: doc.faseClassificada,
                    dataPublicacaoPncp: doc.dataPublicacaoPncp ? doc.dataPublicacaoPncp.toISOString() : null,
                    origem: doc.origem,
                    linkStatus: doc.linkStatus,
                });
            }

            // Inclui anexos complementares cadastrados manualmente em fasesDocumentos ou editalUrl
            try {
                const fases = JSON.parse(lic.fasesDocumentos || "[]");
                if (Array.isArray(fases)) {
                    fases.forEach((f: { fase?: string; tipo?: string; titulo?: string; url?: string }, idx: number) => {
                        if (f?.url && !urlsVistas.has(f.url)) {
                            urlsVistas.add(f.url);
                            documentosLocais.push({
                                uri: f.url,
                                url: f.url,
                                statusAtivo: true,
                                sequencialDocumento: 1000 + idx,
                                titulo: f.titulo || f.tipo || `Documento ${idx + 1}`,
                                tipoDocumentoNome: f.tipo || "Anexo",
                                tipoDocumentoDescricao: f.fase === "interna" ? "Fase Interna" : "Documento Complementar",
                                faseClassificada: f.fase || null,
                                dataPublicacaoPncp: lic.dataPublicacao ? lic.dataPublicacao.toISOString() : null,
                                origem: "MUNICIPAL",
                            });
                        }
                    });
                }
            } catch {
                // ignora JSON legado inválido
            }

            if (lic.editalUrl && !urlsVistas.has(lic.editalUrl)) {
                urlsVistas.add(lic.editalUrl);
                documentosLocais.push({
                    uri: lic.editalUrl,
                    url: lic.editalUrl,
                    statusAtivo: true,
                    sequencialDocumento: 0,
                    titulo: `Edital / Termo — ${lic.numero}`,
                    tipoDocumentoNome: "Edital",
                    tipoDocumentoDescricao: "Instrumento Convocatório",
                    faseClassificada: "externa",
                    dataPublicacaoPncp: lic.dataPublicacao ? lic.dataPublicacao.toISOString() : null,
                    origem: lic.numeroControlePncp ? "PNCP" : "MUNICIPAL",
                });
            }
        }

        if (documentosLocais.length > 0) {
            return jsonNoStore({
                documentos: documentosLocais,
                fonte: "banco_local",
                fonteConsultada: true,
                licitacaoId: lic?.id ?? null,
                linkPncp: linkPncpResolvido,
                cnpjOrgao: cnpjResolvido,
                hasPncpId: Boolean(anoResolvido && seqResolvido),
            });
        }

        // Fallback ao vivo no PNCP apenas quando há identificador PNCP válido e nenhum anexo local
        if (anoResolvido && seqResolvido) {
            const url = `https://pncp.gov.br/api/pncp/v1/orgaos/${cnpjResolvido}/compras/${anoResolvido}/${seqResolvido}/arquivos`;
            try {
                const res = await fetch(url, {
                    headers: { Accept: "application/json", "User-Agent": "PortalTransparenciaSaoTomeRN/1.0" },
                    signal: AbortSignal.timeout(15000),
                    cache: "no-store",
                });

                if (res.status === 404 || res.status === 204) {
                    return jsonNoStore({
                        documentos: [],
                        fonte: "pncp_ao_vivo",
                        fonteConsultada: true,
                        licitacaoId: lic?.id ?? null,
                        linkPncp: linkPncpResolvido,
                        cnpjOrgao: cnpjResolvido,
                        hasPncpId: true,
                    });
                }

                if (!res.ok) {
                    return jsonNoStore(
                        {
                            error: `O PNCP retornou HTTP ${res.status} ao consultar os arquivos deste processo.`,
                            documentos: [],
                            fonte: "pncp_ao_vivo",
                            fonteConsultada: false,
                            licitacaoId: lic?.id ?? null,
                            linkPncp: linkPncpResolvido,
                            cnpjOrgao: cnpjResolvido,
                            hasPncpId: true,
                        },
                        { status: 502 }
                    );
                }

                const text = await res.text();
                const rawData: PNCPArquivo[] = text.trim() ? JSON.parse(text) : [];
                const ativos = Array.isArray(rawData)
                    ? rawData.filter((a) => a.statusAtivo !== false && (a.url || a.uri))
                    : [];

                return jsonNoStore({
                    documentos: ativos,
                    fonte: "pncp_ao_vivo",
                    fonteConsultada: true,
                    licitacaoId: lic?.id ?? null,
                    linkPncp: linkPncpResolvido,
                    cnpjOrgao: cnpjResolvido,
                    hasPncpId: true,
                });
            } catch (err) {
                console.error("[PNCP] Falha na consulta ao vivo de arquivos:", err);
                return jsonNoStore(
                    {
                        error: "Não foi possível consultar os documentos no PNCP no momento. Tente novamente em instantes.",
                        documentos: [],
                        fonte: "pncp_ao_vivo",
                        fonteConsultada: false,
                        licitacaoId: lic?.id ?? null,
                        linkPncp: linkPncpResolvido,
                        cnpjOrgao: cnpjResolvido,
                        hasPncpId: true,
                    },
                    { status: 502 }
                );
            }
        }

        return jsonNoStore({
            documentos: [],
            fonte: "banco_local",
            fonteConsultada: Boolean(lic),
            licitacaoId: lic?.id ?? null,
            linkPncp: linkPncpResolvido,
            cnpjOrgao: cnpjResolvido,
            hasPncpId: false,
        });
    } catch (error) {
        console.error("[PNCP] Erro interno ao buscar arquivos:", error);
        return jsonNoStore(
            { error: "Falha interna ao carregar documentos do processo.", documentos: [], fonteConsultada: false },
            { status: 500 }
        );
    }
}

