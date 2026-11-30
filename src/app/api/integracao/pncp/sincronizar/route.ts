import { createHash, timingSafeEqual } from "node:crypto";
import { NextRequest } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { executarSincronizacaoPncp, type EscopoSync } from "@/lib/pncp-sync";
import { jsonNoStore, revalidatePaths, REVALIDATE_GROUPS } from "@/lib/revalidate-site";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function limparToken(valor: string) {
    return valor
        .trim()
        .replace(/^["']+|["']+$/g, "")
        .trim()
        .replace(/^(?:Bearer\s+)+/i, "")
        .trim()
        .replace(/^["']+|["']+$/g, "")
        .trim();
}

function logMotivoAuthPncp(motivo: "variável ausente" | "cabeçalho ausente" | "formato inválido" | "token divergente") {
    // Log de diagnóstico sem expor token ou conteúdo do cabeçalho
    console.warn("[pncp-auth]", motivo);
}

function autorizarServicoPncp(req: NextRequest) {
    const token = limparToken(process.env.PNCP_SYNC_TOKEN ?? "");
    if (!token || token.length < 32) {
        logMotivoAuthPncp("variável ausente");
        return jsonNoStore({ erro: "Sincronização PNCP indisponível (token não configurado)" }, { status: 503 });
    }
    const rawAuth = req.headers.get("authorization");
    if (!rawAuth || !rawAuth.trim()) {
        logMotivoAuthPncp("cabeçalho ausente");
        return jsonNoStore({ erro: "Não autorizado" }, { status: 401 });
    }
    const authHeader = rawAuth.trim();
    if (!/^Bearer\s+/i.test(authHeader)) {
        logMotivoAuthPncp("formato inválido");
        return jsonNoStore({ erro: "Não autorizado" }, { status: 401 });
    }
    const recebido = limparToken(authHeader);
    const digest = (v: string) => createHash("sha256").update(v).digest();
    if (!recebido || !timingSafeEqual(digest(recebido), digest(token))) {
        logMotivoAuthPncp("token divergente");
        return jsonNoStore({ erro: "Não autorizado" }, { status: 401 });
    }
    return null;
}

export async function GET(req: NextRequest) {
    const denied = autorizarServicoPncp(req);
    if (denied) {
        const session = await getServerSession(authOptions);
        if (!session) return denied;
    }

    const execucaoId = req.nextUrl.searchParams.get("execucaoId");
    if (!execucaoId) {
        const recentes = await prisma.pncpSyncExecucao.findMany({
            take: 10,
            orderBy: { iniciadoEm: "desc" },
        });
        return jsonNoStore({ execucoes: recentes });
    }

    const execucao = await prisma.pncpSyncExecucao.findUnique({ where: { id: execucaoId } });
    if (!execucao) return jsonNoStore({ erro: "Execução não encontrada" }, { status: 404 });
    return jsonNoStore({
        execucaoId: execucao.id,
        escopo: execucao.escopo,
        origemDisparo: execucao.origemDisparo,
        status: execucao.status,
        iniciadoEm: execucao.iniciadoEm,
        finalizadoEm: execucao.finalizadoEm,
        consultados: execucao.consultados,
        incluidos: execucao.incluidos,
        atualizados: execucao.atualizados,
        erros: execucao.erros,
        detalhesErros: JSON.parse(execucao.detalhesErrosJson || "[]"),
        resumo: JSON.parse(execucao.resumoJson || "{}"),
    });
}

export async function POST(req: NextRequest) {
    const denied = autorizarServicoPncp(req);
    if (denied) return denied;

    let body: Record<string, any> = {};
    try {
        const text = await req.text();
        if (text.trim()) body = JSON.parse(text);
    } catch {
        return jsonNoStore({ erro: "JSON inválido" }, { status: 400 });
    }

    const escoposValidos: EscopoSync[] = ["todos", "contratacoes", "atas", "contratos", "pca", "documentos"];
    const escopo: EscopoSync = escoposValidos.includes(body.escopo) ? body.escopo : "todos";

    const result = await executarSincronizacaoPncp({
        escopo,
        origemDisparo: body.origemDisparo === "manual" ? "manual" : "n8n",
        dataInicioOverride: typeof body.dataInicio === "string" ? body.dataInicio : undefined,
        dataFimOverride: typeof body.dataFim === "string" ? body.dataFim : undefined,
        verificarLinks: body.verificarLinks !== false,
        maxDurationMs: 28000,
    });

    if (result.status === "conflito") {
        return jsonNoStore({ erro: "Execução já em andamento para este escopo", ...result }, { status: 409 });
    }

    revalidatePaths([
        ...REVALIDATE_GROUPS.licitacoes,
        ...REVALIDATE_GROUPS.contratos,
        ...REVALIDATE_GROUPS.documentos,
        "/transparencia/atas-registro",
        "/transparencia/plano-contratacao",
    ]);

    return jsonNoStore(result, { status: result.status === "erro" ? 500 : 200 });
}
