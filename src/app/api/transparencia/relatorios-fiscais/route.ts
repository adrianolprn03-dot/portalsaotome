export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const tipo = searchParams.get("tipo");
        const ano = searchParams.get("ano");

        const where: Record<string, unknown> = {};
        if (tipo) where.tipo = tipo;
        if (ano && !Number.isNaN(parseInt(ano, 10))) where.ano = parseInt(ano, 10);

        const relatorios = await prisma.relatorioFiscal.findMany({
            where,
            orderBy: [{ ano: "desc" }, { dataPublicacao: "desc" }, { periodo: "asc" }],
        });
        return NextResponse.json(relatorios);
    } catch {
        return NextResponse.json({ error: "Erro ao buscar relatórios fiscais" }, { status: 500 });
    }
}
