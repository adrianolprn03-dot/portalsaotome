export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

function mascararDocumentoDividaAtiva(cpfCnpj?: string | null, tipoPessoa?: string | null): string {
    if (!cpfCnpj) return "Não informado";
    const digits = cpfCnpj.replace(/\D/g, "");
    const isPj = (tipoPessoa || "").toUpperCase() === "PJ" || digits.length === 14;
    if (isPj && digits.length === 14) {
        return digits.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
    }
    if (digits.length === 11) {
        return `***.${digits.slice(3, 6)}.${digits.slice(6, 9)}-**`;
    }
    if (digits.length > 6) {
        return `${"*".repeat(3)}${digits.slice(3, -2)}**`;
    }
    return "Protegido (LGPD)";
}

export async function GET(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const q = (searchParams.get("q") || "").trim();
        const ano = searchParams.get("ano");
        const tributo = (searchParams.get("tributo") || "").trim();
        const situacao = (searchParams.get("situacao") || "").trim();
        const pageParam = searchParams.get("page");
        const limitParam = searchParams.get("limit");
        const usePagination = pageParam !== null || limitParam !== null;
        const pageNum = Math.max(1, parseInt(pageParam || "1", 10) || 1);
        const limitNum = Math.min(500, Math.max(1, parseInt(limitParam || "50", 10) || 50));
        let totalCount = 0;

        const anoNum = ano && ano !== "TODOS" ? parseInt(ano, 10) : null;
        const anoAtual = Math.max(2026, new Date().getFullYear());
        const anosPadrao: number[] = [];
        for (let y = anoAtual; y >= 2021; y--) anosPadrao.push(y);

        let rawItems: any[] = [];
        let todosTributos: string[] = [];
        let anosBanco: number[] = [];
        let pendenteMigration = false;

        try {
            const where: Record<string, any> = {
                ativo: true,
                situacaoPublicacao: "publicado",
            };
            if (anoNum && !Number.isNaN(anoNum)) {
                where.exercicio = anoNum;
            }
            if (tributo && tributo !== "TODOS") {
                where.tributo = { equals: tributo, mode: "insensitive" };
            }
            if (situacao && situacao !== "TODOS") {
                where.situacao = { equals: situacao, mode: "insensitive" };
            }
            if (q) {
                where.OR = [
                    { nomeInscrito: { contains: q, mode: "insensitive" } },
                    { cpfCnpj: { contains: q, mode: "insensitive" } },
                    { tributo: { contains: q, mode: "insensitive" } },
                    { numeroInscricao: { contains: q, mode: "insensitive" } },
                    { situacao: { contains: q, mode: "insensitive" } },
                ];
            }

            const [items, total, facets] = await Promise.all([
                prisma.dividaAtiva.findMany({
                    where,
                    orderBy: [{ exercicio: "desc" }, { valorTotal: "desc" }, { nomeInscrito: "asc" }],
                    ...(usePagination ? { skip: (pageNum - 1) * limitNum, take: limitNum } : {}),
                }),
                prisma.dividaAtiva.count({ where }),
                prisma.dividaAtiva.findMany({
                    where: { ativo: true, situacaoPublicacao: "publicado" },
                    select: { tributo: true, exercicio: true },
                }),
            ]);

            rawItems = items;
            totalCount = total;
            todosTributos = Array.from(new Set(facets.map((f) => f.tributo).filter(Boolean))).sort((a, b) =>
                a.localeCompare(b, "pt-BR")
            );
            anosBanco = facets.map((f) => f.exercicio);
        } catch (err) {
            console.warn("[API DividaAtiva GET] Tabela DividaAtiva pendente de migration:", err);
            pendenteMigration = true;
            rawItems = [];
        }

        const anosDisponiveis = Array.from(new Set([...anosPadrao, ...anosBanco])).sort((a, b) => b - a);

        const itens = rawItems.map((it) => ({
            id: it.id,
            nomeInscrito: it.nomeInscrito,
            cpfCnpj: mascararDocumentoDividaAtiva(it.cpfCnpj, it.tipoPessoa),
            tipoPessoa: it.tipoPessoa,
            tributo: it.tributo,
            exercicio: it.exercicio,
            numeroInscricao: it.numeroInscricao || null,
            valorOriginal: Number(it.valorOriginal || 0),
            valorTotal: Number(it.valorTotal || 0),
            situacao: it.situacao,
            dataInscricao: it.dataInscricao ? new Date(it.dataInscricao).toISOString() : null,
            dataUltimaConferencia: it.dataUltimaConferencia
                ? new Date(it.dataUltimaConferencia).toISOString()
                : null,
            atualizadoEm: it.atualizadoEm ? new Date(it.atualizadoEm).toISOString() : null,
        }));

        const valorTotalGeral = itens.reduce((acc, it) => acc + it.valorTotal, 0);
        const latestMs = itens.reduce((max, it) => {
            const candidate = it.dataUltimaConferencia || it.atualizadoEm;
            if (!candidate) return max;
            const ms = new Date(candidate).getTime();
            return ms > max ? ms : max;
        }, 0);

        const headers = new Headers();
        headers.set("X-Total-Count", String(totalCount || itens.length));
        if (usePagination) {
            headers.set("X-Page", String(pageNum));
            headers.set("X-Limit", String(limitNum));
        }

        return NextResponse.json(
            {
                itens,
                anosDisponiveis,
                tributosDisponiveis: todosTributos,
                pendenteMigration,
                resumo: {
                    totalInscritos: totalCount || itens.length,
                    valorTotalGeral,
                    ultimaAtualizacao: latestMs > 0 ? new Date(latestMs).toISOString() : null,
                },
            },
            { headers }
        );
    } catch (error) {
        console.error("[API DividaAtiva GET]", error);
        return NextResponse.json({ error: "Erro ao consultar Dívida Ativa" }, { status: 500 });
    }
}
