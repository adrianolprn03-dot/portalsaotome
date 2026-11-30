export const dynamic = "force-dynamic";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { jsonNoStore } from "@/lib/revalidate-site";

export async function GET(req: NextRequest) {
    const ano = req.nextUrl.searchParams.get("ano");
    const where: any = {};
    if (ano) where.anoPca = parseInt(ano, 10);

    try {
        const items = await prisma.pncpPca.findMany({
            where,
            orderBy: { anoPca: "desc" },
            include: {
                itens: { orderBy: { numeroItem: "asc" } },
            },
        });
        return jsonNoStore({ items, total: items.length });
    } catch {
        return jsonNoStore({ error: "Erro ao consultar PCA PNCP" }, { status: 500 });
    }
}
