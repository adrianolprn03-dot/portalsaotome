export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { getAuthContext, requireServerAuth } from "@/lib/rbac";

const SENSITIVE_KEY_REGEX = /(secret|token|senha|password|private|smtp|api_key|apikey|access_key)/i;

export async function GET(req: Request) {
    try {
        const isPublic = new URL(req.url).searchParams.get("public") === "1";
        const authUser = isPublic ? null : await getAuthContext();
        const isAdmin = authUser?.perfil === "admin";

        const configs = await prisma.configuracao.findMany({
            orderBy: { chave: "asc" },
        });

        const filtered = isAdmin
            ? configs
            : configs.filter((c) => !SENSITIVE_KEY_REGEX.test(c.chave));

        return NextResponse.json(filtered, {
            headers: {
                "Cache-Control": isPublic
                    ? "public, max-age=60, s-maxage=300, stale-while-revalidate=600"
                    : "no-store",
            },
        });
    } catch (error) {
        console.error("Erro ao buscar configurações:", error);
        return NextResponse.json({ error: "Erro interno" }, { status: 500 });
    }
}

export async function POST(req: Request) {
    const auth = await requireServerAuth(["admin"]);
    if (!auth.authorized) return auth.response;

    try {
        const body = await req.json();
        const { configs } = body;

        if (!Array.isArray(configs)) {
            return NextResponse.json({ error: "Formato inválido" }, { status: 400 });
        }

        const updates = configs.map((c: any) => {
            const rawVal = typeof c.valor === "string" ? c.valor.trim() : String(c.valor ?? "");
            const cleanVal = rawVal === "#" || rawVal === "http://#" || rawVal === "https://#" ? "" : rawVal;
            return prisma.configuracao.upsert({
                where: { chave: String(c.chave) },
                update: { valor: cleanVal },
                create: { chave: String(c.chave), valor: cleanVal },
            });
        });

        await Promise.all(updates);

        revalidatePath("/", "layout");
        revalidatePath("/municipio/simbolos");
        revalidatePath("/transparencia/simbolos");
        revalidatePath("/transparencia/gestores");
        revalidatePath("/transparencia/institucional");
        revalidatePath("/transparencia/competencias");
        revalidatePath("/a-prefeitura");
        revalidatePath("/a-prefeitura/prefeito");
        revalidatePath("/a-prefeitura/estrutura");
        revalidatePath("/contato");

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Erro ao salvar configurações:", error);
        return NextResponse.json({ error: "Erro ao salvar" }, { status: 500 });
    }
}
