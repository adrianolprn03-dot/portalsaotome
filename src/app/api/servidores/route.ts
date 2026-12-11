export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireServerAuth } from "@/lib/rbac";

export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const ano = searchParams.get("ano");
    const mes = searchParams.get("mes");
    const secretaria = searchParams.get("secretaria");
    const ativo = searchParams.get("ativo");
    const query = searchParams.get("query");
    const vinculo = searchParams.get("vinculo");

    const where: any = {};
    if (ano) where.ano = parseInt(ano, 10);
    if (mes) where.mes = parseInt(mes, 10);
    if (secretaria) where.secretaria = { contains: secretaria, mode: "insensitive" };
    if (vinculo) where.vinculo = { contains: vinculo, mode: "insensitive" };
    if (ativo === "true" || ativo === "false") where.ativo = ativo === "true";

    if (query) {
        where.OR = [
            { nome: { contains: query, mode: "insensitive" } },
            { cargo: { contains: query, mode: "insensitive" } },
            { cpfAnonimizado: { contains: query, mode: "insensitive" } },
        ];
    }

    try {
        const [items, total] = await Promise.all([
            prisma.servidor.findMany({ where, orderBy: [{ ano: "desc" }, { mes: "desc" }, { nome: "asc" }] }),
            prisma.servidor.count({ where }),
        ]);
        return NextResponse.json({ items, total });
    } catch {
        return NextResponse.json({ error: "Erro interno" }, { status: 500 });
    }
}

export async function POST(req: NextRequest) {
    const auth = await requireServerAuth(["admin", "controladoria", "rh", "financas", "editor"]);
    if (!auth.authorized) return auth.response;

    try {
        const body = await req.json();
        const servidor = await prisma.servidor.create({
            data: {
                nome: String(body.nome || "").trim(),
                cpfAnonimizado: body.cpfAnonimizado ? String(body.cpfAnonimizado).trim() : null,
                matricula: body.matricula ? String(body.matricula).trim() : null,
                cargo: String(body.cargo || "").trim(),
                vinculo: String(body.vinculo || "efetivo").trim(),
                secretaria: String(body.secretaria || "").trim(),
                lotacao: body.lotacao ? String(body.lotacao).trim() : null,
                cargaHorariaSemanal: body.cargaHorariaSemanal ? parseInt(String(body.cargaHorariaSemanal), 10) : 40,
                dataAdmissao: body.dataAdmissao ? new Date(body.dataAdmissao) : null,
                padraoRemuneratorio: body.padraoRemuneratorio ? String(body.padraoRemuneratorio).trim() : null,
                salarioBase: parseFloat(String(body.salarioBase || 0)) || 0,
                vantagens: parseFloat(String(body.vantagens || 0)) || 0,
                descontos: parseFloat(String(body.descontos || 0)) || 0,
                totalBruto: parseFloat(String(body.totalBruto || 0)) || 0,
                totalLiquido: parseFloat(String(body.totalLiquido || 0)) || 0,
                ativo: body.ativo !== undefined ? Boolean(body.ativo) : true,
                mes: parseInt(String(body.mes), 10) || new Date().getMonth() + 1,
                ano: parseInt(String(body.ano), 10) || new Date().getFullYear(),
                situacaoPublicacao: body.situacaoPublicacao ? String(body.situacaoPublicacao) : "publicado",
                dataAtualizacaoEfetiva: new Date(),
            },
        });
        return NextResponse.json(servidor, { status: 201 });
    } catch (error) {
        console.error("Erro ao criar servidor:", error);
        return NextResponse.json({ error: "Erro ao salvar servidor no banco de dados" }, { status: 500 });
    }
}
