"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { FaHandHoldingDollar, FaPlus, FaTrash, FaPenToSquare } from "react-icons/fa6";
import { FaExternalLinkAlt } from "react-icons/fa";
import DeclaracaoInexistenciaBanner from "@/components/admin/DeclaracaoInexistenciaBanner";

interface RenunciaItem {
    id: string;
    descricao: string;
    categoria: string;
    modalidadeIncentivo?: string | null;
    baseLegal: string;
    valorEstimado: number;
    valorRealizado?: number | null;
    beneficiarios?: string | null;
    cnpjBeneficiario?: string | null;
    projetoIncentivado?: string | null;
    vigencia?: string | null;
    ano: number;
    ativo: boolean;
}

const initialForm = {
    descricao: "",
    categoria: "Isenção Tributária (IPTU / ISS)",
    modalidadeIncentivo: "Tributário",
    baseLegal: "",
    valorEstimado: "",
    valorRealizado: "",
    beneficiarios: "",
    cnpjBeneficiario: "",
    projetoIncentivado: "",
    vigencia: String(new Date().getFullYear()),
    ano: String(new Date().getFullYear()),
};

export default function AdminRenunciasFiscaisPage() {
    const [items, setItems] = useState<RenunciaItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [form, setForm] = useState(initialForm);

    const fetchItems = async () => {
        setLoading(true);
        try {
            const res = await fetch("/api/admin/renuncias-fiscais", { cache: "no-store" });
            const json = await res.json();
            setItems(Array.isArray(json.items) ? json.items : []);
        } catch {
            toast.error("Erro ao carregar renúncias fiscais.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchItems();
    }, []);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!form.descricao.trim() || !form.categoria.trim() || !form.baseLegal.trim()) {
            toast.error("Informe descrição, categoria e base legal.");
            return;
        }
        setSaving(true);
        try {
            const endpoint = editingId
                ? `/api/admin/renuncias-fiscais/${editingId}`
                : "/api/admin/renuncias-fiscais";
            const method = editingId ? "PUT" : "POST";
            const res = await fetch(endpoint, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    ...form,
                    valorEstimado: Number(form.valorEstimado || 0),
                    valorRealizado: Number(form.valorRealizado || 0),
                    ano: Number(form.ano),
                }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Falha ao salvar");
            toast.success(editingId ? "Renúncia atualizada." : "Renúncia cadastrada.");
            setForm(initialForm);
            setEditingId(null);
            fetchItems();
        } catch (err: any) {
            toast.error(err.message || "Erro ao salvar registro.");
        } finally {
            setSaving(false);
        }
    };

    const handleEdit = (item: RenunciaItem) => {
        setEditingId(item.id);
        setForm({
            descricao: item.descricao,
            categoria: item.categoria,
            modalidadeIncentivo: item.modalidadeIncentivo || "Tributário",
            baseLegal: item.baseLegal,
            valorEstimado: String(item.valorEstimado || 0),
            valorRealizado: String(item.valorRealizado || 0),
            beneficiarios: item.beneficiarios || "",
            cnpjBeneficiario: item.cnpjBeneficiario || "",
            projetoIncentivado: item.projetoIncentivado || "",
            vigencia: item.vigencia || String(item.ano),
            ano: String(item.ano),
        });
    };

    const handleDelete = async (id: string) => {
        if (!confirm("Excluir este registro de renúncia fiscal?")) return;
        try {
            const res = await fetch(`/api/admin/renuncias-fiscais/${id}`, { method: "DELETE" });
            if (!res.ok) throw new Error();
            toast.success("Registro excluído.");
            fetchItems();
        } catch {
            toast.error("Erro ao excluir registro.");
        }
    };

    const fmt = (v: number) =>
        new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v || 0);

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2.5">
                        <FaHandHoldingDollar className="text-orange-500" /> Renúncias Fiscais, Desonerações e Incentivos (PNTP 16.2–16.4)
                    </h1>
                    <p className="text-sm text-slate-500 mt-1">
                        Gerencie renúncias previstas e realizadas, beneficiários de desonerações e projetos culturais/esportivos incentivados.
                    </p>
                </div>
                <div className="flex gap-2">
                    <Link
                        href="/transparencia/renuncias-fiscais"
                        target="_blank"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
                    >
                        Renúncias <FaExternalLinkAlt size={10} />
                    </Link>
                    <Link
                        href="/transparencia/desoneracoes"
                        target="_blank"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold hover:bg-teal-700"
                    >
                        Desonerações <FaExternalLinkAlt size={10} />
                    </Link>
                    <Link
                        href="/transparencia/incentivos-culturais"
                        target="_blank"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-600 text-white text-xs font-bold hover:bg-purple-700"
                    >
                        Incentivos <FaExternalLinkAlt size={10} />
                    </Link>
                </div>
            </div>

            <DeclaracaoInexistenciaBanner
                modulo="renuncia_receita"
                criterioPntp="16.2"
                totalRegistrosAtuais={loading ? undefined : items.length}
                tituloModulo="Renúncias Fiscais e Desonerações"
            />

            <form
                onSubmit={handleSubmit}
                className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4"
            >
                <div className="flex items-center justify-between">
                    <h2 className="text-sm font-black uppercase tracking-wider text-slate-800 flex items-center gap-2">
                        <FaPlus className="text-orange-500" />{" "}
                        {editingId ? "Editar Renúncia / Incentivo" : "Nova Renúncia / Desoneração / Incentivo"}
                    </h2>
                    {editingId && (
                        <button
                            type="button"
                            onClick={() => {
                                setEditingId(null);
                                setForm(initialForm);
                            }}
                            className="text-xs font-bold text-slate-500 hover:text-slate-800"
                        >
                            Cancelar Edição
                        </button>
                    )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="md:col-span-2">
                        <label className="block text-xs font-bold text-slate-600 mb-1">Descrição do Benefício *</label>
                        <input
                            type="text"
                            required
                            value={form.descricao}
                            onChange={(e) => setForm({ ...form, descricao: e.target.value })}
                            placeholder="Ex: Isenção de IPTU para aposentados / Patrocínio Cultural"
                            className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">Espécie / Categoria *</label>
                        <input
                            type="text"
                            required
                            value={form.categoria}
                            onChange={(e) => setForm({ ...form, categoria: e.target.value })}
                            className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">Modalidade de Incentivo *</label>
                        <select
                            value={form.modalidadeIncentivo}
                            onChange={(e) => setForm({ ...form, modalidadeIncentivo: e.target.value })}
                            className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm bg-white"
                        >
                            <option value="Tributário">Tributário (Isenção / Anistia / Remissão)</option>
                            <option value="Cultural">Cultural (Critério 16.4)</option>
                            <option value="Esportivo">Esportivo (Critério 16.4)</option>
                        </select>
                    </div>
                    <div className="md:col-span-2">
                        <label className="block text-xs font-bold text-slate-600 mb-1">Base Legal *</label>
                        <input
                            type="text"
                            required
                            value={form.baseLegal}
                            onChange={(e) => setForm({ ...form, baseLegal: e.target.value })}
                            placeholder="Ex: Lei Municipal nº 412/2025, Art. 4º"
                            className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">Renúncia Prevista (R$)</label>
                        <input
                            type="number"
                            step="0.01"
                            value={form.valorEstimado}
                            onChange={(e) => setForm({ ...form, valorEstimado: e.target.value })}
                            className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">Renúncia Realizada (R$)</label>
                        <input
                            type="number"
                            step="0.01"
                            value={form.valorRealizado}
                            onChange={(e) => setForm({ ...form, valorRealizado: e.target.value })}
                            className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">Beneficiário(s)</label>
                        <input
                            type="text"
                            value={form.beneficiarios}
                            onChange={(e) => setForm({ ...form, beneficiarios: e.target.value })}
                            placeholder="Nome / Razão Social ou grupo"
                            className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">CPF / CNPJ do Beneficiário</label>
                        <input
                            type="text"
                            value={form.cnpjBeneficiario}
                            onChange={(e) => setForm({ ...form, cnpjBeneficiario: e.target.value })}
                            className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">Projeto Incentivado (se Cultural/Esportivo)</label>
                        <input
                            type="text"
                            value={form.projetoIncentivado}
                            onChange={(e) => setForm({ ...form, projetoIncentivado: e.target.value })}
                            className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                        <div>
                            <label className="block text-xs font-bold text-slate-600 mb-1">Exercício *</label>
                            <input
                                type="number"
                                required
                                value={form.ano}
                                onChange={(e) => setForm({ ...form, ano: e.target.value })}
                                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
                            />
                        </div>
                        <div className="flex items-end">
                            <button
                                type="submit"
                                disabled={saving}
                                className="w-full h-10 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs uppercase tracking-wider disabled:opacity-60"
                            >
                                {saving ? "Salvando..." : editingId ? "Salvar" : "Adicionar"}
                            </button>
                        </div>
                    </div>
                </div>
            </form>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                <div className="p-4 border-b border-slate-100">
                    <span className="text-xs font-black uppercase text-slate-700">Registros Cadastrados ({items.length})</span>
                </div>
                {loading ? (
                    <div className="p-8 text-center text-sm text-slate-400">Carregando...</div>
                ) : items.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-500">Nenhuma renúncia cadastrada.</div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 text-[11px] font-black uppercase text-slate-500 border-b">
                                <tr>
                                    <th className="py-3 px-4">Ano</th>
                                    <th className="py-3 px-4">Modalidade</th>
                                    <th className="py-3 px-4">Descrição / Projeto</th>
                                    <th className="py-3 px-4">Beneficiário</th>
                                    <th className="py-3 px-4 text-right">Previsto</th>
                                    <th className="py-3 px-4 text-right">Realizado</th>
                                    <th className="py-3 px-4 text-right">Ações</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {items.map((item) => (
                                    <tr key={item.id} className="hover:bg-slate-50">
                                        <td className="py-3 px-4 font-bold">{item.ano}</td>
                                        <td className="py-3 px-4">
                                            <span className="px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 font-bold">
                                                {item.modalidadeIncentivo || "Tributário"}
                                            </span>
                                        </td>
                                        <td className="py-3 px-4">
                                            <div className="font-bold text-slate-900">{item.descricao}</div>
                                            {item.projetoIncentivado && (
                                                <div className="text-[11px] text-purple-600">{item.projetoIncentivado}</div>
                                            )}
                                        </td>
                                        <td className="py-3 px-4 text-slate-600">
                                            <div>{item.beneficiarios || "Geral"}</div>
                                            {item.cnpjBeneficiario && <div className="font-mono text-[10px]">{item.cnpjBeneficiario}</div>}
                                        </td>
                                        <td className="py-3 px-4 text-right font-mono">{fmt(item.valorEstimado)}</td>
                                        <td className="py-3 px-4 text-right font-mono font-bold text-emerald-700">
                                            {fmt(item.valorRealizado || 0)}
                                        </td>
                                        <td className="py-3 px-4 text-right space-x-2">
                                            <button type="button" onClick={() => handleEdit(item)} className="text-sky-600 p-1">
                                                <FaPenToSquare />
                                            </button>
                                            <button type="button" onClick={() => handleDelete(item.id)} className="text-rose-600 p-1">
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
