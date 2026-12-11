export const dynamic = "force-dynamic";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { jsonNoStore } from "@/lib/revalidate-site";
import {
    CONFIG_CHAVE_CRITERIOS_CRECHE,
    parseCriteriosCreche,
} from "@/lib/educacao";
import { normalizeUnidadeRecord } from "@/lib/unidades";

export async function GET(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const anoParam = searchParams.get("ano");
        const q = searchParams.get("q")?.trim();

        const parsedAnoFiltro =
            anoParam && anoParam !== "todos" && anoParam !== "TODOS"
                ? parseInt(anoParam, 10)
                : null;
        const anoNumericoValido =
            parsedAnoFiltro !== null && !Number.isNaN(parsedAnoFiltro)
                ? parsedAnoFiltro
                : null;

        const filaWhere: Record<string, any> = {};
        if (anoNumericoValido !== null) {
            filaWhere.ano = anoNumericoValido;
        }
        if (q) {
            filaWhere.OR = [
                { protocoloAnonimizado: { contains: q, mode: "insensitive" } },
                { iniciaisCrianca: { contains: q, mode: "insensitive" } },
                { unidadeEscolar: { contains: q, mode: "insensitive" } },
                { turmaEtapa: { contains: q, mode: "insensitive" } },
                { criterioPrioridade: { contains: q, mode: "insensitive" } },
            ];
        }

        const [declaracaoPorAno, declaracaoFallback, criteriosConfig, unidadesRaw, fila, todasAnosFila] = await Promise.all([
            anoNumericoValido !== null
                ? prisma.declaracaoTransparencia.findFirst({
                      where: {
                          ativa: true,
                          exercicio: anoNumericoValido,
                          OR: [{ modulo: "fila_creches" }, { modulo: "creches" }],
                      },
                      orderBy: [{ dataConferencia: "desc" }, { dataEmissao: "desc" }],
                  })
                : Promise.resolve(null),
            prisma.declaracaoTransparencia.findFirst({
                where: {
                    ativa: true,
                    OR: [{ modulo: "fila_creches" }, { modulo: "creches" }],
                },
                orderBy: [{ exercicio: "desc" }, { dataConferencia: "desc" }, { dataEmissao: "desc" }],
            }),
            prisma.configuracao.findUnique({
                where: { chave: CONFIG_CHAVE_CRITERIOS_CRECHE },
            }),
            prisma.unidadeAtendimento.findMany({
                where: {
                    ativa: true,
                    tipo: {
                        in: ["Educação", "educacao", "EDUCAÇÃO", "EDUCACAO", "Educacao", "educação"],
                    },
                },
                orderBy: { nome: "asc" },
            }),
            prisma.filaEsperaCreche.findMany({
                where: filaWhere,
                orderBy: [{ ano: "desc" }, { posicaoFila: "asc" }, { dataInscricao: "asc" }],
            }),
            prisma.filaEsperaCreche.findMany({
                select: { ano: true },
            }),
        ]);

        const declaracao = declaracaoPorAno || declaracaoFallback;
        const anoAtual = Math.max(2026, new Date().getFullYear());
        const anosSet = new Set<number>();
        for (let y = anoAtual; y >= 2021; y--) anosSet.add(y);
        todasAnosFila.forEach((f) => anosSet.add(f.ano));
        const anosDisponiveis = Array.from(anosSet).sort((a, b) => b - a);

        const latestFilaMs = fila.reduce((max, f) => {
            const ms = f.atualizadoEm ? new Date(f.atualizadoEm).getTime() : new Date(f.dataInscricao).getTime();
            return ms > max ? ms : max;
        }, 0);
        const ultimaAtualizacao =
            latestFilaMs > 0
                ? new Date(latestFilaMs).toISOString()
                : declaracao?.dataConferencia?.toISOString() || declaracao?.dataEmissao?.toISOString() || null;

        const criteriosPrioridade = parseCriteriosCreche(criteriosConfig?.valor);
        const unidades = unidadesRaw.map(normalizeUnidadeRecord);

        return jsonNoStore({
            sucesso: true,
            declaracao,
            criteriosPrioridade,
            unidades,
            fila,
            anosDisponiveis,
            ultimaAtualizacao,
        });
    } catch (error) {
        console.error("Erro ao consultar fila de creches:", error);
        return jsonNoStore(
            { sucesso: false, error: "Erro interno ao consultar dados da fila de creches." },
            { status: 500 }
        );
    }
}
