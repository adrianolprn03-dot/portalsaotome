"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import BannerPNTP from "@/components/transparencia/BannerPNTP";
import DataAtualizacao from "@/components/transparencia/DataAtualizacao";
import DeclaracaoInexistenciaCard from "@/components/transparencia/DeclaracaoInexistenciaCard";
import { HISTORICO_DIARIAS, type HistoricoTabelaDiaria } from "@/lib/diarias-historico";
import {
    FaTable,
    FaFilePdf,
    FaDownload,
    FaGavel,
    FaExternalLinkAlt,
    FaSearch,
} from "react-icons/fa";
import { exportToCSV, exportToJSON, exportToPDF, exportToXLSX } from "@/lib/exportUtils";
import { MUNICIPIO } from "@/config/municipio";

function fmt(v: number) {
    return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function TabelaDiariasPage() {
    const [historico, setHistorico] = useState<HistoricoTabelaDiaria[]>(HISTORICO_DIARIAS);
    const [anoSelecionado, setAnoSelecionado] = useState<number>(HISTORICO_DIARIAS[0]?.ano || 2026);
    const [busca, setBusca] = useState("");
    const [pdfUrl, setPdfUrl] = useState<string | null>(null);

    useEffect(() => {
        fetch("/api/tabela-diarias", { cache: "no-store" })
            .then((r) => (r.ok ? r.json() : null))
            .then((data) => {
                if (Array.isArray(data?.historico) && data.historico.length > 0) {
                    setHistorico(data.historico);
                }
            })
            .catch(() => {});

        fetch("/api/documentos?tipo=tabela-diarias,regulamentacao-diarias")
            .then((r) => (r.ok ? r.json() : []))
            .then((data) => {
                const list = Array.isArray(data) ? data : data?.data || [];
                const doc = list.find((d: any) => d.arquivo || d.documentUrl || d.arquivoUrl);
                const resolved = doc?.arquivo || doc?.documentUrl || doc?.arquivoUrl;
                if (resolved) setPdfUrl(resolved);
            })
            .catch(() => {});
    }, []);

    const registroAtual = useMemo(() => {
        return historico.find((h) => h.ano === anoSelecionado) || historico[0];
    }, [historico, anoSelecionado]);

    const itensFiltrados = useMemo(() => {
        if (!registroAtual) return [];
        const q = busca.trim().toLowerCase();
        if (!q) return registroAtual.valores;
        return registroAtual.valores.filter((item) => item.cargo.toLowerCase().includes(q));
    }, [registroAtual, busca]);

    const handleExport = (format: "pdf" | "csv" | "json" | "xlsx") => {
        if (!registroAtual) return;
        const payload = itensFiltrados.map((i) => ({
            Exercicio: registroAtual.ano,
            Cargo_Funcao: i.cargo,
            Dentro_RN_Interior: fmt(i.interior),
            Dentro_RN_Capital_Polos: fmt(i.estadual),
            Fora_do_Estado: fmt(i.outrosEstados),
            Brasilia_DF: fmt(i.brasilia),
            Fora_do_Pais_Internacional: i.internacional,
            Norma_Regulamentadora: registroAtual.normaLegal,
        }));

        const filename = `tabela_diarias_${registroAtual.ano}_saotome`;
        const title = `Tabela Oficial de Valores de Diárias (${registroAtual.ano}) – ${MUNICIPIO.nome}/${MUNICIPIO.uf}`;
        const meta = {
            titulo: title,
            filtros: `Ano: ${registroAtual.ano} | Busca: ${busca || "Todos os cargos"}`,
        };

        if (format === "csv") exportToCSV(payload, filename, meta);
        else if (format === "json") exportToJSON(payload, filename, meta);
        else if (format === "xlsx") exportToXLSX(payload, filename, meta);
        else exportToPDF(payload, filename, title, meta);
    };

    return (
        <div className="min-h-screen bg-[#f4fbff] pb-20">
            <PageHeader
                title="Tabela de Valores de Diárias"
                subtitle="Valores oficiais de diárias dentro do Estado, fora do Estado e situação quanto a deslocamentos fora do país, com série histórica (Critério PNTP 7.2)."
                breadcrumbs={[
                    { label: "Transparência", href: "/transparencia" },
                    { label: "Diárias e Passagens", href: "/transparencia/diarias" },
                    { label: "Tabela de Valores" },
                ]}
            />

            <div className="site-container -mt-8 relative z-20 space-y-6">
                <DataAtualizacao
                    dataAtualizacao={registroAtual?.dataPublicacaoNorma || null}
                    fonte={registroAtual?.normaLegal || "Legislação Municipal Vigente"}
                    variant="banner"
                />

                {/* Barra de Série Histórica, Busca e Exportação */}
                <div className="bg-white rounded-2xl border border-[#e2e8f0] p-5 shadow-sm flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                Buscar Cargo / Enquadramento
                            </label>
                            <div className="relative">
                                <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={12} />
                                <input
                                    type="text"
                                    value={busca}
                                    onChange={(e) => setBusca(e.target.value)}
                                    placeholder="Ex: Prefeito, Secretário, Motorista..."
                                    className="w-full bg-slate-50 border border-[#e2e8f0] rounded-xl pl-9 pr-3 py-2.5 text-xs font-medium outline-none focus:border-[#01b0ef]"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                Exercício / Série Histórica (2021–{historico[0]?.ano || 2026})
                            </label>
                            <select
                                aria-label="Selecionar exercício da tabela de diárias"
                                value={anoSelecionado}
                                onChange={(e) => setAnoSelecionado(Number(e.target.value))}
                                className="w-full bg-slate-50 border border-[#e2e8f0] rounded-xl px-4 py-2.5 text-xs font-bold text-slate-900 outline-none"
                            >
                                {historico.map((h) => (
                                    <option key={h.ano} value={h.ano}>
                                        {h.ano} {h.vigente ? "(Vigente)" : "(Histórico)"} — {h.normaLegal}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {pdfUrl && (
                            <a
                                href={pdfUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#01b0ef] hover:bg-[#0098d4] text-white text-xs font-bold shadow-sm"
                            >
                                <FaFilePdf size={13} /> Ato Oficial (PDF)
                            </a>
                        )}
                        {(["pdf", "xlsx", "csv", "json"] as const).map((fmtOpt) => (
                            <button
                                key={fmtOpt}
                                type="button"
                                onClick={() => handleExport(fmtOpt)}
                                className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold uppercase cursor-pointer"
                            >
                                <FaDownload size={10} /> {fmtOpt}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Tabela Oficial */}
                {registroAtual && (
                    <div className="bg-white rounded-3xl border border-[#e2e8f0] shadow-sm overflow-hidden">
                        <div className="p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-[#01b0ef]/5 via-white to-blue-50/30">
                            <div>
                                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-[#00557d] text-[11px] font-black uppercase tracking-wider mb-1.5">
                                    <FaTable size={11} /> {registroAtual.normaLegal}
                                </div>
                                <h2 className="text-lg sm:text-xl font-black text-slate-900">
                                    Valores de Diárias — Exercício {registroAtual.ano}
                                </h2>
                                <p className="text-xs text-slate-600 mt-0.5">{registroAtual.ementaNorma}</p>
                            </div>
                            <Link
                                href={registroAtual.linkNorma}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#00557d] shrink-0"
                            >
                                Ver Norma na Legislação <FaExternalLinkAlt size={10} />
                            </Link>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-600">
                                        <th className="py-4 px-5">Cargo / Enquadramento</th>
                                        <th className="py-4 px-5 text-right">Dentro do RN (Demais Cidades)</th>
                                        <th className="py-4 px-5 text-right">Dentro do RN (Natal/Mossoró/Caicó)</th>
                                        <th className="py-4 px-5 text-right">Fora do Estado</th>
                                        <th className="py-4 px-5 text-right">Brasília / DF</th>
                                        <th className="py-4 px-5 text-center">Fora do País</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                                    {itensFiltrados.length === 0 ? (
                                        <tr>
                                            <td colSpan={6} className="py-10 text-center text-slate-500 font-semibold">
                                                Nenhum cargo encontrado para &ldquo;{busca}&rdquo;.
                                            </td>
                                        </tr>
                                    ) : (
                                        itensFiltrados.map((item, idx) => (
                                            <tr key={idx} className="hover:bg-blue-50/30 transition-colors">
                                                <td className="py-4 px-5 font-bold text-slate-900">{item.cargo}</td>
                                                <td className="py-4 px-5 text-right font-mono font-bold text-slate-700">
                                                    {fmt(item.interior)}
                                                </td>
                                                <td className="py-4 px-5 text-right font-mono font-bold text-[#00557d]">
                                                    {fmt(item.estadual)}
                                                </td>
                                                <td className="py-4 px-5 text-right font-mono font-bold text-emerald-700">
                                                    {fmt(item.outrosEstados)}
                                                </td>
                                                <td className="py-4 px-5 text-right font-mono font-bold text-indigo-700">
                                                    {fmt(item.brasilia)}
                                                </td>
                                                <td className="py-4 px-5 text-center">
                                                    <span className="inline-block px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold">
                                                        {item.internacional}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* Declaração Formal sobre Diárias Fora do País (Critério 7.2) */}
                {registroAtual && (
                    <DeclaracaoInexistenciaCard
                        modulo="tabela_diarias"
                        criterioPntp="7.2"
                        exercicio={String(registroAtual.ano)}
                        tituloFallback={registroAtual.declaracaoNaoRegulamentacao.titulo}
                        textoFallback={`${registroAtual.declaracaoNaoRegulamentacao.texto} ${registroAtual.declaracaoNaoRegulamentacao.declaracaoNaoOcorrencia}`}
                    />
                )}

                <div className="bg-white rounded-3xl p-6 md:p-8 border border-[#e2e8f0] shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                    <div className="space-y-1">
                        <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                            <FaGavel className="text-[#01b0ef]" /> Regulamentação e Relação Nominal de Diárias Pagas
                        </h3>
                        <p className="text-xs md:text-sm text-slate-600">
                            Consulte o histórico normativo ou acesse as portarias e diárias concedidas por exercício.
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-3 shrink-0">
                        <Link
                            href="/transparencia/regulamentacao-diarias"
                            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-black uppercase tracking-wider transition-all"
                        >
                            Ver Regulamentação
                        </Link>
                        <Link
                            href="/transparencia/diarias"
                            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#01b0ef] hover:bg-[#0098d4] text-white text-xs font-black uppercase tracking-wider transition-all"
                        >
                            Diárias Concedidas <FaExternalLinkAlt size={10} />
                        </Link>
                    </div>
                </div>

                <BannerPNTP />
            </div>
        </div>
    );
}
