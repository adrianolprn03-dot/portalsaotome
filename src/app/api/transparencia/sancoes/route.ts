export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const ano = searchParams.get("ano");
    const q = (searchParams.get("q") || "").trim();
    const status = (searchParams.get("status") || "").trim();
    const pageParam = searchParams.get("page");
    const limitParam = searchParams.get("limit");
    const usePagination = pageParam !== null || limitParam !== null;
    const pageNum = Math.max(1, parseInt(pageParam || "1", 10) || 1);
    const limitNum = Math.min(500, Math.max(1, parseInt(limitParam || "50", 10) || 50));

    try {
        const anoNum = ano && ano !== "TODOS" ? parseInt(ano, 10) : null;

        const where: any = {
            situacaoPublicacao: "publicado",
        };
        if (anoNum && !Number.isNaN(anoNum)) {
            where.ano = anoNum;
        }
        if (status && status !== "TODOS") {
            where.status = { equals: status, mode: "insensitive" };
        }
        if (q) {
            where.OR = [
                { razaoSocial: { contains: q, mode: "insensitive" } },
                { cpfCnpj: { contains: q, mode: "insensitive" } },
                { tipoSancao: { contains: q, mode: "insensitive" } },
                { numeroProcesso: { contains: q, mode: "insensitive" } },
                { numeroContrato: { contains: q, mode: "insensitive" } },
                { fundamentoLegal: { contains: q, mode: "insensitive" } },
            ];
        }

        const [items, total, declaracoesBrutas] = await Promise.all([
            prisma.sancaoAdministrativa.findMany({
                where,
                orderBy: [{ dataInicio: "desc" }, { criadoEm: "desc" }],
                ...(usePagination ? { skip: (pageNum - 1) * limitNum, take: limitNum } : {}),
            }),
            prisma.sancaoAdministrativa.count({ where }),
            prisma.declaracaoTransparencia.findMany({
                where: {
                    OR: [
                        {
                            modulo: {
                                in: [
                                    "sancoes_administrativas",
                                    "sancoes-administrativas",
                                    "sancoes",
                                    "LICITACAO_SANCAO",
                                    "CONTRATO_PENALIDADE",
                                    "Licitações / Contratos",
                                ],
                            },
                        },
                        { criterioPntp: "8.7" },
                    ],
                    ativa: true,
                    situacaoPublicacao: "publicado",
                },
                orderBy: [{ exercicio: "desc" }, { dataEmissao: "desc" }],
            }),
        ]);

        const declaracoes =
            anoNum && !Number.isNaN(anoNum)
                ? declaracoesBrutas.filter(
                      (d) =>
                          d.exercicio === anoNum ||
                          new RegExp(`\\b${anoNum}\\b`).test(d.competencia || "")
                  )
                : declaracoesBrutas;

        const ativa = declaracoes[0] || null;
        const latestItemDate =
            items.length > 0
                ? items.reduce((max, it) => {
                      const t = new Date(it.dataAtualizacaoEfetiva || it.criadoEm).getTime();
                      return t > max ? t : max;
                  }, 0)
                : 0;
        const ultimaAtualizacao =
            latestItemDate > 0
                ? new Date(latestItemDate).toISOString()
                : ativa?.dataConferencia?.toISOString() || ativa?.dataEmissao?.toISOString() || null;

        const headers = new Headers();
        headers.set("X-Total-Count", String(total));
        if (usePagination) {
            headers.set("X-Page", String(pageNum));
            headers.set("X-Limit", String(limitNum));
        }

        return NextResponse.json(
            {
                items,
                total,
                declaracoes,
                possuiInexistenciaOficial: total === 0 && Boolean(ativa),
                ultimaAtualizacao,
                textoInexistencia: ativa?.textoDeclaracao || null,
                consultasOficiais: [
                    {
                        nome: "CEIS - Cadastro Nacional de Empresas Inidôneas e Suspensas",
                        orgao: "Controladoria-Geral da União (CGU)",
                        url: "https://portaldatransparencia.gov.br/sancoes/ceis",
                    },
                    {
                        nome: "CNEP - Cadastro Nacional de Empresas Punidas",
                        orgao: "Controladoria-Geral da União (CGU)",
                        url: "https://portaldatransparencia.gov.br/sancoes/cnep",
                    },
                    {
                        nome: "TCU - Licitantes Inidôneos",
                        orgao: "Tribunal de Contas da União",
                        url: "https://contas.tcu.gov.br/ords/f?p=INABILITADO:INIDONEOS",
                    },
                ],
            },
            { headers }
        );
    } catch (error) {
        console.error("[API Sancoes GET]", error);
        return NextResponse.json(
            { error: "Indisponibilidade temporária ao consultar sanções administrativas." },
            { status: 503 }
        );
    }
}
