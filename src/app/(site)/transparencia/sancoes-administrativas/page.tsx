"use client";

import React, { useEffect, useMemo, useState } from "react";
import PageHeader from "@/components/PageHeader";
import BannerPNTP from "@/components/transparencia/BannerPNTP";
import DataAtualizacao from "@/components/transparencia/DataAtualizacao";
import DeclaracaoInexistenciaCard from "@/components/transparencia/DeclaracaoInexistenciaCard";
import {
    FaGavel,
    FaExternalLinkAlt,
    FaDownload,
    FaShieldAlt,
    FaSearch,
    FaSpinner,
    FaFilePdf,
} from "react-icons/fa";
import { exportToCSV, exportToJSON, exportToPDF, exportToXLSX } from "@/lib/exportUtils";
import { MUNICIPIO } from "@/config/municipio";

interface SancaoItem {
    id: string;
    razaoSocial: string;
    cpfCnpj?: string | null;
    tipoSancao: string;
    numeroProcesso?: string | null;
    numeroContrato?: string | null;
    fundamentoLegal?: string | null;
    orgaoSancionador: string;
    dataInicio: string;
    dataFim?: string | null;
    ano: number;
    status: string;
    documentoUrl?: string | null;
    observacoes?: string | null;
}

export default function SancoesAdministrativasPage() {
    const currentYear = new Date().getFullYear();
    const anosDisponiveis = useMemo(() => {
        const list: string[] = [];
        for (let y = currentYear; y >= 2021; y--) list.push(String(y));
        return list;
    }, [currentYear]);

    const [ano, setAno] = useState("TODOS");
    const [busca, setBusca] = useState("");
    const [statusFiltro, setStatusFiltro] = useState("TODOS");
    const [items, setItems] = useState<SancaoItem[]>([]);
    const [ultimaAtualizacao, setUltimaAtualizacao] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [erroConsulta, setErroConsulta] = useState(false);
    const [declaracaoAtiva, setDeclaracaoAtiva] = useState<any | null>(null);
    const [retryTick, setRetryTick] = useState(0);

    useEffect(() => {
        let ativo = true;
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 12000);

        async function loadSancoes() {
            setLoading(true);
            setErroConsulta(false);
            try {
                const qs = new URLSearchParams();
                if (ano && ano !== "TODOS") qs.set("ano", ano);
                if (busca.trim()) qs.set("q", busca.trim());
                if (statusFiltro && statusFiltro !== "TODOS") qs.set("status", statusFiltro);

                const res = await fetch(`/api/transparencia/sancoes?${qs.toString()}`, {
                    cache: "no-store",
                    signal: controller.signal,
                });
                if (!res.ok) {
                    throw new Error(`HTTP ${res.status}`);
                }
                const data = await res.json();
                if (ativo) {
                    setItems(Array.isArray(data.items) ? data.items : []);
                    setDeclaracaoAtiva(Array.isArray(data.declaracoes) ? data.declaracoes[0] || null : null);
                    setUltimaAtualizacao(
                        data.ultimaAtualizacao
                            ? new Date(data.ultimaAtualizacao).toLocaleDateString("pt-BR")
                            : null
                    );
                }
            } catch {
                if (ativo) {
                    setItems([]);
                    setDeclaracaoAtiva(null);
                    setErroConsulta(true);
                }
            } finally {
                clearTimeout(timeoutId);
                if (ativo) setLoading(false);
            }
        }
        const timer = setTimeout(loadSancoes, 200);
        return () => {
            ativo = false;
            clearTimeout(timer);
            clearTimeout(timeoutId);
            controller.abort();
        };
    }, [ano, busca, statusFiltro, retryTick]);

    const handleExport = (format: "pdf" | "csv" | "json" | "xlsx") => {
        if (erroConsulta) return;
        const payload =
            items.length > 0
                ? items.map((it) => ({
                      Exercicio: it.ano,
                      Sancionado: it.razaoSocial,
                      CPF_CNPJ: it.cpfCnpj || "Não informado",
                      Tipo_Sancao: it.tipoSancao,
                      Processo: it.numeroProcesso || "-",
                      Contrato: it.numeroContrato || "-",
                      Fundamento_Legal: it.fundamentoLegal || "-",
                      Inicio: new Date(it.dataInicio).toLocaleDateString("pt-BR"),
                      Termino: it.dataFim ? new Date(it.dataFim).toLocaleDateString("pt-BR") : "Indeterminado",
                      Situacao: it.status.toUpperCase(),
                  }))
                : declaracaoAtiva
                ? [
                      {
                          Exercicio: declaracaoAtiva.exercicio,
                          Municipio: MUNICIPIO.nomeCompleto,
                          CNPJ: MUNICIPIO.cnpj,
                          Situacao: "INEXISTÊNCIA FORMALMENTE DECLARADA",
                          Orgao_Responsavel: declaracaoAtiva.orgaoResponsavel,
                          Responsavel: declaracaoAtiva.responsavelNome,
                          Declaracao: declaracaoAtiva.textoDeclaracao,
                          Data_Emissao: new Date(declaracaoAtiva.dataEmissao).toLocaleDateString("pt-BR"),
                      },
                  ]
                : [
                      {
                          Exercicio: ano === "TODOS" ? `2021–${currentYear}` : ano,
                          Municipio: MUNICIPIO.nomeCompleto,
                          CNPJ: MUNICIPIO.cnpj,
                          Situacao: "INFORMAÇÃO PENDENTE DE PUBLICAÇÃO",
                          Observacao:
                              "Não existem sanções publicadas nem declaração oficial de inexistência cadastrada para o período.",
                      },
                  ];

        const filename = `sancoes_administrativas_${ano.toLowerCase()}_sao_tome`;
        const title = `Sanções Administrativas a Fornecedores – ${MUNICIPIO.nome}/${MUNICIPIO.uf} (${ano === "TODOS" ? "Série Histórica" : ano})`;
        const meta = {
            titulo: title,
            filtros: `Ano: ${ano} | Status: ${statusFiltro} | Busca: ${busca || "Nenhuma"}`,
        };

        if (format === "csv") exportToCSV(payload, filename, meta);
        else if (format === "json") exportToJSON(payload, filename, meta);
        else if (format === "xlsx") exportToXLSX(payload, filename, meta);
        else exportToPDF(payload, filename, title, meta);
    };

    return (
        <div className="min-h-screen bg-[#f4fbff]">
            <PageHeader
                title="Sanções Administrativas a Fornecedores"
                subtitle="Relação de licitantes e contratados sancionados administrativamente ou declaração oficial de regularidade (Art. 156 Lei nº 14.133/2021 e Critério PNTP 8.7)."
                icon={<FaGavel />}
                breadcrumbs={[
                    { label: "Início", href: "/" },
                    { label: "Transparência", href: "/transparencia" },
                    { label: "Sanções Administrativas" },
                ]}
            />

            <main className="site-container py-8 space-y-8">
                <DataAtualizacao
                    dataAtualizacao={ultimaAtualizacao}
                    fonte="Comissão de Licitação / Controladoria Geral (Critério PNTP 8.7)"
                    variant="banner"
                />

                {/* Filtros e Exportação (PDF, XLSX, CSV, JSON) */}
                <div className="bg-white rounded-2xl p-6 border border-[#e2e8f0] shadow-sm space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                        <div className="md:col-span-5">
                            <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                Pesquisar fornecedor, CNPJ/CPF, processo ou sanção
                            </label>
                            <div className="relative">
                                <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={13} />
                                <input
                                    type="text"
                                    value={busca}
                                    onChange={(e) => setBusca(e.target.value)}
                                    placeholder="Digite nome, CNPJ, contrato ou nº do processo..."
                                    className="w-full bg-slate-50 border border-[#e2e8f0] rounded-xl pl-10 pr-4 py-2.5 text-xs font-medium outline-none focus:border-[#01b0ef]"
                                />
                            </div>
                        </div>

                        <div className="md:col-span-2">
                            <label className="block text-xs font-bold text-slate-700 mb-1.5">Exercício</label>
                            <select
                                aria-label="Filtrar sanções por exercício"
                                value={ano}
                                onChange={(e) => setAno(e.target.value)}
                                className="w-full bg-slate-50 border border-[#e2e8f0] rounded-xl px-3 py-2.5 text-xs font-bold text-slate-900 outline-none"
                            >
                                <option value="TODOS">Todos os Anos</option>
                                {anosDisponiveis.map((y) => (
                                    <option key={y} value={y}>
                                        {y}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="md:col-span-2">
                            <label className="block text-xs font-bold text-slate-700 mb-1.5">Situação</label>
                            <select
                                aria-label="Filtrar sanções por situação"
                                value={statusFiltro}
                                onChange={(e) => setStatusFiltro(e.target.value)}
                                className="w-full bg-slate-50 border border-[#e2e8f0] rounded-xl px-3 py-2.5 text-xs font-bold text-slate-900 outline-none"
                            >
                                <option value="TODOS">Todas</option>
                                <option value="vigente">Vigentes</option>
                                <option value="encerrada">Encerradas</option>
                            </select>
                        </div>

                        <div className="md:col-span-3 flex flex-wrap items-center justify-end gap-1.5">
                            {(["pdf", "xlsx", "csv", "json"] as const).map((fmtOpt) => (
                                <button
                                    key={fmtOpt}
                                    type="button"
                                    onClick={() => handleExport(fmtOpt)}
                                    className="flex items-center gap-1 px-3 py-2 bg-slate-50 border border-[#e2e8f0] text-slate-900 rounded-xl text-xs font-bold hover:border-[#01b0ef] hover:text-[#01b0ef] transition-all cursor-pointer uppercase"
                                >
                                    <FaDownload size={10} /> {fmtOpt}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Tabela de Sanções ou Declaração Oficial */}
                {loading ? (
                    <div className="bg-white rounded-3xl p-12 text-center border border-slate-200">
                        <FaSpinner className="animate-spin text-2xl text-[#01b0ef] mx-auto mb-3" />
                        <p className="text-xs font-bold text-slate-500 uppercase">Consultando registro de sanções...</p>
                    </div>
                ) : items.length > 0 ? (
                    <div className="bg-white rounded-3xl border border-[#e2e8f0] shadow-sm overflow-hidden">
                        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                            <h3 className="text-base font-black text-slate-900">
                                Licitantes / Contratados Sancionados ({items.length})
                            </h3>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 border-b border-slate-200">
                                    <tr>
                                        <th className="p-4 font-extrabold text-slate-700 uppercase">Sancionado / CNPJ</th>
                                        <th className="p-4 font-extrabold text-slate-700 uppercase">Sanção Aplicada</th>
                                        <th className="p-4 font-extrabold text-slate-700 uppercase">Processo / Contrato</th>
                                        <th className="p-4 font-extrabold text-slate-700 uppercase">Vigência</th>
                                        <th className="p-4 font-extrabold text-slate-700 uppercase">Situação</th>
                                        <th className="p-4 font-extrabold text-slate-700 uppercase text-right">Ato</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {items.map((it) => (
                                        <tr key={it.id} className="hover:bg-blue-50/30">
                                            <td className="p-4">
                                                <span className="font-bold text-slate-900 block">{it.razaoSocial}</span>
                                                <span className="font-mono text-slate-500">{it.cpfCnpj || "-"}</span>
                                            </td>
                                            <td className="p-4">
                                                <span className="font-bold text-rose-700 block">{it.tipoSancao}</span>
                                                <span className="text-[11px] text-slate-500">{it.fundamentoLegal || "-"}</span>
                                            </td>
                                            <td className="p-4 text-slate-700">
                                                <span className="block font-semibold">{it.numeroProcesso || "-"}</span>
                                                <span className="text-slate-500">{it.numeroContrato || "-"}</span>
                                            </td>
                                            <td className="p-4 text-slate-700 whitespace-nowrap">
                                                {new Date(it.dataInicio).toLocaleDateString("pt-BR")}
                                                {it.dataFim ? ` a ${new Date(it.dataFim).toLocaleDateString("pt-BR")}` : " (Indeterminado)"}
                                            </td>
                                            <td className="p-4">
                                                <span
                                                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                                                        it.status === "vigente"
                                                            ? "bg-rose-50 text-rose-700 border border-rose-200"
                                                            : "bg-slate-100 text-slate-700 border border-slate-200"
                                                    }`}
                                                >
                                                    {it.status}
                                                </span>
                                            </td>
                                            <td className="p-4 text-right">
                                                {it.documentoUrl ? (
                                                    <a
                                                        href={it.documentoUrl}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="inline-flex items-center gap-1 text-[#01b0ef] font-bold hover:underline"
                                                    >
                                                        <FaFilePdf /> PDF
                                                    </a>
                                                ) : (
                                                    <span className="text-slate-400">-</span>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                ) : (
                    <DeclaracaoInexistenciaCard
                        modulo="sancoes_administrativas"
                        criterioPntp="8.7"
                        exercicio={ano === "TODOS" ? undefined : ano}
                        declaracaoInicial={declaracaoAtiva}
                        erroConsulta={erroConsulta}
                        onRetry={() => setRetryTick((t) => t + 1)}
                        tituloFallback="Sanções Administrativas Aplicadas a Fornecedores"
                    />
                )}

                {/* Consultas Públicas Oficiais */}
                <div className="bg-white rounded-3xl p-8 border border-[#e2e8f0] shadow-sm space-y-6">
                    <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
                        <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#01b0ef] flex items-center justify-center text-lg">
                            <FaShieldAlt />
                        </div>
                        <div>
                            <h4 className="text-base font-black text-slate-900">
                                Consultas Integradas aos Bancos Nacionais de Sanções
                            </h4>
                            <p className="text-xs text-slate-600">
                                Verifique a idoneidade de licitantes e empresas nos cadastros unificados do Governo Federal e Tribunais de Contas
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {[
                            {
                                badge: "CGU • Portal da Transparência",
                                badgeClass: "text-[#01b0ef] bg-blue-50",
                                titulo: "CEIS - Empresas Inidôneas e Suspensas",
                                desc: "Relação nacional de empresas e pessoas físicas impedidas de licitar com a administração pública.",
                                cta: "Consultar CEIS",
                                url: "https://portaldatransparencia.gov.br/sancoes/ceis",
                            },
                            {
                                badge: "Lei Anticorrupção (Lei 12.846)",
                                badgeClass: "text-purple-700 bg-purple-50",
                                titulo: "CNEP - Empresas Punidas",
                                desc: "Sanções aplicadas com fundamento na Lei Anticorrupção em todas as esferas governamentais.",
                                cta: "Consultar CNEP",
                                url: "https://portaldatransparencia.gov.br/sancoes/cnep",
                            },
                            {
                                badge: "TCU Oficial",
                                badgeClass: "text-amber-800 bg-amber-50",
                                titulo: "Licitantes Inidôneos do TCU",
                                desc: "Pessoas e empresas declaradas inidôneas pelo Tribunal de Contas da União para licitar no país.",
                                cta: "Consultar TCU",
                                url: "https://contas.tcu.gov.br/ords/f?p=INABILITADO:INIDONEOS",
                            },
                        ].map((card) => (
                            <a
                                key={card.url}
                                href={card.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="bg-[#f4fbff] hover:bg-blue-50 p-5 rounded-2xl border border-[#e2e8f0] hover:border-[#01b0ef] transition-all flex flex-col justify-between group"
                            >
                                <div>
                                    <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded ${card.badgeClass}`}>
                                        {card.badge}
                                    </span>
                                    <h5 className="text-sm font-bold text-slate-900 mt-2 group-hover:text-[#01b0ef]">{card.titulo}</h5>
                                    <p className="text-xs text-slate-600 mt-1">{card.desc}</p>
                                </div>
                                <div className="mt-4 pt-3 border-t border-slate-200/60 flex items-center justify-between text-xs font-bold text-[#01b0ef]">
                                    <span>{card.cta}</span>
                                    <FaExternalLinkAlt size={10} />
                                </div>
                            </a>
                        ))}
                    </div>
                </div>

                <BannerPNTP />
            </main>
        </div>
    );
}
