export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireServerAuth } from "@/lib/rbac";
import { registrarHistoricoAlteracao } from "@/lib/audit";
import { revalidatePath } from "next/cache";

const ALLOWED_ROLES = ["admin", "controladoria", "financas", "editor"] as const;

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
    const auth = await requireServerAuth([...ALLOWED_ROLES]);
    if (!auth.authorized) return auth.response;

    try {
        const body = await req.json();
        const data: Record<string, unknown> = { dataUltimaConferencia: new Date() };
        if (body.descricao !== undefined) data.descricao = String(body.descricao).trim();
        if (body.categoria !== undefined) data.categoria = String(body.categoria).trim();
        if (body.modalidadeIncentivo !== undefined) data.modalidadeIncentivo = String(body.modalidadeIncentivo).trim();
        if (body.baseLegal !== undefined) data.baseLegal = String(body.baseLegal).trim();
        if (body.valorEstimado !== undefined) data.valorEstimado = Number(body.valorEstimado || 0);
        if (body.valorRealizado !== undefined) data.valorRealizado = Number(body.valorRealizado || 0);
        if (body.beneficiarios !== undefined) data.beneficiarios = body.beneficiarios ? String(body.beneficiarios).trim() : null;
        if (body.cnpjBeneficiario !== undefined) data.cnpjBeneficiario = body.cnpjBeneficiario ? String(body.cnpjBeneficiario).trim() : null;
        if (body.projetoIncentivado !== undefined) data.projetoIncentivado = body.projetoIncentivado ? String(body.projetoIncentivado).trim() : null;
        if (body.vigencia !== undefined) data.vigencia = body.vigencia ? String(body.vigencia).trim() : null;
        if (body.ano !== undefined) data.ano = parseInt(String(body.ano), 10);
        if (body.situacaoPublicacao !== undefined) data.situacaoPublicacao = body.situacaoPublicacao;
        if (body.ativo !== undefined) data.ativo = Boolean(body.ativo);

        const updated = await prisma.renunciaFiscal.update({
            where: { id: params.id },
            data,
        });

        await registrarHistoricoAlteracao({
            entidade: "RenunciaFiscal",
            entidadeId: updated.id,
            acao: "edicao",
            resumoAlteracao: `Atualização de Renúncia Fiscal — ${updated.descricao}`,
            user: auth.user,
        });

        revalidatePath("/transparencia/renuncias-fiscais");
        revalidatePath("/transparencia/desoneracoes");
        revalidatePath("/transparencia/incentivos-culturais");
        return NextResponse.json(updated);
    } catch (error) {
        console.error("[API Admin RenunciasFiscais PUT]", error);
        return NextResponse.json({ error: "Erro ao atualizar renúncia fiscal" }, { status: 500 });
    }
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
    const auth = await requireServerAuth([...ALLOWED_ROLES]);
    if (!auth.authorized) return auth.response;

    try {
        await prisma.renunciaFiscal.delete({ where: { id: params.id } });
        await registrarHistoricoAlteracao({
            entidade: "RenunciaFiscal",
            entidadeId: params.id,
            acao: "exclusao",
            resumoAlteracao: `Exclusão de Renúncia Fiscal (${params.id})`,
            user: auth.user,
        });

        revalidatePath("/transparencia/renuncias-fiscais");
        revalidatePath("/transparencia/desoneracoes");
        revalidatePath("/transparencia/incentivos-culturais");
        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("[API Admin RenunciasFiscais DELETE]", error);
        return NextResponse.json({ error: "Erro ao excluir renúncia fiscal" }, { status: 500 });
    }
}
