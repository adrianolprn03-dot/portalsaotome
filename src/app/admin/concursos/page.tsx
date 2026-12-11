"use client";
import { useState, useEffect } from "react";
import {
    FaUsers,
    FaPlus,
    FaEdit,
    FaTrash,
    FaSpinner,
    FaBriefcase,
    FaLock,
    FaCheckCircle,
    FaFileUpload,
    FaLink,
    FaExternalLinkAlt,
} from "react-icons/fa";
import toast from "react-hot-toast";
import AdminModal from "@/components/admin/AdminModal";
import DeclaracaoInexistenciaBanner from "@/components/admin/DeclaracaoInexistenciaBanner";

interface FaseAtoItem {
    tipo: string;
    titulo: string;
    data: string;
    url: string;
}

type Concurso = {
    id: string;
    titulo: string;
    linkEdital: string;
    tipo: string;
    vagas: string;
    descricao: string;
    dataPublicacao: string;
    status: string;
    ativo: boolean;
    fasesAtos?: string;
};

const TIPOS_ATO_CERTAME = [
    "Edital de Abertura",
    "Retificação",
    "Lista de Inscritos",
    "Resultado Preliminar",
    "Lista de Aprovados e Classificação",
    "Homologação",
    "Convocação",
    "Nomeação",
];

function safeParseFases(raw?: string | null): FaseAtoItem[] {
    if (!raw) return [];
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

export default function AdminConcursosPage() {
    const [items, setItems] = useState<Concurso[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [showModal, setShowModal] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [uploading, setUploading] = useState(false);
    const [uploadMode, setUploadMode] = useState<"url" | "file">("url");
    const [form, setForm] = useState({
        titulo: "",
        linkEdital: "",
        tipo: "Concurso Público",
        vagas: "",
        descricao: "",
        dataPublicacao: new Date().toISOString().split("T")[0],
        status: "aberto",
        ativo: true,
    });
    const [fasesAtos, setFasesAtos] = useState<FaseAtoItem[]>([]);
    const [novoAto, setNovoAto] = useState<FaseAtoItem>({
        tipo: "Lista de Aprovados e Classificação",
        titulo: "",
        data: new Date().toISOString().split("T")[0],
        url: "",
    });

    const fetchData = async () => {
        setLoading(true);
        try {
            const res = await fetch("/api/admin/concursos", { cache: "no-store" });
            const data = await res.json();
            setItems(Array.isArray(data) ? data : []);
        } catch {
            toast.error("Erro ao carregar");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const handleOpenModal = (item?: Concurso) => {
        if (item) {
            setEditingId(item.id);
            setForm({
                titulo: item.titulo,
                linkEdital: item.linkEdital || "",
                tipo: item.tipo || "Concurso Público",
                vagas: item.vagas || "",
                descricao: item.descricao || "",
                dataPublicacao: item.dataPublicacao
                    ? new Date(item.dataPublicacao).toISOString().split("T")[0]
                    : new Date().toISOString().split("T")[0],
                status: item.status,
                ativo: item.ativo,
            });
            setFasesAtos(safeParseFases(item.fasesAtos));
            setUploadMode(item.linkEdital?.startsWith("http") ? "url" : "file");
        } else {
            setEditingId(null);
            setForm({
                titulo: "",
                linkEdital: "",
                tipo: "Concurso Público",
                vagas: "",
                descricao: "",
                dataPublicacao: new Date().toISOString().split("T")[0],
                status: "aberto",
                ativo: true,
            });
            setFasesAtos([]);
            setUploadMode("url");
        }
        setShowModal(true);
    };

    const handleFileUpload = async (file: File) => {
        setUploading(true);
        const formData = new FormData();
        formData.append("file", file);

        try {
            const res = await fetch("/api/upload", {
                method: "POST",
                body: formData,
            });
            const data = await res.json();
            if (data.url) {
                setForm({ ...form, linkEdital: data.url });
                toast.success("Arquivo enviado com sucesso!");
            } else {
                toast.error("Erro no upload");
            }
        } catch {
            toast.error("Erro ao enviar arquivo");
        } finally {
            setUploading(false);
        }
    };

    const handleAddAto = () => {
        if (!novoAto.titulo.trim() || !novoAto.url.trim()) {
            toast.error("Informe o título e a URL/PDF do ato do certame.");
            return;
        }
        setFasesAtos([...fasesAtos, { ...novoAto }]);
        setNovoAto({
            tipo: "Lista de Aprovados e Classificação",
            titulo: "",
            data: new Date().toISOString().split("T")[0],
            url: "",
        });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const url = editingId ? `/api/admin/concursos/${editingId}` : "/api/admin/concursos";
            const method = editingId ? "PUT" : "POST";
            const res = await fetch(url, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    ...form,
                    fasesAtos,
                }),
            });

            if (res.ok) {
                toast.success("Salvo com sucesso");
                setShowModal(false);
                fetchData();
            } else {
                const errorData = await res.json();
                toast.error(errorData.error || "Erro ao salvar");
            }
        } catch (error) {
            console.error(error);
            toast.error("Erro de conexão");
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm("Tem certeza que deseja excluir este edital? Esta ação não pode ser desfeita.")) return;

        try {
            const res = await fetch(`/api/admin/concursos/${id}`, { method: "DELETE" });
            if (res.ok) {
                toast.success("Excluído com sucesso");
                fetchData();
            } else {
                toast.error("Erro ao excluir");
            }
        } catch {
            toast.error("Erro de conexão");
        }
    };

    const filteredItems = items.filter((i) => {
        const q = searchTerm.trim().toLowerCase();
        if (!q) return true;
        return (
            i.titulo.toLowerCase().includes(q) ||
            (i.tipo || "").toLowerCase().includes(q) ||
            (i.descricao || "").toLowerCase().includes(q)
        );
    });

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
                        <FaUsers className="text-blue-500" /> Concursos e Processos Seletivos (PNTP 6.6 / 6.7)
                    </h1>
                    <p className="text-gray-500 text-sm">
                        Gerencie editais, listas de aprovados, classificações, homologações e nomeações.
                    </p>
                </div>
                <button
                    onClick={() => handleOpenModal()}
                    className="bg-blue-600 text-white px-6 py-3 rounded-2xl font-black uppercase tracking-widest text-[10px] flex items-center gap-2 shadow-lg cursor-pointer"
                >
                    <FaPlus /> Novo Edital / Seleção
                </button>
            </div>

            <DeclaracaoInexistenciaBanner
                modulo="processo_seletivo"
                criterioPntp="6.6"
                tituloModulo="Concursos Públicos e Processos Seletivos (Critérios 6.6 e 6.7)"
                totalRegistrosAtuais={loading ? undefined : items.length}
            />

            <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="p-6 border-b border-gray-50">
                    <input
                        type="text"
                        placeholder="Buscar..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="bg-gray-50 border border-gray-100 rounded-xl px-4 py-2 text-sm"
                    />
                </div>
                <table className="w-full text-left">
                    <thead>
                        <tr className="bg-gray-50 text-gray-400 text-[10px] font-black uppercase tracking-widest">
                            <th className="px-6 py-4">Título / Tipo / Atos</th>
                            <th className="px-6 py-4">Vagas</th>
                            <th className="px-6 py-4">Status</th>
                            <th className="px-6 py-4 text-right">Ações</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                        {filteredItems.map((i) => {
                            const atosCount = safeParseFases(i.fasesAtos).length;
                            return (
                                <tr key={i.id} className="hover:bg-gray-50 group transition-colors">
                                    <td className="px-6 py-4">
                                        <div className="flex flex-wrap items-center gap-2 mb-1">
                                            <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px] font-bold uppercase">
                                                {i.tipo}
                                            </span>
                                            {atosCount > 0 && (
                                                <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                                                    {atosCount} ato(s) (6.7)
                                                </span>
                                            )}
                                        </div>
                                        <div className="font-bold text-gray-700">{i.titulo}</div>
                                        {i.descricao && (
                                            <div className="text-[10px] text-gray-500 line-clamp-1 italic mb-1">
                                                {i.descricao}
                                            </div>
                                        )}
                                        <div className="text-[10px] text-gray-400 flex items-center gap-1">
                                            <FaLink className="text-[8px]" />{" "}
                                            {i.linkEdital
                                                ? i.linkEdital.length > 40
                                                    ? i.linkEdital.substring(0, 40) + "..."
                                                    : i.linkEdital
                                                : "Sem edital"}
                                        </div>
                                    </td>

                                    <td className="px-6 py-4 text-xs font-bold text-gray-500">{i.vagas}</td>
                                    <td className="px-6 py-4">
                                        {i.status === "aberto" ? (
                                            <span className="text-emerald-500 text-[10px] font-black uppercase">
                                                <FaCheckCircle className="inline mr-1" /> Aberto
                                            </span>
                                        ) : (
                                            <span className="text-gray-400 text-[10px] font-black uppercase">
                                                <FaLock className="inline mr-1" /> Encerrado
                                            </span>
                                        )}
                                    </td>
                                    <td className="px-6 py-4 text-right opacity-0 group-hover:opacity-100 transition-opacity">
                                        <button
                                            onClick={() => handleOpenModal(i)}
                                            className="text-blue-600 p-2 hover:bg-blue-50 rounded-lg transition-colors"
                                            title="Editar"
                                        >
                                            <FaEdit />
                                        </button>
                                        <button
                                            onClick={() => handleDelete(i.id)}
                                            className="text-red-500 p-2 hover:bg-red-50 rounded-lg transition-colors"
                                            title="Excluir"
                                        >
                                            <FaTrash />
                                        </button>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            <AdminModal
                open={showModal}
                onClose={() => setShowModal(false)}
                title={editingId ? "Editar Concurso / Seleção" : "Novo Edital / Processo Seletivo"}
                maxWidth="lg"
                footer={
                    <>
                        <button
                            type="button"
                            onClick={() => setShowModal(false)}
                            className="px-5 py-2.5 bg-white border border-gray-200 text-gray-600 font-black uppercase text-[10px] rounded-xl hover:bg-gray-100"
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            form="form-concurso"
                            className="bg-blue-600 text-white px-6 py-2.5 rounded-xl font-black uppercase text-[10px] hover:bg-[#0098d4] shadow-md"
                        >
                            Salvar
                        </button>
                    </>
                }
            >
                <form id="form-concurso" onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="md:col-span-2 space-y-1">
                            <label className="text-[10px] font-black uppercase text-gray-400 ml-2">
                                Título do Processo
                            </label>
                            <input
                                required
                                placeholder="Ex: Concurso Público 001/2026"
                                value={form.titulo}
                                onChange={(e) => setForm({ ...form, titulo: e.target.value })}
                                className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase text-gray-400 ml-2">
                                Modalidade / Tipo
                            </label>
                            <select
                                value={form.tipo}
                                onChange={(e) => setForm({ ...form, tipo: e.target.value })}
                                className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold outline-none"
                            >
                                <option value="Concurso Público">Concurso Público</option>
                                <option value="Processo Seletivo Simplificado (PSS)">
                                    Processo Seletivo Simplificado (PSS)
                                </option>
                            </select>
                        </div>
                    </div>

                    <div className="space-y-3">
                        <label className="text-[10px] font-black uppercase text-gray-400 ml-2">
                            Edital Principal (Critério 6.6)
                        </label>
                        <div className="flex bg-gray-100 p-1 rounded-xl">
                            <button
                                type="button"
                                onClick={() => setUploadMode("url")}
                                className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-[10px] font-black uppercase transition-all ${
                                    uploadMode === "url"
                                        ? "bg-white text-blue-600 shadow-sm"
                                        : "text-gray-400 hover:text-gray-600"
                                }`}
                            >
                                <FaLink /> Link Externo
                            </button>
                            <button
                                type="button"
                                onClick={() => setUploadMode("file")}
                                className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-[10px] font-black uppercase transition-all ${
                                    uploadMode === "file"
                                        ? "bg-white text-blue-600 shadow-sm"
                                        : "text-gray-400 hover:text-gray-600"
                                }`}
                            >
                                <FaFileUpload /> Upload PDF
                            </button>
                        </div>

                        {uploadMode === "url" ? (
                            <input
                                required
                                placeholder="https://..."
                                value={form.linkEdital}
                                onChange={(e) => setForm({ ...form, linkEdital: e.target.value })}
                                className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                            />
                        ) : (
                            <div className="space-y-2">
                                {!form.linkEdital ? (
                                    <label className="flex flex-col items-center justify-center w-full h-28 border-2 border-dashed border-gray-200 rounded-2xl hover:bg-gray-50 hover:border-blue-400 transition-all cursor-pointer group">
                                        <div className="flex flex-col items-center justify-center pt-4 pb-4">
                                            {uploading ? (
                                                <FaSpinner className="text-2xl text-blue-500 animate-spin" />
                                            ) : (
                                                <>
                                                    <FaFileUpload className="text-2xl text-gray-300 group-hover:text-blue-500 mb-2 transition-colors" />
                                                    <p className="text-[10px] font-black uppercase text-gray-400 group-hover:text-blue-600 transition-colors">
                                                        Selecionar PDF
                                                    </p>
                                                </>
                                            )}
                                        </div>
                                        <input
                                            type="file"
                                            accept=".pdf"
                                            className="hidden"
                                            onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0])}
                                            disabled={uploading}
                                        />
                                    </label>
                                ) : (
                                    <div className="flex items-center justify-between p-4 bg-blue-50 border border-blue-100 rounded-2xl">
                                        <div className="flex items-center gap-3 overflow-hidden">
                                            <div className="bg-blue-600 p-2 rounded-lg text-white">
                                                <FaFileUpload />
                                            </div>
                                            <div className="overflow-hidden">
                                                <p className="text-[10px] font-black uppercase text-blue-600 truncate">
                                                    Arquivo Carregado
                                                </p>
                                                <p className="text-xs font-bold text-gray-600 truncate">
                                                    {form.linkEdital.split("/").pop()}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex gap-2">
                                            <a
                                                href={form.linkEdital}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="p-2 text-blue-600 hover:bg-blue-100 rounded-lg transition-colors"
                                            >
                                                <FaExternalLinkAlt size={12} />
                                            </a>
                                            <button
                                                type="button"
                                                onClick={() => setForm({ ...form, linkEdital: "" })}
                                                className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                                            >
                                                <FaTrash size={12} />
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    <div className="space-y-1">
                        <label className="text-[10px] font-black uppercase text-gray-400 ml-2">
                            Descrição / Resumo
                        </label>
                        <textarea
                            placeholder="Breve descrição sobre o concurso ou seleção..."
                            value={form.descricao}
                            onChange={(e) => setForm({ ...form, descricao: e.target.value })}
                            rows={2}
                            className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold outline-none focus:ring-2 focus:ring-blue-500/20 transition-all resize-none"
                        />
                    </div>

                    <div className="grid grid-cols-3 gap-4">
                        <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase text-gray-400 ml-2">Vagas</label>
                            <input
                                placeholder="Ex: 50 + CR"
                                value={form.vagas}
                                onChange={(e) => setForm({ ...form, vagas: e.target.value })}
                                className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold outline-none"
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase text-gray-400 ml-2">Data</label>
                            <input
                                type="date"
                                required
                                min="2000-01-01"
                                max="2099-12-31"
                                value={form.dataPublicacao}
                                onChange={(e) => setForm({ ...form, dataPublicacao: e.target.value })}
                                className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold outline-none"
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase text-gray-400 ml-2">Status</label>
                            <select
                                value={form.status}
                                onChange={(e) => setForm({ ...form, status: e.target.value })}
                                className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm font-bold outline-none"
                            >
                                <option value="aberto">Aberto</option>
                                <option value="encerrado">Encerrado</option>
                            </select>
                        </div>
                    </div>

                    {/* Demais Atos do Certame: Aprovados, Classificações e Nomeações (Critério 6.7) */}
                    <div className="border-t border-gray-100 pt-4 space-y-3">
                        <label className="text-[10px] font-black uppercase text-emerald-700 block">
                            Demais Atos do Certame — Aprovados, Classificações, Homologações e Nomeações (Critério 6.7)
                        </label>
                        <div className="bg-gray-50 p-3 rounded-2xl border border-gray-200 grid grid-cols-1 md:grid-cols-4 gap-2 items-end">
                            <select
                                value={novoAto.tipo}
                                onChange={(e) => setNovoAto({ ...novoAto, tipo: e.target.value })}
                                className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold"
                            >
                                {TIPOS_ATO_CERTAME.map((t) => (
                                    <option key={t} value={t}>
                                        {t}
                                    </option>
                                ))}
                            </select>
                            <input
                                type="text"
                                placeholder="Título (Ex: Lista Final de Aprovados)"
                                value={novoAto.titulo}
                                onChange={(e) => setNovoAto({ ...novoAto, titulo: e.target.value })}
                                className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs"
                            />
                            <input
                                type="date"
                                value={novoAto.data}
                                onChange={(e) => setNovoAto({ ...novoAto, data: e.target.value })}
                                className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs"
                            />
                            <div className="flex gap-1.5">
                                <input
                                    type="url"
                                    placeholder="URL do PDF..."
                                    value={novoAto.url}
                                    onChange={(e) => setNovoAto({ ...novoAto, url: e.target.value })}
                                    className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs flex-1 min-w-0"
                                />
                                <button
                                    type="button"
                                    onClick={handleAddAto}
                                    className="px-3 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold shrink-0"
                                >
                                    <FaPlus />
                                </button>
                            </div>
                        </div>

                        {fasesAtos.length > 0 && (
                            <div className="space-y-1.5 max-h-40 overflow-y-auto">
                                {fasesAtos.map((ato, idx) => (
                                    <div
                                        key={idx}
                                        className="flex items-center justify-between gap-2 p-2.5 bg-white border border-gray-200 rounded-xl text-xs"
                                    >
                                        <div className="min-w-0">
                                            <span className="font-bold text-emerald-700 mr-2">[{ato.tipo}]</span>
                                            <span className="font-semibold text-gray-800">{ato.titulo}</span>
                                            <span className="text-gray-400 ml-2">({ato.data})</span>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setFasesAtos(fasesAtos.filter((_, i) => i !== idx))}
                                            className="text-rose-500 hover:text-rose-700 p-1 shrink-0"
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
