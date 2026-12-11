export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireServerAuth } from "@/lib/rbac";
import { registrarHistoricoAlteracao } from "@/lib/audit";
import { revalidatePath } from "next/cache";

const ALLOWED_ROLES = ["admin", "controladoria", "financas", "editor"] as const;

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
    const auth = await requireServerAuth([...ALLOWED_ROLES]);
    if (!auth.authorized) return auth.response;

    try {
        const item = await prisma.dividaAtiva.findUnique({ where: { id: params.id } });
        if (!item) {
            return NextResponse.json({ error: "Registro não encontrado" }, { status: 404 });
        }
        return NextResponse.json(item);
    } catch (error) {
        console.error("[API Admin DividaAtiva GET id]", error);
        return NextResponse.json({ error: "Erro ao consultar registro" }, { status: 500 });
    }
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
    const auth = await requireServerAuth([...ALLOWED_ROLES]);
    if (!auth.authorized) return auth.response;

    try {
        const body = await req.json();
        const data: Record<string, unknown> = { dataUltimaConferencia: new Date() };
        if (body.nomeInscrito !== undefined) data.nomeInscrito = String(body.nomeInscrito).trim();
        if (body.cpfCnpj !== undefined) data.cpfCnpj = body.cpfCnpj ? String(body.cpfCnpj).trim() : null;
        if (body.tipoPessoa !== undefined) data.tipoPessoa = body.tipoPessoa === "PJ" ? "PJ" : "PF";
        if (body.tributo !== undefined) data.tributo = String(body.tributo).trim();
        if (body.exercicio !== undefined) data.exercicio = parseInt(String(body.exercicio), 10);
        if (body.numeroInscricao !== undefined) data.numeroInscricao = body.numeroInscricao ? String(body.numeroInscricao).trim() : null;
        if (body.valorOriginal !== undefined) data.valorOriginal = Number(body.valorOriginal || 0);
        if (body.valorTotal !== undefined) data.valorTotal = Number(body.valorTotal || 0);
        if (body.situacao !== undefined) data.situacao = String(body.situacao).trim();
        if (body.dataInscricao !== undefined) data.dataInscricao = body.dataInscricao ? new Date(body.dataInscricao) : null;
        if (body.situacaoPublicacao !== undefined) data.situacaoPublicacao = body.situacaoPublicacao;
        if (body.ativo !== undefined) data.ativo = Boolean(body.ativo);

        const updated = await prisma.dividaAtiva.update({
            where: { id: params.id },
            data,
        });

        await registrarHistoricoAlteracao({
            entidade: "DividaAtiva",
            entidadeId: updated.id,
            acao: "edicao",
            resumoAlteracao: `Atualização de Dívida Ativa (${updated.situacao}) — ${updated.nomeInscrito}`,
            user: auth.user,
        });

        revalidatePath("/transparencia/divida-ativa");
        return NextResponse.json(updated);
    } catch (error) {
        console.error("[API Admin DividaAtiva PUT]", error);
        return NextResponse.json({ error: "Erro ao atualizar Dívida Ativa" }, { status: 500 });
    }
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
    const auth = await requireServerAuth([...ALLOWED_ROLES]);
    if (!auth.authorized) return auth.response;

    try {
        await prisma.dividaAtiva.delete({ where: { id: params.id } });
        await registrarHistoricoAlteracao({
            entidade: "DividaAtiva",
            entidadeId: params.id,
            acao: "exclusao",
            resumoAlteracao: `Exclusão de registro em Dívida Ativa (${params.id})`,
            user: auth.user,
        });
        revalidatePath("/transparencia/divida-ativa");
        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("[API Admin DividaAtiva DELETE]", error);
        return NextResponse.json({ error: "Erro ao excluir registro" }, { status: 500 });
    }
}
