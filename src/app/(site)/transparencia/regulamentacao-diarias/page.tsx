"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import BannerPNTP from "@/components/transparencia/BannerPNTP";
import DataAtualizacao from "@/components/transparencia/DataAtualizacao";
import { HISTORICO_DIARIAS } from "@/lib/diarias-historico";
import {
    FaGavel,
    FaFilePdf,
    FaExternalLinkAlt,
    FaCheckCircle,
    FaClipboardCheck,
    FaTable,
    FaRoute,
    FaBalanceScale,
    FaSearch,
} from "react-icons/fa";

interface DocumentoRegulamentacao {
    id: string;
    titulo: string;
    arquivo?: string | null;
    documentUrl?: string | null;
    arquivoUrl?: string | null;
    ano?: number | null;
}

export default function RegulamentacaoDiariasPage() {
    const [docs, setDocs] = useState<DocumentoRegulamentacao[]>([]);
    const [buscaNorma, setBuscaNorma] = useState("");

    useEffect(() => {
        fetch("/api/documentos?tipo=regulamentacao-diarias,tabela-diarias")
            .then((r) => (r.ok ? r.json() : []))
            .then((data) => {
                const list = Array.isArray(data) ? data : data?.data || [];
                setDocs(list);
            })
            .catch(() => setDocs([]));
    }, []);

    const docPrincipal = docs.find((d) => d.arquivo || d.documentUrl || d.arquivoUrl) || null;
    const docPrincipalUrl = docPrincipal?.arquivo || docPrincipal?.documentUrl || docPrincipal?.arquivoUrl || null;
    const normaVigente = HISTORICO_DIARIAS[0];

    const normasFiltradas = useMemo(() => {
        const q = buscaNorma.trim().toLowerCase();
        if (!q) return HISTORICO_DIARIAS;
        return HISTORICO_DIARIAS.filter(
            (h) =>
                String(h.ano).includes(q) ||
                h.normaLegal.toLowerCase().includes(q) ||
                h.ementaNorma.toLowerCase().includes(q)
        );
    }, [buscaNorma]);

    return (
        <div className="min-h-screen bg-[#f4fbff] pb-20">
            <PageHeader
                title="Regulamentação da Concessão de Diárias"
                subtitle="Normas vigentes e série histórica legislativa que disciplina a concessão, valores e prestação de contas de diárias em São Tomé/RN."
                breadcrumbs={[
                    { label: "Transparência", href: "/transparencia" },
                    { label: "Diárias e Passagens", href: "/transparencia/diarias" },
                    { label: "Regulamentação de Diárias" },
                ]}
            />

            <div className="site-container -mt-8 relative z-20 space-y-6">
                <DataAtualizacao
                    dataAtualizacao={normaVigente?.dataPublicacaoNorma || null}
                    fonte={normaVigente?.normaLegal || "Legislação Municipal"}
                    variant="banner"
                />

                <div className="bg-white rounded-3xl border border-[#e2e8f0] shadow-sm p-6 md:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                    <div className="space-y-3 max-w-3xl">
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-[#00557d] text-xs font-black uppercase tracking-wider">
                            <FaGavel /> Ato Normativo Vigente • {normaVigente.normaLegal}
                        </div>
                        <h2 className="text-2xl font-black text-slate-900">
                            {docPrincipal?.titulo || `${normaVigente.normaLegal} — Regulamentação Oficial de Diárias`}
                        </h2>
                        <p className="text-sm text-slate-600 leading-relaxed">{normaVigente.ementaNorma}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 shrink-0">
                        {docPrincipalUrl && (
                            <a
                                href={docPrincipalUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-[#01b0ef] hover:bg-[#0098d4] text-white text-xs font-black uppercase tracking-wider transition-all shadow-sm"
                            >
                                <FaFilePdf size={15} /> Baixar Decreto Oficial (PDF)
                            </a>
                        )}
                        <Link
                            href="/transparencia/tabela-diarias"
                            className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-black uppercase tracking-wider transition-all"
                        >
                            <FaTable size={13} /> Ver Tabela de Valores
                        </Link>
                    </div>
                </div>

                {/* Série Histórica Normativa (2021–2026) com Filtro */}
                <div className="bg-white rounded-3xl border border-[#e2e8f0] shadow-sm p-6 md:p-8 space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                            <h3 className="text-lg font-black text-slate-900">
                                Histórico de Atos Normativos (2021–{normaVigente.ano})
                            </h3>
                            <p className="text-xs text-slate-600">
                                Decretos e leis municipais que regulamentaram os valores de diárias por exercício.
                            </p>
                        </div>
                        <div className="relative w-full sm:w-72">
                            <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={12} />
                            <input
                                type="text"
                                value={buscaNorma}
                                onChange={(e) => setBuscaNorma(e.target.value)}
                                placeholder="Filtrar por ano ou norma..."
                                className="w-full bg-slate-50 border border-[#e2e8f0] rounded-xl pl-9 pr-3 py-2 text-xs font-medium outline-none focus:border-[#01b0ef]"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {normasFiltradas.map((h) => (
                            <div
                                key={h.ano}
                                className="p-4 rounded-2xl border border-slate-200 bg-slate-50 flex flex-col justify-between gap-3"
                            >
                                <div>
                                    <div className="flex items-center justify-between gap-2 mb-1">
                                        <span className="text-xs font-black text-[#00557d]">Exercício {h.ano}</span>
                                        <span
                                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                                h.vigente
                                                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                                    : "bg-slate-200 text-slate-700"
                                            }`}
                                        >
                                            {h.vigente ? "Vigente" : "Histórico"}
                                        </span>
                                    </div>
                                    <h4 className="text-sm font-bold text-slate-900">{h.normaLegal}</h4>
                                    <p className="text-xs text-slate-600 mt-1">{h.ementaNorma}</p>
                                </div>
                                <div className="flex items-center justify-between pt-2 border-t border-slate-200 text-xs">
                                    <span className="text-slate-500">Publicado em {h.dataPublicacaoNorma}</span>
                                    <Link href={h.linkNorma} className="font-bold text-[#01b0ef] hover:underline">
                                        Ver Norma →
                                    </Link>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="bg-white rounded-2xl p-6 border border-[#e2e8f0] shadow-sm space-y-3">
                        <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#01b0ef] flex items-center justify-center">
                            <FaCheckCircle size={20} />
                        </div>
                        <h3 className="font-black text-slate-900 text-base">1. Finalidade e Interesse Público</h3>
                        <p className="text-xs text-slate-600 leading-relaxed">
                            As diárias destinam-se exclusivamente a indenizar despesas extraordinárias com alimentação, hospedagem e locomoção urbana em viagens oficiais devidamente motivadas.
                        </p>
                    </div>

                    <div className="bg-white rounded-2xl p-6 border border-[#e2e8f0] shadow-sm space-y-3">
                        <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                            <FaClipboardCheck size={20} />
                        </div>
                        <h3 className="font-black text-slate-900 text-base">2. Prestação de Contas Obrigatória</h3>
                        <p className="text-xs text-slate-600 leading-relaxed">
                            Após o retorno, o beneficiário deve apresentar o Relatório Circunstanciado de Viagem acompanhado dos comprovantes de comparecimento.
                        </p>
                    </div>

                    <div className="bg-white rounded-2xl p-6 border border-[#e2e8f0] shadow-sm space-y-3">
                        <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                            <FaBalanceScale size={20} />
                        </div>
                        <h3 className="font-black text-slate-900 text-base">3. Transparência e Controle (PNTP)</h3>
                        <p className="text-xs text-slate-600 leading-relaxed">
                            Todas as portarias e concessões de diárias são publicadas nominalmente com cargo, destino, período, motivo e valor concedido.
                        </p>
                    </div>
                </div>

                <div className="bg-white rounded-3xl p-6 md:p-8 border border-[#e2e8f0] shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                    <div className="space-y-1">
                        <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                            <FaRoute className="text-[#01b0ef]" /> Consulta de Diárias Concedidas
                        </h3>
                        <p className="text-xs md:text-sm text-slate-600">
                            Acesse a relação completa de diárias pagas por exercício com as respectivas portarias em PDF.
                        </p>
                    </div>
                    <Link
                        href="/transparencia/diarias"
                        className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#01b0ef] hover:bg-[#0098d4] text-white text-xs font-black uppercase tracking-wider transition-all shrink-0"
                    >
                        Consultar Diárias Pagas <FaExternalLinkAlt size={11} />
                    </Link>
                </div>

                <BannerPNTP />
            </div>
        </div>
    );
}
