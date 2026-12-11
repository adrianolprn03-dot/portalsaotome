export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/rbac";

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { tipo, assunto, descricao, nome, email, anonimo } = body;

        if (!tipo || !assunto || !descricao) {
            return NextResponse.json({ error: "Campos obrigatórios ausentes" }, { status: 400 });
        }

        const prazo = new Date();
        prazo.setDate(prazo.getDate() + 30);

        const ouvidoria = await prisma.ouvidoria.create({
            data: {
                tipo: String(tipo),
                assunto: String(assunto),
                descricao: String(descricao),
                nome: anonimo ? null : nome ? String(nome) : null,
                email: anonimo ? null : email ? String(email) : null,
                anonimo: Boolean(anonimo),
                prazo,
            },
        });

        return NextResponse.json({ success: true, protocolo: ouvidoria.protocolo }, { status: 201 });
    } catch {
        return NextResponse.json({ error: "Erro interno do servidor" }, { status: 500 });
    }
}

export async function GET(req: NextRequest) {
    const authUser = await getAuthContext();
    const canSeePii = authUser && ["admin", "controladoria", "esic"].includes(authUser.perfil);

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const where = status ? { status } : {};

    try {
        const items = await prisma.ouvidoria.findMany({ where, orderBy: { criadoEm: "desc" } });
        if (canSeePii) {
            return NextResponse.json(items);
        }

        // Em acesso público sem permissão de ouvidoria/controladoria, mascara dados pessoais (LGPD)
        const masked = items.map((item) => ({
            id: item.id,
            protocolo: item.protocolo,
            tipo: item.tipo,
            assunto: item.assunto,
            orgaoDestino: item.orgaoDestino,
            status: item.status,
            prazo: item.prazo,
            prorrogado: item.prorrogado,
            respondidoEm: item.respondidoEm,
            criadoEm: item.criadoEm,
            anonimo: true,
            nome: null,
            email: null,
            descricao: "[Conteúdo restrito ao solicitante via protocolo]",
        }));
        return NextResponse.json(masked);
    } catch {
        return NextResponse.json({ error: "Erro interno" }, { status: 500 });
    }
}
