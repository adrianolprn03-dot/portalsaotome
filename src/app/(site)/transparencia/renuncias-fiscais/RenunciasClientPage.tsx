"use client";
import { useState, useMemo } from "react";
import { FaInfoCircle } from "react-icons/fa";
import { FaShieldHalved, FaHandHoldingDollar } from "react-icons/fa6";
import PageHeader from "@/components/PageHeader";
import BannerPNTP from "@/components/transparencia/BannerPNTP";
import DataAtualizacao from "@/components/transparencia/DataAtualizacao";
import TransparencyFilters from "@/components/transparencia/TransparencyFilters";
import DeclaracaoInexistenciaCard from "@/components/transparencia/DeclaracaoInexistenciaCard";
import { exportToCSV, exportToJSON, exportToPDF, exportToXLSX } from "@/lib/exportUtils";
import { MUNICIPIO } from "@/config/municipio";

type Renuncia = {
    id: string;
    descricao: string;
    categoria: string;
    modalidadeIncentivo: string;
    baseLegal: string;
    valorEstimado: number;
    valorRealizado: number;
    beneficiarios: string | null;
    cnpjBeneficiario: string | null;
    projetoIncentivado: string | null;
    vigencia: string | null;
    ano: number;
    dataUltimaConferencia: string | null;
    atualizadoEm: string;
};

function fmt(v: number) {
    return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function RenunciasClientPage({ initialData }: { initialData: Renuncia[] }) {
    const [search, setSearch] = useState("");
    const [ano, setAno] = useState("TODOS");
    const [categoriaFiltro, setCategoriaFiltro] = useState("TODAS");
    const [modalidadeFiltro, setModalidadeFiltro] = useState("TODAS");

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

    const modalidadesDisponiveis = useMemo(
        () => Array.from(new Set(initialData.map((r) => r.modalidadeIncentivo || "Tributário"))).sort((a, b) => a.localeCompare(b, "pt-BR")),
        [initialData]
    );

    const filteredItems = useMemo(() => {
        const s = search.trim().toLowerCase();
        return initialData.filter((i) => {
            if (ano !== "TODOS" && String(i.ano) !== ano) return false;
            if (categoriaFiltro !== "TODAS" && i.categoria !== categoriaFiltro) return false;
            if (modalidadeFiltro !== "TODAS" && (i.modalidadeIncentivo || "Tributário") !== modalidadeFiltro) return false;
            if (!s) return true;
            return (
                i.descricao.toLowerCase().includes(s) ||
                i.categoria.toLowerCase().includes(s) ||
                (i.modalidadeIncentivo || "").toLowerCase().includes(s) ||
                i.baseLegal.toLowerCase().includes(s) ||
                (i.beneficiarios || "").toLowerCase().includes(s) ||
                (i.cnpjBeneficiario || "").toLowerCase().includes(s) ||
                (i.projetoIncentivado || "").toLowerCase().includes(s)
            );
        });
    }, [initialData, search, ano, categoriaFiltro, modalidadeFiltro]);

    const totalPrevisto = useMemo(() => filteredItems.reduce((s, i) => s + i.valorEstimado, 0), [filteredItems]);
    const totalRealizado = useMemo(() => filteredItems.reduce((s, i) => s + (i.valorRealizado || 0), 0), [filteredItems]);

    const ultimaAtualizacao = useMemo(() => {
        if (initialData.length === 0) return null;
        const maxMs = initialData.reduce((max, item) => {
            const raw = item.dataUltimaConferencia || item.atualizadoEm;
            const ms = raw ? new Date(raw).getTime() : 0;
            return ms > max ? ms : max;
        }, 0);
        return maxMs > 0 ? new Date(maxMs).toISOString() : null;
    }, [initialData]);

    const categoriasAgrupadas = useMemo(() => {
        const groups: Record<string, Renuncia[]> = {};
        filteredItems.forEach((item) => {
            if (!groups[item.categoria]) groups[item.categoria] = [];
            groups[item.categoria].push(item);
        });
        return Object.entries(groups).map(([categoria, itens]) => ({ categoria, itens }));
    }, [filteredItems]);

    const handleExport = (format: "pdf" | "csv" | "json" | "xlsx") => {
        const payload =
            filteredItems.length > 0
                ? filteredItems.map((i) => ({
                      "Exercício": i.ano,
                      "Categoria / Espécie": i.categoria,
                      "Modalidade": i.modalidadeIncentivo || "Tributário",
                      "Descrição": i.descricao,
                      "Beneficiário": i.beneficiarios || "Geral",
                      "CPF / CNPJ Beneficiário": i.cnpjBeneficiario || "-",
                      "Base Legal": i.baseLegal,
                      "Vigência": i.vigencia || String(i.ano),
                      "Renúncia Prevista (R$)": i.valorEstimado,
                      "Renúncia Realizada (R$)": i.valorRealizado || 0,
                  }))
                : [
                      {
                          "Entidade": MUNICIPIO.nomeCompleto,
                          "CNPJ": MUNICIPIO.cnpj,
                          "Critério PNTP": "16.2 — Renúncias de Receita Prevista e Realizada",
                          "Situação": "Sem registros para os filtros selecionados",
                          "Última Conferência": ultimaAtualizacao
                              ? new Date(ultimaAtualizacao).toLocaleDateString("pt-BR")
                              : new Date().toLocaleDateString("pt-BR"),
                      },
                  ];

        const filename = `renuncias_fiscais_saotome_${ano.toLowerCase()}`;
        const title = `Renúncias de Receita (Prevista e Realizada) – ${MUNICIPIO.nome}/${MUNICIPIO.uf}`;
        const meta = {
            titulo: title,
            fonte: "Secretaria Municipal de Finanças e Tributação",
            periodo: ano === "TODOS" ? "Série Histórica (2021–Atual)" : `Exercício ${ano}`,
            filtros: `Ano: ${ano} | Categoria: ${categoriaFiltro} | Modalidade: ${modalidadeFiltro}`,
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
                title="Renúncias de Receitas"
                subtitle="Demonstrativo de valores previstos e realizados de isenções, reduções de alíquotas, anistias e benefícios fiscais (PNTP 16.2)."
                variant="premium"
                icon={<FaHandHoldingDollar />}
                breadcrumbs={[
                    { label: "Início", href: "/" },
                    { label: "Transparência", href: "/transparencia" },
                    { label: "Renúncias Fiscais" },
                ]}
            />

            <div className="site-container py-12 -mt-12 relative z-30 space-y-8">
                <div className="bg-white/80 backdrop-blur-xl border border-orange-100 rounded-[2.5rem] p-8 shadow-xl shadow-orange-500/5">
                    <div className="flex flex-col md:flex-row gap-6 items-start">
                        <div className="p-4 bg-orange-500 rounded-2xl text-white shadow-lg shadow-orange-500/30 shrink-0">
                            <FaInfoCircle size={28} />
                        </div>
                        <div className="space-y-4">
                            <h2 className="text-xl font-black text-gray-900 tracking-tighter uppercase">
                                Obrigação Legal <span className="text-orange-600">– Art. 14 da LRF & Critério 16.2 PNTP</span>
                            </h2>
                            <p className="text-gray-600 leading-relaxed font-medium text-sm">
                                A concessão de incentivos ou benefícios tributários deve apresentar estimativa de impacto orçamentário-financeiro (renúncia prevista) e acompanhamento dos valores efetivamente renunciados (renúncia realizada) por espécie de benefício.
                            </p>
                            <div className="flex flex-wrap items-center gap-3">
                                <div className="flex items-center gap-2 bg-orange-50 px-4 py-2 rounded-xl text-orange-700 text-[10px] font-black uppercase tracking-widest border border-orange-100">
                                    <FaShieldHalved /> Fiscalização Ativa
                                </div>
                                <DataAtualizacao
                                    dataAtualizacao={ultimaAtualizacao}
                                    fonte="Secretaria de Finanças e Tributação"
                                    variant="compact"
                                />
                            </div>
                        </div>
                    </div>
                </div>

                <TransparencyFilters
                    onSearch={setSearch}
                    onYearChange={setAno}
                    onClear={() => {
                        setSearch("");
                        setAno("TODOS");
                        setCategoriaFiltro("TODAS");
                        setModalidadeFiltro("TODAS");
                    }}
                    onExport={handleExport}
                    availableYears={anosDisponiveis}
                    allowAllYears={true}
                    currentYear={ano}
                    searchValue={search}
                    hideMonthFilter={true}
                    placeholder="Buscar por descrição, benefício, beneficiário, CPF/CNPJ ou lei..."
                >
                    <select
                        value={categoriaFiltro}
                        onChange={(e) => setCategoriaFiltro(e.target.value)}
                        aria-label="Filtrar por categoria ou espécie"
                        className="h-11 bg-slate-50 border border-slate-200 rounded-xl px-4 text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-orange-500"
                    >
                        <option value="TODAS">Todas as Espécies / Categorias</option>
                        {categoriasDisponiveis.map((c) => (
                            <option key={c} value={c}>{c}</option>
                        ))}
                    </select>
                    <select
                        value={modalidadeFiltro}
                        onChange={(e) => setModalidadeFiltro(e.target.value)}
                        aria-label="Filtrar por modalidade de incentivo"
                        className="h-11 bg-slate-50 border border-slate-200 rounded-xl px-4 text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-orange-500"
                    >
                        <option value="TODAS">Todas as Modalidades</option>
                        {modalidadesDisponiveis.map((m) => (
                            <option key={m} value={m}>{m}</option>
                        ))}
                    </select>
                </TransparencyFilters>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                    <div className="bg-white rounded-3xl p-6 shadow-sm border border-orange-100 border-l-4 border-l-orange-500">
                        <div className="text-[11px] font-black text-gray-500 uppercase tracking-widest mb-1">Renúncia Prevista</div>
                        <div className="text-2xl font-black text-orange-600">{fmt(totalPrevisto)}</div>
                    </div>
                    <div className="bg-white rounded-3xl p-6 shadow-sm border border-emerald-100 border-l-4 border-l-emerald-500">
                        <div className="text-[11px] font-black text-gray-500 uppercase tracking-widest mb-1">Renúncia Realizada</div>
                        <div className="text-2xl font-black text-emerald-700">{fmt(totalRealizado)}</div>
                    </div>
                    <div className="bg-white rounded-3xl p-6 shadow-sm border border-blue-100 border-l-4 border-l-blue-500">
                        <div className="text-[11px] font-black text-gray-500 uppercase tracking-widest mb-1">Espécies / Categorias</div>
                        <div className="text-2xl font-black text-blue-600">{categoriasAgrupadas.length}</div>
                    </div>
                    <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-200 border-l-4 border-l-gray-900">
                        <div className="text-[11px] font-black text-gray-500 uppercase tracking-widest mb-1">Exercício Exibido</div>
                        <div className="text-2xl font-black text-gray-900">{ano === "TODOS" ? "Todos" : ano}</div>
                    </div>
                </div>

                {filteredItems.length === 0 ? (
                    <DeclaracaoInexistenciaCard
                        modulo="renuncia_receita"
                        criterioPntp="16.2"
                        exercicio={parsedExercicio}
                        tituloFallback="Declaração de Inexistência de Renúncias de Receita"
                        textoFallback="A Prefeitura Municipal de São Tomé/RN declara que não houve concessão ou execução de renúncias de receita tributária para os critérios e exercício selecionados até a presente data."
                    />
                ) : (
                    <div className="space-y-8">
                        {categoriasAgrupadas.map((cat) => (
                            <div key={cat.categoria} className="bg-white rounded-[2rem] shadow-sm border border-gray-200 overflow-hidden">
                                <div className="px-8 py-6 bg-gray-50/70 border-b border-gray-100 flex flex-wrap items-center justify-between gap-4">
                                    <h3 className="text-lg font-black text-gray-800 uppercase tracking-tight flex items-center gap-3">
                                        <span className="w-2 h-6 bg-orange-500 rounded-full" /> {cat.categoria}
                                    </h3>
                                    <div className="flex flex-wrap gap-2">
                                        <span className="bg-orange-50 text-orange-700 px-3.5 py-1.5 rounded-xl border border-orange-100 font-black text-xs">
                                            Previsto: {fmt(cat.itens.reduce((s, i) => s + i.valorEstimado, 0))}
                                        </span>
                                        <span className="bg-emerald-50 text-emerald-700 px-3.5 py-1.5 rounded-xl border border-emerald-100 font-black text-xs">
                                            Realizado: {fmt(cat.itens.reduce((s, i) => s + (i.valorRealizado || 0), 0))}
                                        </span>
                                    </div>
                                </div>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead>
                                            <tr className="border-b border-gray-100 text-[10px] font-black text-gray-500 uppercase tracking-widest bg-white">
                                                <th className="px-6 py-4">Exercício</th>
                                                <th className="px-6 py-4">Descrição / Modalidade</th>
                                                <th className="px-6 py-4">Beneficiário / CNPJ</th>
                                                <th className="px-6 py-4">Base Legal</th>
                                                <th className="px-6 py-4 text-right">Previsto</th>
                                                <th className="px-6 py-4 text-right">Realizado</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {cat.itens.map((item) => (
                                                <tr key={item.id} className="hover:bg-orange-50/30 transition-colors">
                                                    <td className="px-6 py-4 font-black text-slate-700">{item.ano}</td>
                                                    <td className="px-6 py-4">
                                                        <div className="font-bold text-gray-800">{item.descricao}</div>
                                                        <span className="text-[10px] font-bold text-orange-600 uppercase">
                                                            {item.modalidadeIncentivo}
                                                            {item.vigencia ? ` · Vigência: ${item.vigencia}` : ""}
                                                        </span>
                                                    </td>
                                                    <td className="px-6 py-4 text-gray-600">
                                                        <div className="font-semibold text-gray-800">{item.beneficiarios || "Geral"}</div>
                                                        {item.cnpjBeneficiario && (
                                                            <div className="font-mono text-[11px] text-gray-500">{item.cnpjBeneficiario}</div>
                                                        )}
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <span className="text-[11px] font-bold text-gray-600 bg-gray-100 px-3 py-1 rounded-lg">
                                                            {item.baseLegal}
                                                        </span>
                                                    </td>
                                                    <td className="px-6 py-4 text-right font-mono font-bold text-orange-600 whitespace-nowrap">
                                                        {fmt(item.valorEstimado)}
                                                    </td>
                                                    <td className="px-6 py-4 text-right font-mono font-black text-emerald-700 whitespace-nowrap">
                                                        {fmt(item.valorRealizado || 0)}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                <BannerPNTP
                    criterio="Critério 16.2 — Renúncia de Receita Prevista e Realizada"
                    requisito="Divulgação dos valores da renúncia fiscal prevista e realizada por tipo ou espécie de benefício fiscal."
                    status="REGULAR"
                />
            </div>
        </div>
    );
}
