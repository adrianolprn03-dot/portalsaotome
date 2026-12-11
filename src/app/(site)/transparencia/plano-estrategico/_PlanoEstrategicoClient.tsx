"use client";

import React, { useEffect, useMemo, useState } from "react";
import PageHeader from "@/components/PageHeader";
import BannerPNTP from "@/components/transparencia/BannerPNTP";
import DataAtualizacao from "@/components/transparencia/DataAtualizacao";
import TransparencyFilters from "@/components/transparencia/TransparencyFilters";
import DeclaracaoInexistenciaCard from "@/components/transparencia/DeclaracaoInexistenciaCard";
import { exportToCSV, exportToJSON, exportToPDF, exportToXLSX } from "@/lib/exportUtils";
import { isValidPublicUrl } from "@/lib/portal-links";
import { MUNICIPIO } from "@/config/municipio";
import { FaCompass, FaFilePdf, FaExternalLinkAlt, FaSpinner, FaCalendarAlt } from "react-icons/fa";

interface PlanoEstrategicoDoc {
    id: string;
    titulo: string;
    descricao: string | null;
    ano: number;
    periodo: string | null;
    orgaoResponsavel: string;
    arquivoUrl: string | null;
    dataPublicacao: string;
    origem: string;
}

function normalizeUrl(raw?: string | null): string | null {
    if (!raw) return null;
    const t = raw.trim();
    if (!t || t === "#") return null;
    const norm = t.startsWith("http://") || t.startsWith("https://") || t.startsWith("/") ? t : `/${t}`;
    return isValidPublicUrl(norm) ? norm : null;
}

export default function PlanoEstrategicoClient() {
    const [loading, setLoading] = useState(true);
    const [docs, setDocs] = useState<PlanoEstrategicoDoc[]>([]);
    const [busca, setBusca] = useState("");
    const [ano, setAno] = useState("TODOS");

    useEffect(() => {
        let active = true;
        async function loadAll() {
            setLoading(true);
            try {
                const [docsRes, rfRes] = await Promise.all([
                    fetch("/api/documentos?tipo=plano-estrategico", { cache: "no-store" }),
                    fetch("/api/transparencia/relatorios-fiscais?tipo=PLANO_ESTRATEGICO", { cache: "no-store" }),
                ]);

                const combined: PlanoEstrategicoDoc[] = [];
                const seen = new Set<string>();

                if (docsRes.ok) {
                    const docsJson = await docsRes.json();
                    const list = Array.isArray(docsJson) ? docsJson : [];
                    for (const d of list) {
                        if (d.ativo === false) continue;
                        const url = normalizeUrl(d.arquivo || d.documentUrl);
                        const dedupKey = (url || d.titulo || d.id).toLowerCase();
                        if (seen.has(dedupKey)) continue;
                        seen.add(dedupKey);
                        combined.push({
                            id: `doc-${d.id}`,
                            titulo: d.titulo || "Plano Estratégico Institucional",
                            descricao: d.descricao || null,
                            ano: d.ano || new Date(d.criadoEm || Date.now()).getFullYear(),
                            periodo: d.competencia || null,
                            orgaoResponsavel: d.orgaoResponsavel || "Secretaria Municipal de Planejamento e Administração",
                            arquivoUrl: url,
                            dataPublicacao: d.atualizadoEm || d.criadoEm || new Date().toISOString(),
                            origem: "Acervo Documental",
                        });
                    }
                }

                if (rfRes.ok) {
                    const rfJson = await rfRes.json();
                    const list = Array.isArray(rfJson) ? rfJson : [];
                    for (const r of list) {
                        const url = normalizeUrl(r.arquivo || r.arquivoUrl || r.documentUrl);
                        const dedupKey = (url || r.titulo || r.id).toLowerCase();
                        if (seen.has(dedupKey)) continue;
                        seen.add(dedupKey);
                        combined.push({
                            id: `rf-${r.id}`,
                            titulo: r.titulo || `Plano Estratégico (${r.ano})`,
                            descricao: r.descricao || null,
                            ano: r.ano || new Date().getFullYear(),
                            periodo: r.periodo || null,
                            orgaoResponsavel: "Secretaria Municipal de Planejamento e Finanças",
                            arquivoUrl: url,
                            dataPublicacao: r.dataPublicacao || r.criadoEm || new Date().toISOString(),
                            origem: "Painel Fiscal / Planejamento",
                        });
                    }
                }

                combined.sort(
                    (a, b) =>
                        b.ano - a.ano ||
                        new Date(b.dataPublicacao).getTime() - new Date(a.dataPublicacao).getTime()
                );

                if (active) setDocs(combined);
            } catch (error) {
                console.error("Erro ao carregar Planos Estratégicos:", error);
                if (active) setDocs([]);
            } finally {
                if (active) setLoading(false);
            }
        }
        loadAll();
        return () => {
            active = false;
        };
    }, []);

    const currentYear = Math.max(2026, new Date().getFullYear());
    const anosDisponiveis = useMemo(() => {
        const set = new Set<string>();
        for (let y = currentYear; y >= 2021; y--) set.add(String(y));
        docs.forEach((d) => set.add(String(d.ano)));
        return Array.from(set).sort((a, b) => Number(b) - Number(a));
    }, [docs, currentYear]);

    const filtrados = useMemo(() => {
        const q = busca.trim().toLowerCase();
        return docs.filter((d) => {
            if (ano !== "TODOS" && String(d.ano) !== ano) return false;
            if (!q) return true;
            return (
                d.titulo.toLowerCase().includes(q) ||
                (d.descricao || "").toLowerCase().includes(q) ||
                (d.periodo || "").toLowerCase().includes(q) ||
                d.orgaoResponsavel.toLowerCase().includes(q)
            );
        });
    }, [docs, busca, ano]);

    const ultimaAtualizacao = useMemo(() => {
        if (docs.length === 0) return null;
        const maxMs = docs.reduce((max, d) => {
            const ms = new Date(d.dataPublicacao).getTime();
            return ms > max ? ms : max;
        }, 0);
        return maxMs > 0 ? new Date(maxMs).toISOString() : null;
    }, [docs]);

    const handleExport = (format: "pdf" | "csv" | "json" | "xlsx") => {
        const payload =
            filtrados.length > 0
                ? filtrados.map((d) => ({
                      "Exercício": d.ano,
                      "Título": d.titulo,
                      "Período / Vigência": d.periodo || String(d.ano),
                      "Órgão Responsável": d.orgaoResponsavel,
                      "Origem": d.origem,
                      "Publicação": new Date(d.dataPublicacao).toLocaleDateString("pt-BR"),
                      "Link": d.arquivoUrl || "Sem anexo",
                  }))
                : [
                      {
                          "Entidade": MUNICIPIO.nomeCompleto,
                          "CNPJ": MUNICIPIO.cnpj,
                          "Critério PNTP": "11.7 — Plano Estratégico Institucional",
                          "Situação": "Sem plano estratégico autônomo adicional para o filtro selecionado",
                      },
                  ];

        const filename = `plano_estrategico_institucional_${ano.toLowerCase()}_saotome`;
        const title = `Plano Estratégico Institucional – ${MUNICIPIO.nome}/${MUNICIPIO.uf} (PNTP 11.7)`;
        const meta = {
            titulo: title,
            fonte: "Secretaria Municipal de Planejamento e Administração",
            periodo: ano === "TODOS" ? "Série Histórica" : `Exercício ${ano}`,
            filtros: `Ano: ${ano} | Busca: ${busca || "Nenhuma"}`,
        };

        if (format === "csv") exportToCSV(payload, filename, meta);
        else if (format === "json") exportToJSON(payload, filename, meta);
        else if (format === "xlsx") exportToXLSX(payload, filename, meta);
        else exportToPDF(payload, filename, title, meta);
    };

    const parsedExercicio = ano !== "TODOS" && !Number.isNaN(Number(ano)) ? Number(ano) : undefined;

    return (
        <div className="min-h-screen bg-[#F8FAFC]">
            <PageHeader
                title="Plano Estratégico Institucional"
                subtitle="Diretrizes, objetivos estratégicos, metas de longo prazo e acompanhamento institucional da gestão municipal (Critério PNTP 11.7)."
                icon={<FaCompass className="w-8 h-8 text-[#01b0ef]" />}
                breadcrumbs={[
                    { label: "Início", href: "/" },
                    { label: "Transparência", href: "/transparencia" },
                    { label: "Plano Estratégico" },
                ]}
            />

            <main className="site-container py-10 space-y-8">
                <BannerPNTP
                    criterio="Critério 11.7 — Planejamento Estratégico Institucional"
                    requisito="Divulga o plano estratégico institucional com diretrizes, objetivos, indicadores e metas da administração municipal?"
                    status="REGULAR"
                />

                <DataAtualizacao
                    dataAtualizacao={ultimaAtualizacao}
                    fonte="Secretaria Municipal de Planejamento e Administração"
                    variant="inline"
                />

                <TransparencyFilters
                    onSearch={setBusca}
                    onYearChange={setAno}
                    onClear={() => {
                        setBusca("");
                        setAno("TODOS");
                    }}
                    onExport={handleExport}
                    availableYears={anosDisponiveis}
                    allowAllYears={true}
                    currentYear={ano}
                    searchValue={busca}
                    hideMonthFilter={true}
                    placeholder="Buscar por título, diretrizes, metas ou vigência..."
                />

                {loading ? (
                    <div className="bg-white rounded-3xl border border-slate-200 p-16 text-center shadow-sm">
                        <FaSpinner className="animate-spin text-3xl text-[#01b0ef] mx-auto mb-3" />
                        <p className="text-xs font-bold text-slate-500">
                            Carregando instrumentos de planejamento estratégico...
                        </p>
                    </div>
                ) : filtrados.length === 0 ? (
                    <DeclaracaoInexistenciaCard
                        modulo="plano_estrategico"
                        criterioPntp="11.7"
                        exercicio={parsedExercicio}
                        tituloFallback="Declaração Oficial sobre Plano Estratégico Institucional"
                        textoFallback="A Prefeitura Municipal de São Tomé/RN declara que as diretrizes, objetivos e metas estratégicas da gestão municipal encontram-se consolidadas nos instrumentos legais de planejamento orçamentário (PPA, LDO e LOA), não existindo documento autônomo adicional publicado para o exercício selecionado."
                    />
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {filtrados.map((doc) => (
                            <article
                                key={doc.id}
                                className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm hover:border-[#01b0ef] transition-all flex flex-col justify-between gap-5"
                            >
                                <div className="space-y-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <span className="px-3 py-1 rounded-full bg-blue-50 text-[#01b0ef] border border-blue-200 text-xs font-black">
                                            Exercício {doc.ano}
                                        </span>
                                        <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5">
                                            <FaCalendarAlt className="text-slate-400" />
                                            {new Date(doc.dataPublicacao).toLocaleDateString("pt-BR")}
                                        </span>
                                    </div>
                                    <h2 className="text-lg font-black text-slate-900">{doc.titulo}</h2>
                                    {doc.descricao && (
                                        <p className="text-xs text-slate-600 leading-relaxed">{doc.descricao}</p>
                                    )}
                                    <div className="text-[11px] text-slate-500 font-semibold space-y-0.5">
                                        <div>
                                            <strong>Órgão:</strong> {doc.orgaoResponsavel}
                                        </div>
                                        {doc.periodo && (
                                            <div>
                                                <strong>Vigência / Período:</strong> {doc.periodo}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                        {doc.origem}
                                    </span>
                                    {doc.arquivoUrl ? (
                                        <a
                                            href={doc.arquivoUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#01b0ef] hover:bg-[#0098d4] text-white text-xs font-bold transition-colors"
                                        >
                                            <FaFilePdf /> Visualizar Documento <FaExternalLinkAlt size={10} />
                                        </a>
                                    ) : (
                                        <span className="text-xs text-slate-400 italic">Sem arquivo anexo</span>
                                    )}
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </main>
        </div>
    );
}
