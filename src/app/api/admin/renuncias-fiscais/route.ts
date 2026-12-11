export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireServerAuth } from "@/lib/rbac";
import { registrarHistoricoAlteracao } from "@/lib/audit";
import { revalidatePath } from "next/cache";

const ALLOWED_ROLES = ["admin", "controladoria", "financas", "editor"] as const;

export async function GET() {
    const auth = await requireServerAuth([...ALLOWED_ROLES]);
    if (!auth.authorized) return auth.response;

    try {
        const items = await prisma.renunciaFiscal.findMany({
            orderBy: [{ ano: "desc" }, { categoria: "asc" }, { valorEstimado: "desc" }],
        });
        return NextResponse.json({ items });
    } catch (error) {
        console.error("[API Admin RenunciasFiscais GET]", error);
        return NextResponse.json({ error: "Erro ao consultar renúncias fiscais" }, { status: 500 });
    }
}

export async function POST(req: NextRequest) {
    const auth = await requireServerAuth([...ALLOWED_ROLES]);
    if (!auth.authorized) return auth.response;

    try {
        const body = await req.json();
        const descricao = String(body.descricao || "").trim();
        const categoria = String(body.categoria || "").trim();
        const baseLegal = String(body.baseLegal || "").trim();
        const valorEstimado = Number(body.valorEstimado || 0);
        const valorRealizado = Number(body.valorRealizado || 0);
        const ano = parseInt(String(body.ano || new Date().getFullYear()), 10);

        if (!descricao || !categoria || !baseLegal || Number.isNaN(ano)) {
            return NextResponse.json(
                { error: "Descrição, categoria, base legal e ano são obrigatórios." },
                { status: 400 }
            );
        }

        const created = await prisma.renunciaFiscal.create({
            data: {
                descricao,
                categoria,
                modalidadeIncentivo: body.modalidadeIncentivo ? String(body.modalidadeIncentivo).trim() : "Tributário",
                baseLegal,
                valorEstimado: Number.isFinite(valorEstimado) ? valorEstimado : 0,
                valorRealizado: Number.isFinite(valorRealizado) ? valorRealizado : 0,
                beneficiarios: body.beneficiarios ? String(body.beneficiarios).trim() : null,
                cnpjBeneficiario: body.cnpjBeneficiario ? String(body.cnpjBeneficiario).trim() : null,
                projetoIncentivado: body.projetoIncentivado ? String(body.projetoIncentivado).trim() : null,
                vigencia: body.vigencia ? String(body.vigencia).trim() : String(ano),
                ano,
                situacaoPublicacao: body.situacaoPublicacao === "rascunho" ? "rascunho" : "publicado",
                dataUltimaConferencia: new Date(),
                ativo: body.ativo !== false,
            },
        });

        await registrarHistoricoAlteracao({
            entidade: "RenunciaFiscal",
            entidadeId: created.id,
            acao: "criacao",
            resumoAlteracao: `Renúncia Fiscal (${created.modalidadeIncentivo} / ${created.ano}) — ${created.descricao}`,
            user: auth.user,
        });

        revalidatePath("/transparencia/renuncias-fiscais");
        revalidatePath("/transparencia/desoneracoes");
        revalidatePath("/transparencia/incentivos-culturais");
        return NextResponse.json(created, { status: 201 });
    } catch (error) {
        console.error("[API Admin RenunciasFiscais POST]", error);
        return NextResponse.json({ error: "Erro ao registrar renúncia fiscal" }, { status: 500 });
    }
}
