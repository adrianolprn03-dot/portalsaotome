export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const anoParam = searchParams.get("ano");
        const anoNum = anoParam && anoParam !== "TODOS" ? parseInt(anoParam, 10) : null;

        const [pixRows, parlamentaresPix, todasYearsPix, todasYearsParl] = await Promise.all([
            prisma.emendaPix.findMany({
                where: anoNum && !Number.isNaN(anoNum) ? { ano: anoNum } : undefined,
                orderBy: [{ ano: "desc" }, { criadoEm: "desc" }],
            }),
            prisma.emendaParlamentar.findMany({
                where: {
                    situacaoPublicacao: "publicado",
                    ...(anoNum && !Number.isNaN(anoNum) ? { anoEmenda: anoNum } : {}),
                    OR: [
                        { formaRepasse: { contains: "PIX", mode: "insensitive" } },
                        { formaRepasse: { contains: "Especial", mode: "insensitive" } },
                        { tipoEmenda: { contains: "PIX", mode: "insensitive" } },
                        { tipoEmenda: { contains: "Especial", mode: "insensitive" } },
                    ],
                },
                orderBy: [{ anoEmenda: "desc" }, { autorNome: "asc" }],
            }),
            prisma.emendaPix.findMany({ select: { ano: true } }),
            prisma.emendaParlamentar.findMany({
                where: {
                    situacaoPublicacao: "publicado",
                    OR: [
                        { formaRepasse: { contains: "PIX", mode: "insensitive" } },
                        { formaRepasse: { contains: "Especial", mode: "insensitive" } },
                        { tipoEmenda: { contains: "PIX", mode: "insensitive" } },
                        { tipoEmenda: { contains: "Especial", mode: "insensitive" } },
                    ],
                },
                select: { anoEmenda: true },
            }),
        ]);

        const seen = new Set<string>();
        const unified: Array<{
            id: string;
            ano: number;
            origem: string;
            tipoEmenda: string | null;
            formaRepasse: string | null;
            numeroEmenda: string | null;
            autor: string;
            beneficiario: string;
            cnpjBeneficiario: string | null;
            valorPrevisto: number;
            valorRecebido: number;
            valorEmpenhado: number;
            valorLiquidado: number;
            valorExecutado: number;
            objeto: string | null;
            funcaoGoverno: string | null;
            secretariaResponsavel: string | null;
            situacao: string;
            dataRecebimento: string | null;
            prazoExecucao: string | null;
            contaBancaria: string | null;
            naturezaDespesa: string | null;
            despesaVinculada: string | null;
            contratoVinculado: string | null;
            obraVinculada: string | null;
            arquivo: string | null;
            documentUrl: string | null;
            atualizadoEm: string;
        }> = [];

        for (const p of pixRows) {
            const key = `${p.ano}|${(p.numeroEmenda || "").trim().toLowerCase()}|${p.autor.trim().toLowerCase()}`;
            seen.add(key);
            unified.push({
                id: p.id,
                ano: p.ano,
                origem: p.origem,
                tipoEmenda: p.tipoEmenda,
                formaRepasse: p.formaRepasse || "Transferência Especial - PIX",
                numeroEmenda: p.numeroEmenda,
                autor: p.autor,
                beneficiario: p.beneficiario,
                cnpjBeneficiario: p.cnpjBeneficiario,
                valorPrevisto: Number(p.valorPrevisto || 0),
                valorRecebido: Number(p.valorRecebido || 0),
                valorEmpenhado: Number(p.valorExecutado || 0),
                valorLiquidado: Number(p.valorExecutado || 0),
                valorExecutado: Number(p.valorExecutado || 0),
                objeto: p.objeto,
                funcaoGoverno: p.funcaoGoverno,
                secretariaResponsavel: p.secretariaResponsavel,
                situacao: p.situacao,
                dataRecebimento: p.dataRecebimento ? p.dataRecebimento.toISOString() : null,
                prazoExecucao: p.prazoExecucao ? p.prazoExecucao.toISOString() : null,
                contaBancaria: p.contaBancaria,
                naturezaDespesa: p.naturezaDespesa,
                despesaVinculada: p.naturezaDespesa,
                contratoVinculado: null,
                obraVinculada: null,
                arquivo: p.arquivo,
                documentUrl: p.documentUrl,
                atualizadoEm: p.atualizadoEm.toISOString(),
            });
        }

        for (const e of parlamentaresPix) {
            const numOrCode = (e.numeroEmenda || e.codigoEmenda || "").trim().toLowerCase();
            const key = `${e.anoEmenda}|${numOrCode}|${e.autorNome.trim().toLowerCase()}`;
            if (seen.has(key)) continue;
            seen.add(key);

            unified.push({
                id: `ep-${e.id}`,
                ano: e.anoEmenda,
                origem: e.esfera || "Federal",
                tipoEmenda: e.tipoEmenda,
                formaRepasse: e.formaRepasse || "Transferência Especial - PIX",
                numeroEmenda: e.numeroEmenda || e.codigoEmenda,
                autor: e.autorNome,
                beneficiario: e.favorecidoNome || "Prefeitura Municipal de São Tomé",
                cnpjBeneficiario: e.favorecidoCnpjCpf,
                valorPrevisto: Number(e.valorPrevisto || 0),
                valorRecebido: Number(e.valorRecebido || 0),
                valorEmpenhado: Number(e.valorEmpenhado || 0),
                valorLiquidado: Number(e.valorLiquidado || 0),
                valorExecutado: Number(e.valorPago || 0),
                objeto: e.objeto,
                funcaoGoverno: e.funcaoGoverno,
                secretariaResponsavel: e.orgaoConcedente,
                situacao: e.situacaoExecucao || "Em execução",
                dataRecebimento: null,
                prazoExecucao: null,
                contaBancaria: null,
                naturezaDespesa: e.despesaVinculada,
                despesaVinculada: e.despesaVinculada,
                contratoVinculado: e.contratoVinculado,
                obraVinculada: e.obraVinculada,
                arquivo: e.urlFonteOficial,
                documentUrl: e.urlFonteOficial,
                atualizadoEm: (e.dataUltimaConferencia || e.atualizadoEm).toISOString(),
            });
        }

        unified.sort((a, b) => b.ano - a.ano || a.autor.localeCompare(b.autor, "pt-BR"));

        const anoAtual = Math.max(2026, new Date().getFullYear());
        const anosSet = new Set<number>();
        for (let y = anoAtual; y >= 2021; y--) anosSet.add(y);
        todasYearsPix.forEach((p) => anosSet.add(p.ano));
        todasYearsParl.forEach((e) => anosSet.add(e.anoEmenda));
        const anosDisponiveis = Array.from(anosSet).sort((a, b) => b - a);

        const latestMs = unified.reduce((max, item) => {
            const ms = new Date(item.atualizadoEm).getTime();
            return ms > max ? ms : max;
        }, 0);

        return NextResponse.json({
            items: unified,
            anosDisponiveis,
            ultimaAtualizacao: latestMs > 0 ? new Date(latestMs).toISOString() : null,
        });
    } catch (error) {
        console.error("[API EmendasPix GET]", error);
        return NextResponse.json({ error: "Erro interno" }, { status: 500 });
    }
}
