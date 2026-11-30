export const dynamic = "force-dynamic";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { jsonNoStore } from "@/lib/revalidate-site";

export async function GET(req: NextRequest) {
    const ano = req.nextUrl.searchParams.get("ano");
    const query = req.nextUrl.searchParams.get("query")?.trim();
    const where: any = {};
    if (ano) where.anoAta = parseInt(ano, 10);
    if (query) {
        where.OR = [
            { numeroAta: { contains: query, mode: "insensitive" } },
            { objeto: { contains: query, mode: "insensitive" } },
            { numeroControlePncpAta: { contains: query, mode: "insensitive" } },
        ];
    }

    try {
        const items = await prisma.pncpAtaRegistroPreco.findMany({
            where,
            orderBy: [{ anoAta: "desc" }, { dataAssinatura: "desc" }],
            include: {
                pncpDocumentos: { take: 3 },
                licitacao: { select: { id: true, numero: true, modalidade: true } },
            },
        });
        return jsonNoStore({ items, total: items.length });
    } catch {
        return jsonNoStore({ error: "Erro ao consultar atas PNCP" }, { status: 500 });
    }
}
