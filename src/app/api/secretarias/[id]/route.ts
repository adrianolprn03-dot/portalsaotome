export const dynamic = "force-dynamic";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { jsonNoStore, revalidatePaths, REVALIDATE_GROUPS } from "@/lib/revalidate-site";

function sanitizeSlug(raw: string): string {
    return String(raw || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
}

function serializeServicos(raw: unknown): string {
    if (typeof raw === "string") {
        try {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
                return JSON.stringify(parsed.map((s) => String(s).trim()).filter(Boolean));
            }
        } catch {
            return JSON.stringify(
                raw
                    .split(/\r?\n/)
                    .map((s) => s.trim())
                    .filter(Boolean)
            );
        }
    }
    if (Array.isArray(raw)) {
        return JSON.stringify(raw.map((s) => String(s).trim()).filter(Boolean));
    }
    return "[]";
}

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
    try {
        const item = await prisma.secretaria.findUnique({ where: { id: params.id } });
        if (!item) return jsonNoStore({ error: "Não encontrada" }, { status: 404 });
        return jsonNoStore(item);
    } catch {
        return jsonNoStore({ error: "Erro interno" }, { status: 500 });
    }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
    const session = await getServerSession(authOptions);
    if (!session) return jsonNoStore({ error: "Não autorizado" }, { status: 401 });

    try {
        const existente = await prisma.secretaria.findUnique({
            where: { id: params.id },
            select: { slug: true },
        });
        if (!existente) {
            return jsonNoStore({ error: "Secretaria não encontrada." }, { status: 404 });
        }

        const body = await req.json();
        const data: any = {
            dataUltimaConferencia: new Date(),
        };
        if (body.nome !== undefined) data.nome = String(body.nome).trim();
        if (body.slug !== undefined) {
            const nextSlug = sanitizeSlug(String(body.slug));
            if (!nextSlug) {
                return jsonNoStore({ error: "Slug da URL pública inválido." }, { status: 400 });
            }
            data.slug = nextSlug;
        }
        if (body.descricao !== undefined) data.descricao = String(body.descricao);
        if (body.resumoAtendimento !== undefined) data.resumoAtendimento = body.resumoAtendimento ? String(body.resumoAtendimento).trim() : null;
        if (body.servicos !== undefined) data.servicos = serializeServicos(body.servicos);
        if (body.contato !== undefined) data.contato = body.contato ? String(body.contato).trim() : null;
        if (body.telefone !== undefined) data.telefone = body.telefone ? String(body.telefone).trim() : null;
        if (body.email !== undefined) data.email = body.email ? String(body.email).trim() : null;
        if (body.endereco !== undefined) data.endereco = body.endereco ? String(body.endereco).trim() : null;
        if (body.secretario !== undefined) data.secretario = body.secretario ? String(body.secretario).trim() : null;
        if (body.imagem !== undefined) data.imagem = body.imagem ? String(body.imagem).trim() : null;
        if (body.horarioFuncionamento !== undefined) {
            data.horarioFuncionamento = body.horarioFuncionamento
                ? String(body.horarioFuncionamento).trim()
                : null;
        }
        if (body.normaCriacao !== undefined) {
            data.normaCriacao = body.normaCriacao ? String(body.normaCriacao).trim() : null;
        }
        if (body.atoNomeacaoSecretario !== undefined) {
            data.atoNomeacaoSecretario = body.atoNomeacaoSecretario
                ? String(body.atoNomeacaoSecretario).trim()
                : null;
        }
        if (body.situacaoPublicacao !== undefined) data.situacaoPublicacao = body.situacaoPublicacao;
        if (body.ativa !== undefined) data.ativa = Boolean(body.ativa);
        if (body.ordem !== undefined) data.ordem = parseInt(String(body.ordem), 10) || 0;

        const item = await prisma.secretaria.update({ where: { id: params.id }, data });
        const paths = new Set<string>([
            ...REVALIDATE_GROUPS.secretarias,
            `/secretarias/${existente.slug}`,
            `/secretarias/${item.slug}`,
        ]);
        revalidatePaths(Array.from(paths));
        return jsonNoStore(item);
    } catch (error: any) {
        if (error?.code === "P2002") {
            return jsonNoStore(
                { error: "Já existe outra secretaria usando este slug de URL." },
                { status: 409 }
            );
        }
        return jsonNoStore({ error: "Erro interno ao atualizar secretaria" }, { status: 500 });
    }
}

export async function PUT(req: NextRequest, context: { params: { id: string } }) {
    return PATCH(req, context);
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
    const session = await getServerSession(authOptions);
    if (!session) return jsonNoStore({ error: "Não autorizado" }, { status: 401 });

    try {
        const item = await prisma.secretaria.findUnique({ where: { id: params.id } });
        await prisma.secretaria.delete({ where: { id: params.id } });
        revalidatePaths(
            item?.slug
                ? [...REVALIDATE_GROUPS.secretarias, `/secretarias/${item.slug}`]
                : REVALIDATE_GROUPS.secretarias
        );
        return jsonNoStore({ success: true });
    } catch {
        return jsonNoStore({ error: "Erro interno" }, { status: 500 });
    }
}
