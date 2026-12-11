"use client";

import { useEffect, useMemo, useState } from "react";
import PageHeader from "@/components/PageHeader";
import DataAtualizacao from "@/components/transparencia/DataAtualizacao";
import DeclaracaoInexistenciaCard from "@/components/transparencia/DeclaracaoInexistenciaCard";
import BannerPNTP from "@/components/transparencia/BannerPNTP";
import { exportToCSV, exportToJSON, exportToPDF, exportToXLSX } from "@/lib/exportUtils";
import { MUNICIPIO } from "@/config/municipio";
import {
    FaFileAlt,
    FaDownload,
    FaSearch,
    FaSpinner,
    FaExternalLinkAlt,
    FaListUl,
} from "react-icons/fa";

interface PcaItem {
    id: string;
    numeroItem?: number | null;
    descricao?: string | null;
    categoriaItem?: string | null;
    unidadeRequisitante?: string | null;
    valorTotal?: number | null;
    dataDesejada?: string | null;
}

interface PcaRegistro {
    id: string;
    anoPca: number;
    nomeUnidade?: string | null;
    codigoUnidade?: string | null;
    dataPublicacaoPncp?: string | null;
    ultimaSincronizacao?: string | null;
    itens: PcaItem[];
}

interface DocLocal {
    id: string;
    titulo: string;
    descricao?: string | null;
    ano?: number | null;
    arquivo?: string | null;
    documentUrl?: string | null;
    criadoEm: string;
    ativo?: boolean;
}

function fmt(v?: number | null) {
    if (v === null || v === undefined) return "—";
    return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function PlanoContratacaoClient() {
    const [pcas, setPcas] = useState<PcaRegistro[]>([]);
    const [docs, setDocs] = useState<DocLocal[]>([]);
    const [loading, setLoading] = useState(true);
    const [ano, setAno] = useState("");
    const [busca, setBusca] = useState("");

    const anosDisponiveis = useMemo(() => {
        const atual = new Date().getFullYear();
        const set = new Set<string>();
        for (let y = atual; y >= 2022; y--) set.add(String(y));
        pcas.forEach((p) => set.add(String(p.anoPca)));
        docs.forEach((d) => {
            if (d.ano) set.add(String(d.ano));
        });
        return Array.from(set).sort((a, b) => Number(b) - Number(a));
    }, [pcas, docs]);

    useEffect(() => {
        let ativo = true;
        async function loadData() {
            setLoading(true);
            try {
                const pcaUrl = ano ? `/api/pncp/pca?ano=${ano}` : "/api/pncp/pca";
                const docUrl = ano
                    ? `/api/documentos?tipo=plano-contratacao&ano=${ano}`
                    : "/api/documentos?tipo=plano-contratacao";

                const [resPca, resDoc] = await Promise.all([
                    fetch(pcaUrl, { cache: "no-store" }),
                    fetch(docUrl, { cache: "no-store" }),
                ]);

                const pcaJson = resPca.ok ? await resPca.json() : { items: [] };
                const docJson = resDoc.ok ? await resDoc.json() : [];

                if (ativo) {
                    setPcas(Array.isArray(pcaJson.items) ? pcaJson.items : []);
                    setDocs(
                        (Array.isArray(docJson) ? docJson : []).filter((d: DocLocal) => d.ativo !== false)
                    );
                }
            } catch (e) {
                console.error("Erro ao carregar PCA:", e);
                if (ativo) {
                    setPcas([]);
                    setDocs([]);
                }
            } finally {
                if (ativo) setLoading(false);
            }
        }
        loadData();
        return () => {
            ativo = false;
        };
    }, [ano]);

    const itensPlanos = useMemo(() => {
        const rows: Array<{
            anoPca: number;
            unidade: string;
            numeroItem: number | string;
            descricao: string;
            categoria: string;
            valorTotal: number;
            dataDesejada: string;
        }> = [];

        for (const pca of pcas) {
            for (const it of pca.itens || []) {
                rows.push({
                    anoPca: pca.anoPca,
                    unidade: it.unidadeRequisitante || pca.nomeUnidade || MUNICIPIO.nomeCompleto,
                    numeroItem: it.numeroItem ?? "-",
                    descricao: it.descricao || "Item planejado",
                    categoria: it.categoriaItem || "Geral",
                    valorTotal: Number(it.valorTotal || 0),
                    dataDesejada: it.dataDesejada
                        ? new Date(it.dataDesejada).toLocaleDateString("pt-BR")
                        : "-",
                });
            }
        }

        const q = busca.trim().toLowerCase();
        if (!q) return rows;
        return rows.filter(
            (r) =>
                r.descricao.toLowerCase().includes(q) ||
                r.unidade.toLowerCase().includes(q) ||
                r.categoria.toLowerCase().includes(q)
        );
    }, [pcas, busca]);

    const docsFiltrados = useMemo(() => {
        const q = busca.trim().toLowerCase();
        return docs.filter((d) => {
            if (ano && d.ano && String(d.ano) !== ano) return false;
            if (!q) return true;
            return (
                d.titulo.toLowerCase().includes(q) ||
                (d.descricao || "").toLowerCase().includes(q)
            );
        });
    }, [docs, busca, ano]);

    const latestDate = useMemo(() => {
        const dates: number[] = [];
        pcas.forEach((p) => {
            if (p.ultimaSincronizacao) dates.push(new Date(p.ultimaSincronizacao).getTime());
            if (p.dataPublicacaoPncp) dates.push(new Date(p.dataPublicacaoPncp).getTime());
        });
        docs.forEach((d) => dates.push(new Date(d.criadoEm).getTime()));
        const max = dates.reduce((a, b) => (b > a ? b : a), 0);
        return max > 0 ? new Date(max).toLocaleDateString("pt-BR") : null;
    }, [pcas, docs]);

    const valorTotalEstimado = useMemo(
        () => itensPlanos.reduce((acc, r) => acc + r.valorTotal, 0),
        [itensPlanos]
    );

    const handleExport = (format: "pdf" | "xlsx" | "csv" | "json") => {
        const payload =
            itensPlanos.length > 0
                ? itensPlanos.map((r) => ({
                      Exercicio: r.anoPca,
                      Unidade: r.unidade,
                      Item: r.numeroItem,
                      Descricao: r.descricao,
                      Categoria: r.categoria,
                      Data_Desejada: r.dataDesejada,
                      Valor_Estimado: fmt(r.valorTotal),
                  }))
                : docsFiltrados.map((d) => ({
                      Exercicio: d.ano || "-",
                      Documento: d.titulo,
                      Descricao: d.descricao || "-",
                      Publicado_em: new Date(d.criadoEm).toLocaleDateString("pt-BR"),
                      Link: d.arquivo || d.documentUrl || "-",
                  }));

        const filename = `plano_contratacao_anual_${ano || "serie"}`;
        const title = `Plano de Contratações Anual (PCA) – ${MUNICIPIO.nome}/${MUNICIPIO.uf} (${ano || "Série Histórica"})`;

        if (format === "csv") exportToCSV(payload, filename);
        else if (format === "xlsx") exportToXLSX(payload, filename);
        else if (format === "json") exportToJSON(payload, filename);
        else exportToPDF(payload, filename, title);
    };

    const semDados = !loading && itensPlanos.length === 0 && docsFiltrados.length === 0;

    return (
        <div className="min-h-screen bg-[#f4fbff]">
            <PageHeader
                title="Plano de Contratações Anual (PCA / PAC)"
                subtitle="Planejamento anual de compras e contratações públicas (Art. 12, VII da Lei nº 14.133/2021 e Critério PNTP 8.6)."
                variant="premium"
                icon={<FaListUl />}
                breadcrumbs={[
                    { label: "Início", href: "/" },
                    { label: "Transparência", href: "/transparencia" },
                    { label: "Plano de Contratação" },
                ]}
            />

            <main className="site-container py-12 -mt-10 relative z-30 space-y-8">
                <DataAtualizacao
                    dataAtualizacao={latestDate}
                    fonte="PNCP (Plano de Contratações Anual) e Portal Municipal"
                    variant="banner"
                />

                {/* Filtros e Exportação */}
                <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                        <div className="md:col-span-2">
                            <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                Pesquisar item, categoria ou unidade
                            </label>
                            <div className="relative">
                                <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={13} />
                                <input
                                    type="text"
                                    value={busca}
                                    onChange={(e) => setBusca(e.target.value)}
                                    placeholder="Ex: material escolar, medicamentos, obras..."
                                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-xs font-medium outline-none focus:border-[#01b0ef]"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1.5">Exercício</label>
                            <select
                                aria-label="Filtrar PCA por exercício"
                                value={ano}
                                onChange={(e) => setAno(e.target.value)}
                                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-bold text-slate-900 outline-none"
                            >
                                <option value="">Todos os Exercícios</option>
                                {anosDisponiveis.map((y) => (
                                    <option key={y} value={y}>
                                        {y}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 justify-end">
                            {(["pdf", "xlsx", "csv", "json"] as const).map((fmtOpt) => (
                                <button
                                    key={fmtOpt}
                                    type="button"
                                    onClick={() => handleExport(fmtOpt)}
                                    className="inline-flex items-center gap-1 px-3 py-2 bg-slate-50 hover:bg-[#01b0ef] hover:text-white border border-slate-200 rounded-xl text-xs font-bold uppercase cursor-pointer transition-colors"
                                >
                                    <FaDownload size={10} /> {fmtOpt}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="flex flex-wrap gap-6 pt-3 border-t border-slate-100 text-xs text-slate-600">
                        <span>
                            Itens PNCP catalogados: <strong className="text-slate-900">{itensPlanos.length}</strong>
                        </span>
                        <span>
                            Valor total planejado: <strong className="text-[#00557d]">{fmt(valorTotalEstimado)}</strong>
                        </span>
                        <span>
                            Documentos anexos (PDF): <strong className="text-slate-900">{docsFiltrados.length}</strong>
                        </span>
                    </div>
                </div>

                {loading ? (
                    <div className="bg-white rounded-3xl p-16 text-center border border-slate-200">
                        <FaSpinner className="animate-spin text-3xl text-[#01b0ef] mx-auto mb-3" />
                        <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">
                            Carregando Plano de Contratações Anual...
                        </p>
                    </div>
                ) : semDados ? (
                    <DeclaracaoInexistenciaCard
                        modulo="plano_contratacao_anual"
                        criterioPntp="8.6"
                        exercicio={ano || String(new Date().getFullYear())}
                        tituloFallback="Plano de Contratações Anual (PCA)"
                        textoFallback={`A ${MUNICIPIO.nomeCompleto} (${MUNICIPIO.uf}) informa que não há Plano de Contratações Anual (PCA) publicado para o exercício selecionado (${ano || "corrente"}) até a presente data.`}
                    />
                ) : (
                    <div className="space-y-8">
                        {/* Documentos Oficiais Publicados (PDF) */}
                        {docsFiltrados.length > 0 && (
                            <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-4">
                                <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                                    <FaFileAlt className="text-[#01b0ef]" /> Documentos e Decretos do PCA ({docsFiltrados.length})
                                </h2>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {docsFiltrados.map((d) => {
                                        const href = d.arquivo || d.documentUrl || "#";
                                        return (
                                            <a
                                                key={d.id}
                                                href={href}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="p-4 rounded-2xl border border-slate-200 hover:border-[#01b0ef] bg-slate-50 flex items-center justify-between gap-4 transition-all"
                                            >
                                                <div>
                                                    <span className="text-[10px] font-bold uppercase text-[#00557d] bg-blue-50 px-2 py-0.5 rounded">
                                                        Exercício {d.ano || new Date(d.criadoEm).getFullYear()}
                                                    </span>
                                                    <h3 className="text-sm font-bold text-slate-900 mt-1">{d.titulo}</h3>
                                                    {d.descricao && <p className="text-xs text-slate-600 mt-0.5">{d.descricao}</p>}
                                                </div>
                                                <FaExternalLinkAlt className="text-[#01b0ef] shrink-0" size={13} />
                                            </a>
                                        );
                                    })}
                                </div>
                            </section>
                        )}

                        {/* Itens Estruturados do PNCP */}
                        {itensPlanos.length > 0 && (
                            <section className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
                                <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                                    <div>
                                        <h2 className="text-base font-black text-slate-900">
                                            Itens Planejados Sincronizados via PNCP ({itensPlanos.length})
                                        </h2>
                                        <p className="text-xs text-slate-600">
                                            Demandas de contratação e estimativas orçamentárias publicadas no Portal Nacional de Contratações Públicas.
                                        </p>
                                    </div>
                                </div>
                                <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
                                    <table className="w-full text-left border-collapse">
                                        <thead className="sticky top-0 bg-slate-50 border-b border-slate-200">
                                            <tr>
                                                <th className="px-4 py-3 text-xs font-extrabold text-slate-700 uppercase">Ano / Item</th>
                                                <th className="px-4 py-3 text-xs font-extrabold text-slate-700 uppercase">Descrição da Demanda</th>
                                                <th className="px-4 py-3 text-xs font-extrabold text-slate-700 uppercase">Categoria</th>
                                                <th className="px-4 py-3 text-xs font-extrabold text-slate-700 uppercase">Unidade</th>
                                                <th className="px-4 py-3 text-xs font-extrabold text-slate-700 uppercase text-right">Valor Estimado</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {itensPlanos.map((r, i) => (
                                                <tr key={i} className="hover:bg-blue-50/30 text-xs">
                                                    <td className="px-4 py-3 font-mono font-bold text-slate-900 whitespace-nowrap">
                                                        {r.anoPca} • #{r.numeroItem}
                                                    </td>
                                                    <td className="px-4 py-3 text-slate-800 font-medium">{r.descricao}</td>
                                                    <td className="px-4 py-3 text-slate-600">{r.categoria}</td>
                                                    <td className="px-4 py-3 text-slate-600">{r.unidade}</td>
                                                    <td className="px-4 py-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                                                        {fmt(r.valorTotal)}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </section>
                        )}
                    </div>
                )}

                <div className="pt-8">
                    <BannerPNTP />
                </div>
            </main>
        </div>
    );
}
