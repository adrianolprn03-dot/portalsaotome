export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireServerAuth } from "@/lib/rbac";
import { revalidatePath } from "next/cache";

const ALLOWED_ROLES = ["admin", "controladoria", "financas", "editor"] as const;

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
    const auth = await requireServerAuth([...ALLOWED_ROLES]);
    if (!auth.authorized) return auth.response;

    try {
        const body = await req.json();
        const data: Record<string, unknown> = { dataAtualizacaoEfetiva: new Date() };
        if (body.status !== undefined) data.status = body.status === "encerrada" ? "encerrada" : "vigente";
        if (body.observacoes !== undefined) data.observacoes = body.observacoes || null;
        if (body.documentoUrl !== undefined) data.documentoUrl = body.documentoUrl || null;
        if (body.dataFim !== undefined) data.dataFim = body.dataFim ? new Date(body.dataFim) : null;

        const updated = await prisma.sancaoAdministrativa.update({
            where: { id: params.id },
            data,
        });
        revalidatePath("/transparencia/sancoes-administrativas");
        return NextResponse.json(updated);
    } catch {
        return NextResponse.json({ error: "Erro ao atualizar sanção" }, { status: 500 });
    }
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
    const auth = await requireServerAuth([...ALLOWED_ROLES]);
    if (!auth.authorized) return auth.response;

    try {
        await prisma.sancaoAdministrativa.delete({ where: { id: params.id } });
        revalidatePath("/transparencia/sancoes-administrativas");
        return NextResponse.json({ success: true });
    } catch {
        return NextResponse.json({ error: "Erro ao excluir sanção" }, { status: 500 });
    }
}
