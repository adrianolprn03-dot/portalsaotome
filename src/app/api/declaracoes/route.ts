export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireServerAuth, type PerfilUsuario } from "@/lib/rbac";
import { registrarHistoricoAlteracao } from "@/lib/audit";
import { jsonNoStore, revalidatePaths } from "@/lib/revalidate-site";
import { obterModeloDeclaracao, resolverFiltroModuloDeclaracao } from "@/lib/declaracoes-catalogo";

const DECLARACAO_ALLOWED_ROLES: PerfilUsuario[] = [
    "admin",
    "controladoria",
    "legislacao",
    "lrf_contas",
    "financas",
    "rh",
    "obras",
    "saude",
    "educacao",
    "esic",
    "comunicacao",
    "integracao",
    "editor",
];

export async function GET(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const modulo = searchParams.get("modulo");
        const criterioPntp = searchParams.get("criterioPntp");
        const exercicioParam = searchParams.get("exercicio");
        const apenasAtivas = searchParams.get("apenasAtivas") === "true";
        const tipoSituacao = searchParams.get("tipoSituacao");
        const busca = searchParams.get("busca")?.trim().toLowerCase();

        const whereAnd: any[] = [];

        if (modulo || criterioPntp) {
            const { aliases, criterioEfetivo } = resolverFiltroModuloDeclaracao(modulo, criterioPntp);
            const orConds: any[] = [];
            if (aliases.length > 0) {
                orConds.push({ modulo: { in: aliases } });
            }
            if (criterioEfetivo) {
                orConds.push({ criterioPntp: criterioEfetivo });
            }
            if (orConds.length > 0) {
                whereAnd.push({ OR: orConds });
            }
        }

        if (exercicioParam && exercicioParam !== "todos") {
            const anoNum = parseInt(exercicioParam, 10);
            if (!Number.isNaN(anoNum)) {
                whereAnd.push({
                    OR: [
                        { exercicio: anoNum },
                        { competencia: { contains: String(anoNum) } },
                    ],
                });
            }
        }

        if (apenasAtivas) {
            whereAnd.push({ ativa: true, situacaoPublicacao: "publicado" });
        }

        if (tipoSituacao && tipoSituacao !== "todos") {
            whereAnd.push({ tipoSituacao });
        }

        const items = await prisma.declaracaoTransparencia.findMany({
            where: whereAnd.length > 0 ? { AND: whereAnd } : undefined,
            orderBy: [{ ativa: "desc" }, { exercicio: "desc" }, { dataEmissao: "desc" }],
        });

        const exercicioFilterNum =
            exercicioParam && exercicioParam !== "todos" ? parseInt(exercicioParam, 10) : NaN;
        const yearRegex = !Number.isNaN(exercicioFilterNum)
            ? new RegExp(`\\b${exercicioFilterNum}\\b`)
            : null;

        const filtered = items.filter((d) => {
            if (yearRegex) {
                const matchesExercicio =
                    d.exercicio === exercicioFilterNum || yearRegex.test(d.competencia || "");
                if (!matchesExercicio) return false;
            }
            if (!busca) return true;
            return (
                d.modulo.toLowerCase().includes(busca) ||
                (d.criterioPntp || "").toLowerCase().includes(busca) ||
                d.orgaoResponsavel.toLowerCase().includes(busca) ||
                d.textoDeclaracao.toLowerCase().includes(busca) ||
                d.responsavelNome.toLowerCase().includes(busca)
            );
        });

        return jsonNoStore({
            items: filtered,
            total: filtered.length,
        });
    } catch (error) {
        console.error("[API Declaracoes GET]", error);
        return NextResponse.json(
            { error: "Erro ao consultar declarações de transparência." },
            { status: 500 }
        );
    }
}

export async function POST(req: NextRequest) {
    const auth = await requireServerAuth(DECLARACAO_ALLOWED_ROLES);
    if (!auth.authorized) return auth.response;

    try {
        const body = await req.json();

        const modulo = String(body.modulo || "").trim();
        const textoDeclaracao = String(body.textoDeclaracao || "").trim();
        const exercicio = parseInt(String(body.exercicio || new Date().getFullYear()), 10);

        if (!modulo || !textoDeclaracao || Number.isNaN(exercicio)) {
            return NextResponse.json(
                { error: "Módulo, exercício e texto oficial da declaração são obrigatórios." },
                { status: 400 }
            );
        }

        const modelo = obterModeloDeclaracao(modulo);
        const criterioPntp =
            body.criterioPntp !== undefined && body.criterioPntp !== null
                ? String(body.criterioPntp).trim() || null
                : modelo.criterioPntp || null;

        const tipoSituacao =
            body.tipoSituacao === "nao_aplicavel" ? "nao_aplicavel" : "nao_ocorrencia_declarada";

        const situacaoPublicacao = ["publicado", "rascunho", "arquivado", "vencida"].includes(
            String(body.situacaoPublicacao || "publicado")
        )
            ? String(body.situacaoPublicacao || "publicado")
            : "publicado";
        const ativa = body.ativa !== false && situacaoPublicacao === "publicado";

        const competencia = body.competencia ? String(body.competencia).trim() : "Exercício Anual";
        const orgaoRaw = String(body.orgaoResponsavel || "").trim();
        const fundamentoRaw = String(body.fundamentoLegal || "").trim();
        const responsavelRaw = String(body.responsavelNome || "").trim();
        const responsavelCargo = String(body.responsavelCargo || "").trim() || null;
        const arquivoAssinadoUrl = body.arquivoAssinadoUrl
            ? String(body.arquivoAssinadoUrl).trim()
            : null;
        const dataEmissao = body.dataEmissao ? new Date(body.dataEmissao) : new Date();
        const substituirAnteriores = body.substituirAnteriores !== false;

        if (
            situacaoPublicacao === "publicado" &&
            (!criterioPntp || !orgaoRaw || !responsavelRaw || !fundamentoRaw || Number.isNaN(dataEmissao.getTime()))
        ) {
            return NextResponse.json(
                {
                    error: "Para publicar uma declaração oficial, informe critério PNTP, órgão responsável, responsável pela emissão, fundamentação legal e data de emissão.",
                },
                { status: 400 }
            );
        }

        const orgaoResponsavel = orgaoRaw || modelo.orgaoResponsavelPadrao;
        const fundamentoLegal = fundamentoRaw || modelo.fundamentoLegalPadrao;
        const responsavelNome = responsavelRaw || auth.user.nome;

        // Se for publicar ativa, opcionalmente arquiva declarações anteriores do mesmo módulo e exercício/competência
        if (ativa && substituirAnteriores) {
            const { aliases } = resolverFiltroModuloDeclaracao(modulo, criterioPntp);
            const matchWhere: any = {
                modulo: { in: aliases.length > 0 ? aliases : [modulo] },
                exercicio,
                ativa: true,
            };
            if (competencia && competencia !== "Exercício Anual") {
                matchWhere.competencia = competencia;
            }
            await prisma.declaracaoTransparencia.updateMany({
                where: matchWhere,
                data: { ativa: false },
            });
        }

        const created = await prisma.declaracaoTransparencia.create({
            data: {
                modulo,
                criterioPntp,
                orgaoResponsavel,
                exercicio,
                competencia,
                tipoSituacao,
                textoDeclaracao,
                fundamentoLegal,
                responsavelNome,
                responsavelCargo,
                arquivoAssinadoUrl,
                dataEmissao,
                dataConferencia: new Date(),
                situacaoPublicacao,
                ativa,
            },
        });

        // Sincronizar critério PNTP vinculado quando aplicável
        if (criterioPntp && ativa) {
            await prisma.criterioPNTP.updateMany({
                where: { codigo: criterioPntp },
                data: {
                    statusConteudo: tipoSituacao,
                    dataUltimaVerificacao: new Date(),
                },
            });
        }

        await registrarHistoricoAlteracao({
            entidade: "DeclaracaoTransparencia",
            entidadeId: created.id,
            acao: "publicacao",
            resumoAlteracao: `Declaração de Inexistência/Não Ocorrência emitida para ${created.modulo} (${created.exercicio}${created.competencia ? ` • ${created.competencia}` : ""})`,
            secretaria: created.orgaoResponsavel,
            dadosNovos: created,
            user: auth.user,
        });

        revalidatePaths([
            "/transparencia",
            "/admin",
            "/admin/pntp",
            "/admin/declaracoes",
            modelo.rotaPublica,
            modelo.rotaAdmin,
        ]);

        return jsonNoStore(created, { status: 201 });
    } catch (error) {
        console.error("[API Declaracoes POST]", error);
        return NextResponse.json(
            { error: "Erro ao registrar declaração de inexistência." },
            { status: 500 }
        );
    }
}
