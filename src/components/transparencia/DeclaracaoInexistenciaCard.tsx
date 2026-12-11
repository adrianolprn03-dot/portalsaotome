"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
    ShieldCheck,
    FileDown,
    Calendar,
    Building2,
    UserCheck,
    Scale,
    ExternalLink,
    AlertTriangle,
    Clock,
    RefreshCw,
} from "lucide-react";
import { obterModeloDeclaracao } from "@/lib/declaracoes-catalogo";
import { exportToPDF } from "@/lib/exportUtils";
import { MUNICIPIO } from "@/config/municipio";

export interface DeclaracaoPublica {
    id: string;
    modulo: string;
    criterioPntp: string | null;
    orgaoResponsavel: string;
    exercicio: number;
    competencia: string | null;
    tipoSituacao: string;
    textoDeclaracao: string;
    fundamentoLegal: string | null;
    responsavelNome: string;
    responsavelCargo: string | null;
    arquivoAssinadoUrl: string | null;
    dataEmissao: string;
    dataConferencia: string;
    situacaoPublicacao?: string;
    ativa: boolean;
}

interface DeclaracaoInexistenciaCardProps {
    modulo: string;
    criterioPntp?: string;
    exercicio?: number | string;
    declaracaoInicial?: DeclaracaoPublica | null;
    /** Mantido apenas para compatibilidade de assinatura; nunca é usado como declaração oficial. */
    tituloFallback?: string;
    /** Mantido apenas para compatibilidade de assinatura; nunca gera declaração oficial automática. */
    textoFallback?: string;
    ocultarSeVazio?: boolean;
    compacto?: boolean;
    erroConsulta?: boolean;
    mensagemErro?: string;
    onRetry?: () => void;
    exibirPendenteSeSemDeclaracao?: boolean;
}

function declaracaoCompativelComPeriodo(
    dec: DeclaracaoPublica | null | undefined,
    exercicio?: number | string
): dec is DeclaracaoPublica {
    if (!dec) return false;
    if (!dec.ativa) return false;
    if (dec.situacaoPublicacao && dec.situacaoPublicacao !== "publicado") return false;
    if (!dec.textoDeclaracao?.trim() || !dec.orgaoResponsavel?.trim() || !dec.responsavelNome?.trim()) {
        return false;
    }

    const exStr = exercicio !== undefined && exercicio !== null ? String(exercicio).trim() : "";
    if (exStr && exStr.toUpperCase() !== "TODOS") {
        const anoNum = parseInt(exStr, 10);
        if (!Number.isNaN(anoNum)) {
            const matchAno = dec.exercicio === anoNum;
            const matchComp = new RegExp(`\\b${anoNum}\\b`).test(dec.competencia || "");
            if (!matchAno && !matchComp) return false;
        }
    }

    return true;
}

export default function DeclaracaoInexistenciaCard({
    modulo,
    criterioPntp,
    exercicio,
    declaracaoInicial = null,
    tituloFallback,
    ocultarSeVazio = false,
    compacto = false,
    erroConsulta = false,
    mensagemErro,
    onRetry,
    exibirPendenteSeSemDeclaracao = true,
}: DeclaracaoInexistenciaCardProps) {
    const modelo = obterModeloDeclaracao(modulo || criterioPntp);
    const [declaracao, setDeclaracao] = useState<DeclaracaoPublica | null>(
        declaracaoCompativelComPeriodo(declaracaoInicial, exercicio) ? declaracaoInicial : null
    );
    const [carregado, setCarregado] = useState<boolean>(Boolean(declaracaoInicial));
    const [erroFetch, setErroFetch] = useState<boolean>(false);
    const [retryTick, setRetryTick] = useState<number>(0);

    const fetchDeclaracao = useCallback(async () => {
        if (erroConsulta) {
            setCarregado(true);
            return;
        }

        if (declaracaoInicial) {
            setDeclaracao(
                declaracaoCompativelComPeriodo(declaracaoInicial, exercicio) ? declaracaoInicial : null
            );
            setErroFetch(false);
            setCarregado(true);
            return;
        }

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 12000);

        setCarregado(false);
        setErroFetch(false);

        try {
            const params = new URLSearchParams();
            params.set("modulo", modulo);
            params.set("apenasAtivas", "true");
            if (criterioPntp) params.set("criterioPntp", criterioPntp);
            const exStr = exercicio !== undefined && exercicio !== null ? String(exercicio).trim() : "";
            if (exStr && exStr.toUpperCase() !== "TODOS") {
                params.set("exercicio", exStr);
            }

            const res = await fetch(`/api/declaracoes?${params.toString()}`, {
                cache: "no-store",
                signal: controller.signal,
            });
            if (!res.ok) {
                throw new Error(`HTTP ${res.status}`);
            }

            const data = await res.json();
            const items: DeclaracaoPublica[] = Array.isArray(data.items) ? data.items : [];
            const valida = items.find((item) => declaracaoCompativelComPeriodo(item, exercicio)) || null;
            setDeclaracao(valida);
        } catch {
            setDeclaracao(null);
            setErroFetch(true);
        } finally {
            clearTimeout(timeoutId);
            setCarregado(true);
        }
    }, [modulo, criterioPntp, exercicio, declaracaoInicial, erroConsulta]);

    useEffect(() => {
        fetchDeclaracao();
    }, [fetchDeclaracao, retryTick]);

    const declaracaoValida = useMemo(
        () => (declaracaoCompativelComPeriodo(declaracao, exercicio) ? declaracao : null),
        [declaracao, exercicio]
    );

    const handleRetry = () => {
        if (onRetry) {
            onRetry();
        }
        setRetryTick((prev) => prev + 1);
    };

    // ESTADO 4 — ERRO DE CONSULTA
    if (erroConsulta || erroFetch) {
        return (
            <section
                aria-label="Indisponibilidade temporária na consulta"
                className="bg-amber-50/80 rounded-3xl border border-amber-200 shadow-sm p-6 sm:p-8"
            >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-4">
                        <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 border border-amber-200 flex items-center justify-center shrink-0">
                            <AlertTriangle className="w-6 h-6" />
                        </div>
                        <div className="space-y-1">
                            <span className="inline-block px-2.5 py-0.5 rounded-full bg-amber-200/80 text-amber-950 text-[10px] font-black uppercase tracking-wider">
                                Indisponibilidade Temporária
                            </span>
                            <h3 className="text-base sm:text-lg font-black text-slate-900">
                                Não foi possível concluir a consulta no momento
                            </h3>
                            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                                {mensagemErro ||
                                    "Ocorreu uma falha de comunicação ou indisponibilidade temporária ao consultar os registros oficiais. Esta condição não representa inexistência de dados."}
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={handleRetry}
                        className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center justify-center gap-2 shadow-sm transition cursor-pointer shrink-0"
                    >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Tentar novamente
                    </button>
                </div>
            </section>
        );
    }

    if (!carregado) {
        return (
            <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center shadow-sm">
                <p className="text-xs font-bold text-slate-500">
                    Verificando registros e declarações oficiais publicadas...
                </p>
            </div>
        );
    }

    // ESTADO 3 — INFORMAÇÃO PENDENTE DE PUBLICAÇÃO (sem registros e sem declaração aprovada)
    if (!declaracaoValida) {
        if (ocultarSeVazio || !exibirPendenteSeSemDeclaracao) {
            return null;
        }

        const periodoLabel =
            exercicio && String(exercicio).toUpperCase() !== "TODOS"
                ? `para o exercício ${exercicio}`
                : "para os filtros selecionados";

        return (
            <section
                aria-label="Informação pendente de publicação"
                className="bg-slate-50/80 rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8"
            >
                <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-slate-200/70 text-slate-600 border border-slate-300/70 flex items-center justify-center shrink-0">
                        <Clock className="w-6 h-6" />
                    </div>
                    <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-800 text-[10px] font-black uppercase tracking-wider">
                                Pendente de Publicação
                            </span>
                            {(criterioPntp || modelo.criterioPntp) && (
                                <span className="px-2.5 py-0.5 rounded-full bg-white text-slate-700 border border-slate-200 text-[10px] font-bold uppercase">
                                    Critério {criterioPntp || modelo.criterioPntp}
                                </span>
                            )}
                        </div>
                        <h3 className="text-base sm:text-lg font-black text-slate-900">
                            {tituloFallback || modelo.titulo} — Informação pendente de publicação
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                            Não existem registros publicados nem declaração formal de inexistência cadastrada e aprovada pela Administração Municipal {periodoLabel}. Caso deseje solicitar esclarecimentos formais, utilize o canal e-SIC ou a Ouvidoria Municipal.
                        </p>
                    </div>
                </div>
            </section>
        );
    }

    // ESTADO 2 — INEXISTÊNCIA FORMALMENTE DECLARADA (somente registro aprovado no banco)
    const anoRef = declaracaoValida.exercicio;
    const competenciaRef = declaracaoValida.competencia || "Exercício Anual";
    const criterioEfetivo = declaracaoValida.criterioPntp || criterioPntp || modelo.criterioPntp;
    const orgaoRef = declaracaoValida.orgaoResponsavel;
    const responsavelRef = declaracaoValida.responsavelNome;
    const cargoRef = declaracaoValida.responsavelCargo;
    const fundamentoRef = declaracaoValida.fundamentoLegal || modelo.fundamentoLegalPadrao;
    const textoOficial = declaracaoValida.textoDeclaracao;
    const tipoLabel =
        declaracaoValida.tipoSituacao === "nao_aplicavel"
            ? "Declaração de Não Aplicabilidade Legal"
            : "Declaração Oficial de Inexistência / Não Ocorrência";

    const dataEmissaoFormatada = new Date(declaracaoValida.dataEmissao).toLocaleDateString("pt-BR");
    const dataConferenciaFormatada = new Date(
        declaracaoValida.dataConferencia || declaracaoValida.dataEmissao
    ).toLocaleDateString("pt-BR");

    const handleDownloadPDF = () => {
        const rows = [
            {
                "Referência": "Ente Público",
                "Informação Oficial": `${MUNICIPIO.nomeCompleto} (${MUNICIPIO.uf}) — CNPJ ${MUNICIPIO.cnpj}`,
            },
            {
                "Referência": "Tipo de Ato",
                "Informação Oficial": tipoLabel,
            },
            {
                "Referência": "Módulo / Assunto",
                "Informação Oficial": `${declaracaoValida.modulo} — ${tituloFallback || modelo.titulo}`,
            },
            {
                "Referência": "Critério PNTP 2026",
                "Informação Oficial": criterioEfetivo ? `Critério ${criterioEfetivo}` : "PNTP 2026",
            },
            {
                "Referência": "Exercício / Período de Abrangência",
                "Informação Oficial": `${anoRef}${competenciaRef ? ` • ${competenciaRef}` : ""}`,
            },
            {
                "Referência": "Situação de Publicação",
                "Informação Oficial": (declaracaoValida.situacaoPublicacao || "publicado").toUpperCase(),
            },
            {
                "Referência": "Texto Oficial Aprovado",
                "Informação Oficial": textoOficial,
            },
            {
                "Referência": "Fundamentação Legal",
                "Informação Oficial": fundamentoRef,
            },
            {
                "Referência": "Órgão Responsável",
                "Informação Oficial": orgaoRef,
            },
            {
                "Referência": "Responsável pela Emissão",
                "Informação Oficial": `${responsavelRef}${cargoRef ? ` — ${cargoRef}` : ""}`,
            },
            {
                "Referência": "Data de Emissão",
                "Informação Oficial": dataEmissaoFormatada,
            },
            {
                "Referência": "Data de Conferência",
                "Informação Oficial": dataConferenciaFormatada,
            },
        ];

        exportToPDF(
            rows,
            `declaracao_oficial_${modulo}_${anoRef}_sao_tome`,
            `${tipoLabel} — ${tituloFallback || modelo.titulo}`,
            {
                orgao: orgaoRef,
                periodo: `${anoRef} (${competenciaRef})`,
                fonte: "Portal da Transparência — Declaração Oficial Cadastrada",
            }
        );
    };

    return (
        <section
            aria-label={tipoLabel}
            className="bg-white rounded-3xl border border-[#bae6fd] shadow-sm overflow-hidden"
        >
            <div className="h-1.5 w-full bg-gradient-to-r from-[#01b0ef] via-[#38bdf8] to-[#fdb913]" />

            <div className={compacto ? "p-5 sm:p-6 space-y-4" : "p-6 sm:p-8 space-y-6"}>
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-5">
                    <div className="flex items-start gap-4">
                        <div className="w-12 h-12 rounded-2xl bg-[#eefaff] text-[#01b0ef] border border-[#bae6fd] flex items-center justify-center shrink-0">
                            <ShieldCheck className="w-6 h-6" />
                        </div>
                        <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#fdb913] text-slate-900 text-[10px] font-black uppercase tracking-wider">
                                    {tipoLabel} • PNTP 2026
                                </span>
                                {criterioEfetivo && (
                                    <span className="px-2.5 py-1 rounded-full bg-[#eefaff] text-[#0284c7] border border-[#bae6fd] text-[10px] font-black uppercase">
                                        Critério {criterioEfetivo}
                                    </span>
                                )}
                                <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                                    Exercício {anoRef}
                                    {competenciaRef && competenciaRef !== String(anoRef)
                                        ? ` • ${competenciaRef}`
                                        : ""}
                                </span>
                            </div>

                            <h3 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                                {tituloFallback || modelo.titulo}
                            </h3>
                            <p className="text-xs text-slate-500 font-medium">
                                {MUNICIPIO.nomeCompleto} ({MUNICIPIO.uf}) • CNPJ {MUNICIPIO.cnpj}
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {declaracaoValida.arquivoAssinadoUrl && (
                            <a
                                href={declaracaoValida.arquivoAssinadoUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-4 py-2.5 rounded-xl bg-[#fdb913] hover:bg-[#e5a60d] text-slate-900 text-xs font-black flex items-center gap-2 shadow-sm transition cursor-pointer"
                            >
                                <ExternalLink className="w-3.5 h-3.5" />
                                PDF Assinado
                            </a>
                        )}
                        <button
                            type="button"
                            onClick={handleDownloadPDF}
                            className="px-4 py-2.5 rounded-xl bg-[#01b0ef] hover:bg-[#0098d4] text-white text-xs font-bold flex items-center gap-2 shadow-sm transition cursor-pointer"
                        >
                            <FileDown className="w-4 h-4" />
                            Baixar Declaração Oficial (PDF)
                        </button>
                    </div>
                </div>

                <div className="bg-[#f4fbff] rounded-2xl p-5 sm:p-6 border border-[#d8eef9]">
                    <p className="text-sm sm:text-base text-slate-800 font-medium leading-relaxed">
                        {textoOficial}
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                    <div className="bg-slate-50/80 rounded-xl p-3.5 border border-slate-200/80 flex items-start gap-2.5">
                        <Building2 className="w-4 h-4 text-[#01b0ef] shrink-0 mt-0.5" />
                        <div>
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">
                                Órgão Responsável
                            </span>
                            <span className="font-bold text-slate-800">{orgaoRef}</span>
                        </div>
                    </div>

                    <div className="bg-slate-50/80 rounded-xl p-3.5 border border-slate-200/80 flex items-start gap-2.5">
                        <UserCheck className="w-4 h-4 text-[#01b0ef] shrink-0 mt-0.5" />
                        <div>
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">
                                Emissão e Conferência
                            </span>
                            <span className="font-bold text-slate-800 block">
                                {responsavelRef}
                                {cargoRef ? ` (${cargoRef})` : ""}
                            </span>
                            <span className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                                <Calendar className="w-3 h-3" /> Emitida em {dataEmissaoFormatada}
                            </span>
                        </div>
                    </div>

                    <div className="bg-slate-50/80 rounded-xl p-3.5 border border-slate-200/80 flex items-start gap-2.5">
                        <Scale className="w-4 h-4 text-[#01b0ef] shrink-0 mt-0.5" />
                        <div>
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">
                                Fundamentação Legal
                            </span>
                            <span className="font-semibold text-slate-700 leading-snug block">
                                {fundamentoRef}
                            </span>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
