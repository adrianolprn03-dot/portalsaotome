export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireServerAuth } from "@/lib/rbac";

const ALLOWED_ROLES = ["admin", "controladoria", "comunicacao", "editor"] as const;

export async function GET() {
    const auth = await requireServerAuth([...ALLOWED_ROLES]);
    if (!auth.authorized) return auth.response;

    try {
        const items = await prisma.glossario.findMany({
            orderBy: { termo: "asc" },
        });
        return NextResponse.json(items);
    } catch {
        return NextResponse.json({ error: "Erro ao buscar termos do glossário" }, { status: 500 });
    }
}

export async function POST(req: NextRequest) {
    const auth = await requireServerAuth([...ALLOWED_ROLES]);
    if (!auth.authorized) return auth.response;

    try {
        const body = await req.json();
        const { termo, definicao } = body;

        const glossario = await prisma.glossario.create({
            data: {
                termo: String(termo || "").trim(),
                definicao: String(definicao || "").trim(),
            },
        });
        return NextResponse.json(glossario, { status: 201 });
    } catch {
        return NextResponse.json({ error: "Erro ao criar termo no glossário" }, { status: 500 });
    }
}
