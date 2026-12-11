"use client";

import React, { useMemo, useState } from "react";
import PageHeader from "@/components/PageHeader";
import BannerPNTP from "@/components/transparencia/BannerPNTP";
import DataAtualizacao from "@/components/transparencia/DataAtualizacao";
import TransparencyFilters from "@/components/transparencia/TransparencyFilters";
import DeclaracaoInexistenciaCard from "@/components/transparencia/DeclaracaoInexistenciaCard";
import { exportToCSV, exportToJSON, exportToPDF, exportToXLSX } from "@/lib/exportUtils";
import { MUNICIPIO } from "@/config/municipio";
import { Star } from "lucide-react";
import {
    FaMusic,
    FaRunning,
    FaTheaterMasks,
    FaBook,
    FaTrophy,
    FaStar,
} from "react-icons/fa";

export interface ProjetoIncentivo {
    id: string;
    ano: number;
    area: "Cultura" | "Esporte";
    projeto: string;
    beneficiario: string;
    cpfCnpj: string | null;
    valorAprovado: number;
    valorRealizado: number;
    baseLegal: string;
    vigencia: string | null;
    atualizadoEm: string;
}

export interface ProgramaFomento {
    id: string;
    icone?: string;
    titulo: string;
    descricao: string;
    cor?: string;
    recursos: number;
    projetos: number;
    status?: string;
}

interface IncentivosClientProps {
    title: string;
    subtitle: string;
    projetos: ProjetoIncentivo[];
    programas: ProgramaFomento[];
    ultimaAtualizacao: string | null;
}

const ICON_MAP: Record<string, any> = {
    musica: FaMusic,
    esporte: FaRunning,
    teatro: FaTheaterMasks,
    livro: FaBook,
    trofeu: FaTrophy,
    estrela: FaStar,
};

function fmt(v: number) {
    return (v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function IncentivosClient({
    title,
    subtitle,
    projetos,
    programas,
    ultimaAtualizacao,
}: IncentivosClientProps) {
    const [busca, setBusca] = useState("");
    const [ano, setAno] = useState("TODOS");
    const [areaFiltro, setAreaFiltro] = useState("TODAS");

    const currentYear = Math.max(2026, new Date().getFullYear());
    const anosDisponiveis = useMemo(() => {
        const set = new Set<string>();
        for (let y = currentYear; y >= 2021; y--) set.add(String(y));
        projetos.forEach((p) => set.add(String(p.ano)));
        return Array.from(set).sort((a, b) => Number(b) - Number(a));
    }, [projetos, currentYear]);

    const filtrados = useMemo(() => {
        const q = busca.trim().toLowerCase();
        return projetos.filter((p) => {
            if (ano !== "TODOS" && String(p.ano) !== ano) return false;
            if (areaFiltro !== "TODAS" && p.area !== areaFiltro) return false;
            if (!q) return true;
            return (
                p.projeto.toLowerCase().includes(q) ||
                p.beneficiario.toLowerCase().includes(q) ||
                (p.cpfCnpj || "").toLowerCase().includes(q) ||
                p.baseLegal.toLowerCase().includes(q) ||
                p.area.toLowerCase().includes(q)
            );
        });
    }, [projetos, busca, ano, areaFiltro]);

    const totalAprovado = useMemo(
        () => filtrados.reduce((acc, p) => acc + p.valorAprovado, 0),
        [filtrados]
    );
    const totalRealizado = useMemo(
        () => filtrados.reduce((acc, p) => acc + p.valorRealizado, 0),
        [filtrados]
    );

    const handleExport = (format: "pdf" | "csv" | "json" | "xlsx") => {
        const payload =
            filtrados.length > 0
                ? filtrados.map((p) => ({
                      "Exercício": p.ano,
                      "Área": p.area,
                      "Projeto Aprovado": p.projeto,
                      "Beneficiário": p.beneficiario,
                      "CPF / CNPJ": p.cpfCnpj || "-",
                      "Base Legal / Edital": p.baseLegal,
                      "Vigência": p.vigencia || String(p.ano),
                      "Valor Aprovado (R$)": p.valorAprovado,
                      "Valor Executado / Pago (R$)": p.valorRealizado,
                  }))
                : [
                      {
                          "Entidade": MUNICIPIO.nomeCompleto,
                          "CNPJ": MUNICIPIO.cnpj,
                          "Critério PNTP": "16.4 — Projetos de Incentivo à Cultura e ao Esporte",
                          "Situação": "Sem projetos incentivados cadastrados para o filtro selecionado",
                          "Última Conferência": ultimaAtualizacao
                              ? new Date(ultimaAtualizacao).toLocaleDateString("pt-BR")
                              : new Date().toLocaleDateString("pt-BR"),
                      },
                  ];

        const filename = `incentivos_culturais_esportivos_saotome_${ano.toLowerCase()}`;
        const exportTitle = `Incentivos Culturais e Esportivos (PNTP 16.4) – ${MUNICIPIO.nome}/${MUNICIPIO.uf}`;
        const meta = {
            titulo: exportTitle,
            fonte: "Secretaria Municipal de Educação, Cultura e Esportes",
            periodo: ano === "TODOS" ? "Série Histórica (2021–Atual)" : `Exercício ${ano}`,
            filtros: `Ano: ${ano} | Área: ${areaFiltro} | Busca: ${busca || "Nenhuma"}`,
        };

        if (format === "csv") exportToCSV(payload, filename, meta);
        else if (format === "json") exportToJSON(payload, filename, meta);
        else if (format === "xlsx") exportToXLSX(payload, filename, meta);
        else exportToPDF(payload, filename, exportTitle, meta);
    };

    const parsedExercicio = ano !== "TODOS" && !Number.isNaN(Number(ano)) ? Number(ano) : undefined;

    return (
        <div className="min-h-screen bg-[#f8fafc]">
            <PageHeader
                title={title}
                subtitle={subtitle}
                variant="premium"
                icon={<Star />}
                breadcrumbs={[
                    { label: "Início", href: "/" },
                    { label: "Transparência", href: "/transparencia" },
                    { label: "Incentivos Culturais e Esportivos" },
                ]}
            />

            <div className="site-container py-12 space-y-8">
                <BannerPNTP
                    criterio="Critério 16.4 — Incentivos à Cultura e ao Esporte"
                    requisito="Divulgação dos projetos de incentivo à cultura e ao esporte aprovados, identificando projeto, beneficiário e valor aprovado."
                    status="REGULAR"
                />

                <DataAtualizacao
                    dataAtualizacao={ultimaAtualizacao}
                    fonte="Secretaria Municipal de Cultura, Esportes e Finanças"
                    variant="inline"
                />

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                    <div className="bg-white rounded-3xl p-6 shadow-sm border border-purple-100 border-l-4 border-l-purple-500">
                        <div className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1">
                            Valor Aprovado (Projetos)
                        </div>
                        <div className="text-2xl font-black text-purple-700">{fmt(totalAprovado)}</div>
                    </div>
                    <div className="bg-white rounded-3xl p-6 shadow-sm border border-emerald-100 border-l-4 border-l-emerald-500">
                        <div className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1">
                            Valor Executado / Realizado
                        </div>
                        <div className="text-2xl font-black text-emerald-700">{fmt(totalRealizado)}</div>
                    </div>
                    <div className="bg-white rounded-3xl p-6 shadow-sm border border-blue-100 border-l-4 border-l-blue-500">
                        <div className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1">
                            Projetos Incentivados
                        </div>
                        <div className="text-2xl font-black text-blue-600">{filtrados.length}</div>
                    </div>
                </div>

                <TransparencyFilters
                    onSearch={setBusca}
                    onYearChange={setAno}
                    onClear={() => {
                        setBusca("");
                        setAno("TODOS");
                        setAreaFiltro("TODAS");
                    }}
                    onExport={handleExport}
                    availableYears={anosDisponiveis}
                    allowAllYears={true}
                    currentYear={ano}
                    searchValue={busca}
                    hideMonthFilter={true}
                    placeholder="Buscar por projeto aprovado, beneficiário, CPF/CNPJ ou lei..."
                >
                    <select
                        value={areaFiltro}
                        onChange={(e) => setAreaFiltro(e.target.value)}
                        aria-label="Filtrar por área (Cultura ou Esporte)"
                        className="h-11 bg-slate-50 border border-slate-200 rounded-xl px-4 text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-purple-500"
                    >
                        <option value="TODAS">Cultura e Esporte</option>
                        <option value="Cultura">Cultura</option>
                        <option value="Esporte">Esporte</option>
                    </select>
                </TransparencyFilters>

                {filtrados.length === 0 ? (
                    <DeclaracaoInexistenciaCard
                        modulo="incentivos_culturais"
                        criterioPntp="16.4"
                        exercicio={parsedExercicio}
                        tituloFallback="Declaração de Inexistência de Projetos de Incentivo Cultural/Esportivo"
                        textoFallback="A Prefeitura Municipal de São Tomé/RN declara que não houve aprovação de projetos de incentivo fiscal à cultura ou ao esporte para os filtros e exercício selecionados até a presente data."
                    />
                ) : (
                    <div className="bg-white rounded-3xl border border-gray-200 shadow-sm overflow-hidden">
                        <div className="p-6 border-b border-gray-100 flex items-center justify-between">
                            <div>
                                <h2 className="text-lg font-black text-gray-900">
                                    Projetos Culturais e Esportivos Aprovados ({filtrados.length})
                                </h2>
                                <p className="text-xs text-gray-500">
                                    Relação oficial contendo projeto aprovado, respectivo beneficiário e valor aprovado.
                                </p>
                            </div>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-gray-50 text-[10px] font-black uppercase text-gray-500 border-b border-gray-200">
                                    <tr>
                                        <th className="px-6 py-4">Exercício</th>
                                        <th className="px-6 py-4">Área</th>
                                        <th className="px-6 py-4">Projeto Aprovado</th>
                                        <th className="px-6 py-4">Beneficiário / CPF-CNPJ</th>
                                        <th className="px-6 py-4">Base Legal / Ato</th>
                                        <th className="px-6 py-4 text-right">Valor Aprovado</th>
                                        <th className="px-6 py-4 text-right">Realizado</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {filtrados.map((p) => (
                                        <tr key={p.id} className="hover:bg-purple-50/30 transition-colors">
                                            <td className="px-6 py-4 font-black text-slate-700">{p.ano}</td>
                                            <td className="px-6 py-4">
                                                <span
                                                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${
                                                        p.area === "Esporte"
                                                            ? "bg-blue-50 text-blue-700"
                                                            : "bg-purple-50 text-purple-700"
                                                    }`}
                                                >
                                                    {p.area === "Esporte" ? <FaRunning size={10} /> : <FaTheaterMasks size={10} />}
                                                    {p.area}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 font-bold text-gray-900">{p.projeto}</td>
                                            <td className="px-6 py-4">
                                                <div className="font-semibold text-gray-800">{p.beneficiario}</div>
                                                {p.cpfCnpj && (
                                                    <div className="font-mono text-[11px] text-gray-500">{p.cpfCnpj}</div>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 text-gray-600">{p.baseLegal}</td>
                                            <td className="px-6 py-4 text-right font-mono font-black text-purple-700 whitespace-nowrap">
                                                {fmt(p.valorAprovado)}
                                            </td>
                                            <td className="px-6 py-4 text-right font-mono font-bold text-emerald-700 whitespace-nowrap">
                                                {fmt(p.valorRealizado)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {programas.length > 0 && (
                    <section className="space-y-6 pt-4">
                        <h2 className="text-xl font-black text-gray-800 uppercase tracking-tight flex items-center gap-3">
                            <span className="w-8 h-1 bg-purple-600 rounded-full" /> Programas Municipais Cadastrados
                        </h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {programas.map((p, idx) => {
                                const IconComponent = ICON_MAP[p.icone || "musica"] || FaMusic;
                                return (
                                    <div
                                        key={p.id || idx}
                                        className="bg-white rounded-3xl border border-gray-200 shadow-sm overflow-hidden p-6 space-y-4"
                                    >
                                        <div className="flex items-start gap-4">
                                            <div className="w-12 h-12 rounded-2xl bg-purple-600 text-white flex items-center justify-center shrink-0">
                                                <IconComponent size={20} />
                                            </div>
                                            <div>
                                                <h3 className="font-black text-gray-900 text-base">{p.titulo}</h3>
                                                <p className="text-xs text-gray-600 mt-1">{p.descricao}</p>
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-2 gap-3 bg-gray-50 rounded-2xl p-4 text-center text-xs">
                                            <div>
                                                <span className="text-gray-500 block font-bold uppercase text-[10px]">Projetos</span>
                                                <strong className="text-lg font-black text-gray-900">{p.projetos || 0}</strong>
                                            </div>
                                            <div>
                                                <span className="text-gray-500 block font-bold uppercase text-[10px]">Recursos</span>
                                                <strong className="text-lg font-black text-purple-700">{fmt(p.recursos || 0)}</strong>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                )}
            </div>
        </div>
    );
}
