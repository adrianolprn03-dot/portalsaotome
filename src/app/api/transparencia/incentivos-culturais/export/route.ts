import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { prisma } from "@/lib/prisma";
import { MUNICIPIO } from "@/config/municipio";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const format = (searchParams.get("format") || "csv").toLowerCase();
        const anoParam = searchParams.get("ano");
        const areaParam = (searchParams.get("area") || "").trim().toLowerCase();

        let customData: any = {};
        try {
            const configRecord = await prisma.configuracao.findUnique({
                where: { chave: "incentivos_culturais_data" },
            });
            if (configRecord?.valor) {
                customData = JSON.parse(configRecord.valor);
            }
        } catch (e) {
            console.error("Erro ao carregar configuracao de incentivos culturais:", e);
        }

        const exercicioAno = anoParam && anoParam !== "TODOS"
            ? anoParam
            : String(customData.exercicioAno || new Date().getFullYear());
        const programas = Array.isArray(customData.programas) ? customData.programas : [];

        const where: any = {
            ativo: true,
            situacaoPublicacao: "publicado",
            OR: [
                { modalidadeIncentivo: { contains: "Cultur", mode: "insensitive" } },
                { modalidadeIncentivo: { contains: "Esport", mode: "insensitive" } },
                { categoria: { contains: "Cultur", mode: "insensitive" } },
                { categoria: { contains: "Esport", mode: "insensitive" } },
            ],
        };
        if (anoParam && anoParam !== "TODOS" && !Number.isNaN(Number(anoParam))) {
            where.ano = Number(anoParam);
        }

        const renuncias = await prisma.renunciaFiscal.findMany({
            where,
            orderBy: [{ ano: "desc" }, { valorEstimado: "desc" }],
        });

        const projetos = renuncias
            .map((r) => {
                const mod = `${r.modalidadeIncentivo || ""} ${r.categoria || ""}`.toLowerCase();
                const area = mod.includes("esport") ? "Esporte" : "Cultura";
                return {
                    id: r.id,
                    exercicio: r.ano,
                    area,
                    projeto: r.projetoIncentivado || r.descricao,
                    beneficiario: r.beneficiarios || "Não informado",
                    cpfCnpj: r.cnpjBeneficiario || "",
                    baseLegal: r.baseLegal,
                    valorAprovado: Number(r.valorEstimado || 0),
                    valorRealizado: Number(r.valorRealizado || 0),
                };
            })
            .filter((p) => !areaParam || areaParam === "todas" || p.area.toLowerCase() === areaParam);

        if (format === "json") {
            const payload = {
                municipio: `${MUNICIPIO.nomeCompleto} (${MUNICIPIO.uf})`,
                cnpj: MUNICIPIO.cnpj,
                exercicio: exercicioAno,
                criterioPNTP: "16.4 — Incentivos Culturais e Esportivos",
                dataGeracao: new Date().toISOString(),
                projetosIncentivados: projetos,
                programasIncentivo: programas.map((p: any) => ({
                    id: p.id,
                    titulo: p.titulo,
                    descricao: p.descricao,
                    recursosInvestidos: Number(p.recursos) || 0,
                    projetosApoiados: Number(p.projetos) || 0,
                    status: p.status || "Vigente",
                })),
            };

            return new NextResponse(JSON.stringify(payload, null, 2), {
                headers: {
                    "Content-Type": "application/json; charset=utf-8",
                    "Content-Disposition": `attachment; filename="incentivos_culturais_${exercicioAno}.json"`,
                },
            });
        }

        if (format === "xml") {
            const xmlContent = `<?xml version="1.0" encoding="UTF-8"?>
<IncentivosCulturaisEsportivos>
    <Municipio>${escapeXml(MUNICIPIO.nomeCompleto)}/${MUNICIPIO.uf}</Municipio>
    <Exercicio>${escapeXml(exercicioAno)}</Exercicio>
    <CriterioPNTP>16.4</CriterioPNTP>
    <Projetos>
${projetos.map((p) => `        <Projeto>
            <Exercicio>${p.exercicio}</Exercicio>
            <Area>${escapeXml(p.area)}</Area>
            <NomeProjeto>${escapeXml(p.projeto)}</NomeProjeto>
            <Beneficiario>${escapeXml(p.beneficiario)}</Beneficiario>
            <CpfCnpj>${escapeXml(p.cpfCnpj)}</CpfCnpj>
            <BaseLegal>${escapeXml(p.baseLegal)}</BaseLegal>
            <ValorAprovado>${p.valorAprovado}</ValorAprovado>
            <ValorRealizado>${p.valorRealizado}</ValorRealizado>
        </Projeto>`).join("\n")}
    </Projetos>
</IncentivosCulturaisEsportivos>`;

            return new NextResponse(xmlContent, {
                headers: {
                    "Content-Type": "application/xml; charset=utf-8",
                    "Content-Disposition": `attachment; filename="incentivos_culturais_${exercicioAno}.xml"`,
                },
            });
        }

        const linhasTabular = [
            ...projetos.map((p) => ({
                Secao: "Projeto Incentivado (16.4)",
                Exercicio: p.exercicio,
                Area: p.area,
                Titulo_Projeto: p.projeto,
                Beneficiario: p.beneficiario,
                CPF_CNPJ: p.cpfCnpj || "-",
                Base_Legal: p.baseLegal,
                Valor_Aprovado_BRL: p.valorAprovado,
                Valor_Realizado_BRL: p.valorRealizado,
            })),
            ...programas.map((p: any) => ({
                Secao: "Programa Municipal",
                Exercicio: exercicioAno,
                Area: p.titulo,
                Titulo_Projeto: p.descricao,
                Beneficiario: `${Number(p.projetos) || 0} projeto(s)`,
                CPF_CNPJ: "-",
                Base_Legal: p.status || "Vigente",
                Valor_Aprovado_BRL: Number(p.recursos) || 0,
                Valor_Realizado_BRL: Number(p.recursos) || 0,
            })),
        ];

        const exportRows =
            linhasTabular.length > 0
                ? linhasTabular
                : [
                      {
                          Secao: "Declaração (16.4)",
                          Exercicio: exercicioAno,
                          Area: "Cultura e Esporte",
                          Titulo_Projeto: "Sem projetos incentivados cadastrados no período selecionado",
                          Beneficiario: "-",
                          CPF_CNPJ: "-",
                          Base_Legal: "PNTP 2026 — Critério 16.4",
                          Valor_Aprovado_BRL: 0,
                          Valor_Realizado_BRL: 0,
                      },
                  ];

        if (format === "xlsx" || format === "excel") {
            const ws = XLSX.utils.json_to_sheet(exportRows);
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, "Incentivos 16.4");
            const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

            return new NextResponse(buf, {
                headers: {
                    "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    "Content-Disposition": `attachment; filename="incentivos_culturais_${exercicioAno}.xlsx"`,
                },
            });
        }

        const headers = Object.keys(exportRows[0]).join(";");
        const bodyRows = exportRows
            .map((row) =>
                Object.values(row)
                    .map((val) => `"${cleanCsv(val)}"`)
                    .join(";")
            )
            .join("\n");
        const csvContent = `\uFEFF${headers}\n${bodyRows}`;

        return new NextResponse(csvContent, {
            headers: {
                "Content-Type": "text/csv; charset=utf-8",
                "Content-Disposition": `attachment; filename="incentivos_culturais_${exercicioAno}.csv"`,
            },
        });
    } catch (error) {
        console.error("Erro ao exportar dados de incentivos culturais:", error);
        return NextResponse.json({ error: "Erro ao exportar dados" }, { status: 500 });
    }
}

function cleanCsv(val: any): string {
    if (val === null || val === undefined) return "";
    return String(val).replace(/"/g, '""').replace(/\r?\n/g, " ");
}

function escapeXml(unsafe: any): string {
    if (unsafe === null || unsafe === undefined) return "";
    return String(unsafe).replace(/[<>&'"]/g, (c) => {
        switch (c) {
            case "<":
                return "&lt;";
            case ">":
                return "&gt;";
            case "&":
                return "&amp;";
            case "'":
                return "&apos;";
            case '"':
                return "&quot;";
            default:
                return c;
        }
    });
}
