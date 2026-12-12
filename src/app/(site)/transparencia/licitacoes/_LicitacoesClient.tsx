"use client";

import { useState, useEffect, useMemo } from "react";
import {
    FaChartBar, FaSpinner, FaExternalLinkAlt, FaBuilding,
    FaGavel, FaRegCalendar, FaBriefcase,
    FaArrowRight, FaCheckCircle, FaClock, FaBan,
    FaFileContract, FaBolt, FaInfoCircle, FaTable
} from "react-icons/fa";
import {
    FaMagnifyingGlass, FaRotate,
    FaCircleExclamation, FaBuildingColumns,
    FaShieldHalved, FaArrowTrendUp, FaFileLines, FaChartLine, FaChartPie
} from "react-icons/fa6";
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    Cell,
    PieChart,
    Pie,
    Legend
} from "recharts";
import { exportToCSV, exportToJSON, exportToPDF, exportToXLSX } from "@/lib/exportUtils";
import TransparencyFilters from "@/components/transparencia/TransparencyFilters";
import PageHeader from "@/components/PageHeader";
import BannerPNTP from "@/components/transparencia/BannerPNTP";
import PNCPDocumentosModal from "@/components/transparencia/integracao/PNCPDocumentosModal";
import { motion, AnimatePresence } from "framer-motion";

const CHART_COLORS = ["#01b0ef", "#fdb913", "#10B981", "#01b0ef", "#8B5CF6", "#EC4899", "#fdb913", "#64748B"];

type PncpDocResumo = {
    id: string;
    titulo: string;
    tipoDocumentoNome?: string | null;
    faseClassificada: string;
    urlOriginal: string;
    urlCopiaLocal?: string | null;
    versao?: number;
    origem?: string;
};

type Licitacao = {
    id: string;
    numero: string;
    numeroProcesso?: string | null;
    objeto: string;
    modalidade: string;
    valor: number | null;
    valorEstimado?: number | null;
    valorHomologado?: number | null;
    status: string;
    secretaria: string;
    nomeUnidade?: string | null;
    ano: number;
    dataAbertura?: string | null;
    dataPublicacao?: string | null;
    dataAtualizacaoEfetiva?: string | null;
    situacaoPncp?: string | null;
    editalUrl?: string | null;
    arquivo?: string | null;
    pncpAno?: number | null;
    pncpSequencial?: number | null;
    cnpjOrgao?: string | null;
    linkPncp?: string | null;
    numeroControlePncp?: string | null;
    _count?: {
        itens?: number;
        resultados?: number;
        pncpDocumentos?: number;
        contratos?: number;
    };
    ataRegistroPreco?: boolean;
    adesaoArp?: boolean;
    fasesDocumentos?: Array<{ fase?: string; tipo?: string; titulo?: string; url?: string }> | string | null;
};

const modalidadeLabel: Record<string, string> = {
    pregao: "Pregão Eletrônico / Presencial",
    concorrencia: "Concorrência",
    "tomada-precos": "Tomada de Preços",
    convite: "Convite",
    dispensa: "Dispensa de Licitação",
    inexigibilidade: "Inexigibilidade",
    adesao: "Adesão a Registro de Preços (Carona)",
    leilao: "Leilão",
    credenciamento: "Credenciamento",
    concurso: "Concurso",
    "dialogo-competitivo": "Diálogo Competitivo",
    "manifestacao-interesse": "Manifestação de Interesse",
    "pre-qualificacao": "Pré-qualificação",
    outros: "Outras Modalidades PNCP",
};

const tipoContratacaoOptions: ReadonlyArray<{ value: string; label: string }> = [
    { value: "", label: "Todas as Formas (Licitações, Dispensas e Inexigibilidades)" },
    { value: "licitacao", label: "Licitações (Pregão, Concorrência, Leilão...)" },
    { value: "dispensa", label: "Dispensas de Licitação" },
    { value: "inexigibilidade", label: "Inexigibilidades" },
    { value: "credenciamento", label: "Credenciamentos" },
];

const statusConfig: Record<string, { label: string; cor: string; icon: any }> = {
    aberta: { label: "Aberta", cor: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20", icon: FaCheckCircle },
    "em-andamento": { label: "Em Execução", cor: "bg-blue-500/10 text-blue-400 border-blue-500/20", icon: FaClock },
    concluida: { label: "Concluída", cor: "bg-slate-500/10 text-slate-400 border-slate-500/20", icon: FaCheckCircle },
    cancelada: { label: "Cancelada", cor: "bg-rose-500/10 text-rose-400 border-rose-500/20", icon: FaBan },
    deserta: { label: "Deserta", cor: "bg-amber-500/10 text-amber-400 border-amber-500/20", icon: FaCircleExclamation },
};

const containerVariants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { staggerChildren: 0.1 } }
};

const itemVariants = {
    hidden: { opacity: 0, y: 30 },
    visible: { opacity: 1, y: 0 }
};

export default function LicitacoesClient() {
    const [licitacoes, setLicitacoes] = useState<Licitacao[]>([]);
    const [loading, setLoading] = useState(true);
    const [erroConsulta, setErroConsulta] = useState<string | null>(null);
    const [busca, setBusca] = useState("");
    const [statusFiltro, setStatusFiltro] = useState("");
    const [tipoContratacaoFiltro, setTipoContratacaoFiltro] = useState("");
    const [modalidadeFiltro, setModalidadeFiltro] = useState("");
    const [origemFiltro, setOrigemFiltro] = useState("");
    const [unidadeFiltro, setUnidadeFiltro] = useState("");
    const [dataInicioFiltro, setDataInicioFiltro] = useState("");
    const [dataFimFiltro, setDataFimFiltro] = useState("");
    const [dataTipoFiltro, setDataTipoFiltro] = useState<"abertura" | "publicacao">("abertura");
    const [anoFiltro, setAnoFiltro] = useState("");
    const [anosDisponiveis, setAnosDisponiveis] = useState<string[]>(["2026", "2025", "2024", "2023", "2022", "2021"]);
    const [pagina, setPagina] = useState(1);
    const [totalPaginas, setTotalPaginas] = useState(1);
    const [totalRegistros, setTotalRegistros] = useState(0);
    const [totalEstimadoApi, setTotalEstimadoApi] = useState(0);
    const [totalHomologadoApi, setTotalHomologadoApi] = useState(0);
    const [resumoOrigens, setResumoOrigens] = useState<{ totalPncp: number; totalMunicipal: number }>({
        totalPncp: 0,
        totalMunicipal: 0,
    });
    const [unidadesDisponiveis, setUnidadesDisponiveis] = useState<string[]>([]);
    const [ultimaSincronizacao, setUltimaSincronizacao] = useState<string | null>(null);
    const [exportando, setExportando] = useState(false);
    const [abaVisual, setAbaVisual] = useState<"tabela" | "cartoes" | "graficos">("tabela");
    const [selectedLicitacao, setSelectedLicitacao] = useState<Licitacao | null>(null);
    const [detalheDocsLoading, setDetalheDocsLoading] = useState(false);
    const [detalheDocsErro, setDetalheDocsErro] = useState<string | null>(null);
    const [detalhePncpDocs, setDetalhePncpDocs] = useState<PncpDocResumo[]>([]);
    const [detalheRecarregarKey, setDetalheRecarregarKey] = useState(0);

    // Em telas estreitas, os cartões detalhados mostram todas as informações sem rolagem lateral.
    useEffect(() => {
        if (typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches) {
            setAbaVisual("cartoes");
        }
    }, []);

    useEffect(() => {
        if (!selectedLicitacao?.id) {
            setDetalhePncpDocs([]);
            setDetalheDocsErro(null);
            setDetalheDocsLoading(false);
            return;
        }
        let cancelled = false;
        const loadDetalhes = async () => {
            setDetalheDocsLoading(true);
            setDetalheDocsErro(null);
            try {
                const res = await fetch(`/api/licitacoes/${selectedLicitacao.id}`, { cache: "no-store" });
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                const data = await res.json();
                if (!cancelled) {
                    setDetalhePncpDocs(Array.isArray(data.pncpDocumentos) ? data.pncpDocumentos : []);
                }
            } catch {
                if (!cancelled) {
                    setDetalhePncpDocs([]);
                    setDetalheDocsErro("Não foi possível carregar os documentos vinculados no momento.");
                }
            } finally {
                if (!cancelled) setDetalheDocsLoading(false);
            }
        };
        loadDetalhes();
        return () => {
            cancelled = true;
        };
    }, [selectedLicitacao?.id, detalheRecarregarKey]);

    const buildQueryParams = (extra?: Record<string, string>) => {
        const query = new URLSearchParams();
        if (statusFiltro) query.set("status", statusFiltro);
        if (tipoContratacaoFiltro) query.set("tipoContratacao", tipoContratacaoFiltro);
        if (modalidadeFiltro) query.set("modalidade", modalidadeFiltro);
        if (origemFiltro) query.set("origem", origemFiltro);
        if (unidadeFiltro) query.set("unidade", unidadeFiltro);
        if (anoFiltro) query.set("ano", anoFiltro);
        if (dataInicioFiltro) query.set("dataInicio", dataInicioFiltro);
        if (dataFimFiltro) query.set("dataFim", dataFimFiltro);
        if (dataInicioFiltro || dataFimFiltro) query.set("dataTipo", dataTipoFiltro);
        if (busca.trim()) query.set("query", busca.trim());
        if (extra) {
            Object.entries(extra).forEach(([k, v]) => query.set(k, v));
        }
        return query;
    };

    useEffect(() => {
        setPagina(1);
    }, [statusFiltro, tipoContratacaoFiltro, modalidadeFiltro, origemFiltro, unidadeFiltro, anoFiltro, dataInicioFiltro, dataFimFiltro, dataTipoFiltro, busca]);

    useEffect(() => {
        const fetchLicitacoes = async () => {
            setLoading(true);
            setErroConsulta(null);
            try {
                const query = buildQueryParams({ page: String(pagina), limit: "20" });
                const res = await fetch(`/api/licitacoes?${query.toString()}`, { cache: "no-store" });
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                const data = await res.json();
                setLicitacoes(data.items || []);
                setTotalPaginas(data.totalPaginas || 1);
                setTotalRegistros(data.total || 0);
                setTotalEstimadoApi(data.totalEstimado || 0);
                setTotalHomologadoApi(data.totalHomologado || 0);
                if (data.resumoOrigens) {
                    setResumoOrigens({
                        totalPncp: Number(data.resumoOrigens.totalPncp || 0),
                        totalMunicipal: Number(data.resumoOrigens.totalMunicipal || 0),
                    });
                }
                if (Array.isArray(data.anosDisponiveis) && data.anosDisponiveis.length > 0) {
                    setAnosDisponiveis(data.anosDisponiveis);
                }
                setUnidadesDisponiveis(data.unidadesDisponiveis || []);
                setUltimaSincronizacao(data.ultimaSincronizacao || null);
            } catch (error) {
                console.error("Erro ao buscar licitações:", error);
                setErroConsulta("Não foi possível consultar os processos licitatórios no momento. Tente novamente.");
            } finally {
                setLoading(false);
            }
        };
        const timer = setTimeout(fetchLicitacoes, 250);
        return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [statusFiltro, tipoContratacaoFiltro, modalidadeFiltro, origemFiltro, unidadeFiltro, anoFiltro, dataInicioFiltro, dataFimFiltro, dataTipoFiltro, busca, pagina]);

    const formatarMoeda = (valor: number | null) => {
        if (!valor) return "Valor sob consulta";
        return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
    };

    const handleClearFilters = () => {
        setBusca("");
        setStatusFiltro("");
        setTipoContratacaoFiltro("");
        setModalidadeFiltro("");
        setOrigemFiltro("");
        setUnidadeFiltro("");
        setDataInicioFiltro("");
        setDataFimFiltro("");
        setDataTipoFiltro("abertura");
        setAnoFiltro("");
        setPagina(1);
    };

    const filtrados = licitacoes;

    const handleExport = async (format: "pdf" | "csv" | "json" | "xlsx") => {
        if (format === "csv") {
            const q = buildQueryParams({ export: "csv" });
            window.open(`/api/licitacoes?${q.toString()}`, "_blank", "noopener,noreferrer");
            return;
        }
        if (exportando) return;
        setExportando(true);
        try {
            const q = buildQueryParams({ all: "true" });
            const res = await fetch(`/api/licitacoes?${q.toString()}`, { cache: "no-store" });
            const data = res.ok ? await res.json() : null;
            const listaCompleta: Licitacao[] = Array.isArray(data?.items) ? data.items : filtrados;

            const payload = listaCompleta.map((l) => ({
                "Número": l.numero,
                "Nº Processo": l.numeroProcesso || l.numero,
                "Origem": l.numeroControlePncp ? "PNCP" : "Base Municipal",
                "PNCP": l.numeroControlePncp || "—",
                "Modalidade": modalidadeLabel[l.modalidade] || l.modalidade,
                "Objeto": l.objeto,
                "Unidade": l.nomeUnidade || l.secretaria,
                "Data Abertura": l.dataAbertura ? new Date(l.dataAbertura).toLocaleDateString("pt-BR") : "—",
                "Data Publicação": l.dataPublicacao ? new Date(l.dataPublicacao).toLocaleDateString("pt-BR") : "—",
                "Valor Estimado": formatarMoeda(l.valorEstimado ?? l.valor),
                "Valor Homologado": l.valorHomologado ? formatarMoeda(l.valorHomologado) : "—",
                "Situação": statusConfig[l.status]?.label || l.status,
                "Situação PNCP": l.situacaoPncp || "—",
                "Ano": l.ano,
                "Edital": l.editalUrl || l.arquivo || "Não informado",
            }));

            const sufixoAno = anoFiltro || "todos_os_anos";
            const tituloAno = anoFiltro || "Todos os Exercícios";
            const filename = `licitacoes_municipais_${sufixoAno}`;
            const title = `Relatório de Licitações e Contratações – São Tomé/RN (${tituloAno})`;

            if (format === "json") exportToJSON(payload, filename);
            else if (format === "xlsx") exportToXLSX(payload, filename);
            else exportToPDF(payload, filename, title);
        } finally {
            setExportando(false);
        }
    };

    const totalEstimado = totalEstimadoApi || filtrados.reduce((acc, curr) => acc + (curr.valorEstimado ?? curr.valor ?? 0), 0);

    // Agrupamento para gráficos
    const dadosPorModalidade = useMemo(() => {
        const map: Record<string, { count: number; valor: number }> = {};
        filtrados.forEach((l) => {
            const m = modalidadeLabel[l.modalidade] || l.modalidade || "Outras";
            if (!map[m]) map[m] = { count: 0, valor: 0 };
            map[m].count += 1;
            map[m].valor += l.valor || 0;
        });
        return Object.entries(map).map(([name, data]) => ({
            name,
            quantidade: data.count,
            valor: data.valor,
        })).sort((a, b) => b.quantidade - a.quantidade);
    }, [filtrados]);

    const dadosPorStatus = useMemo(() => {
        const map: Record<string, number> = {};
        filtrados.forEach((l) => {
            const st = statusConfig[l.status]?.label || l.status || "Outros";
            map[st] = (map[st] || 0) + 1;
        });
        return Object.entries(map).map(([name, valor]) => ({
            name,
            valor,
        }));
    }, [filtrados]);

    return (
        <div className="min-h-screen bg-[#f4fbff] text-slate-900">
            <PageHeader
                title="Compras & Licitações"
                subtitle="Portal de transparência para processos de aquisição, alienação e contratação de serviços."
                variant="premium"
                icon={<FaGavel />}
                breadcrumbs={[
                    { label: "Início", href: "/" },
                    { label: "Transparência", href: "/transparencia" },
                    { label: "Licitações" }
                ]}
            />

            <motion.main
                initial="hidden"
                animate="visible"
                variants={containerVariants}
                className="site-container py-12 -mt-16 relative z-30"
            >
                {/* Atalhos Rápidos PNTP 2026 (Dimensão 8: Critérios 8.1 a 8.7) */}
                <motion.div variants={itemVariants} className="bg-white/95 backdrop-blur-xl rounded-2xl border border-[#e2e8f0] p-4 mb-8 shadow-sm flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="px-3 py-1 rounded-lg bg-[#01b0ef]/10 text-[#01b0ef] text-[10px] font-black uppercase tracking-wider">
                            PNTP 2026 · Base Única
                        </span>
                        <button
                            type="button"
                            onClick={() => setTipoContratacaoFiltro("")}
                            className={`px-3.5 py-2 rounded-xl text-[11px] font-bold border transition-colors ${tipoContratacaoFiltro === "" ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-700 border-slate-200 hover:border-[#01b0ef] hover:text-[#01b0ef]"}`}
                        >
                            Todos os Processos (8.1)
                        </button>
                        <button
                            type="button"
                            onClick={() => setTipoContratacaoFiltro("licitacao")}
                            className={`px-3.5 py-2 rounded-xl text-[11px] font-bold border transition-colors ${tipoContratacaoFiltro === "licitacao" ? "bg-[#01b0ef] text-white border-[#01b0ef]" : "bg-white text-slate-700 border-slate-200 hover:border-[#01b0ef] hover:text-[#01b0ef]"}`}
                        >
                            Licitações (8.1–8.3)
                        </button>
                        <button
                            type="button"
                            onClick={() => setTipoContratacaoFiltro("dispensa")}
                            className={`px-3.5 py-2 rounded-xl text-[11px] font-bold border transition-colors ${tipoContratacaoFiltro === "dispensa" ? "bg-[#01b0ef] text-white border-[#01b0ef]" : "bg-white text-slate-700 border-slate-200 hover:border-[#01b0ef] hover:text-[#01b0ef]"}`}
                        >
                            Dispensas (8.4)
                        </button>
                        <button
                            type="button"
                            onClick={() => setTipoContratacaoFiltro("inexigibilidade")}
                            className={`px-3.5 py-2 rounded-xl text-[11px] font-bold border transition-colors ${tipoContratacaoFiltro === "inexigibilidade" ? "bg-[#01b0ef] text-white border-[#01b0ef]" : "bg-white text-slate-700 border-slate-200 hover:border-[#01b0ef] hover:text-[#01b0ef]"}`}
                        >
                            Inexigibilidades (8.4)
                        </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <a href="/transparencia/atas-registro" className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-bold text-slate-700 hover:border-[#01b0ef] hover:text-[#01b0ef] transition-colors">
                            Atas / SRP (8.5)
                        </a>
                        <a href="/transparencia/plano-contratacao" className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-bold text-slate-700 hover:border-[#01b0ef] hover:text-[#01b0ef] transition-colors">
                            PCA (8.6)
                        </a>
                        <a href="/transparencia/sancoes-administrativas" className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-bold text-slate-700 hover:border-[#01b0ef] hover:text-[#01b0ef] transition-colors">
                            Sanções (8.7)
                        </a>
                    </div>
                </motion.div>

                <div className="space-y-8">
                    {/* Highlight Section - Base Única */}
                    <motion.div variants={itemVariants} className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-10 items-stretch">

                        {/* Primary Highlight Card */}
                        <div className="lg:col-span-2 bg-white rounded-2xl p-7 sm:p-8 shadow-sm border border-[#e2e8f0] relative overflow-hidden flex flex-col justify-between">
                            <div>
                                <div className="flex flex-wrap items-center gap-3 mb-6">
                                    <span className="flex items-center gap-1.5 px-3 py-1 bg-[#e6f8ff] text-[#01b0ef] rounded-lg text-[11px] font-black uppercase tracking-wider border border-[#e2e8f0]">
                                        <div className="w-2 h-2 rounded-full bg-[#01b0ef] animate-pulse" />
                                        Base Única Unificada
                                    </span>
                                    <span className="flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-700 rounded-lg text-[11px] font-black uppercase tracking-wider border border-emerald-100">
                                        <FaShieldHalved size={11} /> PNTP 2026 (8.1–8.7)
                                    </span>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                    <div>
                                        <p className="text-xs font-bold uppercase tracking-widest text-slate-600 mb-1">
                                            Volume Estimado no Recorte
                                        </p>
                                        <div className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight tabular-nums">
                                            {loading ? <FaSpinner className="animate-spin text-2xl text-[#01b0ef]" /> : formatarMoeda(totalEstimado)}
                                        </div>
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold uppercase tracking-widest text-emerald-700 mb-1">
                                            Volume Homologado
                                        </p>
                                        <div className="text-3xl sm:text-4xl font-black text-emerald-700 tracking-tight tabular-nums">
                                            {loading ? <FaSpinner className="animate-spin text-2xl text-emerald-500" /> : formatarMoeda(totalHomologadoApi)}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="mt-8 flex flex-wrap gap-8 items-center border-t border-[#e2e8f0] pt-6">
                                <div className="flex flex-col">
                                    <span className="text-[11px] font-bold uppercase text-slate-600 mb-0.5">Ano Base</span>
                                    <span className="text-xl font-black text-slate-900">{anoFiltro || "Todos os Exercícios"}</span>
                                </div>
                                <div className="w-px h-8 bg-[#e2e8f0] hidden md:block" />
                                <div className="flex flex-col">
                                    <span className="text-[11px] font-bold uppercase text-slate-600 mb-0.5">Processos Localizados</span>
                                    <span className="text-xl font-black text-[#01b0ef]">{totalRegistros} <span className="text-sm font-bold text-slate-600">processos</span></span>
                                    <span className="text-[11px] font-semibold text-slate-500">
                                        {resumoOrigens.totalPncp} PNCP · {resumoOrigens.totalMunicipal} Municipal
                                    </span>
                                </div>
                                <div className="w-px h-8 bg-[#e2e8f0] hidden md:block" />
                                <div className="flex flex-col">
                                    <span className="text-[11px] font-bold uppercase text-slate-600 mb-0.5">Série Histórica</span>
                                    <span className="text-xl font-black text-slate-900">{anosDisponiveis.length} <span className="text-sm font-bold text-slate-600">exercícios</span></span>
                                </div>
                            </div>
                        </div>

                        {/* Secondary Context Card */}
                        <div className="bg-white rounded-2xl p-7 sm:p-8 shadow-sm border border-[#e2e8f0] flex flex-col justify-between">
                            <div>
                                <div className="w-14 h-14 bg-[#e6f8ff] text-[#01b0ef] rounded-xl flex items-center justify-center text-2xl mb-5 border border-[#e2e8f0]">
                                    <FaGavel />
                                </div>
                                <h4 className="text-lg font-black text-slate-900 tracking-tight mb-2">
                                    Base Única de Contratações
                                </h4>
                                <p className="text-xs text-slate-600 leading-relaxed">
                                    Acervo consolidado sem duplicidades reunindo publicações oficiais do PNCP e o histórico municipal conciliado, em conformidade com a Lei 14.133/2021 e PNTP 2026 (8.1 a 8.7).
                                </p>
                            </div>
                            <div className="pt-5 border-t border-[#e2e8f0] flex items-center justify-between text-xs font-bold text-slate-600">
                                <div className="flex items-center gap-2">
                                    <div className="w-2 h-2 rounded-full bg-[#01b0ef] animate-pulse" />
                                    <span>PNCP + Acervo Municipal</span>
                                </div>
                                <FaCheckCircle className="text-emerald-500" />
                            </div>
                        </div>
                    </motion.div>

                    {/* Filters Section */}
                    <motion.div variants={itemVariants} className="mb-8">
                        <TransparencyFilters
                            searchValue={busca}
                            onSearch={setBusca}
                            availableYears={anosDisponiveis}
                            allowAllYears={true}
                            currentYear={anoFiltro}
                            onYearChange={setAnoFiltro}
                            currentMonth=""
                            onMonthChange={() => { }}
                            onClear={handleClearFilters}
                            onExport={handleExport}
                            placeholder="Pesquisar por número, objeto, unidade compradora ou código PNCP..."
                        >
                            <div className="flex flex-wrap gap-3 items-center w-full">
                                <div className="relative w-full sm:w-auto min-w-0">
                                    <select
                                        aria-label="Filtrar por tipo de contratação"
                                        value={tipoContratacaoFiltro}
                                        onChange={(e) => setTipoContratacaoFiltro(e.target.value)}
                                        className="w-full sm:w-auto max-w-full px-4 py-2.5 bg-[#f4fbff] border border-[#e2e8f0] rounded-xl text-xs font-bold text-slate-900 outline-none focus:border-[#01b0ef]"
                                    >
                                        {tipoContratacaoOptions.map((opt) => (
                                            <option key={opt.value || "all"} value={opt.value}>
                                                {opt.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div className="relative w-full sm:w-auto min-w-0">
                                    <select
                                        aria-label="Filtrar por modalidade"
                                        value={modalidadeFiltro}
                                        onChange={(e) => setModalidadeFiltro(e.target.value)}
                                        className="w-full sm:w-auto max-w-full px-4 py-2.5 bg-[#f4fbff] border border-[#e2e8f0] rounded-xl text-xs font-bold text-slate-900 outline-none focus:border-[#01b0ef]"
                                    >
                                        <option value="">Todas as Modalidades</option>
                                        {Object.entries(modalidadeLabel).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                                    </select>
                                </div>
                                <div className="relative w-full sm:w-auto min-w-0">
                                    <select
                                        aria-label="Filtrar por situação"
                                        value={statusFiltro}
                                        onChange={(e) => setStatusFiltro(e.target.value)}
                                        className="w-full sm:w-auto max-w-full px-4 py-2.5 bg-[#f4fbff] border border-[#e2e8f0] rounded-xl text-xs font-bold text-slate-900 outline-none focus:border-[#01b0ef]"
                                    >
                                        <option value="">Todos os Status</option>
                                        {Object.entries(statusConfig).map(([v, c]) => <option key={v} value={v}>{c.label}</option>)}
                                    </select>
                                </div>
                                <div className="relative w-full sm:w-auto min-w-0">
                                    <select
                                        aria-label="Filtrar por unidade compradora"
                                        value={unidadeFiltro}
                                        onChange={(e) => setUnidadeFiltro(e.target.value)}
                                        className="w-full sm:w-auto sm:max-w-[220px] max-w-full px-4 py-2.5 bg-[#f4fbff] border border-[#e2e8f0] rounded-xl text-xs font-bold text-slate-900 outline-none focus:border-[#01b0ef]"
                                    >
                                        <option value="">Todas as Unidades</option>
                                        {unidadesDisponiveis.map((u) => <option key={u} value={u}>{u}</option>)}
                                    </select>
                                </div>
                                <div className="relative w-full sm:w-auto min-w-0">
                                    <select
                                        aria-label="Filtrar por origem"
                                        value={origemFiltro}
                                        onChange={(e) => setOrigemFiltro(e.target.value)}
                                        className="w-full sm:w-auto max-w-full px-4 py-2.5 bg-[#f4fbff] border border-[#e2e8f0] rounded-xl text-xs font-bold text-slate-900 outline-none focus:border-[#01b0ef]"
                                    >
                                        <option value="">Todas as Origens (Base Única)</option>
                                        <option value="pncp">Integrados ao PNCP</option>
                                        <option value="municipal">Acervo Municipal</option>
                                    </select>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <select
                                        aria-label="Tipo de data do período"
                                        value={dataTipoFiltro}
                                        onChange={(e) => setDataTipoFiltro(e.target.value as "abertura" | "publicacao")}
                                        className="px-3 py-2.5 bg-[#f4fbff] border border-[#e2e8f0] rounded-xl text-xs font-bold text-slate-900 outline-none"
                                    >
                                        <option value="abertura">Data de Abertura</option>
                                        <option value="publicacao">Data de Publicação</option>
                                    </select>
                                    <input
                                        type="date"
                                        aria-label="Data inicial do período"
                                        value={dataInicioFiltro}
                                        onChange={(e) => setDataInicioFiltro(e.target.value)}
                                        className="px-3 py-2 bg-[#f4fbff] border border-[#e2e8f0] rounded-xl text-xs font-bold text-slate-900"
                                    />
                                    <input
                                        type="date"
                                        aria-label="Data final do período"
                                        value={dataFimFiltro}
                                        onChange={(e) => setDataFimFiltro(e.target.value)}
                                        className="px-3 py-2 bg-[#f4fbff] border border-[#e2e8f0] rounded-xl text-xs font-bold text-slate-900"
                                    />
                                </div>
                            </div>
                            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                                <span>Base Única (PNCP + Acervo Municipal) · Total filtrado: <strong>{totalRegistros}</strong> ({resumoOrigens.totalPncp} PNCP · {resumoOrigens.totalMunicipal} Municipal)</span>
                                <span>
                                    {ultimaSincronizacao
                                        ? `Última sincronização PNCP: ${new Date(ultimaSincronizacao).toLocaleString("pt-BR")}`
                                        : "Base local sincronizável via PNCP"}
                                    {licitacoes[0]?.dataAtualizacaoEfetiva
                                        ? ` · Última atualização municipal: ${new Date(licitacoes[0].dataAtualizacaoEfetiva).toLocaleDateString("pt-BR")}`
                                        : ""}
                                </span>
                            </div>
                        </TransparencyFilters>
                    </motion.div>

                    {/* View Mode Switcher: Tabela PNTP 8.1 vs Cartões vs Gráficos */}
                    <div className="flex flex-wrap bg-white p-1 rounded-xl border border-[#e2e8f0] w-fit mb-8 shadow-sm gap-1">
                        <button
                            type="button"
                            onClick={() => setAbaVisual("tabela")}
                            className={`flex items-center gap-2 px-5 py-2 rounded-lg text-xs font-bold transition-all ${abaVisual === "tabela"
                                ? "bg-[#01b0ef] text-white shadow-sm"
                                : "text-slate-600 hover:text-[#01b0ef]"
                                }`}
                        >
                            <FaTable size={13} /> Tabela PNTP ({totalRegistros})
                        </button>
                        <button
                            type="button"
                            onClick={() => setAbaVisual("cartoes")}
                            className={`flex items-center gap-2 px-5 py-2 rounded-lg text-xs font-bold transition-all ${abaVisual === "cartoes"
                                ? "bg-[#01b0ef] text-white shadow-sm"
                                : "text-slate-600 hover:text-[#01b0ef]"
                                }`}
                        >
                            <FaFileLines size={13} /> Cartões Detalhados ({totalRegistros})
                        </button>
                        <button
                            type="button"
                            onClick={() => setAbaVisual("graficos")}
                            className={`flex items-center gap-2 px-5 py-2 rounded-lg text-xs font-bold transition-all ${abaVisual === "graficos"
                                ? "bg-[#01b0ef] text-white shadow-sm"
                                : "text-slate-600 hover:text-[#01b0ef]"
                                }`}
                        >
                            <FaChartLine size={13} /> Gráficos nos Resultados
                        </button>
                    </div>

                            {abaVisual === "graficos" && (
                                <motion.div
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-12"
                                >
                                    <div className="bg-white rounded-2xl p-6 sm:p-7 border border-[#e2e8f0] shadow-sm">
                                        <h3 className="text-base font-black text-slate-900 mb-1">
                                            Processos por Modalidade de Contratação
                                        </h3>
                                        <p className="text-xs text-slate-600 mb-4">
                                            Quantidade de licitações e dispensas registradas em {anoFiltro || "todos os exercícios"}.
                                        </p>
                                        <div className="h-[300px] w-full">
                                            <ResponsiveContainer width="100%" height="100%">
                                                <BarChart data={dadosPorModalidade}>
                                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                                                    <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#475569" }} />
                                                    <YAxis tick={{ fontSize: 11, fill: "#475569" }} allowDecimals={false} />
                                                    <Tooltip formatter={(v: number) => [`${v} editais`, "Quantidade"]} />
                                                    <Bar dataKey="quantidade" fill="#01b0ef" radius={[6, 6, 0, 0]}>
                                                        {dadosPorModalidade.map((_, i) => (
                                                            <Cell key={`cell-lic-${i}`} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                                                        ))}
                                                    </Bar>
                                                </BarChart>
                                            </ResponsiveContainer>
                                        </div>
                                    </div>

                                    <div className="bg-white rounded-2xl p-6 sm:p-7 border border-[#e2e8f0] shadow-sm">
                                        <h3 className="text-base font-black text-slate-900 mb-1">
                                            Situação / Status dos Processos
                                        </h3>
                                        <p className="text-xs text-slate-600 mb-4">
                                            Distribuição de processos abertos, em execução e concluídos.
                                        </p>
                                        <div className="h-[300px] w-full">
                                            <ResponsiveContainer width="100%" height="100%">
                                                <PieChart>
                                                    <Pie
                                                        data={dadosPorStatus}
                                                        dataKey="valor"
                                                        nameKey="name"
                                                        cx="50%"
                                                        cy="50%"
                                                        outerRadius={95}
                                                        label={({ name, percent }: { name?: string; percent?: number }) => `${name ?? ""}: ${((percent ?? 0) * 100).toFixed(0)}%`}
                                                        labelLine={false}
                                                    >
                                                        {dadosPorStatus.map((_, i) => (
                                                            <Cell key={`cell-st-${i}`} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                                                        ))}
                                                    </Pie>
                                                    <Tooltip formatter={(v: number) => [`${v} processos`, "Total"]} />
                                                    <Legend wrapperStyle={{ fontSize: 11, paddingTop: 10 }} />
                                                </PieChart>
                                            </ResponsiveContainer>
                                        </div>
                                    </div>
                                </motion.div>
                            )}

                            {/* Main Content Area */}
                            <div className="space-y-10">
                                <AnimatePresence mode="wait">
                                    {loading ? (
                                        <motion.div
                                            initial={{ opacity: 0 }}
                                            animate={{ opacity: 1 }}
                                            exit={{ opacity: 0 }}
                                            className="bg-white rounded-[3rem] p-32 text-center border border-slate-100 shadow-2xl shadow-slate-200/30"
                                        >
                                            <div className="relative inline-block mb-8">
                                                <div className="w-24 h-24 border-8 border-slate-100 rounded-full" />
                                                <div className="absolute inset-0 border-8 border-blue-600 border-t-transparent rounded-full animate-spin" />
                                                <FaGavel className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-blue-100" size={40} />
                                            </div>
                                            <p className="text-[12px] font-black text-slate-300 uppercase tracking-[0.5em] animate-pulse">Consultando Editais & Atos</p>
                                        </motion.div>
                                    ) : erroConsulta ? (
                                        <motion.div
                                            initial={{ opacity: 0 }}
                                            animate={{ opacity: 1 }}
                                            className="bg-red-50 rounded-[2rem] p-12 text-center border border-red-200 space-y-3"
                                            role="alert"
                                        >
                                            <FaCircleExclamation className="text-red-500 text-3xl mx-auto" />
                                            <h4 className="text-lg font-black text-red-900">Falha ao consultar licitações</h4>
                                            <p className="text-xs text-red-700">{erroConsulta}</p>
                                            <button onClick={() => setPagina((p) => p)} className="px-6 py-2.5 rounded-xl bg-red-600 text-white text-xs font-bold">
                                                Tentar Novamente
                                            </button>
                                        </motion.div>
                                    ) : filtrados.length === 0 ? (
                                        <motion.div
                                            initial={{ opacity: 0, scale: 0.98 }}
                                            animate={{ opacity: 1, scale: 1 }}
                                            className="bg-white rounded-[3rem] p-32 text-center border-4 border-dashed border-slate-50 group hover:border-slate-100 transition-colors"
                                        >
                                            <div className="w-24 h-24 bg-slate-50 rounded-[2.5rem] flex items-center justify-center mx-auto mb-8 shadow-inner group-hover:scale-110 transition-all duration-500">
                                                <FaMagnifyingGlass className="text-slate-200 text-4xl" />
                                            </div>
                                            <h4 className="text-3xl font-black text-slate-800 uppercase tracking-tighter mb-4">Nenhum processo localizado</h4>
                                            <p className="text-slate-400 text-sm font-bold uppercase tracking-widest opacity-60 italic mb-10 text-balance">Verifique os filtros aplicados ou consulte outro exercício financeiro.</p>
                                            <button onClick={handleClearFilters} className="px-12 py-5 bg-slate-900 text-white rounded-2xl text-[10px] font-black uppercase tracking-[0.3em] hover:bg-blue-600 transition-all shadow-xl active:scale-95">Resetar Filtros</button>
                                        </motion.div>
                                    ) : abaVisual === "tabela" ? (
                                        <div className="bg-white rounded-2xl border border-[#e2e8f0] shadow-sm overflow-hidden">
                                            <div className="table-scroll">
                                                <table className="w-full text-left border-collapse text-xs">
                                                    <thead>
                                                        <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase tracking-wider text-slate-600">
                                                            <th className="py-3 px-2 w-8">#</th>
                                                            <th className="py-3 px-2.5 w-[145px]">Número / Processo</th>
                                                            <th className="py-3 px-2.5 w-[105px]">Modalidade</th>
                                                            <th className="py-3 px-2.5 w-[135px]">Unidade</th>
                                                            <th className="py-3 px-2.5 min-w-[220px]">Objeto</th>
                                                            <th className="py-3 px-2.5 w-[92px]">Data</th>
                                                            <th className="py-3 px-2.5 w-[135px] text-right">Valores</th>
                                                            <th className="py-3 px-2.5 w-[105px]">Situação</th>
                                                            <th className="py-3 px-2.5 w-[135px] text-right">Ações</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-slate-100">
                                                        {filtrados.map((l, i) => {
                                                            const seq = (pagina - 1) * 20 + i + 1;
                                                            const dataRef = l.dataAbertura || l.dataPublicacao;
                                                            const dataLabel = l.dataAbertura ? "Abertura" : l.dataPublicacao ? "Publicação" : null;
                                                            const unidadeTexto = l.nomeUnidade || l.secretaria;
                                                            const docsTotal = l._count?.pncpDocumentos || 0;
                                                            return (
                                                                <tr key={l.id} className="hover:bg-[#f4fbff]/70 transition-colors align-top">
                                                                    <td className="py-3.5 px-2 font-bold text-slate-500 tabular-nums">{seq}</td>
                                                                    <td className="py-3.5 px-2.5">
                                                                        <div className="font-black text-slate-900 text-xs sm:text-[13px] leading-snug">{l.numero}</div>
                                                                        <div className="text-[11px] text-slate-500 font-semibold leading-snug">
                                                                            Ano {l.ano}{l.numeroProcesso && l.numeroProcesso !== l.numero ? ` · Proc. ${l.numeroProcesso}` : ""}
                                                                        </div>
                                                                        <div className="mt-1 flex flex-wrap items-center gap-1">
                                                                            {l.numeroControlePncp ? (
                                                                                <span className="inline-block px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold">
                                                                                    PNCP
                                                                                </span>
                                                                            ) : (
                                                                                <span className="inline-block px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-bold">
                                                                                    Municipal
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                        {l.numeroControlePncp && (
                                                                            <div className="mt-1 text-[9px] font-mono text-slate-400 break-all leading-tight">
                                                                                {l.numeroControlePncp}
                                                                            </div>
                                                                        )}
                                                                    </td>
                                                                    <td className="py-3.5 px-2.5 font-bold text-slate-800 leading-snug">
                                                                        {modalidadeLabel[l.modalidade] || l.modalidade}
                                                                    </td>
                                                                    <td className="py-3.5 px-2.5 text-slate-700 font-medium leading-snug">
                                                                        {unidadeTexto}
                                                                    </td>
                                                                    <td className="py-3.5 px-2.5 text-slate-700">
                                                                        <p className="leading-relaxed whitespace-pre-line">{l.objeto}</p>
                                                                    </td>
                                                                    <td className="py-3.5 px-2.5 whitespace-nowrap tabular-nums">
                                                                        <div className="font-bold text-slate-900">
                                                                            {dataRef ? new Date(dataRef).toLocaleDateString("pt-BR") : "—"}
                                                                        </div>
                                                                        {dataLabel && (
                                                                            <div className="text-[10px] text-slate-500 uppercase font-bold">{dataLabel}</div>
                                                                        )}
                                                                    </td>
                                                                    <td className="py-3.5 px-2.5 text-right tabular-nums">
                                                                        <div className="font-bold text-slate-900 whitespace-nowrap">
                                                                            {formatarMoeda(l.valorEstimado ?? l.valor)}
                                                                        </div>
                                                                        {l.valorHomologado !== null && l.valorHomologado !== undefined && (
                                                                            <div className="text-[11px] font-bold text-emerald-700 mt-0.5 whitespace-nowrap">
                                                                                Homolog.: {formatarMoeda(l.valorHomologado)}
                                                                            </div>
                                                                        )}
                                                                    </td>
                                                                    <td className="py-3.5 px-2.5">
                                                                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-black uppercase border ${statusConfig[l.status]?.cor || "bg-slate-50 text-slate-600 border-slate-200"}`}>
                                                                            {statusConfig[l.status]?.label || l.status}
                                                                        </span>
                                                                        {l.situacaoPncp && l.situacaoPncp.toLowerCase() !== (statusConfig[l.status]?.label || l.status).toLowerCase() && (
                                                                            <div className="mt-1 text-[10px] text-slate-500 font-semibold leading-snug">
                                                                                {l.situacaoPncp}
                                                                            </div>
                                                                        )}
                                                                    </td>
                                                                    <td className="py-3.5 px-2.5 text-right">
                                                                        <div className="flex flex-col items-end gap-1.5">
                                                                            <div className="flex flex-wrap items-center justify-end gap-1">
                                                                                <a
                                                                                    href={`/transparencia/licitacoes/${l.id}`}
                                                                                    className="px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-[10px] font-bold hover:bg-slate-800 transition-colors whitespace-nowrap"
                                                                                >
                                                                                    Detalhes
                                                                                </a>
                                                                                <PNCPDocumentosModal
                                                                                    licitacaoId={l.id}
                                                                                    anoCompra={l.pncpAno || l.ano}
                                                                                    sequencialCompra={l.pncpSequencial || 0}
                                                                                    numeroCompra={l.numero}
                                                                                    objetoCompra={l.objeto}
                                                                                    cnpjOrgao={l.cnpjOrgao || "08080210000149"}
                                                                                    linkPncp={l.linkPncp}
                                                                                    numeroControlePncp={l.numeroControlePncp}
                                                                                    quantidadeDocumentos={docsTotal}
                                                                                    buttonLabel={docsTotal > 0 ? `Anexos (${docsTotal})` : "Anexos"}
                                                                                    buttonClassName="px-2.5 py-1.5 rounded-lg bg-[#e6f8ff] text-[#01b0ef] border border-[#bae6fd] text-[10px] font-bold hover:bg-[#d1f2ff] transition-colors whitespace-nowrap"
                                                                                />
                                                                            </div>
                                                                            {l.linkPncp && (
                                                                                <a
                                                                                    href={l.linkPncp}
                                                                                    target="_blank"
                                                                                    rel="noopener noreferrer"
                                                                                    className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-600 hover:underline whitespace-nowrap"
                                                                                >
                                                                                    Ver no PNCP <FaExternalLinkAlt size={9} />
                                                                                </a>
                                                                            )}
                                                                        </div>
                                                                    </td>
                                                                </tr>
                                                            );
                                                        })}
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>
                                    ) : (
                                        <motion.div variants={containerVariants} className="grid grid-cols-1 gap-6">
                                            {filtrados.map((l) => (
                                                <motion.div
                                                    key={l.id}
                                                    variants={itemVariants}
                                                    className="bg-white rounded-2xl border border-[#e2e8f0] shadow-sm hover:shadow-md transition-all overflow-hidden relative p-1"
                                                >
                                                    <div className="p-6 lg:p-8">
                                                        <div className="flex flex-col lg:flex-row justify-between gap-8 mb-6">
                                                            {/* Licitacao Info */}
                                                            <div className="flex items-center gap-5">
                                                                <div className="w-16 h-16 bg-[#e6f8ff] text-[#01b0ef] rounded-2xl flex items-center justify-center shrink-0 border border-[#e2e8f0] shadow-sm">
                                                                    <FaFileContract size={26} />
                                                                </div>
                                                                <div>
                                                                    <div className="flex flex-wrap items-center gap-3 mb-2">
                                                                        <h3 className="text-2xl font-black text-slate-900 tracking-tight">{l.numero}</h3>
                                                                        <span className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider border ${l.numeroControlePncp ? "bg-blue-50 text-blue-700 border-blue-200" : "bg-slate-100 text-slate-700 border-slate-200"}`}>
                                                                            {l.numeroControlePncp ? "PNCP" : "Base Municipal"}
                                                                        </span>
                                                                        <div className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 border shadow-sm ${statusConfig[l.status]?.cor || "bg-slate-50 text-slate-400"}`}>
                                                                            {statusConfig[l.status]?.icon && (
                                                                                <div className={l.status === 'aberta' ? 'animate-pulse' : ''}>
                                                                                    {(() => {
                                                                                        const StatusIcon = statusConfig[l.status].icon;
                                                                                        return <StatusIcon size={12} />;
                                                                                    })()}
                                                                                </div>
                                                                            )}
                                                                            {statusConfig[l.status]?.label || l.status}
                                                                        </div>
                                                                    </div>
                                                                    <div className="flex flex-wrap items-center gap-4">
                                                                        <span className="flex items-center gap-2.5 text-[10px] font-black text-slate-400 uppercase tracking-widest bg-slate-50 px-4 py-2 rounded-xl border border-slate-100">
                                                                            <FaBuildingColumns size={12} className="text-blue-300" /> {l.nomeUnidade || l.secretaria}
                                                                        </span>
                                                                        <span className="text-[10px] font-black text-blue-600 uppercase tracking-widest bg-blue-50 px-5 py-2.5 rounded-xl border border-blue-100 flex items-center gap-2.5 shadow-sm">
                                                                            <FaBolt size={14} /> {modalidadeLabel[l.modalidade] || l.modalidade}
                                                                        </span>
                                                                        {l.numeroControlePncp && (
                                                                            <span className="text-[10px] font-mono text-slate-500 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-100">
                                                                                {l.numeroControlePncp}
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            </div>

                                                            {/* Valor Bento */}
                                                            <div className="lg:text-right flex flex-col justify-center gap-2">
                                                                <div>
                                                                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 block font-mono">VALOR ESTIMADO</span>
                                                                    <div className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tighter bg-slate-50 px-8 py-3 rounded-[1.5rem] border border-slate-100 inline-block lg:self-end shadow-sm tabular-nums">
                                                                        {formatarMoeda(l.valorEstimado ?? l.valor)}
                                                                    </div>
                                                                </div>
                                                                {l.valorHomologado !== null && l.valorHomologado !== undefined && (
                                                                    <div className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-xl inline-block lg:self-end tabular-nums">
                                                                        Homologado: {formatarMoeda(l.valorHomologado)}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </div>

                                                        {/* Details Bento */}
                                                        <div className="grid grid-cols-1 lg:grid-cols-5 gap-8 bg-slate-50/50 rounded-[3rem] p-10 border border-slate-100 group-hover:bg-white transition-colors duration-700">
                                                            <div className="lg:col-span-3 flex flex-col justify-center">
                                                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-6 flex items-center gap-2">
                                                                    <span className="w-1.5 h-4 bg-blue-500 rounded-full" /> Objeto do Certame
                                                                </p>
                                                                <div className="flex items-start gap-6">
                                                                    <div className="w-14 h-14 bg-blue-50 text-blue-500 rounded-2xl flex items-center justify-center shrink-0 shadow-sm border border-blue-100">
                                                                        <FaBriefcase size={22} />
                                                                    </div>
                                                                    <div>
                                                                        <p className="text-lg font-bold text-slate-600 italic leading-relaxed bg-white/50 p-6 rounded-2xl border border-dashed border-slate-200 group-hover:border-blue-100 transition-colors">
                                                                            "{l.objeto}"
                                                                        </p>
                                                                    </div>
                                                                </div>
                                                            </div>

                                                            <div className="lg:col-span-2 flex flex-col justify-center">
                                                                <div className="bg-white px-8 py-8 rounded-[2.5rem] border border-slate-100 shadow-xl shadow-slate-200/40 flex flex-col items-center justify-center gap-6 group-hover:border-blue-200 hover:scale-[1.02] transition-all duration-500 relative overflow-hidden group/date">
                                                                    <div className="absolute top-0 right-0 p-6 opacity-[0.05] group-hover/date:rotate-12 transition-transform">
                                                                        <FaRegCalendar size={48} />
                                                                    </div>
                                                                    <div className="text-center">
                                                                        <p className="text-[10px] font-black text-slate-300 uppercase tracking-[0.3em] mb-3">
                                                                            {l.dataAbertura ? "Data de Abertura" : l.dataPublicacao ? "Data de Publicação" : "Data de Referência"}
                                                                        </p>
                                                                        <div className="text-3xl font-black text-slate-900 tracking-tighter tabular-nums">
                                                                            {(l.dataAbertura || l.dataPublicacao) ? new Date(l.dataAbertura || l.dataPublicacao || "").toLocaleDateString("pt-BR") : "—"}
                                                                        </div>
                                                                        <div className="mt-4 flex items-center justify-center gap-3">
                                                                            <span className="flex items-center gap-1.5 px-3 py-1 bg-slate-900 text-white rounded-lg text-[10px] font-black">{l.ano}</span>
                                                                            <span className="text-[10px] font-black text-blue-400">EXERCÍCIO</span>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>

                                                        {/* Action Bar */}
                                                        <div className="mt-10 flex flex-wrap justify-end gap-3">
                                                            <a
                                                                href={`/transparencia/licitacoes/${l.id}`}
                                                                className="h-12 flex items-center gap-2 px-5 sm:px-6 bg-slate-900 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-800 transition-all"
                                                            >
                                                                Página Completa
                                                            </a>
                                                            <PNCPDocumentosModal
                                                                licitacaoId={l.id}
                                                                anoCompra={l.pncpAno || l.ano}
                                                                sequencialCompra={l.pncpSequencial || 0}
                                                                numeroCompra={l.numero}
                                                                objetoCompra={l.objeto}
                                                                cnpjOrgao={l.cnpjOrgao || "08080210000149"}
                                                                linkPncp={l.linkPncp}
                                                                numeroControlePncp={l.numeroControlePncp}
                                                                quantidadeDocumentos={l._count?.pncpDocumentos}
                                                                buttonLabel="Ver Documentos"
                                                                buttonClassName="h-12 flex items-center gap-2 px-5 sm:px-6 bg-slate-100 text-slate-800 border border-slate-200 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-200 transition-all"
                                                            />
                                                            {l.linkPncp && (
                                                                <a
                                                                    href={l.linkPncp}
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                    className="h-12 flex items-center gap-2 px-5 sm:px-6 bg-blue-50 text-blue-700 border border-blue-200 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-100 transition-all"
                                                                >
                                                                    PNCP Original <FaExternalLinkAlt size={10} />
                                                                </a>
                                                            )}
                                                            <button
                                                                type="button"
                                                                onClick={() => setSelectedLicitacao(l)}
                                                                className="h-12 flex items-center gap-2 px-5 sm:px-6 bg-white text-slate-700 border border-slate-200 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-50 transition-all active:scale-95"
                                                            >
                                                                Resumo Rápido
                                                            </button>
                                                            {(l.editalUrl || l.arquivo) ? (
                                                                <a
                                                                    href={l.editalUrl || l.arquivo || "#"}
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                    className="h-14 flex items-center gap-4 px-8 sm:px-10 bg-[#01b0ef] text-white rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] hover:bg-[#0098d4] transition-all shadow-lg shadow-[#01b0ef]/20 group/btn active:scale-95"
                                                                >
                                                                    <FaFileLines size={14} />
                                                                    Baixar Edital Oficial
                                                                    <FaExternalLinkAlt size={10} />
                                                                </a>
                                                            ) : (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setSelectedLicitacao(l)}
                                                                    className="h-14 flex items-center gap-4 px-8 sm:px-10 bg-[#01b0ef] text-white rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] hover:bg-[#0098d4] transition-all shadow-lg shadow-[#01b0ef]/20 group/btn active:scale-95"
                                                                >
                                                                    <FaFileLines size={14} />
                                                                    Visualizar Edital e Anexos
                                                                    <FaArrowRight size={10} />
                                                                </button>
                                                            )}
                                                        </div>
                                                    </div>
                                                </motion.div>
                                            ))}
                                        </motion.div>
                                    )}
                                </AnimatePresence>

                                {totalPaginas > 1 && (
                                    <nav aria-label="Paginação de licitações" className="flex items-center justify-between bg-white rounded-2xl border border-slate-200 px-5 py-3 text-xs font-bold text-slate-700">
                                        <span>Página {pagina} de {totalPaginas} ({totalRegistros} processos)</span>
                                        <div className="flex gap-2">
                                            <button
                                                type="button"
                                                disabled={pagina <= 1}
                                                onClick={() => setPagina((p) => Math.max(1, p - 1))}
                                                className="px-4 py-2 rounded-xl border border-slate-200 disabled:opacity-40 hover:bg-slate-50"
                                            >
                                                Anterior
                                            </button>
                                            <button
                                                type="button"
                                                disabled={pagina >= totalPaginas}
                                                onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))}
                                                className="px-4 py-2 rounded-xl border border-slate-200 disabled:opacity-40 hover:bg-slate-50"
                                            >
                                                Próxima
                                            </button>
                                        </div>
                                    </nav>
                                )}
                            </div>
                        </div>

                <motion.div variants={itemVariants} className="mt-24">
                    <BannerPNTP />
                    <div className="mt-20 text-center">
                        <p className="text-[10px] font-black text-slate-300 uppercase tracking-[0.5em] leading-[2] max-w-2xl mx-auto">
                            PORTAL DE LICITAÇÕES • PREFEITURA DE SÃO TOMÉ/RN <br />
                            <span className="opacity-40 font-bold italic">Processamento eletrônico em conformidade com as diretrizes do PNCP e PNTP.</span>
                        </p>
                    </div>
                </motion.div>

                {selectedLicitacao && (
                    <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
                        <div className="bg-white rounded-3xl max-w-2xl w-full p-8 space-y-6 shadow-2xl max-h-[90vh] overflow-y-auto">
                            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
                                <div>
                                    <span className="text-[10px] font-black uppercase tracking-widest text-blue-600 block mb-1">
                                        Processo Licitatório • Lei 14.133/2021
                                    </span>
                                    <h3 className="text-2xl font-black text-slate-900">
                                        {selectedLicitacao.numero} ({modalidadeLabel[selectedLicitacao.modalidade] || selectedLicitacao.modalidade})
                                    </h3>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setSelectedLicitacao(null)}
                                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
                                >
                                    Fechar
                                </button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                                <div className="p-4 rounded-2xl bg-slate-50">
                                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Nº Processo Administrativo</span>
                                    <span className="font-black text-slate-800">{selectedLicitacao.numeroProcesso || selectedLicitacao.numero}</span>
                                </div>
                                <div className="p-4 rounded-2xl bg-slate-50">
                                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Órgão / Secretaria</span>
                                    <span className="font-black text-slate-800">{selectedLicitacao.secretaria}</span>
                                </div>
                                <div className="p-4 rounded-2xl bg-slate-50">
                                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Valor Estimado</span>
                                    <span className="font-black text-slate-800">{formatarMoeda(selectedLicitacao.valorEstimado ?? selectedLicitacao.valor)}</span>
                                </div>
                                <div className="p-4 rounded-2xl bg-slate-50">
                                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Valor Homologado</span>
                                    <span className="font-black text-emerald-700">
                                        {selectedLicitacao.valorHomologado ? formatarMoeda(selectedLicitacao.valorHomologado) : "Em apuração / Não homologado"}
                                    </span>
                                </div>
                            </div>

                            <div>
                                <h4 className="text-xs font-black text-slate-500 uppercase mb-2">Objeto Detalhado</h4>
                                <p className="text-sm text-slate-700 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                                    {selectedLicitacao.objeto}
                                </p>
                            </div>

                            <div>
                                <div className="flex items-center justify-between mb-3">
                                    <h4 className="text-xs font-black text-slate-700 uppercase">
                                        Peças e Documentos Integrais do Processo
                                    </h4>
                                    {selectedLicitacao.adesaoArp ? (
                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                                            Ata de Adesão / Carona (PNTP)
                                        </span>
                                    ) : selectedLicitacao.ataRegistroPreco ? (
                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">
                                            Ata Própria de Registro de Preços
                                        </span>
                                    ) : null}
                                </div>

                                {/* Edital Integral */}
                                {(selectedLicitacao.editalUrl || selectedLicitacao.arquivo) && (
                                    <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 mb-4 flex items-center justify-between">
                                        <div>
                                            <span className="text-[10px] font-black uppercase text-blue-800 tracking-wider block">
                                                Critério PNTP • Instrumento Convocatório
                                            </span>
                                            <span className="font-bold text-slate-800 text-xs">Íntegra do Edital de Licitação / Termo Convocatório</span>
                                        </div>
                                        <a
                                            href={selectedLicitacao.editalUrl || selectedLicitacao.arquivo || "#"}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#01b0ef] text-white text-xs font-bold hover:bg-[#0098d4] transition-colors shadow-sm"
                                        >
                                            <FaFileLines /> Abrir Edital Integral <FaExternalLinkAlt size={10} />
                                        </a>
                                    </div>
                                )}

                                {/* Relação de Documentos das Fases Interna e Externa (8.3 e 8.4) + PNCP */}
                                {detalheDocsLoading && (
                                    <div className="flex items-center gap-2 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 mb-3">
                                        <FaSpinner className="animate-spin text-[#01b0ef]" />
                                        <span>Consultando anexos vinculados ao processo...</span>
                                    </div>
                                )}

                                {!detalheDocsLoading && detalheDocsErro && (
                                    <div className="flex flex-wrap items-center justify-between gap-2 p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 mb-3">
                                        <span>{detalheDocsErro}</span>
                                        <button
                                            type="button"
                                            onClick={() => setDetalheRecarregarKey((k) => k + 1)}
                                            className="px-3 py-1 rounded-lg bg-red-600 text-white font-bold text-[11px]"
                                        >
                                            Tentar novamente
                                        </button>
                                    </div>
                                )}

                                {!detalheDocsLoading && detalhePncpDocs.length > 0 && (
                                    <div className="space-y-2 mb-4">
                                        <span className="text-[10px] font-black uppercase text-emerald-700 tracking-wider block">
                                            Documentos Sincronizados (PNCP)
                                        </span>
                                        {detalhePncpDocs.map((doc) => (
                                            <div key={doc.id} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-emerald-50/50 border border-emerald-200 text-xs">
                                                <div className="min-w-0">
                                                    <span className="font-bold text-slate-800 block truncate">{doc.titulo}</span>
                                                    <span className="text-[10px] text-slate-500">
                                                        {doc.tipoDocumentoNome || "Documento"} · v{doc.versao ?? 1} · {doc.origem || "PNCP"}
                                                    </span>
                                                </div>
                                                <a
                                                    href={doc.urlCopiaLocal || doc.urlOriginal}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#01b0ef] text-white font-bold hover:bg-[#0098d4]"
                                                >
                                                    Abrir PDF <FaExternalLinkAlt size={9} />
                                                </a>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {(() => {
                                    let docs: any[] = [];
                                    if (Array.isArray(selectedLicitacao.fasesDocumentos)) {
                                        docs = selectedLicitacao.fasesDocumentos;
                                    } else if (typeof selectedLicitacao.fasesDocumentos === "string") {
                                        try { docs = JSON.parse(selectedLicitacao.fasesDocumentos); } catch { }
                                    }

                                    if (!detalheDocsLoading && !detalheDocsErro && docs.length === 0 && detalhePncpDocs.length === 0 && !selectedLicitacao.editalUrl && !selectedLicitacao.arquivo) {
                                        return (
                                            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500 italic space-y-2">
                                                <p>Nenhum anexo publicado até o momento para o processo nº {selectedLicitacao.numeroProcesso || selectedLicitacao.numero}.</p>
                                                {selectedLicitacao.linkPncp && (
                                                    <a
                                                        href={selectedLicitacao.linkPncp}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="inline-flex items-center gap-1.5 font-bold text-blue-600 not-italic hover:underline"
                                                    >
                                                        Conferir processo no PNCP <FaExternalLinkAlt size={9} />
                                                    </a>
                                                )}
                                            </div>
                                        );
                                    }

                                    if (docs.length === 0) return null;

                                    const interna = docs.filter(d => d.fase === "interna");
                                    const externa = docs.filter(d => d.fase !== "interna");

                                    return (
                                        <div className="space-y-4">
                                            {interna.length > 0 && (
                                                <div className="space-y-2">
                                                    <span className="text-[10px] font-black uppercase text-purple-700 tracking-wider block">
                                                        Fase Interna / Preparatória (ETP, Termo de Referência, Pareceres)
                                                    </span>
                                                    {interna.map((doc, idx) => (
                                                        <div key={idx} className="flex items-center justify-between p-3 rounded-xl bg-purple-50/50 border border-purple-100 text-xs">
                                                            <div>
                                                                <span className="font-bold text-slate-800">{doc.tipo || "Documento"}: </span>
                                                                <span className="text-slate-600">{doc.titulo}</span>
                                                            </div>
                                                            {doc.url && (
                                                                <a href={doc.url} target="_blank" rel="noopener noreferrer" className="text-purple-700 font-bold hover:underline">
                                                                    Ver PDF
                                                                </a>
                                                            )}
                                                        </div>
                                                    ))}
                                                </div>
                                            )}

                                            {externa.length > 0 && (
                                                <div className="space-y-2">
                                                    <span className="text-[10px] font-black uppercase text-blue-700 tracking-wider block">
                                                        Fase Externa (Habilitação, Atas, Recursos, Homologação)
                                                    </span>
                                                    {externa.map((doc, idx) => (
                                                        <div key={idx} className="flex items-center justify-between p-3 rounded-xl bg-blue-50/50 border border-blue-100 text-xs">
                                                            <div>
                                                                <span className="font-bold text-slate-800">{doc.tipo || "Documento"}: </span>
                                                                <span className="text-slate-600">{doc.titulo}</span>
                                                            </div>
                                                            {doc.url && (
                                                                <a href={doc.url} target="_blank" rel="noopener noreferrer" className="text-blue-700 font-bold hover:underline">
                                                                    Ver PDF
                                                                </a>
                                                            )}
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })()}
                            </div>
                        </div>
                    </div>
                )}
            </motion.main>
        </div>
    );
}
