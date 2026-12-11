"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import BannerPNTP from "@/components/transparencia/BannerPNTP";
import DataAtualizacao from "@/components/transparencia/DataAtualizacao";
import { 
    FaShieldAlt, FaExternalLinkAlt, FaCheckCircle, FaSearch, 
    FaFilePdf, FaFileExcel, FaFileCsv, FaCode, FaTools
} from "react-icons/fa";
import { FaArrowRight } from "react-icons/fa6";
import {
    CATALOGO_CRITERIOS_PNTP_2026,
    RADAR_ATRICON_2026_RESUMO,
    RADAR_2026_VALIDACAO_POR_CODIGO,
} from "@/lib/pntp-catalog";
import { exportToCSV, exportToJSON, exportToPDF, exportToXLSX } from "@/lib/exportUtils";
import { MUNICIPIO } from "@/config/municipio";

const DIMENSOES_LISTA = Array.from(new Set(CATALOGO_CRITERIOS_PNTP_2026.map(c => c.dimensao)));

export default function RadarPage() {
    const [busca, setBusca] = useState("");
    const [dimensaoFiltro, setDimensaoFiltro] = useState("TODAS");
    const [classificacaoFiltro, setClassificacaoFiltro] = useState("TODAS");
    const [statusRadarFiltro, setStatusRadarFiltro] = useState<"TODOS" | "ATENDIDO_RADAR" | "ADEQUACAO_POS_RADAR">("TODOS");

    const filtrados = useMemo(() => {
        return CATALOGO_CRITERIOS_PNTP_2026.filter((c) => {
            const b = busca.toLowerCase();
            const matchBusca = !busca || 
                c.codigo.toLowerCase().includes(b) || 
                c.titulo.toLowerCase().includes(b) || 
                c.textoIntegral.toLowerCase().includes(b) ||
                c.dimensao.toLowerCase().includes(b);

            const matchDimensao = dimensaoFiltro === "TODAS" || c.dimensao === dimensaoFiltro;
            const matchClassificacao = classificacaoFiltro === "TODAS" || c.classificacao === classificacaoFiltro;
            const pendenciaRadar = RADAR_2026_VALIDACAO_POR_CODIGO[c.codigo];
            const matchRadar =
                statusRadarFiltro === "TODOS" ||
                (statusRadarFiltro === "ATENDIDO_RADAR" && !pendenciaRadar) ||
                (statusRadarFiltro === "ADEQUACAO_POS_RADAR" && Boolean(pendenciaRadar));

            return matchBusca && matchDimensao && matchClassificacao && matchRadar;
        });
    }, [busca, dimensaoFiltro, classificacaoFiltro, statusRadarFiltro]);

    const stats = useMemo(() => {
        const total = CATALOGO_CRITERIOS_PNTP_2026.length;
        const essenciais = CATALOGO_CRITERIOS_PNTP_2026.filter(c => c.classificacao === "ESSENCIAL").length;
        const obrigatorios = CATALOGO_CRITERIOS_PNTP_2026.filter(c => c.classificacao === "OBRIGATORIO").length;
        const recomendados = CATALOGO_CRITERIOS_PNTP_2026.filter(c => c.classificacao === "RECOMENDADO").length;
        return { total, essenciais, obrigatorios, recomendados };
    }, []);

    const baseSiteUrl =
        typeof window !== "undefined" && window.location.origin
            ? window.location.origin.replace(/\/$/, "")
            : "https://saotome.rn.gov.br";

    const handleExport = (format: "pdf" | "csv" | "json" | "xlsx") => {
        const payload = filtrados.map((c) => {
            const val = RADAR_2026_VALIDACAO_POR_CODIGO[c.codigo];
            return {
                "Código": c.codigo,
                "Dimensão": c.dimensao,
                "Classificação": c.classificacao,
                "Critério / Requisito": c.textoIntegral,
                "Secretaria Responsável": c.secretariaResponsavel,
                "Página Pública no Portal": `${baseSiteUrl}${c.paginaPublica}`,
                "Validação Radar 2026": val
                    ? `${val.statusRadar === "NAO_ATENDE" ? "Não atende" : "Parcial"} (${val.resumoSubitens})`
                    : "Atendido no Radar 2026",
                "Situação Atual no Portal": val ? "Adequado pós-Radar 2026" : "Atendido",
            };
        });

        const filename = `matriz_criterios_pntp_2026_${MUNICIPIO.nome.toLowerCase()}`;
        const title = `Matriz Oficial de Critérios PNTP 2026 – Executivo Municipal – ${MUNICIPIO.nome}/${MUNICIPIO.uf}`;
        const meta = {
            titulo: title,
            fonte: "Radar Nacional de Transparência Pública (ATRICON / TCE-RN)",
            filtros: `Dimensão=${dimensaoFiltro} | Classificação=${classificacaoFiltro} | StatusRadar=${statusRadarFiltro}`,
        };

        if (format === "csv") exportToCSV(payload, filename, meta);
        else if (format === "json") exportToJSON(payload, filename, meta);
        else if (format === "xlsx") exportToXLSX(payload, filename, meta);
        else exportToPDF(payload, filename, title, meta);
    };

    return (
        <div className="min-h-screen bg-[#f4fbff]">
            <PageHeader
                title="Radar Nacional de Transparência Pública"
                subtitle="Matriz completa de conformidade do Executivo Municipal conforme a Cartilha PNTP 2026 e Ficha Oficial da ATRICON / Tribunais de Contas."
                icon={<FaShieldAlt />}
                breadcrumbs={[
                    { label: "Início", href: "/" },
                    { label: "Transparência", href: "/transparencia" },
                    { label: "Radar PNTP 2026" }
                ]}
            />

            {/* Banner Institucional de Meta */}
            <div className="bg-white border-b border-[#e2e8f0] py-3.5 shadow-xs">
                <div className="site-container flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2 font-bold text-slate-900">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#fdb913] animate-pulse" />
                        <span>Ciclo de Avaliação PNTP 2026 · ATRICON / TCE-RN / TCU</span>
                        <span className="hidden sm:inline text-slate-600">· Todos os 96 Critérios da Cartilha Mapeados</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <Link
                            href={RADAR_ATRICON_2026_RESUMO.urlOficial}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#01b0ef] text-white hover:bg-[#0098d4] rounded-lg font-bold transition-colors"
                        >
                            <span>Acessar Radar ATRICON (São Tomé/RN)</span>
                            <FaExternalLinkAlt size={10} />
                        </Link>
                    </div>
                </div>
            </div>

            <main className="site-container py-8 space-y-8">
                {/* 0. PLACAR OFICIAL DA VALIDAÇÃO ATRICON 2026 */}
                <section className="bg-gradient-to-br from-[#0F172A] via-[#0f2942] to-[#01557d] text-white rounded-3xl p-6 sm:p-8 shadow-xl space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <span className="text-[10px] font-black uppercase tracking-widest text-amber-300 block mb-1">
                                Resultado Oficial Validado • Painel ATRICON {RADAR_ATRICON_2026_RESUMO.ciclo}
                            </span>
                            <h2 className="text-xl sm:text-2xl font-black">
                                {RADAR_ATRICON_2026_RESUMO.entidade} — Plano de Adequação PNTP 2026
                            </h2>
                        </div>
                        <span className="px-4 py-1.5 rounded-full bg-amber-400 text-slate-950 text-xs font-black uppercase tracking-wider">
                            Selo {RADAR_ATRICON_2026_RESUMO.selo}
                        </span>
                    </div>

                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-2xl p-4">
                            <span className="text-[10px] uppercase tracking-wider text-blue-200 font-bold block">
                                Índice Geral (Validação)
                            </span>
                            <span className="text-2xl font-black text-white">
                                {RADAR_ATRICON_2026_RESUMO.notaFinal.toFixed(2).replace(".", ",")}%
                            </span>
                        </div>
                        <div className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-2xl p-4">
                            <span className="text-[10px] uppercase tracking-wider text-blue-200 font-bold block">
                                Essenciais (Validação)
                            </span>
                            <span className="text-2xl font-black text-amber-300">
                                {RADAR_ATRICON_2026_RESUMO.essenciaisPct.toFixed(2).replace(".", ",")}%
                            </span>
                        </div>
                        <div className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-2xl p-4">
                            <span className="text-[10px] uppercase tracking-wider text-blue-200 font-bold block">
                                Atendidos na Validação
                            </span>
                            <span className="text-2xl font-black text-emerald-300">
                                {RADAR_ATRICON_2026_RESUMO.criteriosAtendidosRadar} critérios
                            </span>
                        </div>
                        <div className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-2xl p-4">
                            <span className="text-[10px] uppercase tracking-wider text-blue-200 font-bold block">
                                Adequados Pós-Radar 2026
                            </span>
                            <span className="text-2xl font-black text-sky-300">
                                {RADAR_ATRICON_2026_RESUMO.criteriosPendenciaRadar} critérios
                            </span>
                        </div>
                    </div>
                </section>

                <DataAtualizacao
                    dataAtualizacao={RADAR_ATRICON_2026_RESUMO.dataReferencia}
                    fonte="Matriz PNTP 2026 / Painel ATRICON — Entidade nº 4911"
                    variant="inline"
                />
                
                {/* 1. CARDS DE RESUMO DA MATRIZ */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div className="bg-white rounded-2xl border border-[#e2e8f0] p-5 shadow-sm">
                        <div className="text-[10px] font-extrabold text-slate-600 uppercase tracking-wider mb-1">
                            Total de Critérios
                        </div>
                        <div className="text-2xl sm:text-3xl font-black text-slate-900">
                            {stats.total}
                        </div>
                        <div className="text-[11px] text-slate-600 mt-0.5 font-medium">
                            19 Dimensões Avaliadas
                        </div>
                    </div>

                    <div className="bg-white rounded-2xl border border-[#e2e8f0] p-5 shadow-sm">
                        <div className="text-[10px] font-extrabold text-rose-600 uppercase tracking-wider mb-1">
                            Critérios Essenciais
                        </div>
                        <div className="text-2xl sm:text-3xl font-black text-rose-700">
                            {stats.essenciais}
                        </div>
                        <div className="text-[11px] text-slate-600 mt-0.5 font-medium">
                            Itens de Cumprimento Crítico
                        </div>
                    </div>

                    <div className="bg-white rounded-2xl border border-[#e2e8f0] p-5 shadow-sm">
                        <div className="text-[10px] font-extrabold text-[#01b0ef] uppercase tracking-wider mb-1">
                            Critérios Obrigatórios
                        </div>
                        <div className="text-2xl sm:text-3xl font-black text-[#01b0ef]">
                            {stats.obrigatorios}
                        </div>
                        <div className="text-[11px] text-slate-600 mt-0.5 font-medium">
                            Obrigações Legais Específicas
                        </div>
                    </div>

                    <div className="bg-white rounded-2xl border border-[#e2e8f0] p-5 shadow-sm">
                        <div className="text-[10px] font-extrabold text-amber-600 uppercase tracking-wider mb-1">
                            Critérios Recomendados
                        </div>
                        <div className="text-2xl sm:text-3xl font-black text-amber-700">
                            {stats.recomendados}
                        </div>
                        <div className="text-[11px] text-slate-600 mt-0.5 font-medium">
                            Boas Práticas de Governança
                        </div>
                    </div>
                </div>

                {/* 2. BARRA DE FILTROS E PESQUISA */}
                <div className="bg-white rounded-2xl border border-[#e2e8f0] p-5 shadow-sm space-y-4">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        {/* Campo de Busca */}
                        <div className="flex-1 relative">
                            <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                            <input
                                type="text"
                                value={busca}
                                onChange={(e) => setBusca(e.target.value)}
                                placeholder="Buscar por código (ex: 1.1, 7.2, 18.5), título ou palavras-chave..."
                                className="w-full pl-10 pr-4 py-2.5 bg-[#f4fbff] border border-[#e2e8f0] rounded-xl text-xs font-medium text-slate-900 outline-none focus:border-[#01b0ef] focus:bg-white transition-all"
                            />
                        </div>

                        {/* Filtro de Dimensões */}
                        <div className="w-full lg:w-72">
                            <select
                                value={dimensaoFiltro}
                                onChange={(e) => setDimensaoFiltro(e.target.value)}
                                className="w-full bg-[#f4fbff] border border-[#e2e8f0] rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900 outline-none cursor-pointer focus:border-[#01b0ef]"
                            >
                                <option value="TODAS">Todas as 19 Dimensões</option>
                                {DIMENSOES_LISTA.map((d) => (
                                    <option key={d} value={d}>{d}</option>
                                ))}
                            </select>
                        </div>

                        {/* Filtro de Classificação */}
                        <div className="w-full lg:w-56">
                            <select
                                value={classificacaoFiltro}
                                onChange={(e) => setClassificacaoFiltro(e.target.value)}
                                className="w-full bg-[#f4fbff] border border-[#e2e8f0] rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900 outline-none cursor-pointer focus:border-[#01b0ef]"
                            >
                                <option value="TODAS">Todas as Classificações</option>
                                <option value="ESSENCIAL">Apenas Essenciais</option>
                                <option value="OBRIGATORIO">Apenas Obrigatórios</option>
                                <option value="RECOMENDADO">Apenas Recomendados</option>
                            </select>
                        </div>

                        {/* Filtro de Status Radar 2026 */}
                        <div className="w-full lg:w-56">
                            <select
                                value={statusRadarFiltro}
                                onChange={(e) => setStatusRadarFiltro(e.target.value as any)}
                                aria-label="Filtrar por situação no Radar 2026"
                                className="w-full bg-[#f4fbff] border border-[#e2e8f0] rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900 outline-none cursor-pointer focus:border-[#01b0ef]"
                            >
                                <option value="TODOS">Todos os Status Radar</option>
                                <option value="ATENDIDO_RADAR">Atendido no Radar 2026 ({RADAR_ATRICON_2026_RESUMO.criteriosAtendidosRadar})</option>
                                <option value="ADEQUACAO_POS_RADAR">Adequado pós-Radar 2026 ({RADAR_ATRICON_2026_RESUMO.criteriosPendenciaRadar})</option>
                            </select>
                        </div>

                        {/* Botões de Exportação */}
                        <div className="flex items-center gap-1.5 shrink-0">
                            <button
                                onClick={() => handleExport("pdf")}
                                className="p-2.5 bg-white hover:bg-red-50 text-red-600 border border-[#e2e8f0] rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1 cursor-pointer"
                                title="Exportar PDF"
                            >
                                <FaFilePdf size={13} />
                                <span className="hidden sm:inline">PDF</span>
                            </button>
                            <button
                                onClick={() => handleExport("xlsx")}
                                className="p-2.5 bg-white hover:bg-emerald-50 text-emerald-600 border border-[#e2e8f0] rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1 cursor-pointer"
                                title="Exportar Excel"
                            >
                                <FaFileExcel size={13} />
                                <span className="hidden sm:inline">Excel</span>
                            </button>
                            <button
                                onClick={() => handleExport("csv")}
                                className="p-2.5 bg-white hover:bg-blue-50 text-blue-600 border border-[#e2e8f0] rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1 cursor-pointer"
                                title="Exportar CSV"
                            >
                                <FaFileCsv size={13} />
                                <span className="hidden sm:inline">CSV</span>
                            </button>
                            <button
                                onClick={() => handleExport("json")}
                                className="p-2.5 bg-white hover:bg-slate-100 text-slate-700 border border-[#e2e8f0] rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1 cursor-pointer"
                                title="Exportar JSON"
                            >
                                <FaCode size={13} />
                                <span className="hidden sm:inline">JSON</span>
                            </button>
                        </div>
                    </div>

                    {/* Resumo dos Filtros Ativos */}
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                        <div>
                            Exibindo <strong>{filtrados.length}</strong> de <strong>{CATALOGO_CRITERIOS_PNTP_2026.length}</strong> critérios
                        </div>
                        {(busca || dimensaoFiltro !== "TODAS" || classificacaoFiltro !== "TODAS" || statusRadarFiltro !== "TODOS") && (
                            <button
                                onClick={() => {
                                    setBusca("");
                                    setDimensaoFiltro("TODAS");
                                    setClassificacaoFiltro("TODAS");
                                    setStatusRadarFiltro("TODOS");
                                }}
                                className="text-[#01b0ef] font-bold hover:underline cursor-pointer"
                            >
                                Limpar filtros
                            </button>
                        )}
                    </div>
                </div>

                {/* 3. GRADE DE CARDS DOS CRITÉRIOS (DESIGN PRINCIPAL) */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {filtrados.map((c) => {
                        const isEssencial = c.classificacao === "ESSENCIAL";
                        const isObrigatorio = c.classificacao === "OBRIGATORIO";

                        return (
                            <div
                                key={c.codigo}
                                className="bg-white rounded-2xl border border-[#e2e8f0] hover:border-[#01b0ef] shadow-sm hover:shadow-md transition-all duration-200 p-5 flex flex-col justify-between group"
                            >
                                <div>
                                    {/* Topo do Card: Código e Badges */}
                                    <div className="flex items-center justify-between gap-2 mb-3">
                                        <div className="flex items-center gap-2">
                                            <span className="w-8 h-8 rounded-xl bg-blue-50 text-[#01b0ef] font-black text-xs flex items-center justify-center border border-blue-100 group-hover:bg-[#01b0ef] group-hover:text-white transition-colors">
                                                {c.codigo}
                                            </span>
                                            <span className="text-[10px] font-bold text-slate-600 truncate max-w-[150px]">
                                                {c.dimensao}
                                            </span>
                                        </div>

                                        <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                                            isEssencial 
                                                ? "bg-rose-100 text-rose-800 border border-rose-200" 
                                                : isObrigatorio 
                                                ? "bg-blue-100 text-[#01b0ef] border border-blue-200" 
                                                : "bg-amber-100 text-amber-800 border border-amber-200"
                                        }`}>
                                            {c.classificacao}
                                        </span>
                                    </div>

                                    {/* Título e Texto do Requisito */}
                                    <h3 className="text-sm font-extrabold text-slate-900 group-hover:text-[#01b0ef] transition-colors leading-snug mb-2">
                                        {c.titulo}
                                    </h3>

                                    <p className="text-xs text-slate-600 leading-relaxed mb-4">
                                        {c.textoIntegral}
                                    </p>

                                    {/* Pilares Exigidos */}
                                    <div className="flex flex-wrap gap-1 mb-4">
                                        {c.exigenciasCartilha.map((ex) => (
                                            <span 
                                                key={ex} 
                                                className="text-[9px] font-bold px-2 py-0.5 rounded-md bg-[#f4fbff] text-slate-600 border border-[#e2e8f0]"
                                            >
                                                ✓ {ex}
                                            </span>
                                        ))}
                                    </div>
                                </div>

                                {/* Rodapé do Card com Link Direto para a Página */}
                                <div className="pt-3 border-t border-[#e2e8f0] space-y-2">
                                    {RADAR_2026_VALIDACAO_POR_CODIGO[c.codigo] && (
                                        <div className="text-[10px] font-mono text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1">
                                            Radar 2026: {RADAR_2026_VALIDACAO_POR_CODIGO[c.codigo].resumoSubitens}
                                        </div>
                                    )}
                                    <div className="flex items-center justify-between">
                                        {RADAR_2026_VALIDACAO_POR_CODIGO[c.codigo] ? (
                                            <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#01557d]">
                                                <FaTools size={11} className="text-[#01b0ef]" />
                                                <span>Adequado pós-Radar 2026</span>
                                            </div>
                                        ) : (
                                            <div className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-700">
                                                <FaCheckCircle size={11} className="text-emerald-500" />
                                                <span>Atendido no Radar 2026</span>
                                            </div>
                                        )}

                                        <Link
                                            href={c.paginaPublica}
                                            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#01b0ef] hover:text-[#01b0ef] transition-colors"
                                        >
                                            <span>Acessar no Portal</span>
                                            <FaArrowRight size={10} className="group-hover:translate-x-0.5 transition-transform" />
                                        </Link>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>

                <BannerPNTP />
            </main>
        </div>
    );
}
