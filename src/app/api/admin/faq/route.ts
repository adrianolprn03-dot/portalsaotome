export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireServerAuth } from "@/lib/rbac";

const ALLOWED_ROLES = ["admin", "controladoria", "comunicacao", "esic", "editor"] as const;

export async function GET() {
    const auth = await requireServerAuth([...ALLOWED_ROLES]);
    if (!auth.authorized) return auth.response;

    try {
        const items = await prisma.fAQ.findMany({
            orderBy: { ordem: "asc" },
        });
        return NextResponse.json(items);
    } catch {
        return NextResponse.json({ error: "Erro ao buscar FAQs" }, { status: 500 });
    }
}

export async function POST(req: NextRequest) {
    const auth = await requireServerAuth([...ALLOWED_ROLES]);
    if (!auth.authorized) return auth.response;

    try {
        const body = await req.json();
        const { pergunta, resposta, categoria, ordem } = body;

        const faq = await prisma.fAQ.create({
            data: {
                pergunta: String(pergunta || "").trim(),
                resposta: String(resposta || "").trim(),
                categoria: categoria ? String(categoria).trim() : "Geral",
                ordem: parseInt(String(ordem || "0"), 10) || 0,
            },
        });
        return NextResponse.json(faq, { status: 201 });
    } catch {
        return NextResponse.json({ error: "Erro ao criar FAQ" }, { status: 500 });
    }
}
