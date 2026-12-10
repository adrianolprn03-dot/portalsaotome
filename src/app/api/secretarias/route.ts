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

export async function GET(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const includeInactive = searchParams.get("all") === "true";
        const secretarias = await prisma.secretaria.findMany({
            where: includeInactive ? undefined : { ativa: true },
            orderBy: { ordem: "asc" },
        });
        return jsonNoStore(secretarias);
    } catch {
        return jsonNoStore({ error: "Erro interno" }, { status: 500 });
    }
}

export async function POST(req: NextRequest) {
    const session = await getServerSession(authOptions);
    if (!session) return jsonNoStore({ error: "Não autorizado" }, { status: 401 });

    try {
        const body = await req.json();
        const nome = String(body.nome || "").trim();
        if (!nome) {
            return jsonNoStore({ error: "Nome da secretaria é obrigatório." }, { status: 400 });
        }

        const slug = sanitizeSlug(body.slug ? String(body.slug) : nome);
        if (!slug) {
            return jsonNoStore({ error: "Slug da URL pública inválido." }, { status: 400 });
        }

        const secretaria = await prisma.secretaria.create({
            data: {
                nome,
                slug,
                descricao: String(body.descricao || ""),
                resumoAtendimento: body.resumoAtendimento ? String(body.resumoAtendimento).trim() : null,
                servicos: serializeServicos(body.servicos),
                contato: body.contato ? String(body.contato).trim() : null,
                telefone: body.telefone ? String(body.telefone).trim() : null,
                email: body.email ? String(body.email).trim() : null,
                endereco: body.endereco ? String(body.endereco).trim() : null,
                secretario: body.secretario ? String(body.secretario).trim() : null,
                imagem: body.imagem ? String(body.imagem).trim() : null,
                horarioFuncionamento: body.horarioFuncionamento
                    ? String(body.horarioFuncionamento).trim()
                    : null,
                normaCriacao: body.normaCriacao ? String(body.normaCriacao).trim() : null,
                atoNomeacaoSecretario: body.atoNomeacaoSecretario
                    ? String(body.atoNomeacaoSecretario).trim()
                    : null,
                dataUltimaConferencia: new Date(),
                ativa: body.ativa !== undefined ? Boolean(body.ativa) : true,
                ordem: parseInt(String(body.ordem || 0), 10) || 0,
            },
        });
        revalidatePaths([...REVALIDATE_GROUPS.secretarias, `/secretarias/${secretaria.slug}`]);
        return jsonNoStore(secretaria, { status: 201 });
    } catch (error: any) {
        if (error?.code === "P2002") {
            return jsonNoStore(
                { error: "Já existe uma secretaria cadastrada com este slug de URL." },
                { status: 409 }
            );
        }
        return jsonNoStore({ error: "Erro interno ao criar secretaria" }, { status: 500 });
    }
}

