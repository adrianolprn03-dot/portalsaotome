export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireServerAuth } from "@/lib/rbac";

const ALLOWED_ROLES = ["admin", "controladoria", "comunicacao", "esic"] as const;

export async function GET() {
    const auth = await requireServerAuth([...ALLOWED_ROLES]);
    if (!auth.authorized) return auth.response;

    try {
        const items = await prisma.contato.findMany({
            orderBy: { criadoEm: "desc" },
        });
        return NextResponse.json(items);
    } catch {
        return NextResponse.json({ error: "Erro interno" }, { status: 500 });
    }
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const nome = String(body.nome || "").trim();
        const email = String(body.email || "").trim();
        const assunto = String(body.assunto || "").trim();
        const mensagem = String(body.mensagem || "").trim();
        const telefone = body.telefone ? String(body.telefone).trim() : null;

        if (!nome || !email || !assunto || !mensagem) {
            return NextResponse.json({ error: "Campos obrigatórios ausentes" }, { status: 400 });
        }

        const item = await prisma.contato.create({
            data: { nome, email, telefone, assunto, mensagem },
        });
        return NextResponse.json(item, { status: 201 });
    } catch {
        return NextResponse.json({ error: "Erro interno" }, { status: 500 });
    }
}
