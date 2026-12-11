"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { FaScaleBalanced, FaPlus, FaTrash, FaPenToSquare } from "react-icons/fa6";
import { FaExternalLinkAlt } from "react-icons/fa";
import DeclaracaoInexistenciaBanner from "@/components/admin/DeclaracaoInexistenciaBanner";

interface DividaAtivaItem {
    id: string;
    nomeInscrito: string;
    cpfCnpj?: string | null;
    tipoPessoa: string;
    tributo: string;
    exercicio: number;
    numeroInscricao?: string | null;
    valorOriginal: number;
    valorTotal: number;
    situacao: string;
    dataInscricao?: string | null;
    situacaoPublicacao: string;
    ativo: boolean;
}

const initialForm = {
    nomeInscrito: "",
    cpfCnpj: "",
    tipoPessoa: "PF",
    tributo: "IPTU",
    exercicio: String(new Date().getFullYear()),
    numeroInscricao: "",
    valorOriginal: "",
    valorTotal: "",
    situacao: "Ativa",
    dataInscricao: new Date().toISOString().split("T")[0],
    situacaoPublicacao: "publicado",
};

export default function AdminDividaAtivaPage() {
    const [items, setItems] = useState<DividaAtivaItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [aviso, setAviso] = useState<string | null>(null);
    const [form, setForm] = useState(initialForm);

    const fetchItems = async () => {
        setLoading(true);
        try {
            const res = await fetch("/api/admin/divida-ativa", { cache: "no-store" });
            const json = await res.json();
            setItems(Array.isArray(json.items) ? json.items : []);
            setAviso(json.aviso || null);
        } catch {
            toast.error("Erro ao carregar registros de Dívida Ativa.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchItems();
    }, []);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!form.nomeInscrito.trim() || !form.tributo.trim() || !form.valorTotal) {
            toast.error("Informe nome do inscrito, tributo e valor total da dívida.");
            return;
        }
        setSaving(true);
        try {
            const endpoint = editingId ? `/api/admin/divida-ativa/${editingId}` : "/api/admin/divida-ativa";
            const method = editingId ? "PUT" : "POST";
            const res = await fetch(endpoint, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    ...form,
                    exercicio: Number(form.exercicio),
                    valorOriginal: Number(form.valorOriginal || form.valorTotal || 0),
                    valorTotal: Number(form.valorTotal),
                }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Falha ao salvar");
            toast.success(editingId ? "Registro atualizado com sucesso." : "Inscrição cadastrada com sucesso.");
            setForm(initialForm);
            setEditingId(null);
            fetchItems();
        } catch (err: any) {
            toast.error(err.message || "Erro ao salvar Dívida Ativa.");
        } finally {
            setSaving(false);
        }
    };

    const handleEdit = (item: DividaAtivaItem) => {
        setEditingId(item.id);
        setForm({
            nomeInscrito: item.nomeInscrito,
            cpfCnpj: item.cpfCnpj || "",
            tipoPessoa: item.tipoPessoa || "PF",
            tributo: item.tributo,
            exercicio: String(item.exercicio),
            numeroInscricao: item.numeroInscricao || "",
            valorOriginal: String(item.valorOriginal || 0),
            valorTotal: String(item.valorTotal),
            situacao: item.situacao || "Ativa",
            dataInscricao: item.dataInscricao ? item.dataInscricao.split("T")[0] : "",
            situacaoPublicacao: item.situacaoPublicacao || "publicado",
        });
    };

    const handleDelete = async (id: string) => {
        if (!confirm("Remover permanentemente este registro de Dívida Ativa?")) return;
        try {
            const res = await fetch(`/api/admin/divida-ativa/${id}`, { method: "DELETE" });
            if (!res.ok) throw new Error();
            toast.success("Registro removido.");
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
                        <FaScaleBalanced className="text-[#01b0ef]" /> Dívida Ativa Municipal (PNTP 3.3)
                    </h1>
                    <p className="text-sm text-slate-500 mt-1">
                        Gestão nominal dos inscritos em dívida ativa municipal (com mascaramento automático de CPF conforme LGPD).
                    </p>
                </div>
                <Link
                    href="/transparencia/divida-ativa"
                    target="_blank"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors"
                >
                    Ver Página Pública <FaExternalLinkAlt size={11} />
                </Link>
            </div>

            {aviso && (
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
                    {aviso}
                </div>
            )}

            <DeclaracaoInexistenciaBanner
                modulo="divida_ativa"
                criterioPntp="3.3"
                totalRegistrosAtuais={loading ? undefined : items.length}
                tituloModulo="Dívida Ativa Municipal"
            />

            <form
                onSubmit={handleSubmit}
                className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4"
            >
                <div className="flex items-center justify-between">
                    <h2 className="text-sm font-black uppercase tracking-wider text-slate-800 flex items-center gap-2">
                        <FaPlus className="text-[#01b0ef]" />{" "}
                        {editingId ? "Editar Inscrito em Dívida Ativa" : "Novo Inscrito em Dívida Ativa"}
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
                        <label className="block text-xs font-bold text-slate-600 mb-1">Nome / Razão Social *</label>
                        <input
                            type="text"
                            required
                            value={form.nomeInscrito}
                            onChange={(e) => setForm({ ...form, nomeInscrito: e.target.value })}
                            placeholder="Ex: Contribuinte / Empresa LTDA"
                            className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">Tipo Pessoa</label>
                        <select
                            value={form.tipoPessoa}
                            onChange={(e) => setForm({ ...form, tipoPessoa: e.target.value })}
                            className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm bg-white"
                        >
                            <option value="PF">Pessoa Física (PF)</option>
                            <option value="PJ">Pessoa Jurídica (PJ)</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">CPF / CNPJ</label>
                        <input
                            type="text"
                            value={form.cpfCnpj}
                            onChange={(e) => setForm({ ...form, cpfCnpj: e.target.value })}
                            placeholder="Mascarado automaticamente se PF"
                            className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">Tributo / Origem *</label>
                        <input
                            type="text"
                            required
                            value={form.tributo}
                            onChange={(e) => setForm({ ...form, tributo: e.target.value })}
                            placeholder="IPTU, ISS, ITBI, Taxas..."
                            className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">Exercício *</label>
                        <input
                            type="number"
                            required
                            value={form.exercicio}
                            onChange={(e) => setForm({ ...form, exercicio: e.target.value })}
                            className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">Valor Original (R$)</label>
                        <input
                            type="number"
                            step="0.01"
                            value={form.valorOriginal}
                            onChange={(e) => setForm({ ...form, valorOriginal: e.target.value })}
                            placeholder="0.00"
                            className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">Valor Total da Dívida (R$) *</label>
                        <input
                            type="number"
                            step="0.01"
                            required
                            value={form.valorTotal}
                            onChange={(e) => setForm({ ...form, valorTotal: e.target.value })}
                            placeholder="0.00"
                            className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">Nº Inscrição / CDA</label>
                        <input
                            type="text"
                            value={form.numeroInscricao}
                            onChange={(e) => setForm({ ...form, numeroInscricao: e.target.value })}
                            placeholder="Ex: DA-2026/001"
                            className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">Situação</label>
                        <select
                            value={form.situacao}
                            onChange={(e) => setForm({ ...form, situacao: e.target.value })}
                            className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm bg-white"
                        >
                            <option value="Ativa">Ativa</option>
                            <option value="Parcelada">Parcelada</option>
                            <option value="Protestada">Protestada</option>
                            <option value="Ajuizada">Ajuizada</option>
                            <option value="Quitada">Quitada</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">Data Inscrição</label>
                        <input
                            type="date"
                            value={form.dataInscricao}
                            onChange={(e) => setForm({ ...form, dataInscricao: e.target.value })}
                            className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
                        />
                    </div>
                    <div className="flex items-end">
                        <button
                            type="submit"
                            disabled={saving}
                            className="w-full h-10 rounded-xl bg-[#01b0ef] hover:bg-[#0098d4] text-white font-bold text-xs uppercase tracking-wider transition-colors disabled:opacity-60"
                        >
                            {saving ? "Salvando..." : editingId ? "Atualizar Inscrição" : "Cadastrar Inscrição"}
                        </button>
                    </div>
                </div>
            </form>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-xs font-black uppercase text-slate-700">
                        Registros Cadastrados ({items.length})
                    </span>
                </div>
                {loading ? (
                    <div className="p-8 text-center text-sm text-slate-400">Carregando registros...</div>
                ) : items.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-500">
                        Nenhum contribuinte inscrito cadastrado. Enquanto não houver inscrições, o portal exibe a Declaração Oficial de Inexistência.
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 text-[11px] font-black uppercase text-slate-500 border-b">
                                <tr>
                                    <th className="py-3 px-4">Inscrito</th>
                                    <th className="py-3 px-4">Documento</th>
                                    <th className="py-3 px-4">Tributo / Ano</th>
                                    <th className="py-3 px-4">Situação</th>
                                    <th className="py-3 px-4 text-right">Valor Total</th>
                                    <th className="py-3 px-4 text-right">Ações</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {items.map((item) => (
                                    <tr key={item.id} className="hover:bg-slate-50">
                                        <td className="py-3 px-4 font-bold text-slate-900">{item.nomeInscrito}</td>
                                        <td className="py-3 px-4 font-mono text-slate-600">{item.cpfCnpj || "—"}</td>
                                        <td className="py-3 px-4">
                                            <span className="font-bold">{item.tributo}</span> • {item.exercicio}
                                        </td>
                                        <td className="py-3 px-4">
                                            <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 font-bold">
                                                {item.situacao}
                                            </span>
                                        </td>
                                        <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">
                                            {fmt(item.valorTotal)}
                                        </td>
                                        <td className="py-3 px-4 text-right space-x-2">
                                            <button
                                                type="button"
                                                onClick={() => handleEdit(item)}
                                                className="text-sky-600 hover:text-sky-800 p-1"
                                                title="Editar"
                                            >
                                                <FaPenToSquare />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDelete(item.id)}
                                                className="text-rose-600 hover:text-rose-800 p-1"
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
