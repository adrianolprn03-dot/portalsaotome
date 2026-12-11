export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/rbac";

export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const query = searchParams.get("query");
    const status = searchParams.get("status");
    const ano = searchParams.get("ano");
    const incluirNaoPublicados = searchParams.get("admin") === "true" && !!(await getAuthContext());

    const where: any = {};

    if (!incluirNaoPublicados) {
        where.situacaoPublicacao = "publicado";
    }

    if (status && status !== "TODOS") {
        where.status = { equals: status, mode: "insensitive" };
    }

    if (ano && ano !== "TODOS") {
        const yearNum = parseInt(ano, 10);
        if (!Number.isNaN(yearNum)) {
            const start = new Date(`${yearNum}-01-01T00:00:00.000Z`);
            const end = new Date(`${yearNum}-12-31T23:59:59.999Z`);
            where.AND = [
                ...(where.AND || []),
                {
                    OR: [
                        { dataInicio: { gte: start, lte: end } },
                        { AND: [{ dataInicio: null }, { criadoEm: { gte: start, lte: end } }] },
                    ],
                },
            ];
        }
    }

    if (query) {
        where.AND = [
            ...(where.AND || []),
            {
                OR: [
                    { titulo: { contains: query, mode: "insensitive" } },
                    { descricao: { contains: query, mode: "insensitive" } },
                    { local: { contains: query, mode: "insensitive" } },
                    { empresa: { contains: query, mode: "insensitive" } },
                    { numeroContrato: { contains: query, mode: "insensitive" } },
                    { cnpjEmpresa: { contains: query, mode: "insensitive" } },
                ],
            },
        ];
    }

    const pageParam = searchParams.get("page");
    const limitParam = searchParams.get("limit");
    const usePagination = pageParam !== null || limitParam !== null;
    const pageNum = Math.max(1, parseInt(pageParam || "1", 10) || 1);
    const limitNum = Math.min(500, Math.max(1, parseInt(limitParam || "50", 10) || 50));

    try {
        const [items, total] = await Promise.all([
            prisma.obra.findMany({
                where,
                orderBy: { criadoEm: "desc" },
                ...(usePagination ? { skip: (pageNum - 1) * limitNum, take: limitNum } : {}),
            }),
            prisma.obra.count({ where }),
        ]);

        const headers = new Headers();
        headers.set("X-Total-Count", String(total));
        if (usePagination) {
            headers.set("X-Page", String(pageNum));
            headers.set("X-Limit", String(limitNum));
        }

        return NextResponse.json({ items, total }, { headers });
    } catch (error) {
        console.error("Erro ao buscar obras:", error);
        return NextResponse.json({ error: "Erro interno" }, { status: 500 });
    }
}
