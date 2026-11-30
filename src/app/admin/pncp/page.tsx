"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import {
    FaCheckCircle,
    FaExclamationTriangle,
    FaPlay,
    FaRedo,
    FaSave,
    FaShieldAlt,
    FaSpinner,
    FaSync,
} from "react-icons/fa";

export default function AdminPncpPage() {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [busyAction, setBusyAction] = useState<string | null>(null);
    const [dataInicial, setDataInicial] = useState("2023-01-01");
    const [sobreposicaoDias, setSobreposicaoDias] = useState("3");
    const [horarioAgendamento, setHorarioAgendamento] = useState("02:00");
    const [reprocInicio, setReprocInicio] = useState("");
    const [reprocFim, setReprocFim] = useState("");
    const [novoCnpj, setNovoCnpj] = useState("");

    const carregar = useCallback(async () => {
        setLoading(true);
        try {
            const res = await fetch("/api/admin/pncp", { cache: "no-store" });
            if (!res.ok) throw new Error("Falha ao carregar painel PNCP");
            const json = await res.json();
            setData(json);
            if (json.config) {
                setDataInicial(json.config.dataInicial || "2023-01-01");
                setSobreposicaoDias(String(json.config.sobreposicaoDias || 3));
                setHorarioAgendamento(json.config.horarioAgendamento || "02:00");
            }
        } catch {
            toast.error("Erro ao carregar dados da integração PNCP.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        carregar();
    }, [carregar]);

    const executarAcao = async (action: string, payload: Record<string, any> = {}) => {
        setBusyAction(action);
        try {
            const res = await fetch("/api/admin/pncp", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action, ...payload }),
            });
            const json = await res.json();
            if (!res.ok) {
                toast.error(json.erro || "Falha ao executar ação");
            } else {
                toast.success(
                    json.consultados !== undefined
                        ? `Concluído: ${json.consultados} consultados, ${json.incluidos} incluídos, ${json.atualizados} atualizados.`
                        : "Operação concluída com sucesso!"
                );
                await carregar();
            }
        } catch {
            toast.error("Erro de comunicação com o servidor.");
        } finally {
            setBusyAction(null);
        }
    };

    if (loading) {
        return (
            <div className="py-20 text-center">
                <FaSpinner className="animate-spin inline-block text-3xl text-[#01b0ef]" />
            </div>
        );
    }

    return (
        <div className="space-y-6 pb-12">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
                        <FaShieldAlt className="text-[#01b0ef]" /> Integração Oficial PNCP
                    </h1>
                    <p className="text-sm text-slate-600">
                        Sincronização automática (diária às {data?.config?.horarioAgendamento || "02:00"} {data?.config?.fusoHorario || "America/Sao_Paulo"}), carga histórica resumível e conferência de dados.
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <button
                        type="button"
                        disabled={Boolean(busyAction)}
                        onClick={() => executarAcao("sincronizar", { escopo: "todos" })}
                        className="px-4 py-2.5 rounded-xl bg-[#01b0ef] hover:bg-[#0098d4] text-white text-xs font-bold flex items-center gap-2 disabled:opacity-50"
                    >
                        {busyAction === "sincronizar" ? <FaSpinner className="animate-spin" /> : <FaPlay />}
                        Sincronizar Agora
                    </button>
                    <button
                        type="button"
                        disabled={Boolean(busyAction)}
                        onClick={() => executarAcao("retomar_falhas", { escopo: "todos" })}
                        className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold flex items-center gap-2 disabled:opacity-50"
                    >
                        <FaRedo /> Retomar Falhas
                    </button>
                    <button
                        type="button"
                        disabled={Boolean(busyAction)}
                        onClick={() => executarAcao("verificar_documentos")}
                        className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-2 disabled:opacity-50"
                    >
                        <FaSync /> Verificar Links
                    </button>
                </div>
            </div>

            {/* Resumo de Execuções & Totais */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-slate-200 p-5">
                    <div className="text-[11px] font-bold uppercase text-slate-400">Última Execução</div>
                    <div className="text-sm font-black text-slate-900 mt-1">
                        {data?.ultimaExecucao ? `${data.ultimaExecucao.status.toUpperCase()} (${data.ultimaExecucao.origemDisparo})` : "Nenhuma execução"}
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                        {data?.ultimaExecucao?.iniciadoEm ? new Date(data.ultimaExecucao.iniciadoEm).toLocaleString("pt-BR") : "—"}
                    </div>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-5">
                    <div className="text-[11px] font-bold uppercase text-slate-400">Última Concluída c/ Sucesso</div>
                    <div className="text-sm font-black text-emerald-700 mt-1">
                        {data?.ultimaExecucaoSucesso?.finalizadoEm ? new Date(data.ultimaExecucaoSucesso.finalizadoEm).toLocaleString("pt-BR") : "Pendente"}
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                        Agendamento n8n: {data?.config?.horarioAgendamento || "02:00"} (America/Sao_Paulo)
                    </div>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-5">
                    <div className="text-[11px] font-bold uppercase text-slate-400">Registros PNCP na Base</div>
                    <div className="text-xs font-bold text-slate-800 mt-1 space-y-0.5">
                        <div>Licitações: {data?.totais?.licitacoesPncp || 0} · Atas SRP: {data?.totais?.atasPncp || 0}</div>
                        <div>Contratos: {data?.totais?.contratosPncp || 0} · PCAs: {data?.totais?.pcasPncp || 0}</div>
                    </div>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-5">
                    <div className="text-[11px] font-bold uppercase text-slate-400">Contadores da Última Execução</div>
                    <div className="text-xs font-bold text-slate-800 mt-1">
                        Consultados: {data?.ultimaExecucao?.consultados || 0} · Incluídos: {data?.ultimaExecucao?.incluidos || 0}
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5">
                        Atualizados: {data?.ultimaExecucao?.atualizados || 0} · Erros: {data?.ultimaExecucao?.erros || 0}
                    </div>
                </div>
            </div>

            {/* Órgãos e Unidades + Configurações */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
                    <h2 className="text-sm font-black uppercase text-slate-800">Órgãos e Unidades Compradoras Autorizados</h2>
                    <div className="space-y-3">
                        {(data?.orgaos || []).map((org: any) => {
                            let unidades: any[] = [];
                            try { unidades = JSON.parse(org.unidadesJson || "[]"); } catch {}
                            return (
                                <div key={org.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-2">
                                    <div className="font-black text-slate-900">{org.razaoSocial} · CNPJ {org.cnpj}</div>
                                    <div className="text-slate-600">IBGE: {org.codigoIbge} · UF: {org.uf}</div>
                                    <div className="flex flex-wrap gap-1.5 pt-1">
                                        {unidades.map((u: any) => (
                                            <span key={u.codigoUnidade} className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[11px]">
                                                {u.codigoUnidade} — {u.nomeUnidade}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                    <div className="flex gap-2 pt-2">
                        <input
                            type="text"
                            placeholder="Validar novo CNPJ no PNCP (somente se fundo confirmado)"
                            value={novoCnpj}
                            onChange={(e) => setNovoCnpj(e.target.value)}
                            className="flex-1 px-3 py-2 border border-slate-200 rounded-xl text-xs"
                        />
                        <button
                            type="button"
                            disabled={Boolean(busyAction) || !novoCnpj.trim()}
                            onClick={() => executarAcao("validar_orgao", { cnpj: novoCnpj })}
                            className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold disabled:opacity-50"
                        >
                            Validar CNPJ
                        </button>
                    </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
                    <h2 className="text-sm font-black uppercase text-slate-800">Configuração & Reprocessamento de Período</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                        <div>
                            <label className="font-bold text-slate-600 block mb-1">Carga Inicial</label>
                            <input type="date" value={dataInicial} onChange={(e) => setDataInicial(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
                        </div>
                        <div>
                            <label className="font-bold text-slate-600 block mb-1">Sobreposição (dias)</label>
                            <input type="number" min={1} max={30} value={sobreposicaoDias} onChange={(e) => setSobreposicaoDias(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
                        </div>
                        <div>
                            <label className="font-bold text-slate-600 block mb-1">Horário n8n</label>
                            <input type="time" value={horarioAgendamento} onChange={(e) => setHorarioAgendamento(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
                        </div>
                    </div>
                    <button
                        type="button"
                        disabled={Boolean(busyAction)}
                        onClick={() => executarAcao("salvar_config", { dataInicial, sobreposicaoDias, horarioAgendamento })}
                        className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-2"
                    >
                        <FaSave /> Salvar Configuração
                    </button>

                    <div className="border-t border-slate-100 pt-4 space-y-2">
                        <div className="text-xs font-bold text-slate-700">Reprocessar Período Específico</div>
                        <div className="flex flex-wrap gap-2 text-xs">
                            <input type="date" value={reprocInicio} onChange={(e) => setReprocInicio(e.target.value)} className="px-3 py-2 border border-slate-200 rounded-xl" />
                            <input type="date" value={reprocFim} onChange={(e) => setReprocFim(e.target.value)} className="px-3 py-2 border border-slate-200 rounded-xl" />
                            <button
                                type="button"
                                disabled={Boolean(busyAction) || !reprocInicio || !reprocFim}
                                onClick={() => executarAcao("reprocessar_periodo", { dataInicio: reprocInicio, dataFim: reprocFim, escopo: "todos" })}
                                className="px-4 py-2 rounded-xl bg-blue-600 text-white font-bold disabled:opacity-50"
                            >
                                Reprocessar
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Progresso da Carga Histórica (Checkpoints) & Pendências dos Setores */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
                    <h2 className="text-sm font-black uppercase text-slate-800">Progresso por Recurso (Checkpoints)</h2>
                    {(data?.checkpoints || []).length === 0 ? (
                        <p className="text-xs text-slate-500">Nenhum checkpoint registrado ainda. Clique em Sincronizar Agora para iniciar.</p>
                    ) : (
                        <div className="space-y-2 text-xs">
                            {data.checkpoints.map((ck: any) => (
                                <div key={ck.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                                    <div>
                                        <span className="font-black uppercase text-slate-800">{ck.escopo}</span>
                                        <span className="text-slate-500 ml-2">({ck.modo} · janela {ck.dataInicioJanela}..{ck.dataFimJanela})</span>
                                    </div>
                                    <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${ck.concluidoCargaInicial ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800"}`}>
                                        {ck.concluidoCargaInicial ? "Carga inicial concluída" : `Página ${ck.ultimaPaginaConcluida}`}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
                    <h2 className="text-sm font-black uppercase text-slate-800">Pendências para Complemento dos Setores</h2>
                    <div className="space-y-2 text-xs">
                        {(data?.pendenciasSetores || []).map((p: any, i: number) => (
                            <Link key={i} href={p.href} className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between hover:bg-amber-100/70">
                                <div>
                                    <div className="font-bold text-amber-950">{p.titulo}</div>
                                    <div className="text-[11px] text-amber-800">Responsável: {p.responsavel}</div>
                                </div>
                                <span className="px-2.5 py-1 rounded-full bg-amber-600 text-white font-black">{p.quantidade}</span>
                            </Link>
                        ))}
                    </div>
                </div>
            </div>

            {/* Correspondências Incertas */}
            {(data?.correspondenciasPendentes || []).length > 0 && (
                <div className="bg-white rounded-2xl border border-red-200 p-6 space-y-3">
                    <h2 className="text-sm font-black uppercase text-red-800 flex items-center gap-2">
                        <FaExclamationTriangle /> Correspondências Incertas para Revisão ({data.correspondenciasPendentes.length})
                    </h2>
                    <div className="space-y-2 text-xs">
                        {data.correspondenciasPendentes.map((c: any) => (
                            <div key={c.id} className="p-3 rounded-xl bg-red-50 border border-red-200 flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <div className="font-bold text-red-950">{c.numeroControlePncp} · {c.motivo}</div>
                                    <div className="text-[11px] text-red-700">Registro local: {c.registroLocalId}</div>
                                </div>
                                <div className="flex gap-2">
                                    <button type="button" onClick={() => executarAcao("resolver_correspondencia", { id: c.id, decisao: "aprovada" })} className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-bold">
                                        Aprovar Vínculo
                                    </button>
                                    <button type="button" onClick={() => executarAcao("resolver_correspondencia", { id: c.id, decisao: "rejeitada" })} className="px-3 py-1 rounded-lg bg-slate-700 text-white font-bold">
                                        Rejeitar
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Histórico de Execuções */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
                <h2 className="text-sm font-black uppercase text-slate-800">Histórico de Execuções</h2>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead>
                            <tr className="border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                                <th className="py-2 pr-4">ID</th>
                                <th className="py-2 pr-4">Origem</th>
                                <th className="py-2 pr-4">Escopo</th>
                                <th className="py-2 pr-4">Status</th>
                                <th className="py-2 pr-4">Consultados / Inc / Atu / Err</th>
                                <th className="py-2">Início</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {(data?.execucoes || []).map((ex: any) => (
                                <tr key={ex.id}>
                                    <td className="py-2 pr-4 font-mono text-[11px]">{ex.id}</td>
                                    <td className="py-2 pr-4">{ex.origemDisparo}</td>
                                    <td className="py-2 pr-4">{ex.escopo}</td>
                                    <td className="py-2 pr-4 font-bold">{ex.status}</td>
                                    <td className="py-2 pr-4">{ex.consultados} / {ex.incluidos} / {ex.atualizados} / {ex.erros}</td>
                                    <td className="py-2">{new Date(ex.iniciadoEm).toLocaleString("pt-BR")}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
