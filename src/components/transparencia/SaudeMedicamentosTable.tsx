"use client";

import { useState, useMemo } from "react";
import { FaSearch, FaCheckCircle, FaExclamationTriangle } from "react-icons/fa";
import { COMPONENTES_SUS } from "@/lib/assistencia-farmaceutica";
import DataAtualizacao from "@/components/transparencia/DataAtualizacao";
import ExportButtons from "@/components/transparencia/ExportButtons";
import { MUNICIPIO } from "@/config/municipio";

export type SaudeMedicamentoItem = {
    id: string;
    nome: string;
    principioAtivo?: string | null;
    apresentacao?: string | null;
    categoria: string;
    tipoComponente?: string | null;
    unidadeSaude?: string | null;
    unidadeMedida?: string | null;
    quantidadeEstoque?: number | null;
    estoqueMinimo?: number | null;
    loteValidade?: string | null;
    dataReferenciaEstoque?: string | null;
    atualizadoEm?: string | null;
    status: string;
    observacao?: string | null;
};

export default function SaudeMedicamentosTable({ medicamentos }: { medicamentos: SaudeMedicamentoItem[] }) {
    const [busca, setBusca] = useState("");
    const [componente, setComponente] = useState("todos");
    const [statusFiltro, setStatusFiltro] = useState("todos");
    const [unidadeFiltro, setUnidadeFiltro] = useState("todos");

    const unidadesDisponiveis = useMemo(
        () =>
            Array.from(
                new Set(medicamentos.map((m) => m.unidadeSaude || "Farmácia Básica Central"))
            ).sort((a, b) => a.localeCompare(b, "pt-BR")),
        [medicamentos]
    );

    const ultimaAtualizacao = useMemo(() => {
        const maxMs = medicamentos.reduce((max, m) => {
            const raw = m.dataReferenciaEstoque || m.atualizadoEm;
            const ms = raw ? new Date(raw).getTime() : 0;
            return ms > max ? ms : max;
        }, 0);
        return maxMs > 0 ? new Date(maxMs).toISOString() : null;
    }, [medicamentos]);

    const filtrados = useMemo(() => {
        const term = busca.toLowerCase().trim();
        return medicamentos.filter((item) => {
            const compItem = item.tipoComponente || "Básico (CBAF)";
            const unidadeItem = item.unidadeSaude || "Farmácia Básica Central";
            const matchComp = componente === "todos" || compItem === componente;
            const matchUnidade = unidadeFiltro === "todos" || unidadeItem === unidadeFiltro;

            const qtd = item.quantidadeEstoque ?? 0;
            const min = item.estoqueMinimo ?? 10;
            const isBaixo = item.status === "disponivel" && qtd > 0 && qtd <= min;
            const matchStatus =
                statusFiltro === "todos"
                    ? true
                    : statusFiltro === "baixo"
                      ? isBaixo
                      : item.status === statusFiltro;

            const matchBusca =
                !term ||
                item.nome.toLowerCase().includes(term) ||
                (item.principioAtivo && item.principioAtivo.toLowerCase().includes(term)) ||
                item.categoria.toLowerCase().includes(term) ||
                (item.unidadeSaude && item.unidadeSaude.toLowerCase().includes(term)) ||
                (item.observacao && item.observacao.toLowerCase().includes(term));
            return matchComp && matchUnidade && matchStatus && matchBusca;
        });
    }, [medicamentos, busca, componente, unidadeFiltro, statusFiltro]);

    const exportPayload = useMemo(
        () =>
            filtrados.map((item) => ({
                "Medicamento": item.nome,
                "Princípio Ativo": item.principioAtivo || "-",
                "Apresentação": item.apresentacao || "-",
                "Componente": item.tipoComponente || "Básico (CBAF)",
                "Categoria": item.categoria,
                "Farmácia / Unidade": item.unidadeSaude || "Farmácia Básica Central",
                "Estoque Atual": item.quantidadeEstoque ?? 0,
                "Unidade": item.unidadeMedida || "Unidade",
                "Disponibilidade": item.status === "disponivel" ? "Disponível" : "Em Falta",
                "Ref. Estoque": item.dataReferenciaEstoque
                    ? new Date(item.dataReferenciaEstoque).toLocaleDateString("pt-BR")
                    : "-",
            })),
        [filtrados]
    );

    return (
        <div className="bg-white rounded-[3rem] overflow-hidden shadow-xl shadow-gray-200/40 border border-white">
            <div className="p-8 md:p-10 border-b border-gray-100 space-y-6">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div>
                        <h3 className="text-xl font-black text-gray-800 uppercase tracking-tighter">
                            Lista de Medicamentos e Estoques (REMUME & Alto Custo)
                        </h3>
                        <p className="text-gray-400 text-xs font-bold mt-1 uppercase tracking-widest">
                            Total de {filtrados.length} itens encontrados
                        </p>
                    </div>
                    <ExportButtons
                        data={exportPayload}
                        filename="saude_medicamentos_estoques_saotome"
                        title={`Medicamentos e Estoques Públicos (PNTP 18.4/18.5) – ${MUNICIPIO.nome}/${MUNICIPIO.uf}`}
                    />
                </div>

                <DataAtualizacao
                    dataAtualizacao={ultimaAtualizacao}
                    fonte={`CAF / Farmácia Básica · Atualização PNTP a cada ${MUNICIPIO.periodicidadesPntpDias.estoqueMedicamentos} dias`}
                    variant="inline"
                />

                <div className="flex flex-wrap items-center gap-3 pt-2">
                    <div className="relative group flex-1 min-w-[240px]">
                        <FaSearch className="absolute left-5 top-1/2 -translate-y-1/2 text-gray-400" size={12} />
                        <input
                            type="text"
                            value={busca}
                            onChange={(e) => setBusca(e.target.value)}
                            placeholder="Buscar medicamento, princípio ativo..."
                            className="pl-11 pr-6 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-bold w-full focus:ring-2 focus:ring-blue-500/20 focus:bg-white transition-all outline-none"
                        />
                    </div>
                    <select
                        value={statusFiltro}
                        onChange={(e) => setStatusFiltro(e.target.value)}
                        aria-label="Filtrar por situação de estoque"
                        className="py-3 px-4 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-bold text-gray-700 outline-none"
                    >
                        <option value="todos">Todas as Situações</option>
                        <option value="disponivel">Disponíveis</option>
                        <option value="baixo">Baixo Estoque</option>
                        <option value="indisponivel">Em Falta</option>
                    </select>
                    <select
                        value={unidadeFiltro}
                        onChange={(e) => setUnidadeFiltro(e.target.value)}
                        aria-label="Filtrar por unidade ou farmácia"
                        className="py-3 px-4 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-bold text-gray-700 outline-none"
                    >
                        <option value="todos">Todas as Farmácias / Unidades</option>
                        {unidadesDisponiveis.map((u) => (
                            <option key={u} value={u}>{u}</option>
                        ))}
                    </select>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                        type="button"
                        onClick={() => setComponente("todos")}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                            componente === "todos"
                                ? "bg-[#01b0ef] text-white"
                                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                        }`}
                    >
                        Todos os Componentes
                    </button>
                    {COMPONENTES_SUS.map((comp) => (
                        <button
                            key={comp}
                            type="button"
                            onClick={() => setComponente(comp)}
                            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                                componente === comp
                                    ? comp === "Especializado (CEAF)"
                                        ? "bg-indigo-700 text-white"
                                        : "bg-[#01b0ef] text-white"
                                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                            }`}
                        >
                            {comp === "Especializado (CEAF)" ? "Alto Custo (CEAF)" : comp}
                        </button>
                    ))}
                </div>
            </div>

            <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="bg-gray-50 border-b border-gray-100">
                            <th className="px-6 py-5 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">
                                Medicamento / Princípio Ativo
                            </th>
                            <th className="px-6 py-5 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">
                                Categoria / Componente
                            </th>
                            <th className="px-6 py-5 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">
                                Estoque & Atualização
                            </th>
                            <th className="px-6 py-5 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">
                                Disponibilidade
                            </th>
                            <th className="px-6 py-5 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] text-right">
                                Observações / Local
                            </th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                        {filtrados.length === 0 ? (
                            <tr>
                                <td colSpan={5} className="px-6 py-14 text-center text-sm font-bold text-gray-400">
                                    Nenhum medicamento encontrado para o filtro informado.
                                </td>
                            </tr>
                        ) : (
                            filtrados.map((item) => {
                                const comp = item.tipoComponente || "Básico (CBAF)";
                                const isCeaf = comp === "Especializado (CEAF)";
                                const refDate = item.dataReferenciaEstoque || item.atualizadoEm;
                                return (
                                    <tr key={item.id} className="hover:bg-blue-50/30 transition-colors group">
                                        <td className="px-6 py-5">
                                            <div className="flex items-start gap-4">
                                                <div className="w-10 h-10 bg-blue-50 text-blue-500 rounded-xl flex items-center justify-center font-bold text-lg shrink-0">
                                                    💊
                                                </div>
                                                <div>
                                                    <div className="text-sm font-black text-gray-800 uppercase tracking-tighter">
                                                        {item.nome}
                                                    </div>
                                                    {(item.principioAtivo || item.apresentacao) && (
                                                        <div className="text-[11px] font-semibold text-gray-500 mt-0.5">
                                                            {[item.principioAtivo, item.apresentacao]
                                                                .filter(Boolean)
                                                                .join(" • ")}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-5 space-y-1.5">
                                            <div className="inline-block text-[10px] font-black text-gray-600 uppercase tracking-widest bg-gray-100 px-3 py-1 rounded-full">
                                                {item.categoria}
                                            </div>
                                            <div>
                                                <span
                                                    className={`inline-block text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                                                        isCeaf
                                                            ? "bg-indigo-100 text-indigo-800"
                                                            : "bg-blue-50 text-[#01b0ef]"
                                                    }`}
                                                >
                                                    {isCeaf ? "Alto Custo (CEAF)" : comp}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-5 whitespace-nowrap">
                                            <div className="text-xs font-black text-slate-900">
                                                {item.quantidadeEstoque ?? 0} {item.unidadeMedida || "un."}
                                            </div>
                                            {refDate && (
                                                <div className="text-[11px] text-slate-500">
                                                    Ref.: {new Date(refDate).toLocaleDateString("pt-BR")}
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-6 py-5">
                                            {item.status === "disponivel" ? (
                                                <div className="flex items-center gap-2 text-emerald-600 font-black text-[10px] uppercase tracking-widest">
                                                    <FaCheckCircle />{" "}
                                                    {isCeaf ? "Disponível (via LME)" : "Disponível"}
                                                </div>
                                            ) : (
                                                <div className="flex items-center gap-2 text-orange-500 font-black text-[10px] uppercase tracking-widest">
                                                    <FaExclamationTriangle /> Em Falta
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-6 py-5 text-right max-w-xs">
                                            {item.unidadeSaude && (
                                                <div className="text-[10px] font-black text-gray-700 uppercase">
                                                    {item.unidadeSaude}
                                                </div>
                                            )}
                                            <p className="text-xs font-medium text-gray-500 tracking-tight italic mt-0.5">
                                                {item.observacao || "Sem observações"}
                                            </p>
                                        </td>
                                    </tr>
                                );
                            })
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
