export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireServerAuth } from "@/lib/rbac";

const ALLOWED_ROLES = ["admin", "controladoria", "esic"] as const;

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
    const auth = await requireServerAuth([...ALLOWED_ROLES]);
    if (!auth.authorized) return auth.response;

    try {
        const item = await prisma.ouvidoria.findUnique({ where: { id: params.id } });
        if (!item) return NextResponse.json({ error: "Não encontrado" }, { status: 404 });
        return NextResponse.json(item);
    } catch {
        return NextResponse.json({ error: "Erro interno" }, { status: 500 });
    }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
    const auth = await requireServerAuth([...ALLOWED_ROLES]);
    if (!auth.authorized) return auth.response;

    try {
        const body = await req.json();
        const updateData: Record<string, unknown> = {};

        if (body.status !== undefined) updateData.status = String(body.status);
        if (body.resposta !== undefined) updateData.resposta = body.resposta ? String(body.resposta) : null;
        if (body.orgaoDestino !== undefined) updateData.orgaoDestino = body.orgaoDestino ? String(body.orgaoDestino) : null;
        if (body.prorrogado !== undefined) updateData.prorrogado = Boolean(body.prorrogado);
        if (body.justificativaPrazo !== undefined) updateData.justificativaPrazo = body.justificativaPrazo ? String(body.justificativaPrazo) : null;
        if (body.anexoResposta !== undefined) updateData.anexoResposta = body.anexoResposta ? String(body.anexoResposta) : null;
        if (body.recurso !== undefined) updateData.recurso = body.recurso ? String(body.recurso) : null;
        if (body.respostaRecurso !== undefined) updateData.respostaRecurso = body.respostaRecurso ? String(body.respostaRecurso) : null;
        if (body.historicoTramitacao !== undefined) {
            updateData.historicoTramitacao = typeof body.historicoTramitacao === "string"
                ? body.historicoTramitacao
                : JSON.stringify(body.historicoTramitacao || []);
        }

        if (body.status === "concluido" && body.resposta && !body.respondidoEm) {
            updateData.respondidoEm = new Date();
        } else if (body.respondidoEm) {
            updateData.respondidoEm = new Date(body.respondidoEm);
        }

        if (body.recurso && !body.dataRecurso) {
            updateData.dataRecurso = new Date();
            updateData.status = "em-recurso";
        }

        if (body.status === "encerrado" && body.respostaRecurso && !body.dataRespostaRecurso) {
            updateData.dataRespostaRecurso = new Date();
        }

        const item = await prisma.ouvidoria.update({
            where: { id: params.id },
            data: updateData,
        });
        return NextResponse.json(item);
    } catch {
        return NextResponse.json({ error: "Erro interno" }, { status: 500 });
    }
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
    const auth = await requireServerAuth([...ALLOWED_ROLES]);
    if (!auth.authorized) return auth.response;

    try {
        await prisma.ouvidoria.delete({ where: { id: params.id } });
        return NextResponse.json({ success: true });
    } catch {
        return NextResponse.json({ error: "Erro interno" }, { status: 500 });
    }
}
