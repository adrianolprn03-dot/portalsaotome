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
        const items = await prisma.dividaAtiva.findMany({
            orderBy: [{ exercicio: "desc" }, { valorTotal: "desc" }, { nomeInscrito: "asc" }],
        });
        return NextResponse.json({ items });
    } catch (error) {
        console.warn("[API Admin DividaAtiva GET]", error);
        return NextResponse.json({
            items: [],
            aviso: "Tabela DividaAtiva pendente de migration no banco de dados.",
        });
    }
}

export async function POST(req: NextRequest) {
    const auth = await requireServerAuth([...ALLOWED_ROLES]);
    if (!auth.authorized) return auth.response;

    try {
        const body = await req.json();
        const nomeInscrito = String(body.nomeInscrito || "").trim();
        const tributo = String(body.tributo || "").trim();
        const exercicio = parseInt(String(body.exercicio || new Date().getFullYear()), 10);
        const valorOriginal = Number(body.valorOriginal || 0);
        const valorTotal = Number(body.valorTotal ?? valorOriginal);

        if (!nomeInscrito || !tributo || Number.isNaN(exercicio) || Number.isNaN(valorTotal)) {
            return NextResponse.json(
                { error: "Nome do inscrito, tributo, exercício e valor total são obrigatórios." },
                { status: 400 }
            );
        }

        const created = await prisma.dividaAtiva.create({
            data: {
                nomeInscrito,
                cpfCnpj: body.cpfCnpj ? String(body.cpfCnpj).trim() : null,
                tipoPessoa: body.tipoPessoa === "PJ" ? "PJ" : "PF",
                tributo,
                exercicio,
                numeroInscricao: body.numeroInscricao ? String(body.numeroInscricao).trim() : null,
                valorOriginal: Number.isFinite(valorOriginal) ? valorOriginal : 0,
                valorTotal,
                situacao: String(body.situacao || "Ativa").trim() || "Ativa",
                dataInscricao: body.dataInscricao ? new Date(body.dataInscricao) : null,
                dataUltimaConferencia: new Date(),
                situacaoPublicacao: body.situacaoPublicacao === "rascunho" ? "rascunho" : "publicado",
                ativo: body.ativo !== false,
            },
        });

        await registrarHistoricoAlteracao({
            entidade: "DividaAtiva",
            entidadeId: created.id,
            acao: "criacao",
            resumoAlteracao: `Inscrição em Dívida Ativa (${created.tributo} / ${created.exercicio}) — ${created.nomeInscrito}`,
            user: auth.user,
        });

        revalidatePath("/transparencia/divida-ativa");
        return NextResponse.json(created, { status: 201 });
    } catch (error) {
        console.error("[API Admin DividaAtiva POST]", error);
        return NextResponse.json({ error: "Erro ao registrar inscrição em Dívida Ativa" }, { status: 500 });
    }
}
