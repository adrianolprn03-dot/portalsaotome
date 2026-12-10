"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
    FaBuilding,
    FaPlus,
    FaEdit,
    FaTrash,
    FaSpinner,
    FaSearch,
    FaMapMarkerAlt,
    FaPhone,
    FaEnvelope,
    FaClock,
    FaCheckCircle,
    FaTimesCircle,
    FaExternalLinkAlt,
    FaArrowUp,
    FaArrowDown,
    FaListUl,
    FaUserTie,
    FaBalanceScale,
} from "react-icons/fa";
import toast from "react-hot-toast";
import ImageUpload from "@/components/admin/ImageUpload";
import AdminModal from "@/components/admin/AdminModal";

type Secretaria = {
    id: string;
    nome: string;
    slug: string;
    resumoAtendimento: string | null;
    secretario: string | null;
    contato: string | null;
    email: string | null;
    telefone: string | null;
    endereco: string | null;
    horarioFuncionamento: string | null;
    descricao: string;
    servicos: string;
    normaCriacao: string | null;
    atoNomeacaoSecretario: string | null;
    imagem: string | null;
    ativa: boolean;
    ordem: number;
};

type FormState = {
    nome: string;
    slug: string;
    resumoAtendimento: string;
    secretario: string;
    contato: string;
    email: string;
    telefone: string;
    endereco: string;
    horarioFuncionamento: string;
    normaCriacao: string;
    atoNomeacaoSecretario: string;
    descricao: string;
    servicos: string[];
    imagem: string;
    ativa: boolean;
    ordem: number;
};

const EMPTY_FORM: FormState = {
    nome: "",
    slug: "",
    resumoAtendimento: "",
    secretario: "",
    contato: "",
    email: "",
    telefone: "",
    endereco: "",
    horarioFuncionamento: "Segunda a Sexta-feira, das 07h às 13h",
    normaCriacao: "",
    atoNomeacaoSecretario: "",
    descricao: "",
    servicos: [],
    imagem: "",
    ativa: true,
    ordem: 0,
};

function gerarSlug(texto: string): string {
    return texto
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
}

function parseServicosList(raw: unknown): string[] {
    if (Array.isArray(raw)) {
        return raw.map((s) => String(s).trim()).filter(Boolean);
    }
    if (typeof raw === "string" && raw.trim()) {
        try {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
                return parsed.map((s) => String(s).trim()).filter(Boolean);
            }
        } catch {
            return raw
                .split(/\r?\n/)
                .map((s) => s.trim())
                .filter(Boolean);
        }
    }
    return [];
}

export default function AdminSecretariasPage() {
    const [items, setItems] = useState<Secretaria[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");
    const [showModal, setShowModal] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [slugEditadoManual, setSlugEditadoManual] = useState(false);
    const [novoServico, setNovoServico] = useState("");
    const [form, setForm] = useState<FormState>(EMPTY_FORM);

    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const res = await fetch("/api/secretarias?all=true", { cache: "no-store" });
            const data = await res.json();
            setItems(Array.isArray(data) ? data : []);
        } catch {
            toast.error("Erro ao carregar secretarias");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void fetchData();
    }, [fetchData]);

    const handleOpenModal = (item?: Secretaria) => {
        setNovoServico("");

        if (item) {
            setEditingId(item.id);
            setSlugEditadoManual(true);
            setForm({
                nome: item.nome || "",
                slug: item.slug || "",
                resumoAtendimento: item.resumoAtendimento || "",
                secretario: item.secretario || "",
                contato: item.contato || "",
                email: item.email || "",
                telefone: item.telefone || "",
                endereco: item.endereco || "",
                horarioFuncionamento:
                    item.horarioFuncionamento || "Segunda a Sexta-feira, das 07h às 13h",
                normaCriacao: item.normaCriacao || "",
                atoNomeacaoSecretario: item.atoNomeacaoSecretario || "",
                descricao: item.descricao || "",
                servicos: parseServicosList(item.servicos),
                imagem: item.imagem || "",
                ativa: item.ativa,
                ordem: item.ordem || 0,
            });
        } else {
            setEditingId(null);
            setSlugEditadoManual(false);
            setForm({
                ...EMPTY_FORM,
                ordem: items.length + 1,
            });
        }
        setShowModal(true);
    };

    const handleAdicionarServico = () => {
        const texto = novoServico.trim();
        if (!texto) return;
        setForm((prev) => ({ ...prev, servicos: [...prev.servicos, texto] }));
        setNovoServico("");
    };

    const handleAtualizarServico = (idx: number, valor: string) => {
        setForm((prev) => {
            const lista = [...prev.servicos];
            lista[idx] = valor;
            return { ...prev, servicos: lista };
        });
    };

    const handleMoverServico = (idx: number, direcao: -1 | 1) => {
        setForm((prev) => {
            const alvo = idx + direcao;
            if (alvo < 0 || alvo >= prev.servicos.length) return prev;
            const lista = [...prev.servicos];
            [lista[idx], lista[alvo]] = [lista[alvo], lista[idx]];
            return { ...prev, servicos: lista };
        });
    };

    const handleRemoverServico = (idx: number) => {
        setForm((prev) => ({
            ...prev,
            servicos: prev.servicos.filter((_, i) => i !== idx),
        }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!form.nome.trim()) {
            toast.error("Informe o nome da secretaria.");
            return;
        }
        setSaving(true);
        try {
            const url = editingId ? `/api/secretarias/${editingId}` : "/api/secretarias";
            const method = editingId ? "PATCH" : "POST";
            const payload = {
                ...form,
                slug: form.slug.trim() || gerarSlug(form.nome),
                servicos: form.servicos.map((s) => s.trim()).filter(Boolean),
            };
            const res = await fetch(url, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });

            if (res.ok) {
                toast.success(
                    editingId
                        ? "Secretaria atualizada e publicada!"
                        : "Secretaria criada com sucesso!"
                );
                setShowModal(false);
                await fetchData();
            } else {
                const err = await res.json().catch(() => ({}));
                toast.error(err.error || "Erro ao salvar secretaria");
            }
        } catch {
            toast.error("Erro na conexão");
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (
            !confirm(
                "Tem certeza que deseja excluir esta secretaria? Isso pode afetar notícias vinculadas."
            )
        ) {
            return;
        }
        try {
            const res = await fetch(`/api/secretarias/${id}`, { method: "DELETE" });
            if (res.ok) {
                toast.success("Secretaria removida");
                await fetchData();
            } else {
                toast.error("Erro ao excluir secretaria");
            }
        } catch {
            toast.error("Erro ao excluir");
        }
    };

    const filteredItems = items.filter((i) => {
        const q = searchTerm.toLowerCase();
        return (
            i.nome.toLowerCase().includes(q) ||
            (i.secretario && i.secretario.toLowerCase().includes(q)) ||
            (i.endereco && i.endereco.toLowerCase().includes(q)) ||
            (i.email && i.email.toLowerCase().includes(q)) ||
            i.slug.toLowerCase().includes(q)
        );
    });

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2 tracking-tight">
                        <FaBuilding className="text-blue-600" /> Gestão de Secretarias Municipais
                    </h1>
                    <p className="text-gray-500 text-sm">
                        Edite titulares, endereços, horários, contatos, normas, competências e serviços exibidos na página de cada secretaria.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => handleOpenModal()}
                    className="bg-blue-600 text-white px-6 py-3 rounded-2xl font-black uppercase tracking-widest text-[10px] flex items-center justify-center gap-2 shadow-lg shadow-blue-200 hover:bg-[#0098d4] transition-all cursor-pointer shrink-0"
                >
                    <FaPlus /> Nova Secretaria
                </button>
            </div>

            <div className="bg-white rounded-[2rem] shadow-sm border border-gray-100 overflow-hidden">
                <div className="p-6 border-b border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="relative max-w-md w-full">
                        <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" />
                        <input
                            type="text"
                            placeholder="Buscar por nome, titular, endereço ou e-mail..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-12 pr-4 py-3 text-sm font-medium focus:ring-2 focus:ring-blue-500/20 outline-none"
                        />
                    </div>
                    <div className="text-[11px] font-bold uppercase text-gray-500 tracking-wider">
                        Total: {items.length} pastas ({items.filter((i) => i.ativa).length} ativas)
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="bg-gray-50 text-gray-500 text-[10px] font-black uppercase tracking-widest border-b border-gray-100">
                                <th className="px-6 py-4">Ordem / Secretaria</th>
                                <th className="px-6 py-4">Titular e Cargo</th>
                                <th className="px-6 py-4 min-w-[240px]">Endereço e Expediente</th>
                                <th className="px-6 py-4">Contatos / Serviços</th>
                                <th className="px-6 py-4">Status</th>
                                <th className="px-6 py-4 text-right">Ações</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {loading ? (
                                <tr>
                                    <td colSpan={6} className="px-6 py-12 text-center text-blue-600">
                                        <FaSpinner className="animate-spin inline-block text-2xl" />
                                    </td>
                                </tr>
                            ) : filteredItems.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="px-6 py-12 text-center text-gray-400 italic">
                                        Nenhuma secretaria encontrada.
                                    </td>
                                </tr>
                            ) : (
                                filteredItems.map((i) => {
                                    const servicosBanco = parseServicosList(i.servicos);
                                    return (
                                        <tr key={i.id} className="hover:bg-gray-50/70 transition-colors align-top">
                                            <td className="px-6 py-4">
                                                <div className="flex items-start gap-3">
                                                    <span className="px-2 py-1 rounded-lg bg-slate-100 text-slate-600 text-[10px] font-black shrink-0">
                                                        #{i.ordem}
                                                    </span>
                                                    <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center overflow-hidden shrink-0 border border-gray-200">
                                                        {i.imagem ? (
                                                            <img
                                                                src={i.imagem}
                                                                alt={i.nome}
                                                                className="w-full h-full object-cover"
                                                            />
                                                        ) : (
                                                            <FaBuilding className="text-gray-400" />
                                                        )}
                                                    </div>
                                                    <div>
                                                        <div className="font-bold text-gray-800 text-sm leading-snug">
                                                            {i.nome}
                                                        </div>
                                                        <div className="text-[11px] text-blue-600 font-mono mt-0.5">
                                                            /secretarias/{i.slug}
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="text-sm font-bold text-gray-800">
                                                    {i.secretario || "A definir"}
                                                </div>
                                                <div className="text-[11px] text-gray-500">
                                                    {i.contato || "Secretário(a)"}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-xs text-gray-600 space-y-1.5 min-w-[240px]">
                                                <div className="flex items-start gap-1.5">
                                                    <FaMapMarkerAlt className="text-blue-600 shrink-0 mt-0.5" />
                                                    <span className="leading-snug">
                                                        {i.endereco || "Não informado"}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-1.5 text-[11px] text-gray-500">
                                                    <FaClock className="text-gray-400 shrink-0" />
                                                    <span>{i.horarioFuncionamento || "Horário padrão"}</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="space-y-1 text-[11px] text-gray-600">
                                                    <div className="flex items-center gap-1.5">
                                                        <FaPhone className="text-gray-400 shrink-0" />
                                                        <span>{i.telefone || "-"}</span>
                                                    </div>
                                                    <div className="flex items-center gap-1.5 break-all">
                                                        <FaEnvelope className="text-gray-400 shrink-0" />
                                                        <span>{i.email || "-"}</span>
                                                    </div>
                                                    <div className="pt-1">
                                                        <span className="inline-block px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-semibold border border-slate-200">
                                                            {servicosBanco.length > 0
                                                                ? `${servicosBanco.length} serviço(s) cadastrado(s)`
                                                                : "Sem serviços listados"}
                                                        </span>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                {i.ativa ? (
                                                    <span className="inline-flex items-center gap-1 text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full text-[10px] font-black uppercase">
                                                        <FaCheckCircle /> Ativa
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-full text-[10px] font-black uppercase">
                                                        <FaTimesCircle /> Inativa
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 text-right whitespace-nowrap">
                                                <div className="flex justify-end items-center gap-1.5">
                                                    <Link
                                                        href={`/secretarias/${i.slug}`}
                                                        target="_blank"
                                                        className="p-2 text-slate-600 hover:bg-slate-100 rounded-xl transition-all"
                                                        title="Visualizar página pública da secretaria"
                                                    >
                                                        <FaExternalLinkAlt size={13} />
                                                    </Link>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleOpenModal(i)}
                                                        className="px-3 py-1.5 text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-xl transition-all inline-flex items-center gap-1.5 cursor-pointer"
                                                        title="Editar secretaria"
                                                    >
                                                        <FaEdit size={13} />
                                                        Editar
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDelete(i.id)}
                                                        className="p-2 text-red-500 hover:bg-red-50 rounded-xl transition-all cursor-pointer"
                                                        title="Excluir secretaria"
                                                    >
                                                        <FaTrash size={14} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Modal Completo de Edição/Criação */}
            <AdminModal
                open={showModal}
                onClose={() => setShowModal(false)}
                subtitle="Estrutura Administrativa"
                title={editingId ? "Editar Secretaria Municipal" : "Cadastrar Nova Secretaria"}
                description="As alterações são refletidas na página pública da pasta, no Organograma e na Central da Transparência."
                maxWidth="4xl"
                footer={
                    <div className="flex items-center justify-end gap-3 w-full">
                        <button
                            type="button"
                            onClick={() => setShowModal(false)}
                            className="px-5 py-2.5 rounded-xl font-bold text-xs text-gray-600 hover:bg-gray-100 transition-all border border-gray-200 cursor-pointer"
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            form="form-secretaria-admin"
                            disabled={saving}
                            className="bg-blue-600 text-white px-6 py-2.5 rounded-xl font-bold text-xs shadow-sm hover:bg-[#0098d4] disabled:opacity-60 transition-all inline-flex items-center gap-2 cursor-pointer"
                        >
                            {saving && <FaSpinner className="animate-spin" />}
                            {saving ? "Salvando..." : "Salvar Secretaria"}
                        </button>
                    </div>
                }
            >
                <form id="form-secretaria-admin" onSubmit={handleSubmit} className="space-y-6">
                    {/* Seção 1: Identificação da Pasta */}
                    <div className="bg-slate-50/70 rounded-2xl p-5 border border-slate-200/80 space-y-4">
                        <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-2">
                            <FaBuilding className="text-blue-600" /> 1. Identificação da Pasta
                        </h3>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-1.5 md:col-span-2">
                                <label className="text-xs font-bold text-slate-700">
                                    Nome da Secretaria *
                                </label>
                                <input
                                    required
                                    value={form.nome}
                                    onChange={(e) => {
                                        const novoNome = e.target.value;
                                        setForm((prev) => ({
                                            ...prev,
                                            nome: novoNome,
                                            slug: !slugEditadoManual ? gerarSlug(novoNome) : prev.slug,
                                        }));
                                    }}
                                    className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-semibold focus:ring-2 focus:ring-blue-500/20 outline-none"
                                    placeholder="Ex: Secretaria Municipal de Saúde"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-slate-700">
                                    Slug da URL Pública (/secretarias/...)
                                </label>
                                <input
                                    required
                                    value={form.slug}
                                    onChange={(e) => {
                                        setSlugEditadoManual(true);
                                        setForm({ ...form, slug: gerarSlug(e.target.value) });
                                    }}
                                    className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-mono focus:ring-2 focus:ring-blue-500/20 outline-none"
                                    placeholder="saude"
                                />
                                {editingId && (
                                    <p className="text-[11px] text-amber-700">
                                        Alterar o slug muda o endereço público desta secretaria no site.
                                    </p>
                                )}
                            </div>

                            <div className="grid grid-cols-2 gap-3 items-start">
                                <div className="space-y-1.5">
                                    <label className="text-xs font-bold text-slate-700">
                                        Ordem de Exibição
                                    </label>
                                    <input
                                        type="number"
                                        value={form.ordem}
                                        onChange={(e) =>
                                            setForm({ ...form, ordem: Number(e.target.value) || 0 })
                                        }
                                        className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-semibold outline-none"
                                    />
                                </div>
                                <div className="pt-7">
                                    <label className="inline-flex items-center gap-2 cursor-pointer bg-white px-3 py-2.5 rounded-xl border border-slate-200 w-full">
                                        <input
                                            type="checkbox"
                                            checked={form.ativa}
                                            onChange={(e) =>
                                                setForm({ ...form, ativa: e.target.checked })
                                            }
                                            className="w-4 h-4 accent-blue-600 rounded"
                                        />
                                        <span className="text-xs font-bold text-slate-700">
                                            Ativa no Portal
                                        </span>
                                    </label>
                                </div>
                            </div>

                            <div className="space-y-1.5 md:col-span-2">
                                <label className="text-xs font-bold text-slate-700">
                                    Resumo Curto de Atendimento (Opcional — exibido no topo da página e cartões)
                                </label>
                                <textarea
                                    rows={2}
                                    value={form.resumoAtendimento}
                                    onChange={(e) =>
                                        setForm({ ...form, resumoAtendimento: e.target.value })
                                    }
                                    className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium focus:ring-2 focus:ring-blue-500/20 outline-none"
                                    placeholder="Frase curta descrevendo o atendimento presencial e serviços principais..."
                                />
                            </div>

                            <div className="md:col-span-2">
                                <ImageUpload
                                    label="Foto da Secretaria ou Titular (Opcional)"
                                    value={form.imagem}
                                    onChange={(url) => setForm({ ...form, imagem: url })}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Seção 2: Titular da Pasta e Atos Formais */}
                    <div className="bg-slate-50/70 rounded-2xl p-5 border border-slate-200/80 space-y-4">
                        <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-2">
                            <FaUserTie className="text-blue-600" /> 2. Titular da Pasta e Atos Formais
                        </h3>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-slate-700">
                                    Nome do Secretário(a) / Titular *
                                </label>
                                <input
                                    required
                                    value={form.secretario}
                                    onChange={(e) =>
                                        setForm({ ...form, secretario: e.target.value })
                                    }
                                    className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-semibold focus:ring-2 focus:ring-blue-500/20 outline-none"
                                    placeholder="Nome completo do titular"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-slate-700">
                                    Cargo do Titular
                                </label>
                                <input
                                    value={form.contato}
                                    onChange={(e) => setForm({ ...form, contato: e.target.value })}
                                    className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium focus:ring-2 focus:ring-blue-500/20 outline-none"
                                    placeholder="Ex: Secretário Municipal de Saúde"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-slate-700">
                                    Lei / Norma de Criação da Pasta
                                </label>
                                <input
                                    value={form.normaCriacao}
                                    onChange={(e) =>
                                        setForm({ ...form, normaCriacao: e.target.value })
                                    }
                                    className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium focus:ring-2 focus:ring-blue-500/20 outline-none"
                                    placeholder="Ex: Lei Complementar nº 16/2022"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-slate-700">
                                    Portaria / Ato de Nomeação do Titular
                                </label>
                                <input
                                    value={form.atoNomeacaoSecretario}
                                    onChange={(e) =>
                                        setForm({
                                            ...form,
                                            atoNomeacaoSecretario: e.target.value,
                                        })
                                    }
                                    className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium focus:ring-2 focus:ring-blue-500/20 outline-none"
                                    placeholder="Ex: Portaria nº 012/2025"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Seção 3: Canais de Atendimento e Localização */}
                    <div className="bg-slate-50/70 rounded-2xl p-5 border border-slate-200/80 space-y-4">
                        <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-2">
                            <FaMapMarkerAlt className="text-blue-600" /> 3. Canais de Atendimento e Localização
                        </h3>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-1.5 md:col-span-2">
                                <label className="text-xs font-bold text-slate-700">
                                    Endereço Completo de Atendimento
                                </label>
                                <input
                                    value={form.endereco}
                                    onChange={(e) =>
                                        setForm({ ...form, endereco: e.target.value })
                                    }
                                    className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-semibold focus:ring-2 focus:ring-blue-500/20 outline-none"
                                    placeholder="Praça Antônio Assunção, s/n, Centro – São Tomé/RN"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-slate-700">
                                    Horário de Expediente
                                </label>
                                <input
                                    value={form.horarioFuncionamento}
                                    onChange={(e) =>
                                        setForm({ ...form, horarioFuncionamento: e.target.value })
                                    }
                                    className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium focus:ring-2 focus:ring-blue-500/20 outline-none"
                                    placeholder="Segunda a Sexta-feira, das 07h às 13h"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-slate-700">
                                    Telefone / WhatsApp
                                </label>
                                <input
                                    value={form.telefone}
                                    onChange={(e) =>
                                        setForm({ ...form, telefone: e.target.value })
                                    }
                                    className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium focus:ring-2 focus:ring-blue-500/20 outline-none"
                                    placeholder="(84) 99211-5922"
                                />
                            </div>
                            <div className="space-y-1.5 md:col-span-2">
                                <label className="text-xs font-bold text-slate-700">
                                    E-mail Institucional
                                </label>
                                <input
                                    type="email"
                                    value={form.email}
                                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                                    className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium focus:ring-2 focus:ring-blue-500/20 outline-none"
                                    placeholder="setor@saotome.rn.gov.br"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Seção 4: Atribuições e Competências */}
                    <div className="bg-slate-50/70 rounded-2xl p-5 border border-slate-200/80 space-y-3">
                        <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-2">
                            <FaBalanceScale className="text-blue-600" /> 4. Sobre a Secretaria e Competências
                        </h3>
                        <textarea
                            rows={4}
                            value={form.descricao}
                            onChange={(e) => setForm({ ...form, descricao: e.target.value })}
                            className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm leading-relaxed focus:ring-2 focus:ring-blue-500/20 outline-none"
                            placeholder="Descreva as atribuições legais e competências desta secretaria..."
                        />
                    </div>

                    {/* Seção 5: Principais Serviços e Ações da Pasta */}
                    <div className="bg-slate-50/70 rounded-2xl p-5 border border-slate-200/80 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-2">
                                <FaListUl className="text-blue-600" /> 5. Principais Serviços e Ações da Pasta ({form.servicos.length})
                            </h3>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-2">
                            <input
                                type="text"
                                value={novoServico}
                                onChange={(e) => setNovoServico(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                        e.preventDefault();
                                        handleAdicionarServico();
                                    }
                                }}
                                placeholder="Ex: Atendimento presencial ao cidadão, emissão de certidões ou guias"
                                className="flex-1 bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500/20"
                            />
                            <button
                                type="button"
                                onClick={handleAdicionarServico}
                                className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                            >
                                <FaPlus size={11} /> Adicionar Serviço
                            </button>
                        </div>

                        {form.servicos.length === 0 ? (
                            <p className="text-xs text-slate-500 italic bg-white p-4 rounded-xl border border-dashed border-slate-200">
                                Nenhum serviço listado. Adicione os serviços ofertados por esta pasta acima.
                            </p>
                        ) : (
                            <div className="space-y-2">
                                {form.servicos.map((serv, idx) => (
                                    <div
                                        key={idx}
                                        className="flex items-center gap-2 bg-white p-2 rounded-xl border border-slate-200"
                                    >
                                        <span className="text-[11px] font-bold text-slate-400 w-6 text-center shrink-0">
                                            {idx + 1}.
                                        </span>
                                        <input
                                            type="text"
                                            value={serv}
                                            onChange={(e) =>
                                                handleAtualizarServico(idx, e.target.value)
                                            }
                                            className="flex-1 text-xs sm:text-sm font-medium text-slate-800 px-2 py-1 rounded-lg outline-none focus:bg-slate-50"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => handleMoverServico(idx, -1)}
                                            disabled={idx === 0}
                                            className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg disabled:opacity-30 cursor-pointer"
                                            title="Mover para cima"
                                        >
                                            <FaArrowUp size={11} />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleMoverServico(idx, 1)}
                                            disabled={idx === form.servicos.length - 1}
                                            className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg disabled:opacity-30 cursor-pointer"
                                            title="Mover para baixo"
                                        >
                                            <FaArrowDown size={11} />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleRemoverServico(idx)}
                                            className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg cursor-pointer"
                                            title="Remover serviço"
                                        >
                                            <FaTrash size={11} />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </form>
            </AdminModal>
        </div>
    );
}
