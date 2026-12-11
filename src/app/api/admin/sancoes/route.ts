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
        const items = await prisma.sancaoAdministrativa.findMany({
            orderBy: [{ ano: "desc" }, { dataInicio: "desc" }],
        });
        return NextResponse.json({ items });
    } catch (error) {
        console.error("[API Admin Sancoes GET]", error);
        return NextResponse.json({ items: [], aviso: "Tabela SancaoAdministrativa pendente de migration." });
    }
}

export async function POST(req: NextRequest) {
    const auth = await requireServerAuth([...ALLOWED_ROLES]);
    if (!auth.authorized) return auth.response;

    try {
        const body = await req.json();
        const razaoSocial = String(body.razaoSocial || "").trim();
        const tipoSancao = String(body.tipoSancao || "").trim();
        const dataInicioRaw = body.dataInicio;

        if (!razaoSocial || !tipoSancao || !dataInicioRaw) {
            return NextResponse.json(
                { error: "Razão social/nome, tipo de sanção e data de início são obrigatórios." },
                { status: 400 }
            );
        }

        const dataInicio = new Date(dataInicioRaw);
        const ano = body.ano ? parseInt(String(body.ano), 10) : dataInicio.getFullYear();

        const created = await prisma.sancaoAdministrativa.create({
            data: {
                razaoSocial,
                cpfCnpj: body.cpfCnpj ? String(body.cpfCnpj).trim() : null,
                tipoSancao,
                numeroProcesso: body.numeroProcesso ? String(body.numeroProcesso).trim() : null,
                numeroContrato: body.numeroContrato ? String(body.numeroContrato).trim() : null,
                fundamentoLegal: body.fundamentoLegal ? String(body.fundamentoLegal).trim() : null,
                orgaoSancionador: body.orgaoSancionador
                    ? String(body.orgaoSancionador).trim()
                    : "Prefeitura Municipal de São Tomé",
                dataInicio,
                dataFim: body.dataFim ? new Date(body.dataFim) : null,
                ano,
                status: body.status === "encerrada" ? "encerrada" : "vigente",
                documentoUrl: body.documentoUrl ? String(body.documentoUrl).trim() : null,
                observacoes: body.observacoes ? String(body.observacoes).trim() : null,
                situacaoPublicacao: "publicado",
                dataAtualizacaoEfetiva: new Date(),
            },
        });

        await registrarHistoricoAlteracao({
            entidade: "SancaoAdministrativa",
            entidadeId: created.id,
            acao: "criacao",
            resumoAlteracao: `Registro de sanção administrativa (${created.tipoSancao}) — ${created.razaoSocial}`,
            user: auth.user,
        });

        revalidatePath("/transparencia/sancoes-administrativas");
        return NextResponse.json(created, { status: 201 });
    } catch (error) {
        console.error("[API Admin Sancoes POST]", error);
        return NextResponse.json({ error: "Erro ao registrar sanção administrativa" }, { status: 500 });
    }
}
