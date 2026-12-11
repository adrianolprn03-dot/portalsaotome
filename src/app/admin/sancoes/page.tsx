"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { FaGavel, FaPlus, FaTrash, FaCheckCircle, FaExternalLinkAlt } from "react-icons/fa";
import DeclaracaoInexistenciaBanner from "@/components/admin/DeclaracaoInexistenciaBanner";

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
}

export default function AdminSancoesPage() {
    const [items, setItems] = useState<SancaoItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [form, setForm] = useState({
        razaoSocial: "",
        cpfCnpj: "",
        tipoSancao: "Impedimento de Licitar e Contratar",
        numeroProcesso: "",
        numeroContrato: "",
        fundamentoLegal: "Art. 156 da Lei Federal nº 14.133/2021",
        orgaoSancionador: "Prefeitura Municipal de São Tomé",
        dataInicio: new Date().toISOString().split("T")[0],
        dataFim: "",
        status: "vigente",
        documentoUrl: "",
        observacoes: "",
    });

    const fetchItems = async () => {
        setLoading(true);
        try {
            const res = await fetch("/api/admin/sancoes", { cache: "no-store" });
            const json = await res.json();
            setItems(Array.isArray(json.items) ? json.items : []);
        } catch {
            toast.error("Erro ao carregar sanções.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchItems();
    }, []);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!form.razaoSocial.trim()) {
            toast.error("Informe o nome ou razão social do sancionado.");
            return;
        }
        setSaving(true);
        try {
            const res = await fetch("/api/admin/sancoes", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(form),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Falha ao salvar");
            toast.success("Sanção registrada com sucesso.");
            setForm((prev) => ({
                ...prev,
                razaoSocial: "",
                cpfCnpj: "",
                numeroProcesso: "",
                numeroContrato: "",
                dataFim: "",
                documentoUrl: "",
                observacoes: "",
            }));
            fetchItems();
        } catch (err: any) {
            toast.error(err.message || "Erro ao registrar sanção.");
        } finally {
            setSaving(false);
        }
    };

    const handleToggleStatus = async (item: SancaoItem) => {
        const nextStatus = item.status === "vigente" ? "encerrada" : "vigente";
        try {
            const res = await fetch(`/api/admin/sancoes/${item.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status: nextStatus }),
            });
            if (!res.ok) throw new Error();
            toast.success(`Situação atualizada para ${nextStatus}.`);
            fetchItems();
        } catch {
            toast.error("Erro ao atualizar situação.");
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm("Remover este registro de sanção administrativa?")) return;
        try {
            const res = await fetch(`/api/admin/sancoes/${id}`, { method: "DELETE" });
            if (!res.ok) throw new Error();
            toast.success("Registro removido.");
            fetchItems();
        } catch {
            toast.error("Erro ao excluir registro.");
        }
    };

    return (
        <div className="space-y-8 pb-16">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-black text-slate-900 flex items-center gap-3">
                        <FaGavel className="text-[#01b0ef]" /> Sanções Administrativas (Critério 8.7)
                    </h1>
                    <p className="text-sm text-slate-600 mt-1">
                        Gerencie penalidades aplicadas a licitantes/contratados ou publique declaração oficial de não ocorrência.
                    </p>
                </div>
                <Link
                    href="/transparencia/sancoes-administrativas"
                    target="_blank"
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-800 hover:border-[#01b0ef]"
                >
                    Ver Página Pública <FaExternalLinkAlt size={11} />
                </Link>
            </div>

            <DeclaracaoInexistenciaBanner
                modulo="sancoes_administrativas"
                criterioPntp="8.7"
                tituloModulo="Sanções Administrativas a Licitantes e Contratados (PNTP 8.7)"
            />

            {/* Formulário de Cadastro */}
            <form
                onSubmit={handleSubmit}
                className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-5"
            >
                <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                    <FaPlus className="text-[#01b0ef]" /> Registrar Nova Sanção Administrativa
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="md:col-span-2">
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                            Razão Social / Nome do Sancionado *
                        </label>
                        <input
                            type="text"
                            required
                            value={form.razaoSocial}
                            onChange={(e) => setForm({ ...form, razaoSocial: e.target.value })}
                            className="input-field"
                            placeholder="Ex: Empresa Exemplo Ltda"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">CPF / CNPJ</label>
                        <input
                            type="text"
                            value={form.cpfCnpj}
                            onChange={(e) => setForm({ ...form, cpfCnpj: e.target.value })}
                            className="input-field"
                            placeholder="00.000.000/0001-00"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Tipo de Sanção *</label>
                        <select
                            value={form.tipoSancao}
                            onChange={(e) => setForm({ ...form, tipoSancao: e.target.value })}
                            className="input-field"
                        >
                            <option value="Advertência">Advertência</option>
                            <option value="Multa Contratual">Multa Contratual</option>
                            <option value="Impedimento de Licitar e Contratar">Impedimento de Licitar e Contratar</option>
                            <option value="Declaração de Inidoneidade">Declaração de Inidoneidade</option>
                            <option value="Suspensão Temporária">Suspensão Temporária</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Nº do Processo Administrativo</label>
                        <input
                            type="text"
                            value={form.numeroProcesso}
                            onChange={(e) => setForm({ ...form, numeroProcesso: e.target.value })}
                            className="input-field"
                            placeholder="Ex: PA 012/2026"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Nº do Contrato / Licitação</label>
                        <input
                            type="text"
                            value={form.numeroContrato}
                            onChange={(e) => setForm({ ...form, numeroContrato: e.target.value })}
                            className="input-field"
                            placeholder="Ex: Contrato 045/2025"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Data de Início *</label>
                        <input
                            type="date"
                            required
                            value={form.dataInicio}
                            onChange={(e) => setForm({ ...form, dataInicio: e.target.value })}
                            className="input-field"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Data Fim / Vigência</label>
                        <input
                            type="date"
                            value={form.dataFim}
                            onChange={(e) => setForm({ ...form, dataFim: e.target.value })}
                            className="input-field"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Situação</label>
                        <select
                            value={form.status}
                            onChange={(e) => setForm({ ...form, status: e.target.value })}
                            className="input-field"
                        >
                            <option value="vigente">Vigente</option>
                            <option value="encerrada">Encerrada</option>
                        </select>
                    </div>

                    <div className="md:col-span-2">
                        <label className="block text-xs font-bold text-slate-700 mb-1">Fundamento Legal</label>
                        <input
                            type="text"
                            value={form.fundamentoLegal}
                            onChange={(e) => setForm({ ...form, fundamentoLegal: e.target.value })}
                            className="input-field"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">URL da Portaria / Ato (PDF)</label>
                        <input
                            type="url"
                            value={form.documentoUrl}
                            onChange={(e) => setForm({ ...form, documentoUrl: e.target.value })}
                            className="input-field"
                            placeholder="https://..."
                        />
                    </div>
                </div>

                <div className="flex justify-end">
                    <button
                        type="submit"
                        disabled={saving}
                        className="px-6 py-2.5 bg-[#01b0ef] hover:bg-[#0098d4] text-white rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                        {saving ? "Salvando..." : "Publicar Sanção"}
                    </button>
                </div>
            </form>

            {/* Listagem */}
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="p-6 border-b border-slate-100">
                    <h2 className="text-base font-black text-slate-900">
                        Sanções Cadastradas ({items.length})
                    </h2>
                </div>
                {loading ? (
                    <div className="p-10 text-center text-sm text-slate-500">Carregando...</div>
                ) : items.length === 0 ? (
                    <div className="p-10 text-center text-sm text-slate-500">
                        Nenhuma sanção cadastrada. A página pública exibirá automaticamente a Declaração Oficial de Inexistência.
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 border-b border-slate-200">
                                <tr>
                                    <th className="p-4 font-extrabold text-slate-700">Sancionado</th>
                                    <th className="p-4 font-extrabold text-slate-700">Sanção / Processo</th>
                                    <th className="p-4 font-extrabold text-slate-700">Período</th>
                                    <th className="p-4 font-extrabold text-slate-700">Situação</th>
                                    <th className="p-4 font-extrabold text-slate-700 text-right">Ações</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {items.map((it) => (
                                    <tr key={it.id} className="hover:bg-slate-50">
                                        <td className="p-4">
                                            <span className="font-bold text-slate-900 block">{it.razaoSocial}</span>
                                            <span className="font-mono text-slate-500">{it.cpfCnpj || "CPF/CNPJ não informado"}</span>
                                        </td>
                                        <td className="p-4">
                                            <span className="font-bold text-rose-700 block">{it.tipoSancao}</span>
                                            <span className="text-slate-600">
                                                {it.numeroProcesso || "-"} {it.numeroContrato ? `• ${it.numeroContrato}` : ""}
                                            </span>
                                        </td>
                                        <td className="p-4 text-slate-700">
                                            {new Date(it.dataInicio).toLocaleDateString("pt-BR")}
                                            {it.dataFim ? ` até ${new Date(it.dataFim).toLocaleDateString("pt-BR")}` : " (Indeterminado)"}
                                        </td>
                                        <td className="p-4">
                                            <button
                                                type="button"
                                                onClick={() => handleToggleStatus(it)}
                                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-bold uppercase text-[10px] cursor-pointer ${
                                                    it.status === "vigente"
                                                        ? "bg-rose-50 text-rose-700 border border-rose-200"
                                                        : "bg-slate-100 text-slate-700 border border-slate-200"
                                                }`}
                                            >
                                                <FaCheckCircle size={10} /> {it.status}
                                            </button>
                                        </td>
                                        <td className="p-4 text-right">
                                            <button
                                                type="button"
                                                onClick={() => handleDelete(it.id)}
                                                className="text-rose-600 hover:text-rose-800 p-2 cursor-pointer"
                                                title="Excluir"
                                            >
                                                <FaTrash />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}
