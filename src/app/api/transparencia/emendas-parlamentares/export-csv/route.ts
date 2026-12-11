export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const ano = searchParams.get("ano");
        const esfera = searchParams.get("esfera");
        const formaRepasse = searchParams.get("formaRepasse");
        const autor = searchParams.get("autor");
        const tipo = searchParams.get("tipo");
        const funcao = searchParams.get("funcao");
        const situacao = searchParams.get("situacao");
        const busca = searchParams.get("busca");

        const where: any = { situacaoPublicacao: "publicado" };

        if (ano && !Number.isNaN(parseInt(ano, 10))) where.anoEmenda = parseInt(ano, 10);
        if (esfera) where.esfera = { contains: esfera, mode: "insensitive" };
        if (formaRepasse) where.formaRepasse = { contains: formaRepasse, mode: "insensitive" };
        if (tipo) where.tipoEmenda = { contains: tipo, mode: "insensitive" };
        if (funcao) where.funcaoGoverno = { contains: funcao, mode: "insensitive" };
        if (situacao) where.situacaoExecucao = { contains: situacao, mode: "insensitive" };
        if (autor) where.autorNome = { contains: autor, mode: "insensitive" };

        if (busca) {
            where.OR = [
                { autorNome: { contains: busca, mode: "insensitive" } },
                { objeto: { contains: busca, mode: "insensitive" } },
                { codigoEmenda: { contains: busca, mode: "insensitive" } },
                { numeroEmenda: { contains: busca, mode: "insensitive" } },
            ];
        }

        const items = await prisma.emendaParlamentar.findMany({
            where,
            orderBy: [{ anoEmenda: "desc" }, { autorNome: "asc" }],
        });

        const headers = [
            "codigo_emenda",
            "ano_emenda",
            "esfera",
            "forma_repasse",
            "autor_nome",
            "numero_emenda",
            "tipo_emenda",
            "objeto",
            "funcao_governo",
            "subfuncao_governo",
            "localidade",
            "uf",
            "favorecido_nome",
            "favorecido_cnpj_cpf",
            "valor_previsto",
            "valor_recebido",
            "valor_empenhado",
            "valor_liquidado",
            "valor_pago",
            "despesa_vinculada",
            "contrato_vinculado",
            "obra_vinculada",
            "situacao_execucao",
            "orgao_concedente",
            "instrumento_numero",
            "plano_acao_numero",
            "convenio_numero",
            "url_fonte_oficial",
            "fonte_dado",
        ];

        const csvLines = [headers.join(";")];

        for (const item of items) {
            const row = [
                item.codigoEmenda,
                item.anoEmenda,
                item.esfera || "Federal",
                item.formaRepasse || "",
                item.autorNome,
                item.numeroEmenda || "",
                item.tipoEmenda || "",
                (item.objeto || "").replace(/;/g, ",").replace(/\r?\n/g, " "),
                item.funcaoGoverno || "",
                item.subfuncaoGoverno || "",
                item.localidade || "",
                item.uf || "",
                item.favorecidoNome || "",
                item.favorecidoCnpjCpf || "",
                item.valorPrevisto || 0,
                item.valorRecebido || 0,
                item.valorEmpenhado || 0,
                item.valorLiquidado || 0,
                item.valorPago || 0,
                item.despesaVinculada || "",
                item.contratoVinculado || "",
                item.obraVinculada || "",
                item.situacaoExecucao || "",
                item.orgaoConcedente || "",
                item.instrumentoNumero || "",
                item.planoAcaoNumero || "",
                item.convenioNumero || "",
                item.urlFonteOficial || "",
                item.fonteDado || "",
            ];
            csvLines.push(row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(";"));
        }

        const csvContent = "\uFEFF" + csvLines.join("\n");

        return new NextResponse(csvContent, {
            status: 200,
            headers: {
                "Content-Type": "text/csv; charset=utf-8",
                "Content-Disposition": `attachment; filename="emendas_parlamentares_saotome.csv"`,
            },
        });
    } catch (error) {
        console.error(error);
        return NextResponse.json({ error: "Erro ao exportar" }, { status: 500 });
    }
}
