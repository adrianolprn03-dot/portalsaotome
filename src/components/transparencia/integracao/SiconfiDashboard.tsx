"use client";

import { useState, useEffect, useMemo } from "react";
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    Cell,
} from "recharts";
import {
    TrendingUp,
    Landmark,
    Loader2,
    AlertCircle,
    FileBarChart,
    Search,
    ExternalLink,
    RefreshCw,
    FileText,
    FileSpreadsheet,
    FileJson,
    Table as TableIcon,
} from "lucide-react";
import { exportToCSV, exportToJSON, exportToPDF, exportToXLSX } from "@/lib/exportUtils";
import { MUNICIPIO } from "@/config/municipio";

interface SiconfiItem {
    conta?: string;
    coluna?: string;
    valor?: number;
    cod_conta?: string;
    cod_ibge?: number;
    exercicio?: number;
    periodo?: number;
    periodicidade?: string;
    anexo?: string;
    rotulo?: string;
    [key: string]: unknown;
}

interface SiconfiDashboardProps {
    initialTipo?: "rreo" | "rgf";
}

const ANEXOS_RREO = [
    { value: "01", label: "Anexo 01 — Balanço Orçamentário" },
    { value: "02", label: "Anexo 02 — Despesas por Função/Subfunção" },
    { value: "03", label: "Anexo 03 — Receita Corrente Líquida (RCL)" },
    { value: "06", label: "Anexo 06 — Resultados Primário e Nominal" },
];

const ANEXOS_RGF = [
    { value: "01", label: "Anexo 01 — Despesa com Pessoal" },
    { value: "02", label: "Anexo 02 — Dívida Consolidada Líquida" },
];

function getExercicios(): number[] {
    const atual = new Date().getFullYear();
    const anos: number[] = [];
    for (let y = atual; y >= 2021; y--) anos.push(y);
    return anos;
}

export default function SiconfiDashboard({ initialTipo = "rreo" }: SiconfiDashboardProps) {
    const currentYear = new Date().getFullYear();
    const exercicios = useMemo(() => getExercicios(), []);

    const [tipo, setTipo] = useState<"rreo" | "rgf">(initialTipo);
    const [ano, setAno] = useState<number>(currentYear);
    const [periodo, setPeriodo] = useState<number>(1);
    const [periodicidade, setPeriodicidade] = useState<"S" | "Q">("S");
    const [anexo, setAnexo] = useState<string>("01");
    const [search, setSearch] = useState<string>("");

    const [items, setItems] = useState<SiconfiItem[]>([]);
    const [metaInfo, setMetaInfo] = useState<{
        lastUpdate?: string;
        demonstrativoUsado?: string;
        periodicidadeUsada?: string;
    }>({});
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        setTipo(initialTipo);
    }, [initialTipo]);

    useEffect(() => {
        if (tipo === "rgf") {
            const maxP = periodicidade === "S" ? 2 : 3;
            if (periodo > maxP) setPeriodo(maxP);
        }
    }, [tipo, periodicidade, periodo]);

    useEffect(() => {
        fetchSiconfi();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tipo, ano, periodo, anexo, periodicidade]);

    async function fetchSiconfi() {
        setLoading(true);
        setError(null);
        try {
            const qs = new URLSearchParams({
                tipo,
                ano: String(ano),
                periodo: String(periodo),
                anexo,
                periodicidade,
            });
            const res = await fetch(`/api/integracao/siconfi?${qs.toString()}`);
            const json = await res.json();

            if (!res.ok || json.error) {
                throw new Error(json.error || "Erro ao consultar SICONFI");
            }

            setItems(Array.isArray(json.items) ? json.items : []);
            setMetaInfo({
                lastUpdate: json.lastUpdate,
                demonstrativoUsado: json.demonstrativoUsado,
                periodicidadeUsada: json.periodicidadeUsada,
            });
        } catch (err) {
            console.error(err);
            setItems([]);
            setError("Não foi possível conectar ao serviço SICONFI do Tesouro Nacional neste momento.");
        } finally {
            setLoading(false);
        }
    }

    const chartData = useMemo(() => {
        if (items.length === 0) return [];

        const sumByMatch = (colTerms: string[], contaTerms: string[]) => {
            const matching = items.filter((item) => {
                const col = String(item.coluna || "").toLowerCase();
                const conta = String(item.conta || "").toLowerCase();
                const matchCol = colTerms.some((t) => col.includes(t));
                const matchConta = contaTerms.length === 0 || contaTerms.some((t) => conta.includes(t));
                return matchCol && matchConta;
            });
            if (matching.length === 0) return 0;
            // Se houver linha de TOTAL, usar a primeira linha agregada para evitar soma dupla de subcontas
            const totalRow = matching.find((m) =>
                String(m.conta || "").toLowerCase().includes("total")
            );
            if (totalRow) return Number(totalRow.valor || 0);
            return matching.reduce((acc, cur) => acc + Number(cur.valor || 0), 0);
        };

        if (tipo === "rreo") {
            const receitas = sumByMatch(
                ["realizada", "até o bimestre", "ate o bimestre", "arrecadad"],
                ["total das receitas", "receitas (exceto", "receita"]
            );
            const despesas = sumByMatch(
                ["liquidad", "empenhad", "paga"],
                ["total das despesas", "despesas (exceto", "despesa"]
            );
            if (receitas === 0 && despesas === 0) return [];
            return [
                { name: "Receitas Realizadas", valor: receitas },
                { name: "Despesas Liquidadas", valor: despesas },
            ];
        }

        const despPessoal = sumByMatch(
            ["valor", "despesa"],
            ["despesa total com pessoal", "pessoal"]
        );
        const rcl = sumByMatch(["valor", "receita"], ["receita corrente líquida", "receita corrente liquida"]);
        if (despPessoal === 0 && rcl === 0) return [];
        return [
            { name: "Despesa c/ Pessoal", valor: despPessoal },
            { name: "RCL Apurada", valor: rcl },
        ];
    }, [items, tipo]);

    const filteredItems = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return items;
        return items.filter((item) => {
            const conta = String(item.conta || "").toLowerCase();
            const coluna = String(item.coluna || "").toLowerCase();
            const cod = String(item.cod_conta || "").toLowerCase();
            return conta.includes(q) || coluna.includes(q) || cod.includes(q);
        });
    }, [items, search]);

    const handleExport = (format: "pdf" | "xlsx" | "csv" | "json") => {
        const periodoLabel =
            tipo === "rreo"
                ? `${periodo}º Bimestre/${ano}`
                : `${periodo}º ${metaInfo.periodicidadeUsada === "Q" ? "Quadrimestre" : "Semestre"}/${ano}`;

        const rows = filteredItems.map((i) => ({
            Demonstrativo: tipo.toUpperCase(),
            Anexo: `Anexo ${anexo}`,
            Exercicio: ano,
            Periodo: periodoLabel,
            Codigo_Conta: String(i.cod_conta || "-"),
            Conta: String(i.conta || "-"),
            Coluna: String(i.coluna || "-"),
            Valor_BRL: Number(i.valor ?? 0),
        }));

        const filename = `siconfi_${tipo}_anexo${anexo}_${ano}_p${periodo}`;
        const meta = {
            titulo: `SICONFI ${tipo.toUpperCase()} — Anexo ${anexo} (${periodoLabel})`,
            periodo: periodoLabel,
            filtros: `IBGE ${MUNICIPIO.ibge} | Busca: ${search || "Nenhuma"}`,
            fonte: "SICONFI / Secretaria do Tesouro Nacional",
        };

        if (format === "csv") exportToCSV(rows, filename, meta);
        else if (format === "xlsx") exportToXLSX(rows, filename, meta);
        else if (format === "json") exportToJSON(rows, filename, meta);
        else exportToPDF(rows, filename, meta.titulo, meta);
    };

    const firstVal = chartData[0]?.valor || 0;
    const secondVal = chartData[1]?.valor || 0;
    const saldo = tipo === "rreo" ? firstVal - secondVal : secondVal > 0 ? (firstVal / secondVal) * 100 : 0;

    return (
        <div className="space-y-6">
            {/* Cabeçalho e Controles */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-5">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-[#01b0ef] text-white rounded-2xl flex items-center justify-center shadow-sm shrink-0">
                            <FileBarChart size={24} />
                        </div>
                        <div>
                            <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-slate-900 font-extrabold text-base sm:text-lg tracking-tight">
                                    SICONFI / Tesouro Nacional — Série Histórica 2021–{currentYear}
                                </h3>
                                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                    IBGE {MUNICIPIO.ibge}
                                </span>
                            </div>
                            <p className="text-xs text-slate-600 font-medium mt-0.5">
                                Dados homologados do <strong>{tipo.toUpperCase()}</strong> ({tipo === "rreo" ? "Critério Essencial 11.6" : "Critério Essencial 11.5"}) consultados diretamente na base oficial da STN.
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200">
                            <button
                                type="button"
                                onClick={() => {
                                    setTipo("rreo");
                                    setAnexo("01");
                                    setPeriodo(1);
                                }}
                                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                    tipo === "rreo"
                                        ? "bg-[#01b0ef] text-white shadow-sm"
                                        : "text-slate-700 hover:text-slate-900"
                                }`}
                            >
                                RREO (11.6)
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setTipo("rgf");
                                    setAnexo("01");
                                    setPeriodo(1);
                                }}
                                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                    tipo === "rgf"
                                        ? "bg-emerald-600 text-white shadow-sm"
                                        : "text-slate-700 hover:text-slate-900"
                                }`}
                            >
                                RGF (11.5)
                            </button>
                        </div>

                        <a
                            href={`https://siconfi.tesouro.gov.br/siconfi/pages/public/consulta_finbra/finbra_list.jsf`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800 transition-colors"
                        >
                            <span>Portal SICONFI</span>
                            <ExternalLink size={12} />
                        </a>
                    </div>
                </div>

                {/* Barra de Filtros e Exportação */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 pt-4 border-t border-slate-100">
                    <div className="lg:col-span-2">
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Exercício</label>
                        <select
                            aria-label="Selecionar exercício fiscal SICONFI"
                            value={ano}
                            onChange={(e) => setAno(Number(e.target.value))}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:ring-2 focus:ring-[#01b0ef]"
                        >
                            {exercicios.map((y) => (
                                <option key={y} value={y}>
                                    {y}
                                </option>
                            ))}
                        </select>
                    </div>

                    {tipo === "rgf" && (
                        <div className="lg:col-span-2">
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">Periodicidade</label>
                            <select
                                aria-label="Selecionar periodicidade do RGF"
                                value={periodicidade}
                                onChange={(e) => setPeriodicidade(e.target.value as "S" | "Q")}
                                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:ring-2 focus:ring-[#01b0ef]"
                            >
                                <option value="S">Semestral</option>
                                <option value="Q">Quadrimestral</option>
                            </select>
                        </div>
                    )}

                    <div className={tipo === "rgf" ? "lg:col-span-2" : "lg:col-span-3"}>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Período</label>
                        <select
                            aria-label="Selecionar período do demonstrativo"
                            value={periodo}
                            onChange={(e) => setPeriodo(Number(e.target.value))}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:ring-2 focus:ring-[#01b0ef]"
                        >
                            {tipo === "rreo" ? (
                                [1, 2, 3, 4, 5, 6].map((b) => (
                                    <option key={b} value={b}>
                                        {b}º Bimestre {b === 6 ? "(Anual)" : ""}
                                    </option>
                                ))
                            ) : periodicidade === "S" ? (
                                [1, 2].map((s) => (
                                    <option key={s} value={s}>
                                        {s}º Semestre {s === 2 ? "(Anual)" : ""}
                                    </option>
                                ))
                            ) : (
                                [1, 2, 3].map((q) => (
                                    <option key={q} value={q}>
                                        {q}º Quadrimestre {q === 3 ? "(Anual)" : ""}
                                    </option>
                                ))
                            )}
                        </select>
                    </div>

                    <div className={tipo === "rgf" ? "lg:col-span-3" : "lg:col-span-4"}>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Anexo</label>
                        <select
                            aria-label="Selecionar anexo do demonstrativo"
                            value={anexo}
                            onChange={(e) => setAnexo(e.target.value)}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:ring-2 focus:ring-[#01b0ef]"
                        >
                            {(tipo === "rreo" ? ANEXOS_RREO : ANEXOS_RGF).map((ax) => (
                                <option key={ax.value} value={ax.value}>
                                    {ax.label}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="lg:col-span-3">
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Filtrar conta ou coluna</label>
                        <div className="relative">
                            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Ex: pessoal, corrente, líquida..."
                                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-3 py-2 text-xs font-medium text-slate-800 outline-none focus:ring-2 focus:ring-[#01b0ef]"
                            />
                        </div>
                    </div>
                </div>

                {/* Status de Atualidade e Botões de Exportação */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-slate-600">
                    <div className="flex flex-wrap items-center gap-3">
                        <span className="inline-flex items-center gap-1.5">
                            <RefreshCw size={12} className="text-emerald-600" />
                            <span>
                                Consultado em:{" "}
                                <strong className="text-slate-900">
                                    {metaInfo.lastUpdate
                                        ? new Date(metaInfo.lastUpdate).toLocaleString("pt-BR")
                                        : "Agora"}
                                </strong>
                            </span>
                        </span>
                        {metaInfo.demonstrativoUsado && items.length > 0 && (
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                                {metaInfo.demonstrativoUsado} • {filteredItems.length} linha(s)
                            </span>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-bold text-slate-500 uppercase mr-1">Exportar SICONFI:</span>
                        <button
                            type="button"
                            onClick={() => handleExport("pdf")}
                            disabled={filteredItems.length === 0}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-red-50 text-red-600 text-xs font-bold disabled:opacity-40 cursor-pointer"
                        >
                            <FileText size={13} /> PDF
                        </button>
                        <button
                            type="button"
                            onClick={() => handleExport("xlsx")}
                            disabled={filteredItems.length === 0}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-emerald-50 text-emerald-700 text-xs font-bold disabled:opacity-40 cursor-pointer"
                        >
                            <FileSpreadsheet size={13} /> XLSX
                        </button>
                        <button
                            type="button"
                            onClick={() => handleExport("csv")}
                            disabled={filteredItems.length === 0}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-blue-50 text-[#007bb0] text-xs font-bold disabled:opacity-40 cursor-pointer"
                        >
                            <TableIcon size={13} /> CSV
                        </button>
                        <button
                            type="button"
                            onClick={() => handleExport("json")}
                            disabled={filteredItems.length === 0}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-amber-50 text-amber-800 text-xs font-bold disabled:opacity-40 cursor-pointer"
                        >
                            <FileJson size={13} /> JSON
                        </button>
                    </div>
                </div>
            </div>

            {loading ? (
                <div className="flex flex-col items-center justify-center py-16 bg-white rounded-3xl border border-slate-200 shadow-sm">
                    <Loader2 className="w-10 h-10 text-[#01b0ef] animate-spin mb-3" />
                    <p className="text-slate-600 font-bold text-xs uppercase tracking-wider">
                        Consultando SICONFI / Tesouro Nacional ({tipo.toUpperCase()} {ano})...
                    </p>
                </div>
            ) : error ? (
                <div className="bg-amber-50 rounded-3xl p-8 border border-amber-200 text-center space-y-3">
                    <AlertCircle className="w-8 h-8 text-amber-600 mx-auto" />
                    <p className="text-slate-800 font-bold text-sm">{error}</p>
                    <button
                        type="button"
                        onClick={fetchSiconfi}
                        className="px-4 py-2 bg-[#01b0ef] text-white rounded-xl text-xs font-bold hover:bg-[#0098d4] cursor-pointer"
                    >
                        Tentar novamente
                    </button>
                </div>
            ) : items.length === 0 ? (
                <div className="bg-white rounded-3xl p-10 text-center border border-slate-200 shadow-sm space-y-3">
                    <AlertCircle className="w-9 h-9 text-amber-500 mx-auto" />
                    <h4 className="text-slate-900 font-bold text-base">
                        Sem demonstrativo homologado no SICONFI para {tipo.toUpperCase()} {ano} (Período {periodo})
                    </h4>
                    <p className="text-slate-600 text-xs max-w-xl mx-auto leading-relaxed">
                        O Tesouro Nacional disponibiliza os dados na API após o encerramento do prazo legal de entrega pela Prefeitura ou homologação no SICONFI.
                        Tente selecionar o exercício anterior ou outro período.
                    </p>
                    {ano === currentYear && (
                        <button
                            type="button"
                            onClick={() => setAno(currentYear - 1)}
                            className="px-4 py-2 bg-[#01b0ef] text-white rounded-xl text-xs font-bold hover:bg-[#0098d4] cursor-pointer"
                        >
                            Consultar {currentYear - 1} no SICONFI
                        </button>
                    )}
                </div>
            ) : (
                <>
                    {chartData.length > 0 && (
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                            <div className="lg:col-span-2 bg-white rounded-3xl p-6 border border-slate-200 shadow-sm">
                                <h4 className="text-xs font-extrabold text-slate-700 uppercase tracking-wider mb-4">
                                    Resumo Gráfico ({tipo.toUpperCase()} — Anexo {anexo})
                                </h4>
                                <div className="h-64 w-full">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={chartData}>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                            <XAxis
                                                dataKey="name"
                                                axisLine={false}
                                                tickLine={false}
                                                tick={{ fontSize: 11, fontWeight: 700, fill: "#475569" }}
                                            />
                                            <YAxis
                                                axisLine={false}
                                                tickLine={false}
                                                tick={{ fontSize: 11, fill: "#64748b" }}
                                                tickFormatter={(val) => `R$ ${(val / 1000000).toFixed(1)}M`}
                                            />
                                            <Tooltip
                                                cursor={{ fill: "#f8fafc" }}
                                                formatter={(val: number) =>
                                                    val.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
                                                }
                                            />
                                            <Bar dataKey="valor" radius={[10, 10, 0, 0]} barSize={72}>
                                                {chartData.map((_, idx) => (
                                                    <Cell key={idx} fill={idx === 0 ? "#01b0ef" : "#10b981"} />
                                                ))}
                                            </Bar>
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>

                            <div className="space-y-4">
                                <div className="bg-blue-50 border border-blue-200 rounded-2xl p-5">
                                    <div className="flex items-center justify-between mb-2">
                                        <TrendingUp className="text-[#01b0ef]" size={18} />
                                        <span className="text-[11px] font-bold text-[#00557d] uppercase">
                                            {chartData[0].name}
                                        </span>
                                    </div>
                                    <div className="text-xl font-black text-slate-900">
                                        {firstVal.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                                    </div>
                                </div>

                                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5">
                                    <div className="flex items-center justify-between mb-2">
                                        <Landmark className="text-emerald-600" size={18} />
                                        <span className="text-[11px] font-bold text-emerald-800 uppercase">
                                            {chartData[1].name}
                                        </span>
                                    </div>
                                    <div className="text-xl font-black text-slate-900">
                                        {secondVal.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                                    </div>
                                </div>

                                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 text-white">
                                    <span className="text-[11px] font-bold text-[#fdb913] uppercase block mb-1">
                                        {tipo === "rreo" ? "Saldo Orçamentário" : "Comprometimento c/ Pessoal"}
                                    </span>
                                    <div className="text-xl font-black">
                                        {tipo === "rreo"
                                            ? saldo.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
                                            : `${saldo.toFixed(2)}% da RCL`}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Tabela Completa de Contas do Anexo SICONFI */}
                    <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
                        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                            <h4 className="font-extrabold text-sm text-slate-900">
                                Detalhamento Oficial das Contas — {tipo.toUpperCase()} Anexo {anexo} ({ano})
                            </h4>
                            <span className="text-xs font-bold text-slate-600">
                                {filteredItems.length} registro(s)
                            </span>
                        </div>
                        <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
                            <table className="w-full text-left border-collapse">
                                <thead className="sticky top-0 bg-slate-100 border-b border-slate-200 z-10">
                                    <tr>
                                        <th className="px-4 py-3 text-xs font-extrabold text-slate-700 uppercase">Conta / Descrição</th>
                                        <th className="px-4 py-3 text-xs font-extrabold text-slate-700 uppercase">Coluna / Estágio</th>
                                        <th className="px-4 py-3 text-xs font-extrabold text-slate-700 uppercase text-right">Valor (R$)</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredItems.map((item, idx) => (
                                        <tr key={idx} className="hover:bg-blue-50/40 transition-colors">
                                            <td className="px-4 py-2.5 text-xs font-semibold text-slate-800">
                                                {String(item.conta || item.cod_conta || "-")}
                                            </td>
                                            <td className="px-4 py-2.5 text-xs text-slate-600">
                                                {String(item.coluna || "-")}
                                            </td>
                                            <td className="px-4 py-2.5 text-xs font-mono font-bold text-slate-900 text-right whitespace-nowrap">
                                                {typeof item.valor === "number"
                                                    ? item.valor.toLocaleString("pt-BR", {
                                                          style: "currency",
                                                          currency: "BRL",
                                                      })
                                                    : String(item.valor ?? "-")}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
