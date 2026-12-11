"use client";
import { useState, useMemo } from "react";
import { FaPercentage, FaInfoCircle, FaFile } from "react-icons/fa";
import { TrendingDown } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import BannerPNTP from "@/components/transparencia/BannerPNTP";
import DataAtualizacao from "@/components/transparencia/DataAtualizacao";
import TransparencyFilters from "@/components/transparencia/TransparencyFilters";
import DeclaracaoInexistenciaCard from "@/components/transparencia/DeclaracaoInexistenciaCard";
import { exportToCSV, exportToJSON, exportToPDF, exportToXLSX } from "@/lib/exportUtils";
import { MUNICIPIO } from "@/config/municipio";

type Desoneracao = {
    id: string;
    tipo: string;
    categoria: string;
    modalidadeIncentivo: string;
    beneficiario: string | null;
    cnpjBeneficiario: string | null;
    fundamentoLegal: string;
    valorRenunciado: number;
    valorRealizado: number;
    vigencia: string | null;
    ano: number;
    dataUltimaConferencia: string | null;
    atualizadoEm: string;
};

function fmt(v: number) {
    return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function DesoneracoesClientPage({ initialData }: { initialData: Desoneracao[] }) {
    const [search, setSearch] = useState("");
    const [ano, setAno] = useState("TODOS");
    const [categoriaFiltro, setCategoriaFiltro] = useState("TODAS");

    const currentYear = Math.max(2026, new Date().getFullYear());
    const anosDisponiveis = useMemo(() => {
        const set = new Set<string>();
        for (let y = currentYear; y >= 2021; y--) set.add(String(y));
        initialData.forEach((r) => set.add(String(r.ano)));
        return Array.from(set).sort((a, b) => Number(b) - Number(a));
    }, [initialData, currentYear]);

    const categoriasDisponiveis = useMemo(
        () => Array.from(new Set(initialData.map((r) => r.categoria).filter(Boolean))).sort((a, b) => a.localeCompare(b, "pt-BR")),
        [initialData]
    );

    const filteredItems = useMemo(() => {
        const s = search.trim().toLowerCase();
        return initialData.filter((i) => {
            if (ano !== "TODOS" && String(i.ano) !== ano) return false;
            if (categoriaFiltro !== "TODAS" && i.categoria !== categoriaFiltro) return false;
            if (!s) return true;
            return (
                i.tipo.toLowerCase().includes(s) ||
                i.categoria.toLowerCase().includes(s) ||
                (i.beneficiario || "").toLowerCase().includes(s) ||
                (i.cnpjBeneficiario || "").toLowerCase().includes(s) ||
                i.fundamentoLegal.toLowerCase().includes(s)
            );
        });
    }, [initialData, search, ano, categoriaFiltro]);

    const totalPrevisto = filteredItems.reduce((s, d) => s + d.valorRenunciado, 0);
    const totalRealizado = filteredItems.reduce((s, d) => s + (d.valorRealizado || 0), 0);

    const ultimaAtualizacao = useMemo(() => {
        if (initialData.length === 0) return null;
        const maxMs = initialData.reduce((max, item) => {
            const raw = item.dataUltimaConferencia || item.atualizadoEm;
            const ms = raw ? new Date(raw).getTime() : 0;
            return ms > max ? ms : max;
        }, 0);
        return maxMs > 0 ? new Date(maxMs).toISOString() : null;
    }, [initialData]);

    const handleExport = (format: "pdf" | "csv" | "json" | "xlsx") => {
        const payload =
            filteredItems.length > 0
                ? filteredItems.map((d) => ({
                      "Exercício": d.ano,
                      "Tipo de Benefício": d.tipo,
                      "Categoria": d.categoria,
                      "Modalidade": d.modalidadeIncentivo,
                      "Beneficiário": d.beneficiario || "Geral",
                      "CPF / CNPJ Beneficiário": d.cnpjBeneficiario || "-",
                      "Fundamento Legal": d.fundamentoLegal,
                      "Vigência": d.vigencia || String(d.ano),
                      "Valor Previsto (R$)": d.valorRenunciado,
                      "Valor Realizado (R$)": d.valorRealizado || 0,
                  }))
                : [
                      {
                          "Entidade": MUNICIPIO.nomeCompleto,
                          "CNPJ": MUNICIPIO.cnpj,
                          "Critério PNTP": "16.3 — Beneficiários de Desonerações Tributárias",
                          "Situação": "Sem beneficiários cadastrados para o filtro selecionado",
                          "Última Conferência": ultimaAtualizacao
                              ? new Date(ultimaAtualizacao).toLocaleDateString("pt-BR")
                              : new Date().toLocaleDateString("pt-BR"),
                      },
                  ];

        const filename = `desoneracoes_fiscais_saotome_${ano.toLowerCase()}`;
        const title = `Beneficiários de Desonerações Tributárias – ${MUNICIPIO.nome}/${MUNICIPIO.uf} (PNTP 16.3)`;
        const meta = {
            titulo: title,
            fonte: "Secretaria Municipal de Finanças e Tributação",
            periodo: ano === "TODOS" ? "Série Histórica (2021–Atual)" : `Exercício ${ano}`,
            filtros: `Ano: ${ano} | Categoria: ${categoriaFiltro}`,
        };

        if (format === "csv") exportToCSV(payload, filename, meta);
        else if (format === "json") exportToJSON(payload, filename, meta);
        else if (format === "xlsx") exportToXLSX(payload, filename, meta);
        else exportToPDF(payload, filename, title, meta);
    };

    const parsedExercicio = ano !== "TODOS" && !Number.isNaN(Number(ano)) ? Number(ano) : undefined;

    return (
        <div className="min-h-screen bg-[#f8fafc]">
            <PageHeader
                title="Desonerações e Beneficiários Fiscais"
                subtitle="Identificação dos beneficiários, fundamentação legal e valores previstos e realizados de isenções, anistias e incentivos fiscais (PNTP 16.3)."
                variant="premium"
                icon={<TrendingDown />}
                breadcrumbs={[
                    { label: "Início", href: "/" },
                    { label: "Transparência", href: "/transparencia" },
                    { label: "Desonerações Fiscais" },
                ]}
            />

            <div className="site-container py-12 space-y-8">
                <div className="bg-teal-50 border border-teal-100 rounded-[2rem] p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
                    <div className="flex items-start gap-4">
                        <FaInfoCircle className="text-teal-600 mt-1 shrink-0" size={20} />
                        <div>
                            <p className="font-black text-teal-900 text-sm uppercase tracking-wide mb-1">
                                Base Legal – LRF / LAI / Critério 16.3 PNTP
                            </p>
                            <p className="text-teal-800 text-xs sm:text-sm font-medium leading-relaxed">
                                Identificação individualizada dos beneficiários de desonerações tributárias concedidas pelo município, contendo CPF/CNPJ, fundamentação legal e valores renunciados.
                            </p>
                        </div>
                    </div>
                    <DataAtualizacao
                        dataAtualizacao={ultimaAtualizacao}
                        fonte="Secretaria de Finanças e Tributação"
                        variant="compact"
                    />
                </div>

                <TransparencyFilters
                    onSearch={setSearch}
                    onYearChange={setAno}
                    onClear={() => {
                        setSearch("");
                        setAno("TODOS");
                        setCategoriaFiltro("TODAS");
                    }}
                    onExport={handleExport}
                    availableYears={anosDisponiveis}
                    allowAllYears={true}
                    currentYear={ano}
                    searchValue={search}
                    hideMonthFilter={true}
                    placeholder="Buscar por beneficiário, CPF/CNPJ, benefício ou fundamento legal..."
                >
                    <select
                        value={categoriaFiltro}
                        onChange={(e) => setCategoriaFiltro(e.target.value)}
                        aria-label="Filtrar por categoria"
                        className="h-11 bg-slate-50 border border-slate-200 rounded-xl px-4 text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-teal-500"
                    >
                        <option value="TODAS">Todas as Categorias</option>
                        {categoriasDisponiveis.map((c) => (
                            <option key={c} value={c}>{c}</option>
                        ))}
                    </select>
                </TransparencyFilters>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                    <div className="bg-white rounded-3xl p-6 shadow-sm border border-teal-100 border-l-4 border-l-teal-500">
                        <div className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1">Renúncia Prevista</div>
                        <div className="text-2xl font-black text-teal-600">{fmt(totalPrevisto)}</div>
                    </div>
                    <div className="bg-white rounded-3xl p-6 shadow-sm border border-emerald-100 border-l-4 border-l-emerald-500">
                        <div className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1">Renúncia Realizada</div>
                        <div className="text-2xl font-black text-emerald-700">{fmt(totalRealizado)}</div>
                    </div>
                    <div className="bg-white rounded-3xl p-6 shadow-sm border border-blue-100 border-l-4 border-l-blue-500">
                        <div className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1">Benefícios / Beneficiários</div>
                        <div className="text-2xl font-black text-blue-600">{filteredItems.length}</div>
                    </div>
                </div>

                {filteredItems.length === 0 ? (
                    <DeclaracaoInexistenciaCard
                        modulo="renuncia_receita"
                        criterioPntp="16.3"
                        exercicio={parsedExercicio}
                        tituloFallback="Declaração de Inexistência de Beneficiários de Desonerações"
                        textoFallback="A Prefeitura Municipal de São Tomé/RN declara que não houve beneficiários de desonerações ou incentivos tributários individualizados para os filtros selecionados até a presente data."
                    />
                ) : (
                    <div className="bg-white rounded-[2rem] shadow-sm border border-gray-200 overflow-hidden">
                        <div className="px-8 py-6 border-b border-gray-100 flex items-center gap-3">
                            <FaPercentage className="text-teal-500" size={18} />
                            <h2 className="text-base font-black text-gray-800 uppercase tracking-tight">
                                Relação de Beneficiários e Desonerações ({filteredItems.length})
                            </h2>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead>
                                    <tr className="bg-gray-50/70 border-b border-gray-100 text-[10px] font-black text-gray-500 uppercase tracking-widest">
                                        <th className="px-6 py-4">Exercício</th>
                                        <th className="px-6 py-4">Benefício / Categoria</th>
                                        <th className="px-6 py-4">Beneficiário / CPF-CNPJ</th>
                                        <th className="px-6 py-4">Fundamento Legal</th>
                                        <th className="px-6 py-4 text-right">Previsto</th>
                                        <th className="px-6 py-4 text-right">Realizado</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {filteredItems.map((d) => (
                                        <tr key={d.id} className="hover:bg-teal-50/20 transition-colors">
                                            <td className="px-6 py-4 font-black text-slate-700">{d.ano}</td>
                                            <td className="px-6 py-4">
                                                <div className="font-bold text-gray-900">{d.tipo}</div>
                                                <span className="text-[10px] font-bold text-teal-700 uppercase">
                                                    {d.categoria} · {d.modalidadeIncentivo}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="font-semibold text-gray-800">{d.beneficiario || "Geral"}</div>
                                                {d.cnpjBeneficiario && (
                                                    <div className="font-mono text-[11px] text-gray-500">{d.cnpjBeneficiario}</div>
                                                )}
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="inline-flex items-center gap-2 bg-gray-50 border border-gray-200 px-3 py-1 rounded-lg text-[11px] font-mono text-gray-700">
                                                    <FaFile size={10} className="text-gray-400" /> {d.fundamentoLegal}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-right font-mono font-bold text-teal-700 whitespace-nowrap">
                                                {fmt(d.valorRenunciado)}
                                            </td>
                                            <td className="px-6 py-4 text-right font-mono font-black text-emerald-700 whitespace-nowrap">
                                                {fmt(d.valorRealizado || 0)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                <BannerPNTP
                    criterio="Critério 16.3 — Beneficiários das Desonerações Tributárias"
                    requisito="Identificação dos beneficiários de isenções, anistias e incentivos fiscais concedidos."
                    status="REGULAR"
                />
            </div>
        </div>
    );
}
