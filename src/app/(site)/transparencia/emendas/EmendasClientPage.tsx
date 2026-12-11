"use client";
import { useState, useMemo } from "react";
import { 
    FaSearch, FaFilter, FaTimes, FaDownload, 
    FaExternalLinkAlt, FaChevronRight, FaFileInvoiceDollar, 
    FaCalendar, FaUserTie, FaTags, FaSyncAlt, FaCheckCircle,
    FaLandmark, FaExchangeAlt, FaTable, FaChartLine, FaChartPie
} from "react-icons/fa";
import { FaBuildingColumns } from "react-icons/fa6";
import { motion, AnimatePresence } from "framer-motion";
import DataAtualizacao from "@/components/transparencia/DataAtualizacao";
import DeclaracaoInexistenciaCard from "@/components/transparencia/DeclaracaoInexistenciaCard";
import ExportButtons from "@/components/transparencia/ExportButtons";
import { MUNICIPIO } from "@/config/municipio";
import {
    ResponsiveContainer,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    Tooltip,
    Legend,
    CartesianGrid,
    PieChart,
    Pie,
    Cell
} from "recharts";

const CHART_COLORS = ["#01b0ef", "#fdb913", "#10B981", "#8B5CF6", "#EC4899", "#06B6D4", "#fdb913"];

type Emenda = {
    id: string;
    codigoEmenda: string;
    numeroEmenda: string | null;
    anoEmenda: number;
    autorNome: string;
    esfera: string | null;
    formaRepasse: string | null;
    tipoEmenda: string | null;
    objeto: string | null;
    funcaoGoverno: string | null;
    subfuncaoGoverno: string | null;
    valorPrevisto: number | null;
    valorRecebido: number | null;
    valorEmpenhado: number | null;
    valorLiquidado: number | null;
    valorPago: number | null;
    situacaoExecucao: string | null;
    urlFonteOficial: string | null;
    favorecidoNome: string | null;
    orgaoConcedente: string | null;
    despesaVinculada?: string | null;
    contratoVinculado?: string | null;
    obraVinculada?: string | null;
    dataUltimaConferencia?: string | null;
    dataImportacao?: string | null;
};

const fmt = (v: number | null) =>
    new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v || 0);

export default function EmendasClientPage({ initialData }: { initialData: Emenda[] }) {
    const [busca, setBusca] = useState("");
    const [filtroAno, setFiltroAno] = useState("");
    const [filtroEsfera, setFiltroEsfera] = useState("");
    const [filtroFormaRepasse, setFiltroFormaRepasse] = useState("");
    const [filtroAutor, setFiltroAutor] = useState("");
    const [filtroTipo, setFiltroTipo] = useState("");
    const [filtroFuncao, setFiltroFuncao] = useState("");
    const [filtroSituacao, setFiltroSituacao] = useState("");
    const [tabOrigem, setTabOrigem] = useState<"todas" | "recebidas" | "proprias">("todas");
    const [showFilters, setShowFilters] = useState(false);
    const [detalheId, setDetalheId] = useState<string | null>(null);
    const [isSyncing, setIsSyncing] = useState(false);
    const [syncFeedback, setSyncFeedback] = useState<string | null>(null);

    const handleSync = async () => {
        setIsSyncing(true);
        setSyncFeedback(null);
        try {
            const res = await fetch("/api/transparencia/emendas-parlamentares/sincronizar", { method: "POST" });
            const json = await res.json();
            if (json.success) {
                setSyncFeedback(json.mensagem);
                setTimeout(() => {
                    window.location.reload();
                }, 1500);
            } else {
                setSyncFeedback("Erro ao consultar dados automaticamente.");
            }
        } catch {
            setSyncFeedback("Erro de conexão ao realizar consulta automática.");
        } finally {
            setIsSyncing(false);
        }
    };

    const anos = useMemo(() => Array.from(new Set(initialData.map(i => i.anoEmenda))).sort((a, b) => b - a), [initialData]);
    const esferas = useMemo(() => Array.from(new Set(initialData.map(i => i.esfera || "Federal"))).sort(), [initialData]);
    const formasRepasse = useMemo(() => Array.from(new Set(initialData.map(i => i.formaRepasse).filter(Boolean))).sort(), [initialData]);
    const autores = useMemo(() => Array.from(new Set(initialData.map(i => i.autorNome))).sort(), [initialData]);
    const tipos = useMemo(() => Array.from(new Set(initialData.map(i => i.tipoEmenda).filter(Boolean))).sort(), [initialData]);
    const funcoes = useMemo(() => Array.from(new Set(initialData.map(i => i.funcaoGoverno).filter(Boolean))).sort(), [initialData]);
    const situacoes = useMemo(() => Array.from(new Set(initialData.map(i => i.situacaoExecucao).filter(Boolean))).sort(), [initialData]);

    const filtered = useMemo(() => {
        return initialData.filter(i => {
            const esferaNorm = (i.esfera || "Federal").toLowerCase();
            if (tabOrigem === "recebidas" && esferaNorm.includes("municipal")) return false;
            if (tabOrigem === "proprias" && !esferaNorm.includes("municipal")) return false;
            if (filtroAno && i.anoEmenda !== parseInt(filtroAno)) return false;
            if (filtroEsfera && (i.esfera || "Federal") !== filtroEsfera) return false;
            if (filtroFormaRepasse && i.formaRepasse !== filtroFormaRepasse) return false;
            if (filtroAutor && i.autorNome !== filtroAutor) return false;
            if (filtroTipo && i.tipoEmenda !== filtroTipo) return false;
            if (filtroFuncao && i.funcaoGoverno !== filtroFuncao) return false;
            if (filtroSituacao && i.situacaoExecucao !== filtroSituacao) return false;
            if (busca) {
                const term = busca.toLowerCase();
                return (
                    i.autorNome.toLowerCase().includes(term) ||
                    (i.objeto || "").toLowerCase().includes(term) ||
                    i.codigoEmenda.toLowerCase().includes(term) ||
                    (i.numeroEmenda || "").toLowerCase().includes(term) ||
                    (i.despesaVinculada || "").toLowerCase().includes(term) ||
                    (i.contratoVinculado || "").toLowerCase().includes(term) ||
                    (i.obraVinculada || "").toLowerCase().includes(term)
                );
            }
            return true;
        });
    }, [initialData, tabOrigem, filtroAno, filtroEsfera, filtroFormaRepasse, filtroAutor, filtroTipo, filtroFuncao, filtroSituacao, busca]);

    const [visualizacao, setVisualizacao] = useState<"tabela" | "grafico">("tabela");

    const ultimaAtualizacao = useMemo(() => {
        if (initialData.length === 0) return null;
        const maxMs = initialData.reduce((max, item) => {
            const raw = item.dataUltimaConferencia || item.dataImportacao;
            const ms = raw ? new Date(raw).getTime() : 0;
            return ms > max ? ms : max;
        }, 0);
        return maxMs > 0 ? new Date(maxMs).toISOString() : null;
    }, [initialData]);

    const exportPayload = useMemo(() => {
        return filtered.map((e) => ({
            "Código": e.codigoEmenda,
            "Nº Emenda": e.numeroEmenda || "-",
            "Ano": e.anoEmenda,
            "Esfera": e.esfera || "Federal",
            "Autor": e.autorNome,
            "Modalidade / Repasse": e.formaRepasse || e.tipoEmenda || "-",
            "Função de Governo": e.funcaoGoverno || "-",
            "Objeto": e.objeto || "-",
            "Previsto (R$)": e.valorPrevisto || 0,
            "Recebido (R$)": e.valorRecebido || 0,
            "Empenhado (R$)": e.valorEmpenhado || 0,
            "Liquidado (R$)": e.valorLiquidado || 0,
            "Pago (R$)": e.valorPago || 0,
            "Despesa Vinculada": e.despesaVinculada || "-",
            "Contrato Vinculado": e.contratoVinculado || "-",
            "Obra Vinculada": e.obraVinculada || "-",
            "Situação": e.situacaoExecucao || "-",
        }));
    }, [filtered]);

    const totalPrevistoFiltrado = useMemo(() => filtered.reduce((s, e) => s + (e.valorPrevisto || 0), 0), [filtered]);
    const totalRecebidoFiltrado = useMemo(() => filtered.reduce((s, e) => s + (e.valorRecebido || 0), 0), [filtered]);
    const totalEmpenhadoFiltrado = useMemo(() => filtered.reduce((s, e) => s + (e.valorEmpenhado || 0), 0), [filtered]);
    const totalLiquidadoFiltrado = useMemo(() => filtered.reduce((s, e) => s + (e.valorLiquidado || 0), 0), [filtered]);
    const totalPagoFiltrado = useMemo(() => filtered.reduce((s, e) => s + (e.valorPago || 0), 0), [filtered]);

    const dadosExecucao = useMemo(() => [
        { fase: "Previsto", valor: totalPrevistoFiltrado },
        { fase: "Recebido", valor: totalRecebidoFiltrado },
        { fase: "Empenhado", valor: totalEmpenhadoFiltrado },
        { fase: "Liquidado", valor: totalLiquidadoFiltrado },
        { fase: "Pago", valor: totalPagoFiltrado },
    ], [totalPrevistoFiltrado, totalRecebidoFiltrado, totalEmpenhadoFiltrado, totalLiquidadoFiltrado, totalPagoFiltrado]);

    const dadosPorEsfera = useMemo(() => {
        const counts: Record<string, number> = {};
        filtered.forEach((e) => {
            const k = e.esfera || "Federal";
            counts[k] = (counts[k] || 0) + (e.valorPago || e.valorPrevisto || 0);
        });
        return Object.entries(counts).map(([name, value]) => ({ name, value }));
    }, [filtered]);

    const dadosPorModalidade = useMemo(() => {
        const counts: Record<string, number> = {};
        filtered.forEach((e) => {
            const k = e.formaRepasse || "Transferência Especial (PIX)";
            counts[k] = (counts[k] || 0) + (e.valorPago || e.valorPrevisto || 0);
        });
        return Object.entries(counts).map(([name, value]) => ({ name, value }));
    }, [filtered]);

    const dadosPorFuncao = useMemo(() => {
        const counts: Record<string, number> = {};
        filtered.forEach((e) => {
            const k = e.funcaoGoverno || "Geral";
            counts[k] = (counts[k] || 0) + (e.valorPago || e.valorPrevisto || 0);
        });
        return Object.entries(counts)
            .map(([funcao, valor]) => ({ funcao, valor }))
            .sort((a, b) => b.valor - a.valor)
            .slice(0, 6);
    }, [filtered]);

    const hasFilters = tabOrigem !== "todas" || filtroAno || filtroEsfera || filtroFormaRepasse || filtroAutor || filtroTipo || filtroFuncao || filtroSituacao || busca;
    const clearFilters = () => {
        setTabOrigem("todas"); setFiltroAno(""); setFiltroEsfera(""); setFiltroFormaRepasse(""); setFiltroAutor(""); setFiltroTipo(""); setFiltroFuncao(""); setFiltroSituacao(""); setBusca("");
    };

    const detalhe = detalheId ? initialData.find(e => e.id === detalheId) : null;

    const tableVariants = {
        hidden: { opacity: 0 },
        visible: {
            opacity: 1,
            transition: {
                staggerChildren: 0.05
            }
        }
    };

    const rowVariants = {
        hidden: { opacity: 0, x: -10 },
        visible: { opacity: 1, x: 0 }
    };

    return (
        <>
            {/* Modal Detalhe Premium */}
            <AnimatePresence>
                {detalhe && (
                    <motion.div 
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-md" 
                        onClick={() => setDetalheId(null)}
                    >
                        <motion.div 
                            initial={{ scale: 0.95, opacity: 0, y: 30 }}
                            animate={{ scale: 1, opacity: 1, y: 0 }}
                            exit={{ scale: 0.95, opacity: 0, y: 30 }}
                            className="bg-white rounded-[2.5rem] w-full max-w-2xl p-8 sm:p-10 shadow-2xl max-h-[92vh] overflow-y-auto border border-[#e2e8f0] relative" 
                            onClick={e => e.stopPropagation()}
                        >
                            <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-[#01b0ef] via-blue-500 to-[#fdb913]" />
                            
                            <div className="flex items-start justify-between mb-8">
                                <div>
                                    <div className="flex items-center gap-2 mb-2">
                                        <span className="px-3 py-1 bg-blue-50 text-[#01b0ef] rounded-full text-[10px] font-black uppercase tracking-wider border border-blue-200 flex items-center gap-1.5">
                                            <FaFileInvoiceDollar /> Critério PNTP
                                        </span>
                                        <span className="px-2.5 py-0.5 bg-slate-100 text-slate-700 rounded-full text-[10px] font-bold uppercase">
                                            {detalhe.esfera || "Federal"}
                                        </span>
                                    </div>
                                    <h2 className="text-2xl font-black text-slate-900 tracking-tight leading-none">
                                        Detalhamento da Emenda
                                    </h2>
                                </div>
                                <button onClick={() => setDetalheId(null)} className="p-3 bg-slate-100 hover:bg-slate-200 rounded-2xl transition-all cursor-pointer">
                                    <FaTimes className="text-slate-500" />
                                </button>
                            </div>

                            <div className="space-y-6">
                                {/* Informações Primárias (Critério 17.1) */}
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
                                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Autor da Emenda</span>
                                        <div className="flex items-center gap-2 text-slate-900 font-bold text-xs">
                                            <FaUserTie className="text-[#01b0ef] shrink-0" /> {detalhe.autorNome}
                                        </div>
                                    </div>
                                    <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
                                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Ano / Esfera</span>
                                        <div className="flex items-center gap-2 text-slate-900 font-bold text-xs">
                                            <FaCalendar className="text-[#01b0ef] shrink-0" /> {detalhe.anoEmenda} • {detalhe.esfera || "Federal"}
                                        </div>
                                    </div>
                                    <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
                                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Código / Número</span>
                                        <div className="text-slate-700 font-mono text-[11px] font-bold truncate">
                                            {detalhe.codigoEmenda} {detalhe.numeroEmenda ? `(${detalhe.numeroEmenda})` : ""}
                                        </div>
                                    </div>
                                </div>

                                {/* Objeto da Emenda */}
                                <div className="bg-blue-50/60 p-5 rounded-2xl border border-blue-200/70">
                                    <span className="text-[10px] font-bold text-[#01b0ef] uppercase tracking-wider block mb-1">Objeto e Finalidade Pública</span>
                                    <p className="text-sm font-semibold text-slate-900 leading-relaxed">
                                        {detalhe.objeto || "Não informado na base oficial."}
                                    </p>
                                </div>

                                {/* Execução Orçamentária e Financeira (Critério 17.2) */}
                                <div className="space-y-2">
                                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                                        Execução Orçamentária e Financeira
                                    </span>
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                        <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                                            <span className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Previsto</span>
                                            <span className="block text-sm font-black text-slate-700">{fmt(detalhe.valorPrevisto)}</span>
                                        </div>
                                        <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                                            <span className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Empenhado</span>
                                            <span className="block text-sm font-black text-blue-700">{fmt(detalhe.valorEmpenhado || 0)}</span>
                                        </div>
                                        <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                                            <span className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Liquidado</span>
                                            <span className="block text-sm font-black text-indigo-700">{fmt(detalhe.valorLiquidado || 0)}</span>
                                        </div>
                                        <div className="bg-emerald-50 p-4 rounded-xl border border-emerald-200">
                                            <span className="block text-[9px] font-bold text-emerald-800 uppercase mb-1">Pago / Concluído</span>
                                            <span className="block text-sm font-black text-emerald-700">{fmt(detalhe.valorPago)}</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Classificação Adicional */}
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                                    <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                                        <span className="text-[9px] font-bold text-slate-400 uppercase block mb-1">Forma de Repasse</span>
                                        <span className="font-bold text-slate-800">{detalhe.formaRepasse || "Transferência Especial (PIX)"}</span>
                                    </div>
                                    <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                                        <span className="text-[9px] font-bold text-slate-400 uppercase block mb-1">Função de Governo</span>
                                        <span className="font-bold text-slate-800">{detalhe.funcaoGoverno || "Saúde"}</span>
                                    </div>
                                    <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                                        <span className="text-[9px] font-bold text-slate-400 uppercase block mb-1">Situação Oficial</span>
                                        <span className="font-bold text-emerald-700">{detalhe.situacaoExecucao || "Não informado"}</span>
                                    </div>
                                </div>

                                {(detalhe.despesaVinculada || detalhe.contratoVinculado || detalhe.obraVinculada) && (
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                                        <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                                            <span className="text-[9px] font-bold text-slate-400 uppercase block mb-1">Despesa Vinculada</span>
                                            <span className="font-bold text-slate-800">{detalhe.despesaVinculada || "—"}</span>
                                        </div>
                                        <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                                            <span className="text-[9px] font-bold text-slate-400 uppercase block mb-1">Contrato Vinculado</span>
                                            <span className="font-bold text-slate-800">{detalhe.contratoVinculado || "—"}</span>
                                        </div>
                                        <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                                            <span className="text-[9px] font-bold text-slate-400 uppercase block mb-1">Obra Vinculada</span>
                                            <span className="font-bold text-slate-800">{detalhe.obraVinculada || "—"}</span>
                                        </div>
                                    </div>
                                )}

                                <div className="pt-4 flex flex-col sm:flex-row gap-3">
                                    {detalhe.urlFonteOficial && (
                                        <a
                                            href={detalhe.urlFonteOficial}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="flex-1 inline-flex items-center justify-center gap-2 bg-[#01b0ef] text-white px-6 py-3 rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-[#0098d4] transition-all"
                                        >
                                            <FaExternalLinkAlt size={11} /> Fonte Oficial Transferegov
                                        </a>
                                    )}
                                    <button
                                        onClick={() => setDetalheId(null)}
                                        className="inline-flex items-center justify-center gap-2 bg-slate-100 text-slate-700 px-6 py-3 rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-slate-200 transition-all cursor-pointer"
                                    >
                                        Fechar
                                    </button>
                                </div>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Painel Principal */}
            <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white rounded-3xl shadow-sm border border-[#e2e8f0] overflow-hidden"
            >
                {/* Header e Ações */}
                <div className="p-6 sm:p-8 space-y-6 border-b border-[#e2e8f0]">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                        <div>
                            <div className="flex items-center gap-2 mb-1.5">
                                <span className="text-[10px] font-black uppercase tracking-wider text-[#01b0ef] bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200">
                                    Critério PNTP
                                </span>
                            </div>
                            <h3 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                                Consulta de Emendas Parlamentares
                            </h3>
                            <p className="text-xs text-slate-600 font-medium mt-1">
                                Total no recorte ativo: <strong className="text-slate-900">{filtered.length} registro(s)</strong>
                            </p>
                        </div>

                        <div className="flex flex-wrap gap-2.5 items-center">
                            {/* Alternador de Modo: Tabela vs Gráficos */}
                            <div className="flex items-center bg-white p-1 rounded-xl border border-[#e2e8f0] shadow-sm">
                                <button
                                    onClick={() => setVisualizacao("tabela")}
                                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                        visualizacao === "tabela"
                                            ? "bg-[#01b0ef] text-white shadow-xs"
                                            : "text-slate-600 hover:text-slate-900"
                                    }`}
                                >
                                    <FaTable size={12} /> Tabela
                                </button>
                                <button
                                    onClick={() => setVisualizacao("grafico")}
                                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                        visualizacao === "grafico"
                                            ? "bg-[#01b0ef] text-white shadow-xs"
                                            : "text-slate-600 hover:text-slate-900"
                                    }`}
                                >
                                    <FaChartLine size={12} /> Gráficos nos Resultados
                                </button>
                            </div>

                            <div className="relative flex-1 sm:w-72">
                                <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    placeholder="Autor, objeto ou código..."
                                    value={busca}
                                    onChange={(e) => setBusca(e.target.value)}
                                    className="w-full pl-10 pr-4 py-2.5 bg-[#f4fbff] border border-[#e2e8f0] rounded-xl text-xs font-medium text-slate-900 focus:border-[#01b0ef] focus:bg-white outline-none transition-all"
                                />
                            </div>

                            <button
                                onClick={() => setShowFilters(!showFilters)}
                                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                                    showFilters || hasFilters
                                        ? "bg-[#01b0ef] text-white shadow-sm"
                                        : "bg-white border border-[#e2e8f0] text-slate-900 hover:border-[#01b0ef]"
                                }`}
                            >
                                <FaFilter size={10} /> Filtros {hasFilters && `(Ativos)`}
                            </button>

                            <button
                                onClick={handleSync}
                                disabled={isSyncing}
                                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-blue-50 text-[#01b0ef] border border-blue-200 hover:bg-blue-100 transition-all cursor-pointer disabled:opacity-50"
                            >
                                <FaSyncAlt className={isSyncing ? "animate-spin" : ""} size={10} />
                                {isSyncing ? "Consultando..." : "Sincronizar"}
                            </button>

                            <ExportButtons
                                data={exportPayload}
                                filename={`emendas_parlamentares_saotome_${filtroAno || "todos"}`}
                                title={`Execução Orçamentária e Financeira de Emendas Parlamentares – ${MUNICIPIO.nome}/${MUNICIPIO.uf} (PNTP 17.3)`}
                                meta={{
                                    fonte: "Portal da Transparência / Transferegov",
                                    periodo: filtroAno ? `Exercício ${filtroAno}` : "Série Histórica",
                                    filtros: `Origem: ${tabOrigem} | Esfera: ${filtroEsfera || "Todas"} | Autor: ${filtroAutor || "Todos"}`,
                                }}
                            />
                        </div>
                    </div>

                    {/* Abas PNTP 17.3 (Recebidas vs Próprias) e Atualidade */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-2 border-t border-slate-100">
                        <div className="flex flex-wrap gap-2">
                            <button
                                type="button"
                                onClick={() => setTabOrigem("todas")}
                                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                                    tabOrigem === "todas"
                                        ? "bg-[#01b0ef] text-white shadow-sm"
                                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                                }`}
                            >
                                Todas as Emendas
                            </button>
                            <button
                                type="button"
                                onClick={() => setTabOrigem("recebidas")}
                                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                                    tabOrigem === "recebidas"
                                        ? "bg-[#01b0ef] text-white shadow-sm"
                                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                                }`}
                            >
                                Recebidas (Federais / Estaduais)
                            </button>
                            <button
                                type="button"
                                onClick={() => setTabOrigem("proprias")}
                                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                                    tabOrigem === "proprias"
                                        ? "bg-[#fdb913] text-slate-900 shadow-sm"
                                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                                }`}
                            >
                                Próprias / Impositivas Municipais (17.3)
                            </button>
                        </div>

                        <DataAtualizacao
                            dataAtualizacao={ultimaAtualizacao}
                            fonte="Transferegov / Secretaria Municipal de Finanças"
                            variant="compact"
                        />
                    </div>

                    {/* Feedback da Consulta Automática */}
                    {syncFeedback && (
                        <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 flex items-center gap-2.5 text-blue-900 text-xs font-bold">
                            <FaCheckCircle className="text-blue-600 shrink-0" />
                            <span>{syncFeedback}</span>
                        </div>
                    )}

                    {/* Filtros Container */}
                    <AnimatePresence>
                        {showFilters && (
                            <motion.div 
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: "auto", opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                className="overflow-hidden pt-4 border-t border-slate-100"
                            >
                                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
                                    <div>
                                        <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Autor</label>
                                        <select
                                            value={filtroAutor}
                                            onChange={e => setFiltroAutor(e.target.value)}
                                            aria-label="Filtrar por parlamentar autor"
                                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 outline-none"
                                        >
                                            <option value="">Todos os Autores</option>
                                            {autores.map(au => <option key={au} value={au}>{au}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Ano</label>
                                        <select 
                                            value={filtroAno} 
                                            onChange={e => setFiltroAno(e.target.value)} 
                                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 outline-none"
                                        >
                                            <option value="">Todos</option>
                                            {anos.map(a => <option key={a} value={a}>{a}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Esfera</label>
                                        <select 
                                            value={filtroEsfera} 
                                            onChange={e => setFiltroEsfera(e.target.value)} 
                                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 outline-none"
                                        >
                                            <option value="">Todas</option>
                                            {esferas.map(e => <option key={e} value={e}>{e}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Modalidade de Repasse</label>
                                        <select 
                                            value={filtroFormaRepasse} 
                                            onChange={e => setFiltroFormaRepasse(e.target.value)} 
                                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 outline-none"
                                        >
                                            <option value="">Todos</option>
                                            {formasRepasse.map(f => <option key={f} value={f!}>{f}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Tipo</label>
                                        <select 
                                            value={filtroTipo} 
                                            onChange={e => setFiltroTipo(e.target.value)} 
                                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 outline-none"
                                        >
                                            <option value="">Todos</option>
                                            {tipos.map(t => <option key={t} value={t!}>{t}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Função de Governo</label>
                                        <select 
                                            value={filtroFuncao} 
                                            onChange={e => setFiltroFuncao(e.target.value)} 
                                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 outline-none"
                                        >
                                            <option value="">Todas</option>
                                            {funcoes.map(f => <option key={f} value={f!}>{f}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Situação</label>
                                        <select 
                                            value={filtroSituacao} 
                                            onChange={e => setFiltroSituacao(e.target.value)} 
                                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 outline-none"
                                        >
                                            <option value="">Todas</option>
                                            {situacoes.map(si => <option key={si} value={si!}>{si}</option>)}
                                        </select>
                                    </div>
                                </div>
                                {hasFilters && (
                                    <div className="flex justify-end pt-3">
                                        <button onClick={clearFilters} className="text-xs font-bold text-red-600 hover:underline flex items-center gap-1 cursor-pointer">
                                            <FaTimes size={10} /> Limpar filtros aplicados
                                        </button>
                                    </div>
                                )}
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>

                {/* Alternância: Gráficos nos Resultados vs Tabela */}
                {visualizacao === "grafico" ? (
                    <div className="p-6 sm:p-8 space-y-8 bg-[#f4fbff]/50 animate-in fade-in duration-300">
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            {/* Gráfico 1: Execução Orçamentária e Financeira */}
                            <div className="bg-white rounded-2xl p-6 border border-[#e2e8f0] shadow-sm space-y-3">
                                <div className="flex items-center justify-between">
                                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                                        <FaChartLine className="text-[#01b0ef]" /> Execução Orçamentária e Financeira (R$)
                                    </h3>
                                    <span className="text-[10px] text-slate-500 font-bold bg-slate-100 px-2.5 py-0.5 rounded-full">
                                        Fases Contábeis
                                    </span>
                                </div>
                                <div className="h-64 w-full pt-2">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={dadosExecucao} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                                            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                                            <XAxis dataKey="fase" tick={{ fontSize: 11, fill: "#64748b" }} />
                                            <YAxis tick={{ fontSize: 10, fill: "#64748b" }} tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} />
                                            <Tooltip
                                                formatter={(val: number) => fmt(val)}
                                                contentStyle={{
                                                    backgroundColor: "#1e293b",
                                                    borderRadius: "12px",
                                                    border: "none",
                                                    color: "#fff",
                                                    fontSize: "12px"
                                                }}
                                            />
                                            <Bar dataKey="valor" fill="#01b0ef" radius={[6, 6, 0, 0]} name="Valor (R$)" />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>

                            {/* Gráfico 2: Distribuição por Esfera */}
                            <div className="bg-white rounded-2xl p-6 border border-[#e2e8f0] shadow-sm space-y-3">
                                <div>
                                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                                        <FaChartPie className="text-[#fdb913]" /> Distribuição por Esfera Federativa
                                    </h3>
                                    <p className="text-[11px] text-gray-500">Origem das emendas parlamentares no recorte selecionado</p>
                                </div>
                                <div className="h-64 w-full flex items-center justify-center">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <PieChart>
                                            <Pie
                                                data={dadosPorEsfera}
                                                cx="50%"
                                                cy="50%"
                                                innerRadius={45}
                                                outerRadius={75}
                                                paddingAngle={4}
                                                dataKey="value"
                                                nameKey="name"
                                                label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                                            >
                                                {dadosPorEsfera.map((_, index) => (
                                                    <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                                                ))}
                                            </Pie>
                                            <Tooltip
                                                formatter={(val: number) => fmt(val)}
                                                contentStyle={{
                                                    backgroundColor: "#1e293b",
                                                    borderRadius: "12px",
                                                    border: "none",
                                                    color: "#fff",
                                                    fontSize: "12px"
                                                }}
                                            />
                                        </PieChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>

                            {/* Gráfico 3: Modalidade de Repasse */}
                            <div className="bg-white rounded-2xl p-6 border border-[#e2e8f0] shadow-sm space-y-3">
                                <div>
                                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                                        <FaChartPie className="text-[#10B981]" /> Forma de Repasse (Modalidades)
                                    </h3>
                                    <p className="text-[11px] text-gray-500">Transferência Especial (PIX), Convênios e Fundo a Fundo</p>
                                </div>
                                <div className="h-64 w-full flex items-center justify-center">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <PieChart>
                                            <Pie
                                                data={dadosPorModalidade}
                                                cx="50%"
                                                cy="50%"
                                                innerRadius={40}
                                                outerRadius={75}
                                                paddingAngle={4}
                                                dataKey="value"
                                                nameKey="name"
                                                label={({ name, percent }) => `${name.slice(0, 14)} (${(percent * 100).toFixed(0)}%)`}
                                            >
                                                {dadosPorModalidade.map((_, index) => (
                                                    <Cell key={`cell-mod-${index}`} fill={CHART_COLORS[(index + 2) % CHART_COLORS.length]} />
                                                ))}
                                            </Pie>
                                            <Tooltip
                                                formatter={(val: number) => fmt(val)}
                                                contentStyle={{
                                                    backgroundColor: "#1e293b",
                                                    borderRadius: "12px",
                                                    border: "none",
                                                    color: "#fff",
                                                    fontSize: "12px"
                                                }}
                                            />
                                        </PieChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>

                            {/* Gráfico 4: Principais Funções de Governo */}
                            <div className="bg-white rounded-2xl p-6 border border-[#e2e8f0] shadow-sm space-y-3">
                                <div className="flex items-center justify-between">
                                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                                        <FaChartLine className="text-[#8B5CF6]" /> Recursos por Função de Governo
                                    </h3>
                                    <span className="text-[10px] text-slate-500 font-bold bg-slate-100 px-2.5 py-0.5 rounded-full">
                                        Top Áreas
                                    </span>
                                </div>
                                <div className="h-64 w-full pt-2">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={dadosPorFuncao} layout="vertical" margin={{ top: 10, right: 10, left: 30, bottom: 0 }}>
                                            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                                            <XAxis type="number" tick={{ fontSize: 10, fill: "#64748b" }} tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} />
                                            <YAxis type="category" dataKey="funcao" tick={{ fontSize: 11, fill: "#64748b" }} width={80} />
                                            <Tooltip
                                                formatter={(val: number) => fmt(val)}
                                                contentStyle={{
                                                    backgroundColor: "#1e293b",
                                                    borderRadius: "12px",
                                                    border: "none",
                                                    color: "#fff",
                                                    fontSize: "12px"
                                                }}
                                            />
                                            <Bar dataKey="valor" fill="#8B5CF6" radius={[0, 6, 6, 0]} name="Valor (R$)" />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>
                        </div>
                    </div>
                ) : (
                    /* Tabela de Resultados */
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-[#f4fbff] text-slate-600 uppercase text-[10px] font-bold">
                                <tr>
                                    <th className="px-6 py-4">Parlamentar / Identificador</th>
                                    <th className="px-4 py-4 text-center">Esfera & Ano</th>
                                    <th className="px-6 py-4">Objeto & Finalidade</th>
                                    <th className="px-6 py-4">Previsto / Repasse</th>
                                    <th className="px-6 py-4">Empenhado / Liquidado</th>
                                    <th className="px-6 py-4">Pago & Vínculos</th>
                                    <th className="px-4 py-4 text-center">Situação</th>
                                    <th className="px-6 py-4 text-right">Ação</th>
                                </tr>
                            </thead>
                            <motion.tbody 
                                variants={tableVariants}
                                initial="hidden"
                                animate="visible"
                                className="divide-y divide-[#e2e8f0]"
                            >
                                {filtered.length === 0 ? (
                                    <tr>
                                        <td colSpan={8} className="px-6 py-10">
                                            {tabOrigem === "proprias" ? (
                                                <DeclaracaoInexistenciaCard
                                                    modulo="emendas_parlamentares"
                                                    criterioPntp="17.3"
                                                    exercicio={filtroAno ? Number(filtroAno) : undefined}
                                                    tituloFallback="Inexistência de Emendas Impositivas Municipais (Próprias)"
                                                    textoFallback="A Prefeitura Municipal de São Tomé/RN declara que não houve execução orçamentária de emendas parlamentares próprias (impositivas municipais) para os critérios e exercício selecionados até a presente data."
                                                />
                                            ) : (
                                                <div className="py-8 text-center text-slate-400">
                                                    Nenhuma emenda parlamentar encontrada para os filtros selecionados.
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                ) : (
                                    filtered.map((e) => (
                                        <motion.tr 
                                            key={e.id}
                                            variants={rowVariants}
                                            className="hover:bg-blue-50/40 transition-colors group cursor-pointer"
                                            onClick={() => setDetalheId(e.id)}
                                        >
                                            <td className="px-6 py-4">
                                                <div className="font-bold text-slate-900 text-xs group-hover:text-[#01b0ef] transition-colors">{e.autorNome}</div>
                                                <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                                                    {e.codigoEmenda} {e.numeroEmenda ? `• Nº ${e.numeroEmenda}` : ""}
                                                </div>
                                            </td>
                                            <td className="px-4 py-4 text-center">
                                                <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                                    e.esfera === "Estadual"
                                                        ? "bg-purple-50 text-purple-700 border-purple-200"
                                                        : e.esfera === "Municipal"
                                                        ? "bg-amber-50 text-amber-700 border-amber-200"
                                                        : "bg-blue-50 text-blue-700 border-blue-200"
                                                }`}>
                                                    {e.esfera || "Federal"} • {e.anoEmenda}
                                                </span>
                                                <span className="block text-[9px] text-slate-400 mt-0.5">
                                                    {e.formaRepasse || e.tipoEmenda || "Transferência"}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 max-w-xs">
                                                <p className="text-xs text-slate-700 font-medium line-clamp-2">
                                                    {e.objeto || "Não especificado"}
                                                </p>
                                                <span className="text-[10px] font-bold text-emerald-700 block mt-0.5 uppercase">
                                                    {e.funcaoGoverno || "Saúde / Geral"}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <span className="font-bold text-slate-900 block">{fmt(e.valorPrevisto)}</span>
                                                <span className="text-[10px] text-slate-500">Rec.: {fmt(e.valorRecebido || 0)}</span>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <span className="font-bold text-blue-700 block">Emp.: {fmt(e.valorEmpenhado || 0)}</span>
                                                <span className="text-[10px] font-bold text-indigo-700 block">Liq.: {fmt(e.valorLiquidado || 0)}</span>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="font-bold text-emerald-700 block whitespace-nowrap">{fmt(e.valorPago || 0)}</span>
                                                {(e.despesaVinculada || e.contratoVinculado || e.obraVinculada) && (
                                                    <span className="text-[10px] text-slate-500 block truncate max-w-[160px]">
                                                        {[e.despesaVinculada, e.contratoVinculado, e.obraVinculada].filter(Boolean).join(" · ")}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-4 py-4 text-center">
                                                <span className="inline-block text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                    {e.situacaoExecucao || "Pago"}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <button
                                                    onClick={(evt) => { evt.stopPropagation(); setDetalheId(e.id); }}
                                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 text-[#01b0ef] hover:bg-[#01b0ef] hover:text-white transition-all text-xs font-bold cursor-pointer"
                                                >
                                                    Detalhes <FaChevronRight size={9} />
                                                </button>
                                            </td>
                                        </motion.tr>
                                    ))
                                )}
                            </motion.tbody>
                        </table>
                    </div>
                )}

                {/* Resumo Final Dinâmico refletindo o recorte ativo */}
                {filtered.length > 0 && (
                    <div className="p-6 bg-[#0f172a] text-white flex flex-col sm:flex-row items-center justify-between gap-4">
                        <div className="flex items-center gap-8">
                            <div>
                                <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-300">Total Previsto / Indicado</span>
                                <span className="text-xl font-black text-white">
                                    {fmt(filtered.reduce((s, e) => s + (e.valorPrevisto || 0), 0))}
                                </span>
                            </div>
                            <div className="h-8 w-px bg-white/20 hidden sm:block" />
                            <div>
                                <span className="block text-[10px] font-bold uppercase tracking-wider text-emerald-300">Total Executado / Pago</span>
                                <span className="text-xl font-black text-emerald-400">
                                    {fmt(filtered.reduce((s, e) => s + (e.valorPago || 0), 0))}
                                </span>
                            </div>
                        </div>
                        <p className="text-[11px] text-slate-300 italic text-center sm:text-right max-w-sm">
                            * Recorte dinâmico conforme diretrizes da Matriz PNTP 2026.
                        </p>
                    </div>
                )}
            </motion.div>
        </>
    );
}
