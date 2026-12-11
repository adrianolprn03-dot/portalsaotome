export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireServerAuth } from "@/lib/rbac";

export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const album = searchParams.get("album");

    const where: any = { publicada: true };
    if (album) where.album = album;

    try {
        const items = await prisma.galeriaFoto.findMany({
            where,
            orderBy: { criadoEm: "desc" },
        });
        return NextResponse.json(items);
    } catch {
        return NextResponse.json({ error: "Erro interno" }, { status: 500 });
    }
}

export async function POST(req: NextRequest) {
    const auth = await requireServerAuth(["admin", "controladoria", "comunicacao", "editor"]);
    if (!auth.authorized) return auth.response;

    try {
        const body = await req.json();
        const foto = await prisma.galeriaFoto.create({
            data: {
                titulo: String(body.titulo || "").trim(),
                descricao: body.descricao ? String(body.descricao).trim() : null,
                arquivo: String(body.arquivo || body.imagem || "").trim(),
                album: body.album ? String(body.album).trim() : "Geral",
                publicada: body.publicada !== undefined ? Boolean(body.publicada) : true,
            },
        });
        return NextResponse.json(foto, { status: 201 });
    } catch {
        return NextResponse.json({ error: "Erro interno" }, { status: 500 });
    }
}
