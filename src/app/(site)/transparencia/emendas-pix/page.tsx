"use client";
import { useState, useEffect, useMemo } from "react";
import { FaHandHoldingDollar, FaFileInvoiceDollar, FaCalendarDays, FaScaleBalanced, FaFilePdf } from "react-icons/fa6";
import { FaSpinner } from "react-icons/fa";
import PageHeader from "@/components/PageHeader";
import BannerPNTP from "@/components/transparencia/BannerPNTP";
import DataAtualizacao from "@/components/transparencia/DataAtualizacao";
import TransparencyFilters from "@/components/transparencia/TransparencyFilters";
import DeclaracaoInexistenciaCard from "@/components/transparencia/DeclaracaoInexistenciaCard";
import { exportToCSV, exportToJSON, exportToPDF, exportToXLSX } from "@/lib/exportUtils";
import { MUNICIPIO } from "@/config/municipio";

type EmendaPixItem = {
    id: string;
    ano: number;
    origem: string;
    tipoEmenda: string | null;
    formaRepasse: string | null;
    numeroEmenda: string | null;
    autor: string;
    beneficiario: string;
    cnpjBeneficiario: string | null;
    valorPrevisto: number;
    valorRecebido: number;
    valorEmpenhado: number;
    valorLiquidado: number;
    valorExecutado: number;
    objeto: string | null;
    funcaoGoverno: string | null;
    secretariaResponsavel: string | null;
    situacao: string;
    despesaVinculada: string | null;
    contratoVinculado: string | null;
    obraVinculada: string | null;
    arquivo: string | null;
    documentUrl: string | null;
    atualizadoEm: string;
};

const fmt = (v: number) =>
    (v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export default function PublicEmendasPixPage() {
    const [items, setItems] = useState<EmendaPixItem[]>([]);
    const [anosDisponiveis, setAnosDisponiveis] = useState<string[]>(["2026", "2025", "2024", "2023", "2022", "2021"]);
    const [ultimaAtualizacao, setUltimaAtualizacao] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [selectedAno, setSelectedAno] = useState<string>("TODOS");
    const [autorFiltro, setAutorFiltro] = useState<string>("TODOS");

    useEffect(() => {
        const fetchData = async () => {
            setLoading(true);
            try {
                const url =
                    selectedAno && selectedAno !== "TODOS"
                        ? `/api/emendas-pix?ano=${selectedAno}`
                        : "/api/emendas-pix";
                const res = await fetch(url, { cache: "no-store" });
                const data = await res.json();
                const list = Array.isArray(data) ? data : data.items || [];
                setItems(list);
                if (Array.isArray(data?.anosDisponiveis) && data.anosDisponiveis.length > 0) {
                    setAnosDisponiveis(data.anosDisponiveis.map(String));
                }
                if (data?.ultimaAtualizacao) {
                    setUltimaAtualizacao(data.ultimaAtualizacao);
                }
            } catch {
                console.error("Erro ao carregar Emendas PIX");
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, [selectedAno]);

    const autoresDisponiveis = useMemo(
        () => Array.from(new Set(items.map((i) => i.autor).filter(Boolean))).sort((a, b) => a.localeCompare(b, "pt-BR")),
        [items]
    );

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        return items.filter((i) => {
            if (autorFiltro !== "TODOS" && i.autor !== autorFiltro) return false;
            if (!q) return true;
            return (
                i.autor.toLowerCase().includes(q) ||
                (i.objeto && i.objeto.toLowerCase().includes(q)) ||
                (i.numeroEmenda && i.numeroEmenda.toLowerCase().includes(q)) ||
                (i.origem && i.origem.toLowerCase().includes(q))
            );
        });
    }, [items, search, autorFiltro]);

    const totais = useMemo(
        () =>
            filtered.reduce(
                (acc, curr) => ({
                    previsto: acc.previsto + (curr.valorPrevisto || 0),
                    recebido: acc.recebido + (curr.valorRecebido || 0),
                    empenhado: acc.empenhado + (curr.valorEmpenhado || 0),
                    liquidado: acc.liquidado + (curr.valorLiquidado || 0),
                    executado: acc.executado + (curr.valorExecutado || 0),
                }),
                { previsto: 0, recebido: 0, empenhado: 0, liquidado: 0, executado: 0 }
            ),
        [filtered]
    );

    const handleExport = (format: "pdf" | "csv" | "json" | "xlsx") => {
        const payload =
            filtered.length > 0
                ? filtered.map((i) => ({
                      "Exercício": i.ano,
                      "Origem": i.origem,
                      "Autor / Parlamentar": i.autor,
                      "Nº Emenda": i.numeroEmenda || "-",
                      "Objeto / Plano de Trabalho": i.objeto || "-",
                      "Previsto (R$)": i.valorPrevisto,
                      "Recebido (R$)": i.valorRecebido,
                      "Empenhado (R$)": i.valorEmpenhado,
                      "Liquidado (R$)": i.valorLiquidado,
                      "Executado / Pago (R$)": i.valorExecutado,
                      "Situação": i.situacao,
                  }))
                : [
                      {
                          "Entidade": MUNICIPIO.nomeCompleto,
                          "CNPJ": MUNICIPIO.cnpj,
                          "Critério PNTP": "17.2 / 17.3 — Transferências Especiais (Emendas PIX)",
                          "Situação": "Sem registros para os filtros selecionados",
                          "Última Conferência": ultimaAtualizacao
                              ? new Date(ultimaAtualizacao).toLocaleDateString("pt-BR")
                              : new Date().toLocaleDateString("pt-BR"),
                      },
                  ];

        const filename = `emendas_pix_saotome_${selectedAno.toLowerCase()}`;
        const title = `Transferências Especiais (Emendas PIX) – ${MUNICIPIO.nome}/${MUNICIPIO.uf} (PNTP 17.2/17.3)`;
        const meta = {
            titulo: title,
            fonte: "Secretaria Municipal de Finanças / Transferegov",
            periodo: selectedAno === "TODOS" ? "Série Histórica (2021–Atual)" : `Exercício ${selectedAno}`,
            filtros: `Ano: ${selectedAno} | Autor: ${autorFiltro}`,
        };

        if (format === "csv") exportToCSV(payload, filename, meta);
        else if (format === "json") exportToJSON(payload, filename, meta);
        else if (format === "xlsx") exportToXLSX(payload, filename, meta);
        else exportToPDF(payload, filename, title, meta);
    };

    const parsedExercicio =
        selectedAno !== "TODOS" && !Number.isNaN(Number(selectedAno)) ? Number(selectedAno) : undefined;

    return (
        <div className="min-h-screen bg-[#f8fafc]">
            <PageHeader
                title="Emendas PIX (Transferências Especiais)"
                subtitle="Acompanhamento das Transferências Especiais (Art. 166-A da CF / ADPF 854 STF), execução orçamentária e plano de trabalho."
                variant="premium"
                icon={<FaHandHoldingDollar />}
                breadcrumbs={[
                    { label: "Início", href: "/" },
                    { label: "Transparência", href: "/transparencia" },
                    { label: "Emendas Parlamentares", href: "/transparencia/emendas" },
                    { label: "Emendas PIX" },
                ]}
            />

            <div className="site-container py-10 space-y-8">
                <BannerPNTP
                    criterio="Critérios 17.2 e 17.3 — Emendas PIX e Execução Orçamentária"
                    requisito="Divulgação integral das transferências especiais recebidas, plano de trabalho, valores previstos, recebidos, empenhados, liquidados e pagos."
                    status="REGULAR"
                />

                <DataAtualizacao
                    dataAtualizacao={ultimaAtualizacao}
                    fonte="Secretaria Municipal de Finanças e Tesouraria / Transferegov"
                    variant="inline"
                />

                {/* Stats Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                    {[
                        { label: "Previsto", value: totais.previsto, icon: FaCalendarDays, color: "text-slate-700" },
                        { label: "Recebido", value: totais.recebido, icon: FaFileInvoiceDollar, color: "text-emerald-700" },
                        { label: "Empenhado", value: totais.empenhado, icon: FaScaleBalanced, color: "text-blue-700" },
                        { label: "Liquidado", value: totais.liquidado, icon: FaScaleBalanced, color: "text-indigo-700" },
                        { label: "Executado / Pago", value: totais.executado, icon: FaHandHoldingDollar, color: "text-[#01b0ef]" },
                    ].map((stat, idx) => (
                        <div key={idx} className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm">
                            <div className="flex items-center justify-between mb-2">
                                <h3 className="text-slate-500 text-[10px] font-black uppercase tracking-widest">
                                    {stat.label}
                                </h3>
                                <stat.icon className={`text-base ${stat.color}`} />
                            </div>
                            <p className={`text-xl font-black tracking-tight ${stat.color}`}>
                                {fmt(stat.value)}
                            </p>
                        </div>
                    ))}
                </div>

                {/* Filters & Export */}
                <TransparencyFilters
                    onSearch={setSearch}
                    onYearChange={setSelectedAno}
                    onClear={() => {
                        setSearch("");
                        setSelectedAno("TODOS");
                        setAutorFiltro("TODOS");
                    }}
                    onExport={handleExport}
                    availableYears={anosDisponiveis}
                    allowAllYears={true}
                    currentYear={selectedAno}
                    searchValue={search}
                    hideMonthFilter={true}
                    placeholder="Buscar por parlamentar autor, número da emenda, objeto ou origem..."
                >
                    <select
                        value={autorFiltro}
                        onChange={(e) => setAutorFiltro(e.target.value)}
                        aria-label="Filtrar por autor da emenda PIX"
                        className="h-11 bg-slate-50 border border-slate-200 rounded-xl px-4 text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-[#01b0ef]"
                    >
                        <option value="TODOS">Todos os Autores</option>
                        {autoresDisponiveis.map((au) => (
                            <option key={au} value={au}>{au}</option>
                        ))}
                    </select>
                </TransparencyFilters>

                {/* Table or Empty Declaration */}
                {loading ? (
                    <div className="bg-white rounded-3xl border border-slate-200 p-16 text-center">
                        <FaSpinner className="animate-spin text-3xl text-[#01b0ef] mx-auto mb-3" />
                        <p className="text-xs font-bold text-slate-500">Carregando transferências especiais (Emendas PIX)...</p>
                    </div>
                ) : filtered.length === 0 ? (
                    <DeclaracaoInexistenciaCard
                        modulo="emendas_pix"
                        criterioPntp="17.3"
                        exercicio={parsedExercicio}
                        tituloFallback="Inexistência de Transferências Especiais (Emendas PIX)"
                        textoFallback="A Prefeitura Municipal de São Tomé/RN declara que não houve recebimento ou execução de Transferências Especiais (Emendas PIX) para os filtros e exercício selecionados até a presente data."
                    />
                ) : (
                    <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
                        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                            <h2 className="text-base font-black text-slate-900">
                                Emendas PIX Identificadas ({filtered.length})
                            </h2>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 text-[10px] font-black uppercase text-slate-500 border-b border-slate-200">
                                    <tr>
                                        <th className="px-5 py-4">Exercício / Origem</th>
                                        <th className="px-5 py-4">Autor / Nº Emenda</th>
                                        <th className="px-5 py-4">Objeto & Vínculos</th>
                                        <th className="px-5 py-4 text-right">Previsto / Recebido</th>
                                        <th className="px-5 py-4 text-right">Empenhado / Liquidado</th>
                                        <th className="px-5 py-4 text-right">Executado / Pago</th>
                                        <th className="px-5 py-4 text-center">Plano / Doc</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filtered.map((item) => {
                                        const docUrl = item.arquivo || item.documentUrl;
                                        return (
                                            <tr key={item.id} className="hover:bg-sky-50/40 transition-colors">
                                                <td className="px-5 py-4 whitespace-nowrap">
                                                    <span className="font-black text-slate-900 block">{item.ano}</span>
                                                    <span className="text-[10px] font-bold text-emerald-700 uppercase">{item.origem}</span>
                                                </td>
                                                <td className="px-5 py-4">
                                                    <div className="font-bold text-slate-900">{item.autor}</div>
                                                    {item.numeroEmenda && (
                                                        <div className="font-mono text-[10px] text-slate-500">Nº {item.numeroEmenda}</div>
                                                    )}
                                                </td>
                                                <td className="px-5 py-4 max-w-sm">
                                                    <p className="text-slate-700 font-medium">{item.objeto || "Sem objeto detalhado"}</p>
                                                    {(item.despesaVinculada || item.contratoVinculado || item.obraVinculada) && (
                                                        <span className="text-[10px] text-slate-500 block mt-1">
                                                            {[item.despesaVinculada, item.contratoVinculado, item.obraVinculada]
                                                                .filter(Boolean)
                                                                .join(" · ")}
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-5 py-4 text-right whitespace-nowrap font-mono">
                                                    <div className="font-bold text-slate-900">{fmt(item.valorPrevisto)}</div>
                                                    <div className="text-[10px] text-emerald-700">Rec.: {fmt(item.valorRecebido)}</div>
                                                </td>
                                                <td className="px-5 py-4 text-right whitespace-nowrap font-mono">
                                                    <div className="font-bold text-blue-700">Emp.: {fmt(item.valorEmpenhado)}</div>
                                                    <div className="text-[10px] text-indigo-700">Liq.: {fmt(item.valorLiquidado)}</div>
                                                </td>
                                                <td className="px-5 py-4 text-right whitespace-nowrap font-mono">
                                                    <div className="font-black text-[#01b0ef]">{fmt(item.valorExecutado)}</div>
                                                    <div className="text-[10px] font-sans font-bold text-slate-500">{item.situacao}</div>
                                                </td>
                                                <td className="px-5 py-4 text-center">
                                                    {docUrl ? (
                                                        <a
                                                            href={docUrl}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-bold"
                                                        >
                                                            <FaFilePdf /> Acessar
                                                        </a>
                                                    ) : (
                                                        <span className="text-slate-400">—</span>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
