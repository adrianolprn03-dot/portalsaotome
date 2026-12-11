"use client";

import { useState, useEffect, useMemo, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
    FaHammer,
    FaMapMarker,
    FaSpinner,
    FaArrowRight,
    FaImage,
    FaCheckCircle,
    FaExclamationTriangle,
    FaHardHat,
    FaInfoCircle,
    FaTable,
    FaDownload,
    FaSearch,
    FaClock,
    FaCoins,
    FaBriefcase,
    FaChartPie,
    FaListOl,
    FaMoneyCheckAlt,
} from "react-icons/fa";
import { motion, AnimatePresence } from "framer-motion";
import {
    ResponsiveContainer,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    Tooltip,
    CartesianGrid,
    Cell,
    PieChart,
    Pie,
    Legend,
} from "recharts";
import PageHeader from "@/components/PageHeader";
import DataAtualizacao from "@/components/transparencia/DataAtualizacao";
import DeclaracaoInexistenciaCard from "@/components/transparencia/DeclaracaoInexistenciaCard";
import { exportToCSV, exportToJSON, exportToPDF, exportToXLSX } from "@/lib/exportUtils";
import BannerPNTP from "@/components/transparencia/BannerPNTP";
import { MUNICIPIO } from "@/config/municipio";
import Image from "next/image";

const CHART_COLORS = ["#01b0ef", "#fdb913", "#10B981", "#01b0ef", "#8B5CF6", "#fdb913"];

type ItemPlanilha = {
    item: string;
    unidade: string;
    quantidade: string | number;
    precoUnitario: string | number;
    precoTotal: string | number;
};

type MedicaoItem = {
    numero: string;
    data: string;
    percentual: string | number;
    valorMedido: string | number;
    valorPago: string | number;
    ordemBancaria?: string;
};

type Obra = {
    id: string;
    titulo: string;
    descricao: string;
    local: string;
    valor: number;
    valorPago?: number | null;
    status: string;
    dataInicio: string | null;
    previsaoTermino: string | null;
    empresa: string | null;
    cnpjEmpresa?: string | null;
    numeroContrato?: string | null;
    percentual: number;
    imagem: string | null;
    quantitativosContratados?: string | null;
    medicoes?: string | null;
    motivoParalisacao?: string | null;
    responsavelParalisacao?: string | null;
    previsaoReinicio?: string | null;
    documentos: string;
    dataAtualizacaoEfetiva?: string | null;
    dataUltimaConferencia?: string | null;
    criadoEm: string;
};

const getStatusInfo = (status: string) => {
    switch (status?.toLowerCase()) {
        case "concluida":
            return {
                label: "Concluída",
                color: "text-emerald-700 bg-emerald-50 border-emerald-200",
                dot: "bg-emerald-500",
                icon: <FaCheckCircle />,
            };
        case "em-andamento":
            return {
                label: "Em Andamento",
                color: "text-[#01b0ef] bg-blue-50 border-blue-200",
                dot: "bg-[#01b0ef]",
                icon: <FaHardHat />,
            };
        case "paralisada":
            return {
                label: "Paralisada",
                color: "text-rose-700 bg-rose-50 border-rose-200",
                dot: "bg-rose-500",
                icon: <FaExclamationTriangle />,
            };
        case "licitacao":
        case "planejada":
            return {
                label: status?.toLowerCase() === "planejada" ? "Planejada" : "Licitação",
                color: "text-amber-700 bg-amber-50 border-amber-200",
                dot: "bg-amber-500",
                icon: <FaSpinner className="animate-spin" />,
            };
        default:
            return {
                label: status,
                color: "text-slate-600 bg-slate-50 border-slate-200",
                dot: "bg-slate-400",
                icon: <FaInfoCircle />,
            };
    }
};

const fmt = (v: number) =>
    new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v);

const safeParseJson = <T,>(val: any, fallback: T): T => {
    if (!val) return fallback;
    if (typeof val === "object") return val as T;
    try {
        const parsed = JSON.parse(val);
        return Array.isArray(parsed) ? (parsed as unknown as T) : fallback;
    } catch {
        return fallback;
    }
};

function ObrasPublicasContent() {
    const searchParams = useSearchParams();
    const initialStatusParam = (searchParams.get("status") || "").toLowerCase();
    const initialStatus = initialStatusParam === "paralisada" ? "paralisada" : "";

    const [obras, setObras] = useState<Obra[]>([]);
    const [loading, setLoading] = useState(true);
    const [busca, setBusca] = useState("");
    const [status, setStatus] = useState(initialStatus);
    const [ano, setAno] = useState("");
    const [selectedObra, setSelectedObra] = useState<Obra | null>(null);
    const [abaVisual, setAbaVisual] = useState<"lista" | "graficos">("lista");
    const [erroConsulta, setErroConsulta] = useState(false);
    const [retryTick, setRetryTick] = useState(0);

    useEffect(() => {
        if (searchParams.get("status")?.toLowerCase() === "paralisada") {
            setStatus("paralisada");
        }
    }, [searchParams]);

    useEffect(() => {
        let ativo = true;
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 12000);

        const fetchObras = async () => {
            setLoading(true);
            setErroConsulta(false);
            try {
                const query = new URLSearchParams();
                if (busca) query.set("query", busca);
                if (status) query.set("status", status);
                if (ano) query.set("ano", ano);

                const res = await fetch(`/api/obras?${query.toString()}`, {
                    cache: "no-store",
                    signal: controller.signal,
                });
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                const data = await res.json();
                if (ativo) setObras(Array.isArray(data.items) ? data.items : []);
            } catch (error) {
                console.error("Erro ao buscar obras:", error);
                if (ativo) {
                    setObras([]);
                    setErroConsulta(true);
                }
            } finally {
                clearTimeout(timeoutId);
                if (ativo) setLoading(false);
            }
        };
        const t = setTimeout(fetchObras, 200);
        return () => {
            ativo = false;
            clearTimeout(t);
            clearTimeout(timeoutId);
            controller.abort();
        };
    }, [busca, status, ano, retryTick]);

    const handleClearFilters = () => {
        setBusca("");
        setStatus("");
        setAno("");
    };

    const latestUpdateDate = useMemo(() => {
        if (obras.length === 0) return null;
        const maxTime = obras.reduce((max, o) => {
            const t = new Date(
                o.dataUltimaConferencia || o.dataAtualizacaoEfetiva || o.criadoEm
            ).getTime();
            return Number.isFinite(t) && t > max ? t : max;
        }, 0);
        return maxTime > 0 ? new Date(maxTime).toLocaleDateString("pt-BR") : null;
    }, [obras]);

    const handleExport = (format: "pdf" | "csv" | "json" | "xlsx") => {
        const payload = obras.map((o) => {
            const plan = safeParseJson<ItemPlanilha[]>(o.quantitativosContratados, []);
            const meds = safeParseJson<MedicaoItem[]>(o.medicoes, []);
            const isParalisada = o.status?.toLowerCase() === "paralisada";
            return {
                Título: o.titulo,
                Local: o.local,
                Contrato: o.numeroContrato || "N/I",
                Valor_Contratado: fmt(o.valor),
                Valor_Pago: fmt(o.valorPago || 0),
                Empresa: o.empresa || "Não informada",
                CNPJ: o.cnpjEmpresa || "-",
                Progresso_Fisico: `${o.percentual}%`,
                Status: o.status?.toUpperCase(),
                Data_Inicio: o.dataInicio ? new Date(o.dataInicio).toLocaleDateString("pt-BR") : "N/I",
                Termino_Previsao: o.previsaoTermino
                    ? new Date(o.previsaoTermino).toLocaleDateString("pt-BR")
                    : "N/I",
                Itens_Planilha_10_2: plan.length,
                Boletins_Medicao_10_3: meds.length,
                Motivo_Paralisacao_10_4: isParalisada ? o.motivoParalisacao || "Não informado" : "-",
                Responsavel_Inexecucao_10_4: isParalisada
                    ? o.responsavelParalisacao || "Não informado"
                    : "-",
                Previsao_Reinicio_10_4:
                    isParalisada && o.previsaoReinicio
                        ? new Date(o.previsaoReinicio).toLocaleDateString("pt-BR")
                        : "-",
            };
        });

        const filename = `obras_publicas_${status || "todas"}_${ano || "serie"}`;
        const title = `Acompanhamento de Obras Públicas – ${MUNICIPIO.nome}/${MUNICIPIO.uf} (PNTP 10.1–10.4)`;
        const meta = {
            titulo: title,
            filtros: `Status: ${status || "Todos"} | Ano: ${ano || "Todos"} | Busca: ${busca || "Nenhuma"}`,
        };

        if (format === "csv") exportToCSV(payload, filename, meta);
        else if (format === "json") exportToJSON(payload, filename, meta);
        else if (format === "xlsx") exportToXLSX(payload, filename, meta);
        else exportToPDF(payload, filename, title, meta);
    };

    const handleExportPlanilhaModal = (format: "pdf" | "csv" | "json" | "xlsx") => {
        if (!selectedObra) return;
        const rows = itensContratadosModal.map((it, idx) => ({
            Item: idx + 1,
            Descricao: it.item,
            Unidade: it.unidade,
            Quantidade_Contratada: Number(it.quantidade || 0),
            Preco_Unitario: Number(it.precoUnitario || 0),
            Preco_Total: Number(it.precoTotal || 0),
        }));
        const slug = selectedObra.numeroContrato || selectedObra.id.slice(0, 8);
        const filename = `planilha_obra_${slug}_10_2`;
        const title = `Planilha Orçamentária Contratada (10.2) — ${selectedObra.titulo}`;
        if (format === "csv") exportToCSV(rows, filename);
        else if (format === "json") exportToJSON(rows, filename);
        else if (format === "xlsx") exportToXLSX(rows, filename);
        else exportToPDF(rows, filename, title);
    };

    const handleExportMedicoesModal = (format: "pdf" | "csv" | "json" | "xlsx") => {
        if (!selectedObra) return;
        const rows = medicoesModal.map((m) => ({
            Boletim: m.numero,
            Data: m.data ? new Date(`${m.data}T00:00:00`).toLocaleDateString("pt-BR") : "-",
            Percentual_Medido: `${m.percentual}%`,
            Valor_Medido: Number(m.valorMedido || 0),
            Valor_Pago: Number(m.valorPago || 0),
            Ordem_Bancaria: m.ordemBancaria || "-",
        }));
        const slug = selectedObra.numeroContrato || selectedObra.id.slice(0, 8);
        const filename = `medicoes_obra_${slug}_10_3`;
        const title = `Boletins de Medição e Pagamentos (10.3) — ${selectedObra.titulo}`;
        if (format === "csv") exportToCSV(rows, filename);
        else if (format === "json") exportToJSON(rows, filename);
        else if (format === "xlsx") exportToXLSX(rows, filename);
        else exportToPDF(rows, filename, title);
    };

    const totalInvestimento = useMemo(
        () => obras.reduce((acc, curr) => acc + (curr.valor || 0), 0),
        [obras]
    );
    const totalPago = useMemo(
        () => obras.reduce((acc, curr) => acc + (curr.valorPago || 0), 0),
        [obras]
    );
    const obrasConcluidas = useMemo(
        () => obras.filter((o) => o.status?.toLowerCase() === "concluida").length,
        [obras]
    );
    const obrasEmAndamento = useMemo(
        () => obras.filter((o) => o.status?.toLowerCase() === "em-andamento").length,
        [obras]
    );
    const obrasParalisadas = useMemo(
        () => obras.filter((o) => o.status?.toLowerCase() === "paralisada").length,
        [obras]
    );

    const dadosPorStatus = useMemo(() => {
        const map: Record<string, { status: string; label: string; quantidade: number; valor: number }> = {};
        obras.forEach((o) => {
            const st = o.status?.toLowerCase() || "outros";
            const label = getStatusInfo(st).label;
            if (!map[st]) {
                map[st] = { status: st, label, quantidade: 0, valor: 0 };
            }
            map[st].quantidade += 1;
            map[st].valor += o.valor || 0;
        });
        return Object.values(map);
    }, [obras]);

    const containerVariants = {
        hidden: { opacity: 0 },
        visible: { opacity: 1, transition: { staggerChildren: 0.1 } },
    };

    const itemVariants = {
        hidden: { opacity: 0, y: 15 },
        visible: { opacity: 1, y: 0, transition: { duration: 0.4 } },
    };

    const itensContratadosModal = useMemo<ItemPlanilha[]>(() => {
        if (!selectedObra) return [];
        return safeParseJson<ItemPlanilha[]>(selectedObra.quantitativosContratados, []);
    }, [selectedObra]);

    const medicoesModal = useMemo<MedicaoItem[]>(() => {
        if (!selectedObra) return [];
        return safeParseJson<MedicaoItem[]>(selectedObra.medicoes, []);
    }, [selectedObra]);

    return (
        <div className="min-h-screen bg-[#f4fbff]">
            <PageHeader
                title="Acompanhamento de Obras Públicas"
                subtitle="Transparência sobre obras públicas, quantitativos e preços contratados (10.2), medições executadas e pagas (10.3) e obras paralisadas (10.4)."
                icon={<FaHammer />}
                breadcrumbs={[
                    { label: "Início", href: "/" },
                    { label: "Transparência", href: "/transparencia" },
                    { label: "Obras" },
                ]}
            />

            <motion.div
                initial="hidden"
                animate="visible"
                variants={containerVariants}
                className="site-container py-8 space-y-6"
            >
                <DataAtualizacao
                    dataAtualizacao={latestUpdateDate}
                    fonte="Secretaria de Obras, Engenharia Municipal e Contratos"
                    variant="banner"
                />

                {/* Abas rápidas PNTP + Visual Switcher & Exports (PDF/XLSX/CSV/JSON) */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-[#e2e8f0] shadow-sm">
                            <button
                                type="button"
                                onClick={() => setStatus("")}
                                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                    status !== "paralisada"
                                        ? "bg-[#01b0ef] text-white shadow-sm"
                                        : "text-slate-600 hover:text-slate-900"
                                }`}
                            >
                                Todas as Obras (10.1–10.3)
                            </button>
                            <button
                                type="button"
                                onClick={() => setStatus("paralisada")}
                                className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                    status === "paralisada"
                                        ? "bg-rose-600 text-white shadow-sm"
                                        : "text-rose-700 hover:bg-rose-50"
                                }`}
                            >
                                <FaExclamationTriangle size={11} />
                                Obras Paralisadas (10.4)
                            </button>
                        </div>

                        <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-[#e2e8f0] shadow-sm">
                            <button
                                type="button"
                                onClick={() => setAbaVisual("lista")}
                                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                    abaVisual === "lista"
                                        ? "bg-slate-900 text-white"
                                        : "text-slate-600 hover:text-slate-900"
                                }`}
                            >
                                <FaTable size={12} /> Lista
                            </button>
                            <button
                                type="button"
                                onClick={() => setAbaVisual("graficos")}
                                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                    abaVisual === "graficos"
                                        ? "bg-slate-900 text-white"
                                        : "text-slate-600 hover:text-slate-900"
                                }`}
                            >
                                <FaChartPie size={12} /> Gráficos
                            </button>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] font-bold text-slate-600 mr-1">Exportar Relatório:</span>
                        {(["pdf", "xlsx", "csv", "json"] as const).map((fmtOpt) => (
                            <button
                                key={fmtOpt}
                                type="button"
                                onClick={() => handleExport(fmtOpt)}
                                className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#e2e8f0] text-slate-900 rounded-lg text-xs font-bold hover:border-[#01b0ef] hover:text-[#01b0ef] transition-all shadow-sm cursor-pointer uppercase"
                            >
                                <FaDownload size={10} /> {fmtOpt}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Dashboard Stats */}
                <motion.div variants={itemVariants} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                    <div className="bg-white rounded-2xl p-6 border border-[#e2e8f0] shadow-sm">
                        <div className="flex items-center justify-between mb-3">
                            <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">Investimento Total</span>
                            <span className="p-2 bg-blue-50 text-[#01b0ef] rounded-xl">
                                <FaCoins size={16} />
                            </span>
                        </div>
                        <h3 className="text-2xl font-black text-slate-900 tracking-tight">
                            {loading ? "..." : fmt(totalInvestimento)}
                        </h3>
                        <p className="text-xs text-slate-600 mt-2 pt-2 border-t border-[#e2e8f0]">Contratos e convênios</p>
                    </div>

                    <div className="bg-white rounded-2xl p-6 border border-[#e2e8f0] shadow-sm">
                        <div className="flex items-center justify-between mb-3">
                            <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">Total Pago Acumulado</span>
                            <span className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
                                <FaMoneyCheckAlt size={16} />
                            </span>
                        </div>
                        <h3 className="text-2xl font-black text-emerald-600 tracking-tight">
                            {loading ? "..." : fmt(totalPago)}
                        </h3>
                        <p className="text-xs text-slate-600 mt-2 pt-2 border-t border-[#e2e8f0]">Medições liquidadas e pagas</p>
                    </div>

                    <div className="bg-white rounded-2xl p-6 border border-[#e2e8f0] shadow-sm">
                        <div className="flex items-center justify-between mb-3">
                            <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">Obras Concluídas</span>
                            <span className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
                                <FaCheckCircle size={16} />
                            </span>
                        </div>
                        <h3 className="text-2xl font-black text-emerald-600 tracking-tight">
                            {loading ? "..." : obrasConcluidas}
                        </h3>
                        <p className="text-xs text-slate-600 mt-2 pt-2 border-t border-[#e2e8f0]">Entregues com data efetiva</p>
                    </div>

                    <div className="bg-white rounded-2xl p-6 border border-[#e2e8f0] border-t-4 border-t-[#fdb913] shadow-sm">
                        <div className="flex items-center justify-between mb-3">
                            <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                                Em Andamento / Paralisadas
                            </span>
                            <span className="p-2 bg-[#fdb913] text-slate-900 rounded-xl shadow-xs">
                                <FaHardHat size={16} />
                            </span>
                        </div>
                        <div className="flex items-baseline gap-2">
                            <h3 className="text-2xl font-black text-slate-900 tracking-tight">
                                {loading ? "..." : obrasEmAndamento}
                            </h3>
                            {obrasParalisadas > 0 && (
                                <span className="text-xs font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
                                    {obrasParalisadas} paralisada(s)
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-slate-600 mt-2 pt-2 border-t border-[#e2e8f0]">Critérios PNTP 10.1–10.4</p>
                    </div>
                </motion.div>

                {/* Filtros de Busca, Exercício e Situação */}
                <motion.div variants={itemVariants} className="bg-white rounded-2xl p-6 border border-[#e2e8f0] shadow-sm">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                        <div className="md:col-span-2">
                            <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                                Buscar por Obra, Descrição, Local, Contrato ou Empresa
                            </label>
                            <div className="relative">
                                <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    value={busca}
                                    onChange={(e) => setBusca(e.target.value)}
                                    placeholder="Ex: Pavimentação, Creche, Reforma, Contrato..."
                                    className="w-full bg-[#f4fbff] border border-[#e2e8f0] rounded-xl pl-11 pr-4 py-3 text-sm focus:border-[#01b0ef] focus:bg-white outline-none transition-all"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                                Exercício
                            </label>
                            <select
                                aria-label="Filtrar obras por exercício"
                                value={ano}
                                onChange={(e) => setAno(e.target.value)}
                                className="w-full bg-[#f4fbff] border border-[#e2e8f0] rounded-xl px-4 py-3 text-sm font-semibold focus:border-[#01b0ef] focus:bg-white outline-none transition-all text-slate-900"
                            >
                                <option value="">Todos os Exercícios</option>
                                {["2026", "2025", "2024", "2023", "2022", "2021"].map((y) => (
                                    <option key={y} value={y}>
                                        {y}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                                Situação
                            </label>
                            <select
                                aria-label="Filtrar obras por situação"
                                value={status}
                                onChange={(e) => setStatus(e.target.value)}
                                className="w-full bg-[#f4fbff] border border-[#e2e8f0] rounded-xl px-4 py-3 text-sm font-semibold focus:border-[#01b0ef] focus:bg-white outline-none transition-all text-slate-900"
                            >
                                <option value="">Todas as Situações</option>
                                <option value="em-andamento">Em Andamento</option>
                                <option value="concluida">Concluída</option>
                                <option value="paralisada">Paralisada</option>
                                <option value="planejada">Planejada / Licitação</option>
                            </select>
                        </div>
                    </div>
                </motion.div>

                {/* Conteúdo */}
                {abaVisual === "graficos" ? (
                    <motion.div variants={itemVariants} className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                        <div className="bg-white rounded-2xl p-6 border border-[#e2e8f0] shadow-sm">
                            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-4 flex items-center gap-2">
                                <FaChartPie className="text-[#01b0ef]" /> Distribuição por Situação da Obra
                            </h3>
                            <div className="h-72">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={dadosPorStatus}
                                            dataKey="quantidade"
                                            nameKey="label"
                                            cx="50%"
                                            cy="50%"
                                            outerRadius={90}
                                            label={(entry) => `${entry.label}: ${entry.quantidade}`}
                                        >
                                            {dadosPorStatus.map((_, idx) => (
                                                <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                                            ))}
                                        </Pie>
                                        <Tooltip />
                                        <Legend />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        <div className="bg-white rounded-2xl p-6 border border-[#e2e8f0] shadow-sm">
                            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-4 flex items-center gap-2">
                                <FaCoins className="text-emerald-600" /> Valores Orçados por Situação (R$)
                            </h3>
                            <div className="h-72">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={dadosPorStatus}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                        <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                                        <YAxis tickFormatter={(v) => `R$ ${(v / 1000).toFixed(0)}k`} />
                                        <Tooltip formatter={(v: any) => fmt(Number(v))} />
                                        <Bar dataKey="valor" fill="#01b0ef" radius={[8, 8, 0, 0]} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    </motion.div>
                ) : (
                    <motion.div variants={itemVariants}>
                        <AnimatePresence mode="wait">
                            {loading ? (
                                <motion.div
                                    key="loading"
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    className="bg-white rounded-2xl p-16 text-center border border-[#e2e8f0] shadow-sm"
                                >
                                    <FaSpinner className="animate-spin text-3xl text-[#01b0ef] mx-auto mb-3" />
                                    <p className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                                        Carregando obras públicas...
                                    </p>
                                </motion.div>
                            ) : obras.length === 0 && (erroConsulta || status === "paralisada") ? (
                                <DeclaracaoInexistenciaCard
                                    modulo="obras_paralisadas"
                                    criterioPntp="10.4"
                                    exercicio={ano || undefined}
                                    erroConsulta={erroConsulta}
                                    onRetry={() => setRetryTick((t) => t + 1)}
                                    tituloFallback="Obras Públicas Paralisadas"
                                />
                            ) : obras.length === 0 ? (
                                <motion.div
                                    key="empty"
                                    initial={{ opacity: 0, scale: 0.98 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    className="bg-white rounded-2xl p-16 text-center border border-[#e2e8f0] shadow-sm"
                                >
                                    <div className="w-16 h-16 bg-slate-50 text-slate-400 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-sm">
                                        <FaSearch size={28} />
                                    </div>
                                    <h4 className="text-lg font-bold text-slate-900 mb-1">Sem resultados para a busca</h4>
                                    <p className="text-xs text-slate-600 mb-4">
                                        Não encontramos nenhuma obra com os filtros selecionados.
                                    </p>
                                    <button
                                        type="button"
                                        onClick={handleClearFilters}
                                        className="px-5 py-2.5 bg-[#01b0ef] text-white rounded-xl text-xs font-bold hover:bg-[#0098d4] transition-all shadow-sm cursor-pointer"
                                    >
                                        Ver Todas as Obras
                                    </button>
                                </motion.div>
                            ) : (
                                <div className="grid grid-cols-1 gap-4">
                                    {obras.map((o) => {
                                        const statusInfo = getStatusInfo(o.status);
                                        const isConcluida = o.status?.toLowerCase() === "concluida";
                                        const isParalisada = o.status?.toLowerCase() === "paralisada";

                                        return (
                                            <div
                                                key={o.id}
                                                className={`bg-white rounded-2xl border transition-all p-5 flex flex-col lg:flex-row items-center gap-6 ${
                                                    isParalisada
                                                        ? "border-rose-300 bg-rose-50/20"
                                                        : "border-[#e2e8f0] hover:border-[#01b0ef]/40"
                                                } shadow-sm`}
                                            >
                                                <div className="w-full lg:w-36 h-28 bg-[#f4fbff] rounded-xl shrink-0 overflow-hidden relative border border-[#e2e8f0]">
                                                    {o.imagem ? (
                                                        <Image src={o.imagem} alt={o.titulo} fill className="object-cover" />
                                                    ) : (
                                                        <div className="h-full flex items-center justify-center text-slate-300">
                                                            <FaImage size={28} />
                                                        </div>
                                                    )}
                                                </div>

                                                <div className="flex-1 min-w-0 w-full lg:w-auto">
                                                    <div className="flex flex-wrap items-center gap-2 mb-2">
                                                        <span
                                                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${statusInfo.color}`}
                                                        >
                                                            <span className={`w-1.5 h-1.5 rounded-full ${statusInfo.dot}`} />
                                                            {statusInfo.label}
                                                        </span>
                                                        <span className="text-xs text-slate-600 font-medium flex items-center gap-1">
                                                            <FaMapMarker className="text-[#01b0ef]" size={11} /> {o.local}
                                                        </span>
                                                        {o.numeroContrato && (
                                                            <span className="text-[10px] font-mono font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded">
                                                                {o.numeroContrato}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <h3 className="text-base font-bold text-slate-900 mb-1 leading-snug">{o.titulo}</h3>
                                                    <p className="text-xs text-slate-600 flex items-center gap-2 truncate">
                                                        <FaBriefcase className="text-slate-400" size={11} />{" "}
                                                        {o.empresa || "Empresa não informada"}
                                                    </p>

                                                    {isParalisada && (
                                                        <div className="mt-2 text-xs bg-rose-50 border border-rose-200 text-rose-900 rounded-lg p-2.5 space-y-1">
                                                            <p>
                                                                <strong>Motivo da Paralisação:</strong>{" "}
                                                                {o.motivoParalisacao || "Não informado pela Secretaria de Obras"}
                                                            </p>
                                                            <p>
                                                                <strong>Responsável pela Inexecução:</strong>{" "}
                                                                {o.responsavelParalisacao || "Não informado"} •{" "}
                                                                <strong>Previsão de Reinício:</strong>{" "}
                                                                {o.previsaoReinicio
                                                                    ? new Date(o.previsaoReinicio).toLocaleDateString("pt-BR")
                                                                    : "Sem data prevista"}
                                                            </p>
                                                        </div>
                                                    )}
                                                </div>

                                                <div className="flex flex-row items-center gap-6 w-full lg:w-auto shrink-0 justify-between lg:justify-start">
                                                    <div>
                                                        <p className="text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                                                            Investimento
                                                        </p>
                                                        <p className="text-base font-black text-slate-900">{fmt(o.valor)}</p>
                                                        {o.valorPago !== null && o.valorPago !== undefined && o.valorPago > 0 && (
                                                            <p className="text-[10px] font-bold text-emerald-700">
                                                                Pago: {fmt(o.valorPago)}
                                                            </p>
                                                        )}
                                                    </div>

                                                    <div className="flex items-center gap-3 bg-[#f4fbff] px-3 py-2 rounded-xl border border-[#e2e8f0]">
                                                        <div>
                                                            <span className="text-[9px] font-semibold text-slate-600 block">Início</span>
                                                            <span className="text-xs font-bold text-slate-900">
                                                                {o.dataInicio ? new Date(o.dataInicio).toLocaleDateString("pt-BR") : "N/I"}
                                                            </span>
                                                        </div>
                                                        <div className="w-[1px] h-6 bg-[#e2e8f0]" />
                                                        <div>
                                                            <span className="text-[9px] font-semibold text-slate-600 block">
                                                                {isConcluida ? "Conclusão" : isParalisada ? "Prev. Reinício" : "Previsão"}
                                                            </span>
                                                            <span className="text-xs font-bold text-[#01b0ef]">
                                                                {isParalisada && o.previsaoReinicio
                                                                    ? new Date(o.previsaoReinicio).toLocaleDateString("pt-BR")
                                                                    : o.previsaoTermino
                                                                    ? new Date(o.previsaoTermino).toLocaleDateString("pt-BR")
                                                                    : "N/I"}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="w-full lg:w-56 flex flex-col gap-2 shrink-0">
                                                    <div className="flex justify-between items-center text-xs font-bold">
                                                        <span className="text-slate-600">Execução Física</span>
                                                        <span className="text-[#01b0ef]">{o.percentual}%</span>
                                                    </div>
                                                    <div className="h-2 w-full bg-[#e2e8f0] rounded-full overflow-hidden">
                                                        <div
                                                            style={{ width: `${o.percentual}%` }}
                                                            className={`h-full rounded-full transition-all duration-500 ${
                                                                isParalisada ? "bg-rose-500" : isConcluida ? "bg-emerald-600" : "bg-[#01b0ef]"
                                                            }`}
                                                        />
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => setSelectedObra(o)}
                                                        className="mt-2 h-9 bg-[#01b0ef] text-white rounded-xl text-xs font-bold hover:bg-[#0098d4] transition-all flex items-center justify-center gap-2 shadow-sm active:scale-95 cursor-pointer"
                                                    >
                                                        Planilha, Medições & Detalhes
                                                        <FaArrowRight size={10} />
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </AnimatePresence>
                    </motion.div>
                )}

                <div className="pt-8">
                    <BannerPNTP />
                </div>
            </motion.div>

            {/* Modal de Detalhes Completo */}
            <AnimatePresence>
                {selectedObra && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6">
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setSelectedObra(null)}
                            className="absolute inset-0 bg-[#0f172a]/60 backdrop-blur-sm"
                        />

                        <motion.div
                            initial={{ opacity: 0, scale: 0.95, y: 15 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 15 }}
                            className="relative w-full max-w-4xl bg-white rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[90vh] border border-[#e2e8f0]"
                        >
                            <div className="p-6 border-b border-[#e2e8f0] flex items-start justify-between bg-[#f4fbff]">
                                <div className="flex-1 pr-4">
                                    <div className="flex flex-wrap items-center gap-2 mb-2">
                                        <span
                                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border ${
                                                getStatusInfo(selectedObra.status).color
                                            }`}
                                        >
                                            <span className={`w-2 h-2 rounded-full ${getStatusInfo(selectedObra.status).dot}`} />
                                            {getStatusInfo(selectedObra.status).label}
                                        </span>
                                        <span className="text-xs text-slate-600 bg-white px-3 py-1 rounded-lg border border-[#e2e8f0] flex items-center gap-1.5">
                                            <FaClock className="text-[#01b0ef]" size={11} /> Atualizado em{" "}
                                            {new Date(
                                                selectedObra.dataUltimaConferencia ||
                                                    selectedObra.dataAtualizacaoEfetiva ||
                                                    selectedObra.criadoEm
                                            ).toLocaleDateString("pt-BR")}
                                        </span>
                                        {selectedObra.numeroContrato && (
                                            <span className="text-xs font-mono font-bold text-slate-700 bg-white px-3 py-1 rounded-lg border border-[#e2e8f0]">
                                                {selectedObra.numeroContrato}
                                            </span>
                                        )}
                                    </div>
                                    <h2 className="text-xl font-black text-slate-900">{selectedObra.titulo}</h2>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setSelectedObra(null)}
                                    className="w-9 h-9 bg-white border border-[#e2e8f0] rounded-xl flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-all cursor-pointer"
                                >
                                    ✕
                                </button>
                            </div>

                            <div className="flex-1 overflow-y-auto p-6 space-y-6">
                                {selectedObra.status?.toLowerCase() === "paralisada" && (
                                    <div className="bg-rose-50 border-2 border-rose-300 rounded-2xl p-5 space-y-3">
                                        <div className="flex items-center gap-3">
                                            <div className="w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center text-base">
                                                <FaExclamationTriangle />
                                            </div>
                                            <div>
                                                <span className="text-[10px] font-black uppercase tracking-wider text-rose-800 bg-rose-200/80 px-2 py-0.5 rounded-full">
                                                    Critério PNTP 10.4
                                                </span>
                                                <h4 className="text-sm font-black text-rose-900 uppercase">
                                                    Detalhamento Oficial da Inexecução Temporária
                                                </h4>
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs pt-1">
                                            <div className="md:col-span-2 bg-white p-3 rounded-xl border border-rose-200">
                                                <span className="text-[10px] font-bold text-rose-800 uppercase block mb-1">
                                                    Motivo da Paralisação:
                                                </span>
                                                <p className="font-semibold text-rose-950">
                                                    {selectedObra.motivoParalisacao || "Não informado / Em atualização pela Secretaria de Obras"}
                                                </p>
                                            </div>
                                            <div className="bg-white p-3 rounded-xl border border-rose-200">
                                                <span className="text-[10px] font-bold text-rose-800 uppercase block mb-1">
                                                    Responsável pela Inexecução:
                                                </span>
                                                <p className="font-bold text-rose-950">
                                                    {selectedObra.responsavelParalisacao || "Não informado / Em apuração"}
                                                </p>
                                            </div>
                                            <div className="bg-white p-3 rounded-xl border border-rose-200">
                                                <span className="text-[10px] font-bold text-rose-800 uppercase block mb-1">
                                                    Previsão Oficial de Reinício:
                                                </span>
                                                <p className="font-bold text-rose-950">
                                                    {selectedObra.previsaoReinicio
                                                        ? new Date(selectedObra.previsaoReinicio).toLocaleDateString("pt-BR")
                                                        : "Sem previsão definida"}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div className="aspect-video relative rounded-xl overflow-hidden border border-[#e2e8f0] bg-slate-100">
                                        {selectedObra.imagem ? (
                                            <Image src={selectedObra.imagem} alt={selectedObra.titulo} fill className="object-cover" />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center text-slate-300">
                                                <FaImage size={48} />
                                            </div>
                                        )}
                                    </div>

                                    <div className="bg-[#f4fbff] rounded-xl p-5 border border-[#e2e8f0] flex flex-col justify-between">
                                        <div>
                                            <p className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">Execução Física</p>
                                            <p className="text-3xl font-black text-[#01b0ef] mb-3">{selectedObra.percentual}% executado</p>
                                            <div className="h-3 w-full bg-[#e2e8f0] rounded-full overflow-hidden">
                                                <div style={{ width: `${selectedObra.percentual}%` }} className="h-full bg-[#01b0ef] rounded-full" />
                                            </div>
                                        </div>

                                        <div className="mt-4 pt-4 border-t border-[#e2e8f0] grid grid-cols-2 gap-3 text-xs">
                                            <div>
                                                <span className="text-slate-600 block">Data de Início:</span>
                                                <span className="font-bold text-slate-900">
                                                    {selectedObra.dataInicio ? new Date(selectedObra.dataInicio).toLocaleDateString("pt-BR") : "N/I"}
                                                </span>
                                            </div>
                                            <div>
                                                <span className="text-slate-600 block">
                                                    {selectedObra.status?.toLowerCase() === "concluida"
                                                        ? "Data Efetiva de Conclusão:"
                                                        : "Previsão de Término:"}
                                                </span>
                                                <span className="font-bold text-[#01b0ef]">
                                                    {selectedObra.previsaoTermino
                                                        ? new Date(selectedObra.previsaoTermino).toLocaleDateString("pt-BR")
                                                        : "N/I"}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div>
                                    <h3 className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                                        Descrição e Finalidade Social
                                    </h3>
                                    <p className="text-sm text-slate-900 bg-[#f4fbff] p-4 rounded-xl border border-[#e2e8f0] leading-relaxed">
                                        {selectedObra.descricao}
                                    </p>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                                    <div className="bg-white p-4 rounded-xl border border-[#e2e8f0]">
                                        <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider block mb-1">
                                            Valor Contratado
                                        </span>
                                        <p className="text-base font-black text-slate-900">{fmt(selectedObra.valor)}</p>
                                    </div>
                                    <div className="bg-white p-4 rounded-xl border border-[#e2e8f0]">
                                        <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider block mb-1">
                                            Valor Efetivamente Pago
                                        </span>
                                        <p className="text-base font-black text-emerald-700">{fmt(selectedObra.valorPago || 0)}</p>
                                    </div>
                                    <div className="bg-white p-4 rounded-xl border border-[#e2e8f0]">
                                        <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider block mb-1">
                                            Empresa Contratada
                                        </span>
                                        <p className="text-xs font-bold text-slate-900 truncate">{selectedObra.empresa || "Não informada"}</p>
                                        {selectedObra.cnpjEmpresa && (
                                            <p className="text-[10px] font-mono text-slate-600">{selectedObra.cnpjEmpresa}</p>
                                        )}
                                    </div>
                                    <div className="bg-white p-4 rounded-xl border border-[#e2e8f0]">
                                        <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider block mb-1">
                                            Localização
                                        </span>
                                        <p className="text-xs font-bold text-slate-900">{selectedObra.local}</p>
                                    </div>
                                </div>

                                {/* CRITÉRIO 10.2: PLANILHA CONTRATADA + EXPORTAÇÃO */}
                                <div className="space-y-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                                            <FaListOl className="text-indigo-600" />
                                            Planilha Orçamentária Contratada (Critério 10.2)
                                        </h3>
                                        {itensContratadosModal.length > 0 && (
                                            <div className="flex items-center gap-1.5">
                                                {(["pdf", "xlsx", "csv", "json"] as const).map((fmtOpt) => (
                                                    <button
                                                        key={fmtOpt}
                                                        type="button"
                                                        onClick={() => handleExportPlanilhaModal(fmtOpt)}
                                                        className="px-2.5 py-1 bg-slate-100 hover:bg-indigo-50 text-slate-800 rounded text-[11px] font-bold uppercase cursor-pointer"
                                                    >
                                                        {fmtOpt}
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    {itensContratadosModal.length > 0 ? (
                                        <div className="overflow-x-auto border border-[#e2e8f0] rounded-xl">
                                            <table className="w-full text-left text-xs">
                                                <thead className="bg-[#f4fbff] text-slate-700 font-bold uppercase text-[10px]">
                                                    <tr>
                                                        <th className="p-3">#</th>
                                                        <th className="p-3">Item / Serviço</th>
                                                        <th className="p-3">Unid.</th>
                                                        <th className="p-3 text-right">Qtd Contratada</th>
                                                        <th className="p-3 text-right">Preço Unitário</th>
                                                        <th className="p-3 text-right">Preço Total</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-[#e2e8f0]">
                                                    {itensContratadosModal.map((it, idx) => (
                                                        <tr key={idx} className="hover:bg-slate-50">
                                                            <td className="p-3 font-mono text-slate-400">{idx + 1}</td>
                                                            <td className="p-3 font-semibold text-slate-900">{it.item}</td>
                                                            <td className="p-3 uppercase text-slate-600">{it.unidade}</td>
                                                            <td className="p-3 text-right font-mono">{Number(it.quantidade || 0).toLocaleString("pt-BR")}</td>
                                                            <td className="p-3 text-right font-mono">
                                                                R$ {Number(it.precoUnitario || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                                                            </td>
                                                            <td className="p-3 text-right font-mono font-bold text-slate-900">
                                                                R$ {Number(it.precoTotal || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    ) : (
                                        <div className="bg-slate-50 p-4 rounded-xl border border-[#e2e8f0] text-center text-xs text-slate-600">
                                            Planilha detalhada não cadastrada para esta obra no momento.
                                        </div>
                                    )}
                                </div>

                                {/* CRITÉRIO 10.3: MEDIÇÕES E VALORES PAGOS + EXPORTAÇÃO */}
                                <div className="space-y-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                                            <FaMoneyCheckAlt className="text-emerald-600" />
                                            Boletins de Medição, Executados e Pagos (Critério 10.3)
                                        </h3>
                                        {medicoesModal.length > 0 && (
                                            <div className="flex items-center gap-1.5">
                                                {(["pdf", "xlsx", "csv", "json"] as const).map((fmtOpt) => (
                                                    <button
                                                        key={fmtOpt}
                                                        type="button"
                                                        onClick={() => handleExportMedicoesModal(fmtOpt)}
                                                        className="px-2.5 py-1 bg-slate-100 hover:bg-emerald-50 text-slate-800 rounded text-[11px] font-bold uppercase cursor-pointer"
                                                    >
                                                        {fmtOpt}
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    {medicoesModal.length > 0 ? (
                                        <div className="overflow-x-auto border border-[#e2e8f0] rounded-xl">
                                            <table className="w-full text-left text-xs">
                                                <thead className="bg-[#f4fbff] text-slate-700 font-bold uppercase text-[10px]">
                                                    <tr>
                                                        <th className="p-3">Boletim / Medição</th>
                                                        <th className="p-3">Data</th>
                                                        <th className="p-3 text-center">% Medido</th>
                                                        <th className="p-3 text-right">Valor Medido</th>
                                                        <th className="p-3 text-right">Valor Pago</th>
                                                        <th className="p-3">Documento Financeiro</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-[#e2e8f0]">
                                                    {medicoesModal.map((m, idx) => (
                                                        <tr key={idx} className="hover:bg-slate-50">
                                                            <td className="p-3 font-bold text-slate-900">{m.numero}</td>
                                                            <td className="p-3 text-slate-600">
                                                                {m.data ? new Date(`${m.data}T00:00:00`).toLocaleDateString("pt-BR") : "-"}
                                                            </td>
                                                            <td className="p-3 text-center font-mono font-bold text-[#01b0ef]">{m.percentual}%</td>
                                                            <td className="p-3 text-right font-mono font-bold text-slate-900">
                                                                R$ {Number(m.valorMedido || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                                                            </td>
                                                            <td className="p-3 text-right font-mono font-bold text-emerald-700">
                                                                R$ {Number(m.valorPago || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                                                            </td>
                                                            <td className="p-3 font-mono text-[11px] text-slate-500">
                                                                {m.ordemBancaria || "Ordem Bancária"}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    ) : (
                                        <div className="bg-slate-50 p-4 rounded-xl border border-[#e2e8f0] text-center text-xs text-slate-600">
                                            Nenhum boletim de medição cadastrado até o momento.
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="p-4 bg-[#f4fbff] border-t border-[#e2e8f0] flex items-center justify-end">
                                <button
                                    type="button"
                                    onClick={() => setSelectedObra(null)}
                                    className="px-6 py-2 bg-[#01b0ef] text-white rounded-xl text-xs font-bold hover:bg-[#0098d4] transition-all shadow-sm cursor-pointer"
                                >
                                    Fechar
                                </button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
}

export default function ObrasPublicasPage() {
    return (
        <Suspense fallback={<div className="site-container py-16 text-center text-sm font-bold text-slate-500">Carregando Obras Públicas...</div>}>
            <ObrasPublicasContent />
        </Suspense>
    );
}
