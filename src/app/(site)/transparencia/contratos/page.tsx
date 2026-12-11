"use client";

import { useState, useEffect, useMemo, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
    FaFileContract,
    FaSpinner,
    FaCheckCircle,
    FaTimesCircle,
    FaBuilding,
    FaRegCalendar,
    FaBriefcase,
    FaExternalLinkAlt,
    FaUserShield,
    FaDownload,
} from "react-icons/fa";
import {
    FaBuildingColumns,
    FaShieldHalved,
    FaMagnifyingGlass,
    FaFileLines,
    FaChartLine,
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
    Legend,
} from "recharts";
import PageHeader from "@/components/PageHeader";
import TransparencyFilters from "@/components/transparencia/TransparencyFilters";
import DataAtualizacao from "@/components/transparencia/DataAtualizacao";
import { exportToCSV, exportToJSON, exportToPDF, exportToXLSX } from "@/lib/exportUtils";
import BannerPNTP from "@/components/transparencia/BannerPNTP";
import { MUNICIPIO } from "@/config/municipio";

const CHART_COLORS = ["#01b0ef", "#fdb913", "#10B981", "#01b0ef", "#8B5CF6", "#EC4899", "#fdb913", "#64748B"];

type FiscalItem = {
    nome?: string;
    cargo?: string;
    portaria?: string;
    dataDesignacao?: string;
    periodoAtuacao?: string;
    tipo?: string;
    status?: string;
};

type AditivoItem = {
    numero?: string;
    data?: string;
    valor?: number | string;
    objeto?: string;
    url?: string;
};

type PncpTermo = {
    id: string;
    sequencialTermo?: number | null;
    numeroTermoContrato?: string | null;
    tipoTermoContratoNome?: string | null;
    objetoTermoContrato?: string | null;
    dataAssinatura?: string | null;
    valorGlobal?: number | null;
};

type PncpDoc = {
    id: string;
    titulo: string;
    tipoDocumentoNome?: string | null;
    urlDownload?: string | null;
    urlOrigem?: string | null;
};

type Contrato = {
    id: string;
    numero: string;
    ano?: number | null;
    modalidadeOrigem?: string | null;
    objeto: string;
    valor: number;
    fornecedor: string;
    contratado?: string;
    cnpjFornecedor?: string | null;
    cnpjCpf?: string | null;
    dataInicio: string;
    dataFim: string;
    status: string;
    secretaria: string;
    instrumentoIntegralUrl?: string | null;
    arquivo?: string | null;
    linkPncp?: string | null;
    aditivos?: AditivoItem[] | string | null;
    fiscais?: FiscalItem[] | string | null;
    documentos?: Array<{ titulo?: string; url?: string }> | string | null;
    termos?: PncpTermo[];
    pncpDocumentos?: PncpDoc[];
    justificativaOrdemCronologica?: string | null;
    dataAtualizacaoEfetiva?: string | null;
    ultimaSincronizacao?: string | null;
    criadoEm?: string;
};

function safeParseArray<T>(val: T[] | string | null | undefined): T[] {
    if (Array.isArray(val)) return val;
    if (typeof val !== "string" || !val.trim()) return [];
    try {
        const parsed = JSON.parse(val);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function fmt(v: number) {
    return (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

const getStatusStyles = (status: string) => {
    const s = (status || "").toLowerCase();
    if (s === "vigente") return "bg-emerald-50 text-emerald-800 border-emerald-200";
    if (s === "finalizado" || s === "encerrado") return "bg-blue-50 text-blue-800 border-blue-200";
    if (s === "cancelado") return "bg-rose-50 text-rose-800 border-rose-200";
    return "bg-slate-100 text-slate-700 border-slate-200";
};

function ContratosContent() {
    const searchParams = useSearchParams();
    const initialTab = searchParams.get("tab") === "fiscais" ? "fiscais" : "contratos";

    const [contratos, setContratos] = useState<Contrato[]>([]);
    const [loading, setLoading] = useState(true);
    const [busca, setBusca] = useState("");
    const [ano, setAno] = useState("");
    const [status, setStatus] = useState("");
    const [abaPrincipal, setAbaPrincipal] = useState<"contratos" | "fiscais">(initialTab);
    const [abaVisual, setAbaVisual] = useState<"lista" | "graficos">("lista");
    const [filtroSituacaoFiscal, setFiltroSituacaoFiscal] = useState<"todos" | "vigentes" | "encerrados">("todos");
    const [selectedContrato, setSelectedContrato] = useState<Contrato | null>(null);

    useEffect(() => {
        if (searchParams.get("tab") === "fiscais") {
            setAbaPrincipal("fiscais");
        }
    }, [searchParams]);

    useEffect(() => {
        const fetchContratos = async () => {
            setLoading(true);
            try {
                const query = new URLSearchParams();
                if (ano) query.set("ano", ano);
                if (status) query.set("status", status);
                if (busca) query.set("query", busca);

                const res = await fetch(`/api/contratos?${query.toString()}`);
                const data = await res.json();
                setContratos(data.items || []);
            } catch (error) {
                console.error("Erro ao buscar contratos:", error);
            } finally {
                setLoading(false);
            }
        };
        const timer = setTimeout(fetchContratos, 250);
        return () => clearTimeout(timer);
    }, [ano, status, busca]);

    const handleClearFilters = () => {
        setBusca("");
        setAno("");
        setStatus("");
        setFiltroSituacaoFiscal("todos");
    };

    const latestUpdateDate = useMemo(() => {
        if (contratos.length === 0) return null;
        const maxTime = contratos.reduce((max, c) => {
            const t = new Date(c.dataAtualizacaoEfetiva || c.ultimaSincronizacao || c.criadoEm || 0).getTime();
            return Number.isFinite(t) && t > max ? t : max;
        }, 0);
        return maxTime > 0 ? new Date(maxTime).toLocaleDateString("pt-BR") : null;
    }, [contratos]);

    // Relação consolidada de fiscais (Critério 9.3: contratos vigentes E encerrados)
    const relacaoFiscais = useMemo(() => {
        const rows: Array<{
            contratoId: string;
            contratoNumero: string;
            contratoObjeto: string;
            contratoStatus: string;
            contratoVigencia: string;
            secretaria: string;
            fiscalNome: string;
            fiscalCargo: string;
            fiscalTipo: string;
            fiscalPortaria: string;
            fiscalPeriodo: string;
            fiscalDataDesignacao: string;
            fiscalStatus: string;
        }> = [];

        for (const c of contratos) {
            const listaFiscais = safeParseArray<FiscalItem>(c.fiscais);
            const vigenciaStr = `${new Date(c.dataInicio).toLocaleDateString("pt-BR")} a ${new Date(c.dataFim).toLocaleDateString("pt-BR")}`;
            const isEncerrado = ["encerrado", "finalizado", "cancelado"].includes((c.status || "").toLowerCase());

            if (filtroSituacaoFiscal === "vigentes" && isEncerrado) continue;
            if (filtroSituacaoFiscal === "encerrados" && !isEncerrado) continue;

            if (listaFiscais.length > 0) {
                for (const f of listaFiscais) {
                    rows.push({
                        contratoId: c.id,
                        contratoNumero: c.numero,
                        contratoObjeto: c.objeto,
                        contratoStatus: c.status,
                        contratoVigencia: vigenciaStr,
                        secretaria: c.secretaria,
                        fiscalNome: f.nome || "Não informado",
                        fiscalCargo: f.cargo || "Servidor Designado",
                        fiscalTipo: f.tipo || "titular",
                        fiscalPortaria: f.portaria || "Ato setorial",
                        fiscalPeriodo: f.periodoAtuacao || vigenciaStr,
                        fiscalDataDesignacao: f.dataDesignacao
                            ? new Date(f.dataDesignacao).toLocaleDateString("pt-BR")
                            : "-",
                        fiscalStatus: f.status || (isEncerrado ? "encerrado" : "ativo"),
                    });
                }
            } else {
                rows.push({
                    contratoId: c.id,
                    contratoNumero: c.numero,
                    contratoObjeto: c.objeto,
                    contratoStatus: c.status,
                    contratoVigencia: vigenciaStr,
                    secretaria: c.secretaria,
                    fiscalNome: `Responsável da ${c.secretaria}`,
                    fiscalCargo: "Gestor/Fiscal Setorial",
                    fiscalTipo: "titular",
                    fiscalPortaria: "Conforme processo administrativo",
                    fiscalPeriodo: vigenciaStr,
                    fiscalDataDesignacao: "-",
                    fiscalStatus: isEncerrado ? "encerrado" : "ativo",
                });
            }
        }

        const q = busca.trim().toLowerCase();
        if (!q) return rows;
        return rows.filter(
            (r) =>
                r.fiscalNome.toLowerCase().includes(q) ||
                r.fiscalPortaria.toLowerCase().includes(q) ||
                r.contratoNumero.toLowerCase().includes(q) ||
                r.contratoObjeto.toLowerCase().includes(q) ||
                r.secretaria.toLowerCase().includes(q)
        );
    }, [contratos, filtroSituacaoFiscal, busca]);

    const handleExport = (format: "pdf" | "csv" | "json" | "xlsx") => {
        if (abaPrincipal === "fiscais") {
            const payload = relacaoFiscais.map((r) => ({
                Contrato: r.contratoNumero,
                Status_Contrato: r.contratoStatus,
                Vigencia_Contrato: r.contratoVigencia,
                Secretaria: r.secretaria,
                Fiscal_Designado: r.fiscalNome,
                Cargo: r.fiscalCargo,
                Tipo_Fiscal: r.fiscalTipo,
                Portaria: r.fiscalPortaria,
                Periodo_Atuacao: r.fiscalPeriodo,
                Situacao_Fiscal: r.fiscalStatus,
            }));
            const filename = `fiscais_contratos_${ano || "todos"}`;
            const title = `Relação de Fiscais de Contratos Vigentes e Encerrados – ${MUNICIPIO.nome}/${MUNICIPIO.uf}`;
            const meta = { titulo: title, filtros: `Situação: ${filtroSituacaoFiscal} | Ano: ${ano || "Todos"}` };
            if (format === "csv") exportToCSV(payload, filename, meta);
            else if (format === "json") exportToJSON(payload, filename, meta);
            else if (format === "xlsx") exportToXLSX(payload, filename, meta);
            else exportToPDF(payload, filename, title, meta);
            return;
        }

        const payload = contratos.map((c) => {
            const fiscaisArr = safeParseArray<FiscalItem>(c.fiscais);
            const aditivosArr = safeParseArray<AditivoItem>(c.aditivos);
            const qtdAditivos = aditivosArr.length + (c.termos?.length || 0);
            const docUrl =
                c.instrumentoIntegralUrl ||
                c.arquivo ||
                c.pncpDocumentos?.[0]?.urlDownload ||
                c.pncpDocumentos?.[0]?.urlOrigem ||
                c.linkPncp ||
                "Arquivado nos autos";

            return {
                Contrato: c.numero,
                Fornecedor: c.fornecedor,
                CNPJ_CPF: c.cnpjFornecedor || c.cnpjCpf || "-",
                Secretaria: c.secretaria,
                Objeto: c.objeto,
                Vigencia: `${new Date(c.dataInicio).toLocaleDateString("pt-BR")} a ${new Date(c.dataFim).toLocaleDateString("pt-BR")}`,
                Valor: fmt(c.valor),
                Status: c.status,
                Aditivos: qtdAditivos,
                Fiscais: fiscaisArr.map((f) => `${f.nome}${f.portaria ? ` (${f.portaria})` : ""}`).join("; ") || c.secretaria,
                Inteiro_Teor: docUrl,
            };
        });

        const filename = `contratos_${ano || "todos"}`;
        const title = `Contratos Administrativos, Aditivos e Fiscais – ${MUNICIPIO.nome}/${MUNICIPIO.uf}`;
        const meta = { titulo: title, filtros: `Ano: ${ano || "Todos"} | Status: ${status || "Todos"}` };

        if (format === "csv") exportToCSV(payload, filename, meta);
        else if (format === "json") exportToJSON(payload, filename, meta);
        else if (format === "xlsx") exportToXLSX(payload, filename, meta);
        else exportToPDF(payload, filename, title, meta);
    };

    const totalValor = contratos.reduce((acc, curr) => acc + (curr.valor || 0), 0);

    const dadosPorStatus = useMemo(() => {
        const map: Record<string, number> = {};
        contratos.forEach((c) => {
            const st = c.status ? c.status.charAt(0).toUpperCase() + c.status.slice(1).toLowerCase() : "Outros";
            map[st] = (map[st] || 0) + 1;
        });
        return Object.entries(map).map(([name, valor]) => ({ name, valor }));
    }, [contratos]);

    const dadosPorSecretaria = useMemo(() => {
        const map: Record<string, number> = {};
        contratos.forEach((c) => {
            const sec = c.secretaria || "Administração Geral";
            map[sec] = (map[sec] || 0) + (c.valor || 0);
        });
        return Object.entries(map)
            .map(([name, valor]) => ({ name, valor }))
            .sort((a, b) => b.valor - a.valor)
            .slice(0, 6);
    }, [contratos]);

    const selectedFiscais = selectedContrato ? safeParseArray<FiscalItem>(selectedContrato.fiscais) : [];
    const selectedAditivos = selectedContrato ? safeParseArray<AditivoItem>(selectedContrato.aditivos) : [];
    const selectedDocs = selectedContrato
        ? safeParseArray<{ titulo?: string; url?: string }>(selectedContrato.documentos)
        : [];
    const selectedPncpTermos = selectedContrato?.termos || [];
    const selectedPncpDocs = selectedContrato?.pncpDocumentos || [];

    return (
        <div className="min-h-screen bg-[#f4fbff]">
            <PageHeader
                title="Contratos Administrativos & Fiscais"
                subtitle="Íntegra dos instrumentos contratuais, termos aditivos (Critério 9.2) e relação de fiscais de contratos vigentes e encerrados (Critério 9.3)."
                variant="premium"
                icon={<FaFileContract />}
                breadcrumbs={[
                    { label: "Início", href: "/" },
                    { label: "Transparência", href: "/transparencia" },
                    { label: "Contratos" },
                ]}
            />

            <main className="site-container py-12 -mt-12 relative z-30 space-y-8">
                <DataAtualizacao
                    dataAtualizacao={latestUpdateDate}
                    fonte="Gestão de Contratos Municipais e PNCP"
                    variant="banner"
                />

                {/* Abas Principais PNTP 9.1/9.2 e 9.3 */}
                <div className="flex flex-wrap gap-3 bg-white p-2 rounded-2xl border border-slate-200 shadow-sm w-fit">
                    <button
                        type="button"
                        onClick={() => setAbaPrincipal("contratos")}
                        className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                            abaPrincipal === "contratos"
                                ? "bg-[#01b0ef] text-white shadow-sm"
                                : "text-slate-700 hover:bg-slate-50"
                        }`}
                    >
                        <FaFileContract size={14} />
                        Contratos & Inteiro Teor (9.1 / 9.2)
                    </button>
                    <button
                        type="button"
                        onClick={() => setAbaPrincipal("fiscais")}
                        className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                            abaPrincipal === "fiscais"
                                ? "bg-emerald-600 text-white shadow-sm"
                                : "text-slate-700 hover:bg-slate-50"
                        }`}
                    >
                        <FaUserShield size={14} />
                        Relação de Fiscais — Vigentes e Encerrados (9.3)
                    </button>
                </div>

                {/* Cards Resumo */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
                    <div className="lg:col-span-2 bg-white rounded-2xl p-7 shadow-sm border border-[#e2e8f0] flex flex-col justify-between">
                        <div>
                            <div className="flex flex-wrap items-center gap-3 mb-4">
                                <span className="flex items-center gap-1.5 px-3 py-1 bg-[#e6f8ff] text-[#00557d] rounded-lg text-[11px] font-black uppercase tracking-wider border border-[#e2e8f0]">
                                    Comprometimento Contratual
                                </span>
                                <span className="flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-800 rounded-lg text-[11px] font-black uppercase tracking-wider border border-emerald-200">
                                    <FaShieldHalved size={11} /> Fiscais Designados por Portaria
                                </span>
                            </div>
                            <p className="text-xs font-bold uppercase tracking-widest text-slate-600 mb-1">
                                Montante Contratual Filtrado
                            </p>
                            <div className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
                                {loading ? <FaSpinner className="animate-spin text-2xl text-[#01b0ef]" /> : fmt(totalValor)}
                            </div>
                        </div>

                        <div className="mt-6 flex flex-wrap gap-8 items-center border-t border-[#e2e8f0] pt-5">
                            <div>
                                <span className="text-[11px] font-bold uppercase text-slate-500 block">Exercício</span>
                                <span className="text-lg font-black text-slate-900">{ano || "Série Histórica Completa"}</span>
                            </div>
                            <div>
                                <span className="text-[11px] font-bold uppercase text-slate-500 block">Instrumentos</span>
                                <span className="text-lg font-black text-[#01b0ef]">{contratos.length} contrato(s)</span>
                            </div>
                            <div>
                                <span className="text-[11px] font-bold uppercase text-slate-500 block">Fiscais Listados</span>
                                <span className="text-lg font-black text-emerald-700">{relacaoFiscais.length} vínculo(s)</span>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white rounded-2xl p-7 shadow-sm border border-[#e2e8f0] flex flex-col justify-between">
                        <div>
                            <div className="w-12 h-12 bg-[#e6f8ff] text-[#01b0ef] rounded-xl flex items-center justify-center text-xl mb-4 border border-[#e2e8f0]">
                                <FaFileLines />
                            </div>
                            <h4 className="text-base font-black text-slate-900 mb-2">
                                Inteiro Teor & Aditivos (Art. 94 Lei 14.133)
                            </h4>
                            <p className="text-xs text-slate-600 leading-relaxed">
                                Consulta unificada de contratos municipais e sincronizados via PNCP, com termos aditivos e atos de designação de fiscais vigentes e encerrados.
                            </p>
                        </div>
                    </div>
                </div>

                {/* Filtros */}
                <TransparencyFilters
                    searchValue={busca}
                    onSearch={setBusca}
                    currentYear={ano}
                    onYearChange={setAno}
                    allowAllYears={true}
                    availableYears={["2026", "2025", "2024", "2023", "2022", "2021"]}
                    hideMonthFilter={true}
                    onClear={handleClearFilters}
                    onExport={handleExport}
                    placeholder="Pesquisar por objeto, fornecedor, CNPJ, número ou nome do fiscal..."
                >
                    <div className="flex flex-wrap gap-3 items-center">
                        <select
                            aria-label="Filtrar por status do contrato"
                            value={status}
                            onChange={(e) => setStatus(e.target.value)}
                            className="px-4 py-2.5 bg-[#f4fbff] border border-[#e2e8f0] rounded-xl text-xs font-bold text-slate-900 outline-none focus:border-[#01b0ef]"
                        >
                            <option value="">Todos os Status</option>
                            <option value="vigente">Vigente</option>
                            <option value="encerrado">Encerrado / Finalizado</option>
                            <option value="cancelado">Cancelado</option>
                        </select>

                        {abaPrincipal === "fiscais" && (
                            <select
                                aria-label="Filtrar situação dos contratos dos fiscais"
                                value={filtroSituacaoFiscal}
                                onChange={(e) => setFiltroSituacaoFiscal(e.target.value as any)}
                                className="px-4 py-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-900 outline-none"
                            >
                                <option value="todos">Fiscais: Vigentes e Encerrados</option>
                                <option value="vigentes">Somente Contratos Vigentes</option>
                                <option value="encerrados">Somente Contratos Encerrados</option>
                            </select>
                        )}
                    </div>
                </TransparencyFilters>

                {abaPrincipal === "fiscais" ? (
                    /* ABA 9.3: RELAÇÃO DE FISCAIS DE CONTRATOS VIGENTES E ENCERRADOS */
                    <section className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
                        <div className="p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div>
                                <h3 className="text-lg font-black text-slate-900">
                                    Relação Nominal de Fiscais de Contratos (Vigentes e Encerrados)
                                </h3>
                                <p className="text-xs text-slate-600">
                                    Atendimento ao Critério 9.3 do PNTP 2026 e Art. 117 da Lei nº 14.133/2021.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => handleExport("pdf")}
                                className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold cursor-pointer shrink-0"
                            >
                                <FaDownload size={12} /> Baixar Relação de Fiscais (PDF)
                            </button>
                        </div>

                        {loading ? (
                            <div className="p-16 text-center text-slate-500 font-bold text-sm">Carregando relação de fiscais...</div>
                        ) : relacaoFiscais.length === 0 ? (
                            <div className="p-16 text-center text-slate-500 font-bold text-sm">
                                Nenhum fiscal encontrado para os filtros selecionados.
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse">
                                    <thead className="bg-slate-50 border-b border-slate-200">
                                        <tr>
                                            <th className="px-4 py-3 text-xs font-extrabold text-slate-700 uppercase">Contrato</th>
                                            <th className="px-4 py-3 text-xs font-extrabold text-slate-700 uppercase">Status Contrato</th>
                                            <th className="px-4 py-3 text-xs font-extrabold text-slate-700 uppercase">Fiscal Designado</th>
                                            <th className="px-4 py-3 text-xs font-extrabold text-slate-700 uppercase">Portaria / Designação</th>
                                            <th className="px-4 py-3 text-xs font-extrabold text-slate-700 uppercase">Período / Situação</th>
                                            <th className="px-4 py-3 text-xs font-extrabold text-slate-700 uppercase">Secretaria</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {relacaoFiscais.map((row, i) => (
                                            <tr key={`${row.contratoId}-${i}`} className="hover:bg-blue-50/30">
                                                <td className="px-4 py-3 text-xs">
                                                    <span className="font-black text-slate-900 block">Nº {row.contratoNumero}</span>
                                                    <span className="text-slate-500 line-clamp-1 max-w-[220px]">{row.contratoObjeto}</span>
                                                </td>
                                                <td className="px-4 py-3 text-xs">
                                                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase border ${getStatusStyles(row.contratoStatus)}`}>
                                                        {row.contratoStatus}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3 text-xs">
                                                    <span className="font-bold text-slate-900 block">{row.fiscalNome}</span>
                                                    <span className="text-slate-500">{row.fiscalCargo} ({row.fiscalTipo})</span>
                                                </td>
                                                <td className="px-4 py-3 text-xs font-mono text-slate-700">
                                                    {row.fiscalPortaria}
                                                    {row.fiscalDataDesignacao !== "-" && (
                                                        <span className="block text-[11px] text-slate-500">Em {row.fiscalDataDesignacao}</span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 text-xs">
                                                    <span className="block text-slate-700 font-medium">{row.fiscalPeriodo}</span>
                                                    <span className={`inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                                        row.fiscalStatus === "encerrado" ? "bg-slate-100 text-slate-700" : "bg-emerald-50 text-emerald-700"
                                                    }`}>
                                                        {row.fiscalStatus}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3 text-xs text-slate-700">{row.secretaria}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                ) : (
                    <>
                        {/* View Switcher: Lista vs Gráficos */}
                        <div className="flex bg-white p-1 rounded-xl border border-[#e2e8f0] w-fit shadow-sm">
                            <button
                                type="button"
                                onClick={() => setAbaVisual("lista")}
                                className={`flex items-center gap-2 px-5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                    abaVisual === "lista"
                                        ? "bg-[#01b0ef] text-white shadow-sm"
                                        : "text-slate-600 hover:text-[#01b0ef]"
                                }`}
                            >
                                <FaFileLines size={13} /> Lista de Contratos ({contratos.length})
                            </button>
                            <button
                                type="button"
                                onClick={() => setAbaVisual("graficos")}
                                className={`flex items-center gap-2 px-5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                    abaVisual === "graficos"
                                        ? "bg-[#01b0ef] text-white shadow-sm"
                                        : "text-slate-600 hover:text-[#01b0ef]"
                                }`}
                            >
                                <FaChartLine size={13} /> Gráficos nos Resultados
                            </button>
                        </div>

                        {abaVisual === "graficos" && (
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                <div className="bg-white rounded-2xl p-6 border border-[#e2e8f0] shadow-sm">
                                    <h3 className="text-base font-black text-slate-900 mb-1">Volume Contratado por Secretaria</h3>
                                    <p className="text-xs text-slate-600 mb-4">Maiores valores em contratos administrativos.</p>
                                    <div className="h-[300px] w-full">
                                        <ResponsiveContainer width="100%" height="100%">
                                            <BarChart data={dadosPorSecretaria} layout="vertical">
                                                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E2E8F0" />
                                                <XAxis type="number" tick={{ fontSize: 10, fill: "#475569" }} tickFormatter={(v) => `R$ ${(v / 1000).toFixed(0)}k`} />
                                                <YAxis dataKey="name" type="category" width={150} tick={{ fontSize: 10, fill: "#0f172a" }} />
                                                <Tooltip formatter={(v: number) => [fmt(v), "Total Contratado"]} />
                                                <Bar dataKey="valor" fill="#01b0ef" radius={[0, 6, 6, 0]}>
                                                    {dadosPorSecretaria.map((_, i) => (
                                                        <Cell key={`cell-sec-${i}`} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                                                    ))}
                                                </Bar>
                                            </BarChart>
                                        </ResponsiveContainer>
                                    </div>
                                </div>

                                <div className="bg-white rounded-2xl p-6 border border-[#e2e8f0] shadow-sm">
                                    <h3 className="text-base font-black text-slate-900 mb-1">Distribuição por Status</h3>
                                    <p className="text-xs text-slate-600 mb-4">Instrumentos vigentes, encerrados e cancelados.</p>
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
                                                    label={({ name, percent }: { name?: string; percent?: number }) =>
                                                        `${name ?? ""}: ${((percent ?? 0) * 100).toFixed(0)}%`
                                                    }
                                                    labelLine={false}
                                                >
                                                    {dadosPorStatus.map((_, i) => (
                                                        <Cell key={`cell-cst-${i}`} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                                                    ))}
                                                </Pie>
                                                <Tooltip formatter={(v: number) => [`${v} contratos`, "Total"]} />
                                                <Legend wrapperStyle={{ fontSize: 11, paddingTop: 10 }} />
                                            </PieChart>
                                        </ResponsiveContainer>
                                    </div>
                                </div>
                            </div>
                        )}

                        {loading ? (
                            <div className="bg-white rounded-3xl p-20 text-center border border-slate-200 shadow-sm">
                                <FaSpinner className="animate-spin text-3xl text-[#01b0ef] mx-auto mb-4" />
                                <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">Carregando Base Contratual...</p>
                            </div>
                        ) : contratos.length === 0 ? (
                            <div className="bg-white rounded-3xl p-20 text-center border border-dashed border-slate-300">
                                <FaMagnifyingGlass className="text-slate-300 text-4xl mx-auto mb-4" />
                                <h4 className="text-xl font-black text-slate-800 mb-2">Nenhum contrato localizado</h4>
                                <p className="text-slate-500 text-sm mb-6">Tente ajustar o exercício, o status ou os termos de busca.</p>
                                <button
                                    type="button"
                                    onClick={handleClearFilters}
                                    className="px-6 py-3 bg-[#01b0ef] text-white rounded-xl text-xs font-bold cursor-pointer"
                                >
                                    Limpar Filtros
                                </button>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 gap-6">
                                {contratos.map((c) => {
                                    const fiscaisArr = safeParseArray<FiscalItem>(c.fiscais);
                                    const aditivosCount = safeParseArray(c.aditivos).length + (c.termos?.length || 0);
                                    const docPrincipal =
                                        c.instrumentoIntegralUrl ||
                                        c.arquivo ||
                                        c.pncpDocumentos?.[0]?.urlDownload ||
                                        c.pncpDocumentos?.[0]?.urlOrigem ||
                                        c.linkPncp;
                                    const cnpjExibicao = c.cnpjFornecedor || c.cnpjCpf;

                                    return (
                                        <div
                                            key={c.id}
                                            className="bg-white rounded-2xl border border-[#e2e8f0] shadow-sm hover:shadow-md transition-all p-6 lg:p-8 space-y-6"
                                        >
                                            <div className="flex flex-col lg:flex-row justify-between gap-6">
                                                <div className="flex items-start gap-4">
                                                    <div className="w-14 h-14 bg-[#e6f8ff] text-[#01b0ef] rounded-2xl flex items-center justify-center shrink-0 border border-[#e2e8f0]">
                                                        <FaFileContract size={22} />
                                                    </div>
                                                    <div>
                                                        <div className="flex flex-wrap items-center gap-2.5 mb-2">
                                                            <h3 className="text-xl font-black text-slate-900">Contrato Nº {c.numero}</h3>
                                                            <span className={`px-3 py-1 rounded-full text-[11px] font-bold uppercase border inline-flex items-center gap-1.5 ${getStatusStyles(c.status)}`}>
                                                                {c.status.toLowerCase() === "vigente" ? (
                                                                    <FaCheckCircle size={11} />
                                                                ) : (
                                                                    <FaTimesCircle size={11} />
                                                                )}
                                                                {c.status}
                                                            </span>
                                                            {aditivosCount > 0 && (
                                                                <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                                                    {aditivosCount} aditivo(s)
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                                                            <span className="inline-flex items-center gap-1.5 bg-slate-50 px-3 py-1 rounded-lg border border-slate-200 font-semibold">
                                                                <FaBuildingColumns size={11} className="text-[#01b0ef]" /> {c.secretaria}
                                                            </span>
                                                            <span className="inline-flex items-center gap-1.5 bg-slate-50 px-3 py-1 rounded-lg border border-slate-200 font-semibold">
                                                                <FaRegCalendar size={11} className="text-amber-600" />{" "}
                                                                {new Date(c.dataInicio).toLocaleDateString("pt-BR")} —{" "}
                                                                {new Date(c.dataFim).toLocaleDateString("pt-BR")}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="lg:text-right shrink-0">
                                                    <span className="text-[11px] font-bold text-slate-500 uppercase block mb-1">Valor Global</span>
                                                    <div className="text-2xl sm:text-3xl font-black text-slate-900 bg-[#f4fbff] px-5 py-2.5 rounded-2xl border border-[#e2e8f0] inline-block tabular-nums">
                                                        {fmt(c.valor)}
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 bg-slate-50 rounded-2xl p-5 border border-slate-100">
                                                <div className="lg:col-span-2">
                                                    <span className="text-[11px] font-bold text-slate-500 uppercase block mb-1">Objeto Contratual</span>
                                                    <p className="text-sm text-slate-800 leading-relaxed">{c.objeto}</p>
                                                </div>
                                                <div className="bg-white rounded-xl p-4 border border-slate-200 space-y-2">
                                                    <span className="text-[11px] font-bold text-slate-500 uppercase block">Contratado</span>
                                                    <p className="text-sm font-black text-slate-900 flex items-center gap-2">
                                                        <FaBuilding className="text-[#01b0ef] shrink-0" /> {c.fornecedor}
                                                    </p>
                                                    {cnpjExibicao && (
                                                        <p className="text-xs font-mono text-slate-600">CNPJ/CPF: {cnpjExibicao}</p>
                                                    )}
                                                    {fiscaisArr.length > 0 && (
                                                        <p className="text-xs text-emerald-700 font-semibold pt-1 border-t border-slate-100">
                                                            Fiscal: {fiscaisArr.map((f) => f.nome).join(", ")}
                                                        </p>
                                                    )}
                                                </div>
                                            </div>

                                            <div className="flex flex-wrap justify-end gap-3">
                                                <button
                                                    type="button"
                                                    onClick={() => setSelectedContrato(c)}
                                                    className="px-5 py-2.5 bg-white text-slate-800 border border-slate-200 rounded-xl text-xs font-bold hover:bg-slate-50 cursor-pointer"
                                                >
                                                    Termos Aditivos, Fiscais & Anexos
                                                </button>
                                                {docPrincipal && (
                                                    <a
                                                        href={docPrincipal}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#01b0ef] text-white rounded-xl text-xs font-bold hover:bg-[#0098d4]"
                                                    >
                                                        <FaFileLines size={13} /> Íntegra do Contrato (PDF) <FaExternalLinkAlt size={10} />
                                                    </a>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </>
                )}

                <div className="pt-8">
                    <BannerPNTP />
                </div>

                {/* Modal de Detalhes (9.2 + 9.3) */}
                {selectedContrato && (
                    <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
                        <div className="bg-white rounded-3xl max-w-3xl w-full p-6 sm:p-8 space-y-6 shadow-2xl max-h-[90vh] overflow-y-auto">
                            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
                                <div>
                                    <span className="text-[11px] font-black uppercase tracking-wider text-[#00557d] block mb-1">
                                        Instrumento Contratual • Critérios PNTP 9.2 e 9.3
                                    </span>
                                    <h3 className="text-2xl font-black text-slate-900">Contrato Nº {selectedContrato.numero}</h3>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setSelectedContrato(null)}
                                    className="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 cursor-pointer"
                                >
                                    Fechar
                                </button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                                <div className="p-4 rounded-2xl bg-slate-50">
                                    <span className="text-[10px] font-bold text-slate-500 uppercase block">Contratado</span>
                                    <span className="font-black text-slate-900">{selectedContrato.fornecedor || selectedContrato.contratado}</span>
                                    {(selectedContrato.cnpjFornecedor || selectedContrato.cnpjCpf) && (
                                        <span className="block font-mono text-xs text-slate-600 mt-0.5">
                                            {selectedContrato.cnpjFornecedor || selectedContrato.cnpjCpf}
                                        </span>
                                    )}
                                </div>
                                <div className="p-4 rounded-2xl bg-slate-50">
                                    <span className="text-[10px] font-bold text-slate-500 uppercase block">Valor Global</span>
                                    <span className="font-black text-[#00557d] text-base">{fmt(selectedContrato.valor)}</span>
                                </div>
                                <div className="p-4 rounded-2xl bg-slate-50">
                                    <span className="text-[10px] font-bold text-slate-500 uppercase block">Vigência</span>
                                    <span className="font-bold text-slate-800">
                                        {new Date(selectedContrato.dataInicio).toLocaleDateString("pt-BR")} a{" "}
                                        {new Date(selectedContrato.dataFim).toLocaleDateString("pt-BR")}
                                    </span>
                                </div>
                                <div className="p-4 rounded-2xl bg-slate-50">
                                    <span className="text-[10px] font-bold text-slate-500 uppercase block">Unidade Gestora</span>
                                    <span className="font-bold text-slate-800">{selectedContrato.secretaria}</span>
                                </div>
                            </div>

                            <div>
                                <h4 className="text-xs font-black text-slate-600 uppercase mb-2">Objeto do Contrato</h4>
                                <p className="text-sm text-slate-800 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                                    {selectedContrato.objeto}
                                </p>
                            </div>

                            {/* Fiscais (9.3) */}
                            <div>
                                <h4 className="text-xs font-black text-slate-600 uppercase mb-2">
                                    Fiscais Designados (Critério 9.3)
                                </h4>
                                {selectedFiscais.length > 0 ? (
                                    <div className="space-y-2">
                                        {selectedFiscais.map((f, idx) => (
                                            <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs flex flex-wrap justify-between gap-2">
                                                <div>
                                                    <span className="font-bold text-slate-900">{f.nome}</span>
                                                    {f.cargo && <span className="text-slate-600 ml-2">({f.cargo})</span>}
                                                    <div className="text-[11px] text-slate-500 mt-0.5">
                                                        Tipo: {f.tipo || "titular"} • Situação: {f.status || "ativo"}
                                                        {f.periodoAtuacao ? ` • Período: ${f.periodoAtuacao}` : ""}
                                                    </div>
                                                </div>
                                                {f.portaria && <span className="font-mono text-slate-700">Portaria: {f.portaria}</span>}
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="text-xs text-slate-600 italic">
                                        Fiscalização acompanhada pela {selectedContrato.secretaria}.
                                    </p>
                                )}
                            </div>

                            {/* Termos Aditivos Locais + PNCP (9.2) */}
                            <div>
                                <h4 className="text-xs font-black text-slate-600 uppercase mb-2">
                                    Termos Aditivos e Apostilamentos (Critério 9.2)
                                </h4>
                                {selectedAditivos.length > 0 || selectedPncpTermos.length > 0 ? (
                                    <div className="space-y-2">
                                        {selectedAditivos.map((ad, idx) => (
                                            <div key={`loc-${idx}`} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs flex justify-between items-center gap-3">
                                                <div>
                                                    <span className="font-bold text-slate-900">{ad.numero || `${idx + 1}º Termo Aditivo`}</span>
                                                    {ad.objeto && <p className="text-slate-600 mt-0.5">{ad.objeto}</p>}
                                                    {ad.data && <span className="text-[11px] text-slate-500">Data: {new Date(ad.data).toLocaleDateString("pt-BR")}</span>}
                                                </div>
                                                <div className="flex items-center gap-3 shrink-0">
                                                    {ad.valor !== undefined && ad.valor !== "" && (
                                                        <span className="font-bold text-[#00557d]">{fmt(Number(ad.valor))}</span>
                                                    )}
                                                    {ad.url && (
                                                        <a href={ad.url} target="_blank" rel="noopener noreferrer" className="text-[#01b0ef] font-bold hover:underline">
                                                            Íntegra PDF
                                                        </a>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                        {selectedPncpTermos.map((t) => (
                                            <div key={t.id} className="p-3 rounded-xl bg-blue-50/50 border border-blue-200 text-xs flex justify-between items-center gap-3">
                                                <div>
                                                    <span className="font-bold text-slate-900">
                                                        {t.tipoTermoContratoNome || "Termo PNCP"} {t.numeroTermoContrato ? `nº ${t.numeroTermoContrato}` : ""}
                                                    </span>
                                                    {t.objetoTermoContrato && <p className="text-slate-600 mt-0.5">{t.objetoTermoContrato}</p>}
                                                </div>
                                                {t.valorGlobal !== null && t.valorGlobal !== undefined && (
                                                    <span className="font-bold text-[#00557d] shrink-0">{fmt(t.valorGlobal)}</span>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="text-xs text-slate-600 italic">
                                        Não constam termos aditivos registrados para este instrumento até a presente data.
                                    </p>
                                )}
                            </div>

                            {/* Inteiro Teor e Documentos Anexos (9.2) */}
                            <div className="space-y-3">
                                <h4 className="text-xs font-black text-slate-600 uppercase">Inteiro Teor e Documentos Anexos (Critério 9.2)</h4>
                                <div className="flex flex-wrap gap-2">
                                    {(selectedContrato.instrumentoIntegralUrl || selectedContrato.arquivo) && (
                                        <a
                                            href={selectedContrato.instrumentoIntegralUrl || selectedContrato.arquivo || "#"}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#01b0ef] text-white text-xs font-bold hover:bg-[#0098d4]"
                                        >
                                            <FaFileLines /> Contrato Integral (PDF) <FaExternalLinkAlt size={10} />
                                        </a>
                                    )}
                                    {selectedDocs.map((d, idx) =>
                                        d.url ? (
                                            <a
                                                key={`doc-${idx}`}
                                                href={d.url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold"
                                            >
                                                <FaFileLines /> {d.titulo || `Anexo ${idx + 1}`} <FaExternalLinkAlt size={10} />
                                            </a>
                                        ) : null
                                    )}
                                    {selectedPncpDocs.map((doc) => {
                                        const href = doc.urlDownload || doc.urlOrigem;
                                        if (!href) return null;
                                        return (
                                            <a
                                                key={doc.id}
                                                href={href}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#00557d] text-xs font-bold border border-blue-200"
                                            >
                                                <FaFileLines /> {doc.titulo || doc.tipoDocumentoNome || "Documento PNCP"} <FaExternalLinkAlt size={10} />
                                            </a>
                                        );
                                    })}
                                    {selectedContrato.linkPncp && (
                                        <a
                                            href={selectedContrato.linkPncp}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold border border-emerald-200"
                                        >
                                            Consultar no PNCP <FaExternalLinkAlt size={10} />
                                        </a>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}

export default function ContratosPage() {
    return (
        <Suspense fallback={<div className="site-container py-16 text-center text-sm font-bold text-slate-500">Carregando Contratos...</div>}>
            <ContratosContent />
        </Suspense>
    );
}
