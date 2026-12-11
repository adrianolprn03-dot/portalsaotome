export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireServerAuth, canAccessSecretaria } from "@/lib/rbac";
import { registrarHistoricoAlteracao } from "@/lib/audit";
import { jsonNoStore, revalidatePaths, REVALIDATE_GROUPS } from "@/lib/revalidate-site";

function extrairNumeroSequencial(numero: string): number {
    const m = /^\s*(\d+)/.exec(numero || "");
    return m ? parseInt(m[1], 10) : 0;
}

export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const secretaria = searchParams.get("secretaria");
    const unidade = searchParams.get("unidade");
    const modalidade = searchParams.get("modalidade");
    const tipoContratacao = searchParams.get("tipoContratacao");
    const origem = searchParams.get("origem");
    const ano = searchParams.get("ano");
    const mes = searchParams.get("mes");
    const dataInicio = searchParams.get("dataInicio");
    const dataFim = searchParams.get("dataFim");
    const dataTipo = searchParams.get("dataTipo") === "publicacao" ? "dataPublicacao" : "dataAbertura";
    const query = searchParams.get("query");
    const ataRegistroPreco = searchParams.get("ataRegistroPreco");
    const tipoAta = searchParams.get("tipoAta");
    const incluirRascunhos = searchParams.get("incluirRascunhos") === "true";
    const exportFormat = searchParams.get("export");
    const returnAll = searchParams.get("all") === "true";
    const pageParam = searchParams.get("page");
    const limitParam = searchParams.get("limit");

    const session = incluirRascunhos ? await getServerSession(authOptions) : null;
    const baseScope: any = {};
    if (!session) {
        baseScope.situacaoPublicacao = "publicado";
    }
    const where: any = { ...baseScope };
    if (status) where.status = status;
    if (secretaria) where.secretaria = { contains: secretaria, mode: "insensitive" };
    if (unidade) {
        where.OR = [
            ...(where.OR || []),
            { codigoUnidade: unidade },
            { nomeUnidade: { contains: unidade, mode: "insensitive" } },
            { secretaria: { contains: unidade, mode: "insensitive" } },
        ];
    }
    if (tipoContratacao === "licitacao") {
        where.modalidade = {
            in: ["pregao", "concorrencia", "tomada-precos", "convite", "leilao", "concurso", "dialogo-competitivo"],
        };
    } else if (tipoContratacao === "dispensa") {
        where.modalidade = "dispensa";
    } else if (tipoContratacao === "inexigibilidade") {
        where.modalidade = "inexigibilidade";
    } else if (tipoContratacao === "credenciamento") {
        where.modalidade = "credenciamento";
    }
    if (modalidade) where.modalidade = { contains: modalidade, mode: "insensitive" };
    if (origem === "pncp") {
        where.numeroControlePncp = { not: null };
    } else if (origem === "municipal") {
        where.numeroControlePncp = null;
    }
    if (ano && /^\d{4}$/.test(ano)) where.ano = parseInt(ano, 10);
    if (ataRegistroPreco === "true") {
        if (tipoAta === "adesao") {
            where.AND = [
                ...(where.AND || []),
                {
                    OR: [
                        { adesaoArp: true },
                        { modalidade: { contains: "adesao", mode: "insensitive" } },
                        { modalidade: { contains: "adesão", mode: "insensitive" } },
                    ],
                },
            ];
        } else if (tipoAta === "propria") {
            where.ataRegistroPreco = true;
            where.adesaoArp = false;
        } else {
            where.AND = [
                ...(where.AND || []),
                {
                    OR: [
                        { ataRegistroPreco: true },
                        { adesaoArp: true },
                        { modalidade: { contains: "adesao", mode: "insensitive" } },
                        { modalidade: { contains: "adesão", mode: "insensitive" } },
                    ],
                },
            ];
        }
    }
    if (dataInicio || dataFim) {
        const range: any = {};
        if (dataInicio) range.gte = new Date(`${dataInicio}T00:00:00Z`);
        if (dataFim) range.lte = new Date(`${dataFim}T23:59:59Z`);
        where[dataTipo] = range;
    } else if (mes && ano) {
        const y = parseInt(ano, 10);
        const m = parseInt(mes, 10);
        if (m >= 1 && m <= 12) {
            const start = new Date(y, m - 1, 1);
            const end = new Date(y, m, 0, 23, 59, 59);
            where.dataAbertura = { gte: start, lte: end };
        }
    }
    if (query) {
        const qFilter = [
            { objeto: { contains: query, mode: "insensitive" } },
            { numero: { contains: query, mode: "insensitive" } },
            { numeroProcesso: { contains: query, mode: "insensitive" } },
            { numeroControlePncp: { contains: query, mode: "insensitive" } },
            { secretaria: { contains: query, mode: "insensitive" } },
            { nomeUnidade: { contains: query, mode: "insensitive" } },
        ];
        where.AND = [...(where.AND || []), { OR: qFilter }];
    }

    try {
        const [rawItems, ultimaSync, anosDistinct, unidadesDistinct] = await Promise.all([
            prisma.licitacao.findMany({
                where,
                orderBy: [{ ano: "desc" }, { criadoEm: "desc" }],
                include:
                    ataRegistroPreco === "true"
                        ? {
                              contratos: {
                                  take: 1,
                                  orderBy: { criadoEm: "desc" },
                                  select: {
                                      fornecedor: true,
                                      cnpjFornecedor: true,
                                      dataInicio: true,
                                      dataFim: true,
                                      valor: true,
                                      status: true,
                                      instrumentoIntegralUrl: true,
                                  },
                              },
                          }
                        : {
                              _count: { select: { itens: true, resultados: true, pncpDocumentos: true, contratos: true } },
                          },
            }),
            prisma.pncpSyncExecucao.findFirst({
                where: { status: "concluida" },
                orderBy: { finalizadoEm: "desc" },
                select: { finalizadoEm: true, escopo: true },
            }),
            prisma.licitacao.findMany({
                where: baseScope,
                distinct: ["ano"],
                select: { ano: true },
                orderBy: { ano: "desc" },
            }),
            prisma.licitacao.findMany({
                where: baseScope,
                distinct: ["nomeUnidade", "secretaria"],
                select: { nomeUnidade: true, secretaria: true },
            }),
        ]);

        // PNTP 8.1: ordenação sequencial por exercício e número do certame
        const sorted = [...rawItems].sort((a, b) => {
            if (b.ano !== a.ano) return b.ano - a.ano;
            const diffNum = extrairNumeroSequencial(b.numero) - extrairNumeroSequencial(a.numero);
            if (diffNum !== 0) return diffNum;
            return a.numero.localeCompare(b.numero, "pt-BR");
        });

        if (exportFormat === "csv") {
            const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
            const header = [
                "Numero",
                "Processo",
                "Origem",
                "PNCP",
                "Ano",
                "Modalidade",
                "Situacao",
                "SituacaoPNCP",
                "Unidade",
                "Objeto",
                "DataAbertura",
                "DataPublicacao",
                "ValorEstimado",
                "ValorHomologado",
                "LinkPNCP",
                "EditalURL",
            ].join(";");
            const rows = sorted.map((l) =>
                [
                    esc(l.numero),
                    esc(l.numeroProcesso || ""),
                    esc(l.numeroControlePncp ? "PNCP" : "Base Municipal"),
                    esc(l.numeroControlePncp || ""),
                    l.ano,
                    esc(l.modalidade),
                    esc(l.status),
                    esc(l.situacaoPncp || ""),
                    esc(l.nomeUnidade || l.secretaria),
                    esc(l.objeto),
                    l.dataAbertura ? new Date(l.dataAbertura).toISOString().slice(0, 10) : "",
                    l.dataPublicacao ? new Date(l.dataPublicacao).toISOString().slice(0, 10) : "",
                    l.valorEstimado ?? l.valor ?? "",
                    l.valorHomologado ?? "",
                    esc(l.linkPncp || ""),
                    esc(l.editalUrl || ""),
                ].join(";")
            );
            const csvBody = "\uFEFF" + [header, ...rows].join("\r\n");
            return new NextResponse(csvBody, {
                status: 200,
                headers: {
                    "Content-Type": "text/csv; charset=utf-8",
                    "Content-Disposition": `attachment; filename="licitacoes_sao_tome_${ano || "todas"}.csv"`,
                    "Cache-Control": "no-store",
                },
            });
        }

        const total = sorted.length;
        const totalPncp = sorted.filter((l) => Boolean(l.numeroControlePncp)).length;
        const totalMunicipal = total - totalPncp;
        const totalEstimado = sorted.reduce((acc, l) => acc + (l.valorEstimado ?? l.valor ?? 0), 0);
        const totalHomologado = sorted.reduce((acc, l) => acc + (l.valorHomologado ?? 0), 0);
        const anosDisponiveis = Array.from(new Set(anosDistinct.map((a) => String(a.ano)))).sort(
            (a, b) => Number(b) - Number(a)
        );
        const unidadesDisponiveis = Array.from(
            new Set(unidadesDistinct.map((u) => u.nomeUnidade || u.secretaria).filter(Boolean))
        ).sort((a, b) => a.localeCompare(b, "pt-BR"));

        const page = pageParam ? Math.max(1, parseInt(pageParam, 10)) : 1;
        const limit = returnAll ? Math.max(1, total) : limitParam ? Math.min(200, Math.max(1, parseInt(limitParam, 10))) : total || 50;
        const totalPaginas = returnAll ? 1 : Math.max(1, Math.ceil(total / limit));
        const items = !returnAll && (pageParam || limitParam) ? sorted.slice((page - 1) * limit, page * limit) : sorted;

        return jsonNoStore({
            items,
            total,
            page,
            limit,
            totalPaginas,
            totalEstimado,
            totalHomologado,
            resumoOrigens: {
                totalPncp,
                totalMunicipal,
            },
            anosDisponiveis,
            unidadesDisponiveis,
            ultimaSincronizacao: ultimaSync?.finalizadoEm || null,
        });
    } catch {
        return jsonNoStore({ error: "Erro interno ao consultar licitações" }, { status: 500 });
    }
}

export async function POST(req: NextRequest) {
    const auth = await requireServerAuth(["admin", "controladoria", "lrf_contas", "financas", "editor"]);
    if (!auth.authorized) return auth.response;

    try {
        const body = await req.json();
        const secretaria = String(body.secretaria || "Setor de Licitações");

        if (!canAccessSecretaria(auth.user, secretaria)) {
            return NextResponse.json(
                { error: "Sem permissão para cadastrar licitações nesta secretaria." },
                { status: 403 }
            );
        }

        const valorEstimado =
            body.valorEstimado !== undefined && body.valorEstimado !== ""
                ? parseFloat(body.valorEstimado)
                : body.valor
                ? parseFloat(body.valor)
                : null;
        const valorHomologado =
            body.valorHomologado !== undefined && body.valorHomologado !== ""
                ? parseFloat(body.valorHomologado)
                : null;

        const data = {
            codigoPermanente: body.codigoPermanente || null,
            numero: String(body.numero),
            numeroProcesso: body.numeroProcesso ? String(body.numeroProcesso) : null,
            ano: body.ano ? parseInt(body.ano, 10) : new Date().getFullYear(),
            modalidade: String(body.modalidade),
            objeto: String(body.objeto),
            valor: valorEstimado,
            valorEstimado,
            valorHomologado,
            status: body.status || "aberta",
            dataAbertura: body.dataAbertura ? new Date(body.dataAbertura) : null,
            dataEncerramento: body.dataEncerramento ? new Date(body.dataEncerramento) : null,
            dataPublicacao: body.dataPublicacao ? new Date(body.dataPublicacao) : new Date(),
            dataHomologacao: body.dataHomologacao ? new Date(body.dataHomologacao) : null,
            secretaria,
            unidadeResponsavel: body.unidadeResponsavel || null,
            amparoLegal: body.amparoLegal || "Lei Federal nº 14.133/2021",
            editalUrl: body.editalUrl || null,
            fasesDocumentos:
                typeof body.fasesDocumentos === "string"
                    ? body.fasesDocumentos
                    : JSON.stringify(body.fasesDocumentos || []),
            ataRegistroPreco: Boolean(body.ataRegistroPreco),
            adesaoArp: Boolean(body.adesaoArp),
            documentos:
                typeof body.documentos === "string"
                    ? body.documentos
                    : JSON.stringify(body.documentos || []),
            resultado: body.resultado || null,
            responsavelCadastro: auth.user.nome,
            dataAtualizacaoEfetiva: new Date(),
            situacaoPublicacao: body.situacaoPublicacao || "publicado",
        };

        const licitacao = await prisma.licitacao.create({ data });

        await registrarHistoricoAlteracao({
            entidade: "Licitacao",
            entidadeId: licitacao.id,
            acao: "criacao",
            resumoAlteracao: `Cadastro de licitação ${licitacao.modalidade} nº ${licitacao.numero}/${licitacao.ano}`,
            dadosNovos: licitacao,
            secretaria,
            user: auth.user,
        });

        revalidatePaths(REVALIDATE_GROUPS.licitacoes);
        return jsonNoStore(licitacao, { status: 201 });
    } catch (error) {
        console.error("Erro ao criar licitação:", error);
        return NextResponse.json({ error: "Erro ao salvar licitação no banco de dados" }, { status: 500 });
    }
}
