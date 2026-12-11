export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { getRREOSiconfiWithMeta, getRGFSiconfiWithMeta } from "@/lib/siconfi-service";
import { MUNICIPIO } from "@/config/municipio";

export async function GET(request: NextRequest) {
    const { searchParams } = new URL(request.url);
    const tipoParam = (searchParams.get("tipo") || "rreo").toLowerCase();
    const tipo = tipoParam === "rgf" ? "rgf" : "rreo";

    const currentYear = new Date().getFullYear();
    const parsedAno = parseInt(searchParams.get("ano") || String(currentYear), 10);
    const ano = Number.isFinite(parsedAno) && parsedAno >= 2018 && parsedAno <= currentYear ? parsedAno : currentYear;

    const parsedPeriodo = parseInt(searchParams.get("periodo") || "1", 10);
    const maxPeriodo = tipo === "rreo" ? 6 : 3;
    const periodo = Number.isFinite(parsedPeriodo) && parsedPeriodo >= 1 && parsedPeriodo <= maxPeriodo ? parsedPeriodo : 1;

    const rawAnexo = searchParams.get("anexo") || "01";
    const anexo = rawAnexo.replace(/[^0-9]/g, "").padStart(2, "0") || "01";

    const perParam = (searchParams.get("periodicidade") || "S").toUpperCase();
    const periodicidade: "Q" | "S" = perParam === "Q" ? "Q" : "S";

    try {
        if (tipo === "rreo") {
            const result = await getRREOSiconfiWithMeta({ an_exercicio: ano, periodo, nr_anexo: anexo });
            return NextResponse.json({
                items: result.items,
                tipo: "rreo",
                ano,
                periodo,
                anexo,
                periodicidadeUsada: "B",
                demonstrativoUsado: result.demonstrativoUsado,
                ibge: MUNICIPIO.ibge,
                lastUpdate: new Date().toISOString(),
                source: "SICONFI / Secretaria do Tesouro Nacional",
            });
        }

        const result = await getRGFSiconfiWithMeta({
            an_exercicio: ano,
            periodo,
            nr_anexo: anexo,
            periodicidade,
        });

        return NextResponse.json({
            items: result.items,
            tipo: "rgf",
            ano,
            periodo,
            anexo,
            periodicidadeUsada: result.periodicidadeUsada,
            demonstrativoUsado: result.demonstrativoUsado,
            ibge: MUNICIPIO.ibge,
            lastUpdate: new Date().toISOString(),
            source: "SICONFI / Secretaria do Tesouro Nacional",
        });
    } catch (error) {
        console.error("Erro na rota API/SICONFI:", error);
        return NextResponse.json(
            {
                error: "Falha ao extrair dados do SICONFI.",
                items: [],
            },
            { status: 500 }
        );
    }
}
