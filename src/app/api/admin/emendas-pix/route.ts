export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireServerAuth } from "@/lib/rbac";

const ALLOWED_ROLES = ["admin", "controladoria", "financas", "lrf_contas", "editor"] as const;

export async function GET() {
    const auth = await requireServerAuth([...ALLOWED_ROLES]);
    if (!auth.authorized) return auth.response;

    try {
        const items = await prisma.emendaPix.findMany({
            orderBy: [{ ano: "desc" }, { criadoEm: "desc" }],
        });
        return NextResponse.json(items);
    } catch {
        return NextResponse.json({ error: "Erro ao buscar emendas" }, { status: 500 });
    }
}

export async function POST(req: NextRequest) {
    const auth = await requireServerAuth([...ALLOWED_ROLES]);
    if (!auth.authorized) return auth.response;

    try {
        const body = await req.json();
        const item = await prisma.emendaPix.create({
            data: {
                ano: parseInt(String(body.ano), 10),
                origem: String(body.origem || "Federal"),
                tipoEmenda: body.tipoEmenda ? String(body.tipoEmenda) : null,
                formaRepasse: body.formaRepasse ? String(body.formaRepasse) : null,
                numeroEmenda: body.numeroEmenda ? String(body.numeroEmenda) : null,
                autor: String(body.autor || ""),
                beneficiario: String(body.beneficiario || ""),
                cnpjBeneficiario: body.cnpjBeneficiario ? String(body.cnpjBeneficiario) : null,
                valorPrevisto: parseFloat(String(body.valorPrevisto || 0)) || 0,
                valorRecebido: parseFloat(String(body.valorRecebido || 0)) || 0,
                valorExecutado: parseFloat(String(body.valorExecutado || 0)) || 0,
                objeto: body.objeto ? String(body.objeto) : null,
                funcaoGoverno: body.funcaoGoverno ? String(body.funcaoGoverno) : null,
                secretariaResponsavel: body.secretariaResponsavel ? String(body.secretariaResponsavel) : null,
                situacao: String(body.situacao || "Em Execução"),
                dataRecebimento: body.dataRecebimento ? new Date(body.dataRecebimento) : null,
                prazoExecucao: body.prazoExecucao ? new Date(body.prazoExecucao) : null,
                contaBancaria: body.contaBancaria ? String(body.contaBancaria) : null,
                naturezaDespesa: body.naturezaDespesa ? String(body.naturezaDespesa) : null,
                arquivo: body.arquivo ? String(body.arquivo) : null,
                documentUrl: body.documentUrl ? String(body.documentUrl) : null,
            },
        });
        return NextResponse.json(item, { status: 201 });
    } catch (error) {
        console.error("Erro ao criar emenda PIX:", error);
        return NextResponse.json({ error: "Erro ao salvar emenda" }, { status: 500 });
    }
}
