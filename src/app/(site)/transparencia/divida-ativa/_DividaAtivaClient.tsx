"use client";

import React, { useEffect, useState, useCallback } from "react";
import BannerPNTP from "@/components/transparencia/BannerPNTP";
import DataAtualizacao from "@/components/transparencia/DataAtualizacao";
import TransparencyFilters from "@/components/transparencia/TransparencyFilters";
import DeclaracaoInexistenciaCard, {
    type DeclaracaoPublica,
} from "@/components/transparencia/DeclaracaoInexistenciaCard";
import { exportToCSV, exportToJSON, exportToPDF, exportToXLSX } from "@/lib/exportUtils";
import { MUNICIPIO } from "@/config/municipio";
import { FaUsers, FaCoins, FaSpinner, FaExternalLinkAlt } from "react-icons/fa";

interface DividaAtivaPublicaItem {
    id: string;
    nomeInscrito: string;
    cpfCnpj: string;
    tipoPessoa: string;
    tributo: string;
    exercicio: number;
    numeroInscricao: string | null;
    valorOriginal: number;
    valorTotal: number;
    situacao: string;
    dataInscricao: string | null;
    dataUltimaConferencia: string | null;
}

interface Props {
    declaracaoInicial: DeclaracaoPublica | null;
    portalContribuinteUrl: string;
}

export default function DividaAtivaClient({
    declaracaoInicial,
    portalContribuinteUrl,
}: Props) {
    const [loading, setLoading] = useState(true);
    const [itens, setItens] = useState<DividaAtivaPublicaItem[]>([]);
    const [anosDisponiveis, setAnosDisponiveis] = useState<string[]>(["2026", "2025", "2024", "2023", "2022", "2021"]);
    const [tributosDisponiveis, setTributosDisponiveis] = useState<string[]>([]);
    const [busca, setBusca] = useState("");
    const [ano, setAno] = useState("TODOS");
    const [tributo, setTributo] = useState("TODOS");
    const [situacao, setSituacao] = useState("TODOS");
    const [ultimaAtualizacao, setUltimaAtualizacao] = useState<string | null>(
        declaracaoInicial?.dataConferencia || declaracaoInicial?.dataEmissao || null
    );
    const [valorTotalGeral, setValorTotalGeral] = useState(0);
    const [erroConsulta, setErroConsulta] = useState(false);

    const fetchData = useCallback(async () => {
        setLoading(true);
        setErroConsulta(false);
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 12000);
        try {
            const qs = new URLSearchParams();
            if (busca.trim()) qs.set("q", busca.trim());
            if (ano && ano !== "TODOS") qs.set("ano", ano);
            if (tributo && tributo !== "TODOS") qs.set("tributo", tributo);
            if (situacao && situacao !== "TODOS") qs.set("situacao", situacao);

            const res = await fetch(`/api/transparencia/divida-ativa?${qs.toString()}`, {
                cache: "no-store",
                signal: controller.signal,
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();

            setItens(Array.isArray(data.itens) ? data.itens : []);
            if (Array.isArray(data.anosDisponiveis) && data.anosDisponiveis.length > 0) {
                setAnosDisponiveis(data.anosDisponiveis.map(String));
            }
            if (Array.isArray(data.tributosDisponiveis)) {
                setTributosDisponiveis(data.tributosDisponiveis);
            }
            setValorTotalGeral(Number(data.resumo?.valorTotalGeral || 0));
            if (data.resumo?.ultimaAtualizacao) {
                setUltimaAtualizacao(data.resumo.ultimaAtualizacao);
            }
        } catch {
            setItens([]);
            setErroConsulta(true);
        } finally {
            clearTimeout(timeoutId);
            setLoading(false);
        }
    }, [busca, ano, tributo, situacao]);

    useEffect(() => {
        const timer = setTimeout(fetchData, 180);
        return () => clearTimeout(timer);
    }, [fetchData]);

    const fmt = (v: number) =>
        new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v || 0);

    const handleExport = (format: "pdf" | "csv" | "json" | "xlsx") => {
        if (erroConsulta) return;
        const payload =
            itens.length > 0
                ? itens.map((it) => ({
                      "Nome do Inscrito": it.nomeInscrito,
                      "CPF / CNPJ": it.cpfCnpj,
                      "Tipo Pessoa": it.tipoPessoa,
                      "Tributo": it.tributo,
                      "Exercício": it.exercicio,
                      "Nº Inscrição / CDA": it.numeroInscricao || "-",
                      "Valor Original": it.valorOriginal,
                      "Valor Total da Dívida": it.valorTotal,
                      "Situação": it.situacao,
                      "Data Inscrição": it.dataInscricao
                          ? new Date(it.dataInscricao).toLocaleDateString("pt-BR")
                          : "-",
                  }))
                : declaracaoInicial
                ? [
                      {
                          "Entidade": MUNICIPIO.nomeCompleto,
                          "CNPJ": MUNICIPIO.cnpj,
                          "Critério PNTP": "3.3 — Lista de Inscritos em Dívida Ativa",
                          "Situação": "INEXISTÊNCIA FORMALMENTE DECLARADA",
                          "Órgão Responsável": declaracaoInicial.orgaoResponsavel,
                          "Responsável": declaracaoInicial.responsavelNome,
                          "Declaração": declaracaoInicial.textoDeclaracao,
                          "Data de Emissão": new Date(declaracaoInicial.dataEmissao).toLocaleDateString("pt-BR"),
                      },
                  ]
                : [
                      {
                          "Entidade": MUNICIPIO.nomeCompleto,
                          "CNPJ": MUNICIPIO.cnpj,
                          "Critério PNTP": "3.3 — Lista de Inscritos em Dívida Ativa",
                          "Situação": "INFORMAÇÃO PENDENTE DE PUBLICAÇÃO",
                          "Observação":
                              "Não existem registros publicados nem declaração oficial de inexistência cadastrada para o período selecionado.",
                      },
                  ];

        const filename = `divida_ativa_inscritos_${ano.toLowerCase()}_saotome`;
        const title = `Lista de Inscritos em Dívida Ativa Municipal – ${MUNICIPIO.nome}/${MUNICIPIO.uf} (Critério PNTP 3.3)`;
        const meta = {
            titulo: title,
            fonte: "Secretaria Municipal de Finanças e Tributação",
            periodo: ano === "TODOS" ? "Série Histórica (2021–Atual)" : `Exercício ${ano}`,
            filtros: `Ano: ${ano} | Tributo: ${tributo} | Situação: ${situacao} | Busca: ${busca || "Nenhuma"}`,
        };

        if (format === "csv") exportToCSV(payload, filename, meta);
        else if (format === "json") exportToJSON(payload, filename, meta);
        else if (format === "xlsx") exportToXLSX(payload, filename, meta);
        else exportToPDF(payload, filename, title, meta);
    };

    const parsedExercicioDeclaracao =
        ano !== "TODOS" && !Number.isNaN(Number(ano)) ? Number(ano) : undefined;

    return (
        <section className="space-y-6">
            <BannerPNTP
                criterio="3.3 — Receita / Dívida Ativa"
                requisito="Divulgação da lista dos inscritos em dívida ativa contendo nome do inscrito e valor total da dívida, com atualização periódica e exportação de relatórios."
                status="REGULAR"
            />

            <DataAtualizacao
                dataAtualizacao={ultimaAtualizacao}
                fonte="Secretaria Municipal de Finanças e Tributação"
                variant="inline"
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex items-center justify-between">
                    <div>
                        <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 block">
                            Inscritos Localizados
                        </span>
                        <span className="text-2xl font-black text-slate-900">{itens.length}</span>
                    </div>
                    <div className="w-11 h-11 rounded-xl bg-sky-50 text-[#01b0ef] flex items-center justify-center">
                        <FaUsers size={18} />
                    </div>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex items-center justify-between">
                    <div>
                        <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 block">
                            Valor Total da Dívida (Filtro)
                        </span>
                        <span className="text-2xl font-black text-[#01b0ef]">{fmt(valorTotalGeral)}</span>
                    </div>
                    <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                        <FaCoins size={18} />
                    </div>
                </div>
            </div>

            <TransparencyFilters
                onSearch={setBusca}
                onYearChange={setAno}
                onClear={() => {
                    setBusca("");
                    setAno("TODOS");
                    setTributo("TODOS");
                    setSituacao("TODOS");
                }}
                onExport={handleExport}
                availableYears={anosDisponiveis}
                allowAllYears={true}
                currentYear={ano}
                searchValue={busca}
                hideMonthFilter={true}
                placeholder="Buscar por nome do inscrito, CPF/CNPJ, tributo ou nº CDA..."
            >
                <select
                    value={tributo}
                    onChange={(e) => setTributo(e.target.value)}
                    aria-label="Filtrar por tributo"
                    className="h-11 bg-slate-50 border border-slate-200 rounded-xl px-4 text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-500"
                >
                    <option value="TODOS">Todos os Tributos</option>
                    {tributosDisponiveis.map((t) => (
                        <option key={t} value={t}>
                            {t}
                        </option>
                    ))}
                </select>
                <select
                    value={situacao}
                    onChange={(e) => setSituacao(e.target.value)}
                    aria-label="Filtrar por situação da dívida"
                    className="h-11 bg-slate-50 border border-slate-200 rounded-xl px-4 text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-500"
                >
                    <option value="TODOS">Todas as Situações</option>
                    <option value="Ativa">Ativa</option>
                    <option value="Parcelada">Parcelada</option>
                    <option value="Protestada">Protestada</option>
                    <option value="Ajuizada">Ajuizada</option>
                    <option value="Quitada">Quitada</option>
                </select>
            </TransparencyFilters>

            {loading ? (
                <div className="bg-white rounded-3xl border border-slate-200 p-16 text-center shadow-sm">
                    <FaSpinner className="animate-spin text-3xl text-[#01b0ef] mx-auto mb-3" />
                    <p className="text-xs font-bold text-slate-500">Consultando base da Dívida Ativa...</p>
                </div>
            ) : itens.length === 0 ? (
                <DeclaracaoInexistenciaCard
                    modulo="divida_ativa"
                    criterioPntp="3.3"
                    exercicio={parsedExercicioDeclaracao}
                    declaracaoInicial={declaracaoInicial}
                    erroConsulta={erroConsulta}
                    onRetry={fetchData}
                    tituloFallback="Inscritos em Dívida Ativa Municipal"
                />
            ) : (
                <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
                    <div className="p-6 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <h2 className="text-lg font-black text-slate-900">
                                Relação Nominal de Inscritos em Dívida Ativa ({itens.length})
                            </h2>
                            <p className="text-xs text-slate-500">
                                Em conformidade com o Critério PNTP 3.3 e proteção de dados pessoais (LGPD).
                            </p>
                        </div>
                        <a
                            href={portalContribuinteUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors"
                        >
                            Emitir DAM / Regularizar <FaExternalLinkAlt size={10} />
                        </a>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-sm">
                            <thead className="bg-slate-50 text-[11px] font-black uppercase text-slate-500 border-b border-slate-200">
                                <tr>
                                    <th className="py-3.5 px-5">Nome do Inscrito</th>
                                    <th className="py-3.5 px-5">CPF / CNPJ</th>
                                    <th className="py-3.5 px-5">Tributo</th>
                                    <th className="py-3.5 px-5 text-center">Exercício</th>
                                    <th className="py-3.5 px-5">Nº Inscrição</th>
                                    <th className="py-3.5 px-5">Situação</th>
                                    <th className="py-3.5 px-5 text-right">Valor Total da Dívida</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-xs">
                                {itens.map((item) => (
                                    <tr key={item.id} className="hover:bg-sky-50/40 transition-colors">
                                        <td className="py-3.5 px-5 font-bold text-slate-900">
                                            {item.nomeInscrito}
                                        </td>
                                        <td className="py-3.5 px-5 font-mono text-slate-600 whitespace-nowrap">
                                            {item.cpfCnpj}
                                        </td>
                                        <td className="py-3.5 px-5 font-semibold text-slate-700">
                                            {item.tributo}
                                        </td>
                                        <td className="py-3.5 px-5 text-center font-bold text-slate-700">
                                            {item.exercicio}
                                        </td>
                                        <td className="py-3.5 px-5 font-mono text-slate-500">
                                            {item.numeroInscricao || "—"}
                                        </td>
                                        <td className="py-3.5 px-5">
                                            <span className="px-2.5 py-1 rounded-full bg-sky-50 text-sky-700 font-bold">
                                                {item.situacao}
                                            </span>
                                        </td>
                                        <td className="py-3.5 px-5 text-right font-mono font-black text-slate-900 whitespace-nowrap">
                                            {fmt(item.valorTotal)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </section>
    );
}
