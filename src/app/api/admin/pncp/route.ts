import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireServerAuth } from "@/lib/rbac";
import type { PerfilUsuario } from "@/lib/rbac-routes";
import { jsonNoStore, revalidatePaths, REVALIDATE_GROUPS } from "@/lib/revalidate-site";
import { PNCP_ENDPOINTS_UTILIZADOS, ensureOrgaosAutorizados } from "@/lib/pncp-config";
import { fetchOrgaoPncp, fetchUnidadesOrgaoPncp } from "@/lib/pncp-client";
import { executarSincronizacaoPncp, verificarDocumentosPendentes, type EscopoSync } from "@/lib/pncp-sync";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const ALLOWED_ROLES: PerfilUsuario[] = ["admin", "controladoria", "lrf_contas", "financas", "editor"];

export async function GET() {
    const auth = await requireServerAuth(ALLOWED_ROLES);
    if (!auth.authorized) return auth.response;

    const orgaos = await ensureOrgaosAutorizados();
    const [
        configs,
        checkpoints,
        execucoes,
        ultimaSucesso,
        correspondenciasPendentes,
        docsComErro,
        totalLicitacoesPncp,
        totalContratosPncp,
        totalAtasPncp,
        totalPcasPncp,
        licitacoesSemValores,
        licitacoesSemFases,
        contratosSemFiscais,
    ] = await Promise.all([
        prisma.configuracao.findMany({
            where: { chave: { in: ["pncp_data_inicial", "pncp_sobreposicao_dias", "pncp_horario_agendamento"] } },
        }),
        prisma.pncpSyncCheckpoint.findMany({ orderBy: { escopo: "asc" } }),
        prisma.pncpSyncExecucao.findMany({ take: 15, orderBy: { iniciadoEm: "desc" } }),
        prisma.pncpSyncExecucao.findFirst({
            where: { status: "concluida" },
            orderBy: { finalizadoEm: "desc" },
        }),
        prisma.pncpCorrespondencia.findMany({
            where: { status: "pendente" },
            take: 25,
            orderBy: { criadoEm: "desc" },
        }),
        prisma.pncpDocumento.findMany({
            where: { linkStatus: "erro" },
            take: 25,
            orderBy: { ultimaVerificacao: "desc" },
        }),
        prisma.licitacao.count({ where: { numeroControlePncp: { not: null } } }),
        prisma.contrato.count({ where: { numeroControlePncp: { not: null } } }),
        prisma.pncpAtaRegistroPreco.count(),
        prisma.pncpPca.count(),
        prisma.licitacao.count({ where: { OR: [{ valorEstimado: null }, { valorHomologado: null }] } }),
        prisma.licitacao.count({
            where: {
                AND: [
                    { OR: [{ fasesDocumentos: "[]" }, { fasesDocumentos: "" }] },
                    { pncpDocumentos: { none: {} } },
                ],
            },
        }),
        prisma.contrato.count({ where: { OR: [{ fiscais: "[]" }, { fiscais: "" }] } }),
    ]);

    const cfgMap = new Map(configs.map((c) => [c.chave, c.valor]));

    return jsonNoStore({
        orgaos,
        config: {
            dataInicial: cfgMap.get("pncp_data_inicial") || "2023-01-01",
            sobreposicaoDias: Number(cfgMap.get("pncp_sobreposicao_dias") || "3"),
            horarioAgendamento: cfgMap.get("pncp_horario_agendamento") || "02:00",
            fusoHorario: "America/Sao_Paulo",
        },
        checkpoints,
        execucoes,
        ultimaExecucao: execucoes[0] || null,
        ultimaExecucaoSucesso: ultimaSucesso,
        totais: {
            licitacoesPncp: totalLicitacoesPncp,
            contratosPncp: totalContratosPncp,
            atasPncp: totalAtasPncp,
            pcasPncp: totalPcasPncp,
        },
        pendenciasSetores: [
            {
                titulo: "Licitações sem valor estimado ou homologado completo",
                quantidade: licitacoesSemValores,
                responsavel: "Setor de Licitações e Compras",
                href: "/admin/licitacoes",
            },
            {
                titulo: "Licitações sem documentos de fases interna/externa vinculados",
                quantidade: licitacoesSemFases,
                responsavel: "Setor de Licitações e Compras",
                href: "/admin/licitacoes",
            },
            {
                titulo: "Contratos sem fiscal designado e portaria vinculada",
                quantidade: contratosSemFiscais,
                responsavel: "Gestão de Contratos / Secretarias",
                href: "/admin/contratos",
            },
            {
                titulo: "Documentos PNCP com falha de verificação de link",
                quantidade: docsComErro.length,
                responsavel: "TI / Setor de Licitações",
                href: "/admin/pncp",
            },
        ],
        correspondenciasPendentes,
        docsComErro,
        endpointsUtilizados: PNCP_ENDPOINTS_UTILIZADOS,
    });
}

export async function POST(req: NextRequest) {
    const auth = await requireServerAuth(ALLOWED_ROLES);
    if (!auth.authorized) return auth.response;

    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "");

    if (action === "sincronizar" || action === "retomar_falhas" || action === "reprocessar_periodo") {
        const escopo: EscopoSync = body.escopo || "todos";
        const result = await executarSincronizacaoPncp({
            escopo,
            origemDisparo: action === "reprocessar_periodo" ? "reprocessamento" : "manual",
            dataInicioOverride: action === "reprocessar_periodo" ? body.dataInicio : undefined,
            dataFimOverride: action === "reprocessar_periodo" ? body.dataFim : undefined,
            verificarLinks: true,
            maxDurationMs: 45000,
        });
        revalidatePaths([
            ...REVALIDATE_GROUPS.licitacoes,
            ...REVALIDATE_GROUPS.contratos,
            ...REVALIDATE_GROUPS.documentos,
            "/transparencia/atas-registro",
            "/transparencia/plano-contratacao",
        ]);
        return jsonNoStore(result, { status: result.status === "conflito" ? 409 : 200 });
    }

    if (action === "verificar_documentos") {
        const res = await verificarDocumentosPendentes(30);
        return jsonNoStore(res);
    }

    if (action === "salvar_config") {
        const updates = [
            { chave: "pncp_data_inicial", valor: String(body.dataInicial || "2023-01-01") },
            { chave: "pncp_sobreposicao_dias", valor: String(body.sobreposicaoDias || "3") },
            { chave: "pncp_horario_agendamento", valor: String(body.horarioAgendamento || "02:00") },
        ];
        for (const u of updates) {
            await prisma.configuracao.upsert({
                where: { chave: u.chave },
                update: { valor: u.valor, grupo: "pncp" },
                create: { chave: u.chave, valor: u.valor, grupo: "pncp" },
            });
        }
        return jsonNoStore({ ok: true });
    }

    if (action === "validar_orgao") {
        const cnpj = String(body.cnpj || "").replace(/\D/g, "");
        if (cnpj.length !== 14) return jsonNoStore({ erro: "CNPJ inválido" }, { status: 400 });
        const [orgaoRes, unidRes] = await Promise.all([fetchOrgaoPncp(cnpj), fetchUnidadesOrgaoPncp(cnpj)]);
        if (!orgaoRes.data) return jsonNoStore({ erro: orgaoRes.error || "Órgão não encontrado no PNCP" }, { status: 404 });
        const unidades = Array.isArray(unidRes.data)
            ? unidRes.data.map((u: any) => ({
                  codigoUnidade: String(u.codigoUnidade),
                  nomeUnidade: String(u.nomeUnidade),
                  codigoIbge: u.municipio?.codigoIbge,
                  uf: u.municipio?.uf?.siglaUF,
                  ativo: Boolean(u.statusAtivo ?? true),
              }))
            : [];
        const saved = await prisma.pncpOrgaoAutorizado.upsert({
            where: { cnpj },
            update: {
                razaoSocial: String(orgaoRes.data.razaoSocial || "Órgão PNCP"),
                codigoIbge: String(unidades[0]?.codigoIbge || body.codigoIbge || "2412906"),
                uf: String(unidades[0]?.uf || "RN"),
                unidadesJson: JSON.stringify(unidades),
                ativo: true,
            },
            create: {
                cnpj,
                razaoSocial: String(orgaoRes.data.razaoSocial || "Órgão PNCP"),
                codigoIbge: String(unidades[0]?.codigoIbge || body.codigoIbge || "2412906"),
                uf: String(unidades[0]?.uf || "RN"),
                unidadesJson: JSON.stringify(unidades),
                ativo: true,
            },
        });
        return jsonNoStore({ ok: true, orgao: saved });
    }

    if (action === "resolver_correspondencia") {
        const { id, decisao } = body;
        if (!id || !["aprovada", "rejeitada"].includes(decisao)) {
            return jsonNoStore({ erro: "Parâmetros inválidos" }, { status: 400 });
        }
        const corr = await prisma.pncpCorrespondencia.update({
            where: { id },
            data: {
                status: decisao,
                revisadoPor: auth.user?.nome || auth.user?.email || "Admin",
                revisadoEm: new Date(),
            },
        });
        return jsonNoStore({ ok: true, correspondencia: corr });
    }

    return jsonNoStore({ erro: "Ação não reconhecida" }, { status: 400 });
}
