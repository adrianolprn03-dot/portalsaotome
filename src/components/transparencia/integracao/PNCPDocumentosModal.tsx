"use client";
import { useState, useCallback } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
    FileText, Download, ExternalLink, X, ChevronDown,
    Loader2, AlertCircle, FolderOpen, File, BookOpen, RefreshCw
} from "lucide-react";

const CNPJ_PADRAO_SAO_TOME = "08080210000149";

interface PNCPArquivo {
    id?: string;
    uri: string;
    url: string;
    statusAtivo: boolean;
    sequencialDocumento: number;
    titulo: string;
    tipoDocumentoNome: string;
    tipoDocumentoDescricao?: string;
    faseClassificada?: string | null;
    dataPublicacaoPncp: string | null;
    origem?: string;
}

interface Props {
    anoCompra: number;
    sequencialCompra: number;
    numeroCompra: string;
    objetoCompra: string;
    licitacaoId?: string;
    cnpjOrgao?: string | null;
    linkPncp?: string | null;
    numeroControlePncp?: string | null;
    quantidadeDocumentos?: number;
    buttonLabel?: string;
    buttonClassName?: string;
}

const TIPO_ICONE: Record<string, { cor: string; label: string }> = {
    "Edital":        { cor: "bg-blue-50 text-blue-600 border-blue-100",   label: "Edital" },
    "Anexo":         { cor: "bg-purple-50 text-purple-600 border-purple-100", label: "Anexo" },
    "Ata":           { cor: "bg-green-50 text-green-600 border-green-100", label: "Ata" },
    "Contrato":      { cor: "bg-orange-50 text-orange-600 border-orange-100", label: "Contrato" },
    "Resultado":     { cor: "bg-emerald-50 text-emerald-600 border-emerald-100", label: "Resultado" },
    "Impugnação":    { cor: "bg-red-50 text-red-600 border-red-100", label: "Impugnação" },
};

function getTipoConfig(tipoNome: string) {
    return TIPO_ICONE[tipoNome] ?? { cor: "bg-slate-50 text-slate-600 border-slate-100", label: tipoNome || "Documento" };
}

function formatarNumeroProcesso(numeroCompra: string, anoCompra: number) {
    const clean = (numeroCompra || "").trim();
    if (!clean) return String(anoCompra || "");
    if (clean.includes(`/${anoCompra}`) || clean.includes(`-${anoCompra}`)) return clean;
    return anoCompra ? `${clean}/${anoCompra}` : clean;
}

export default function PNCPDocumentosModal({
    anoCompra,
    sequencialCompra,
    numeroCompra,
    objetoCompra,
    licitacaoId,
    cnpjOrgao,
    linkPncp,
    numeroControlePncp,
    quantidadeDocumentos,
    buttonLabel = "Ver Documentos",
    buttonClassName,
}: Props) {
    const [aberto, setAberto] = useState(false);
    const [arquivos, setArquivos] = useState<PNCPArquivo[]>([]);
    const [carregado, setCarregado] = useState(false);
    const [loading, setLoading] = useState(false);
    const [erro, setErro] = useState<string | null>(null);
    const [fonteConsultada, setFonteConsultada] = useState(false);
    const [hasPncpId, setHasPncpId] = useState(Boolean(sequencialCompra > 0 || numeroControlePncp || linkPncp));
    const [resolvedLicitacaoId, setResolvedLicitacaoId] = useState<string | null>(licitacaoId ?? null);
    const [resolvedLinkPncp, setResolvedLinkPncp] = useState<string | null>(linkPncp ?? null);
    const [pdfAberto, setPdfAberto] = useState<PNCPArquivo | null>(null);
    const [pdfCarregando, setPdfCarregando] = useState(false);

    const cnpjLimpo = (cnpjOrgao || CNPJ_PADRAO_SAO_TOME).replace(/\D/g, "") || CNPJ_PADRAO_SAO_TOME;

    const carregarArquivos = useCallback(async (force = false) => {
        if ((carregado && !force) || loading) return;
        setLoading(true);
        setErro(null);
        try {
            const qs = new URLSearchParams();
            if (licitacaoId) qs.set("licitacaoId", licitacaoId);
            if (numeroControlePncp) qs.set("numeroControlePncp", numeroControlePncp);
            if (anoCompra) qs.set("ano", String(anoCompra));
            if (sequencialCompra) qs.set("seq", String(sequencialCompra));
            qs.set("cnpj", cnpjLimpo);

            const res = await fetch(`/api/integracao/pncp/arquivos?${qs.toString()}`, { cache: "no-store" });
            const data = await res.json().catch(() => null);

            if (!res.ok || !data || data.fonteConsultada === false) {
                setFonteConsultada(false);
                setErro(data?.error || "Não foi possível consultar os documentos do processo no momento.");
                return;
            }

            const lista: PNCPArquivo[] = Array.isArray(data)
                ? data
                : Array.isArray(data.documentos)
                ? data.documentos
                : [];

            setArquivos(lista.filter((a) => a.statusAtivo !== false && (a.url || a.uri)));
            setFonteConsultada(Boolean(Array.isArray(data) || data.fonteConsultada));
            setCarregado(true);
            if (!Array.isArray(data)) {
                if (data.licitacaoId) setResolvedLicitacaoId(data.licitacaoId);
                if (data.linkPncp) setResolvedLinkPncp(data.linkPncp);
                if (typeof data.hasPncpId === "boolean") setHasPncpId(data.hasPncpId);
            }
        } catch {
            setFonteConsultada(false);
            setErro("Falha de conexão ao consultar os documentos do processo.");
        } finally {
            setLoading(false);
        }
    }, [anoCompra, sequencialCompra, licitacaoId, numeroControlePncp, cnpjLimpo, carregado, loading]);

    function abrirPainel() {
        setAberto(true);
        carregarArquivos(false);
    }

    function fecharPainel() {
        setAberto(false);
        setPdfAberto(null);
    }

    function getUrlArquivo(arquivo: PNCPArquivo) {
        return arquivo.url || arquivo.uri;
    }

    const linkPncpFinal =
        resolvedLinkPncp ||
        (anoCompra && sequencialCompra > 0
            ? `https://pncp.gov.br/app/editais/${cnpjLimpo}/${anoCompra}/${sequencialCompra}`
            : null);

    return (
        <>
            {/* Botão disparador */}
            <button
                type="button"
                onClick={abrirPainel}
                className={
                    buttonClassName ||
                    "flex items-center gap-2 bg-slate-100 text-slate-700 border border-slate-200 px-5 py-2.5 rounded-2xl text-[9px] font-black uppercase tracking-widest hover:bg-slate-200 hover:scale-105 transition-all"
                }
            >
                <FolderOpen size={12} />
                <span>{buttonLabel}</span>
                {typeof quantidadeDocumentos === "number" && quantidadeDocumentos > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-[#01b0ef]/15 text-[#0077a8] text-[9px] font-black">
                        {quantidadeDocumentos}
                    </span>
                )}
                <ChevronDown size={10} className={`transition-transform ${aberto ? "rotate-180" : ""}`} />
            </button>

            {/* Modal / Drawer */}
            <AnimatePresence>
                {aberto && (
                    <>
                        {/* Overlay */}
                        <motion.div
                            key="overlay"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={fecharPainel}
                            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50"
                        />

                        {/* Painel lateral */}
                        <motion.aside
                            key="painel"
                            initial={{ x: "100%" }}
                            animate={{ x: 0 }}
                            exit={{ x: "100%" }}
                            transition={{ type: "spring", stiffness: 300, damping: 30 }}
                            className="fixed right-0 top-0 h-full w-full max-w-2xl bg-white shadow-2xl z-50 flex flex-col"
                        >
                            {/* Cabeçalho */}
                            <div className="flex items-start justify-between gap-4 p-5 sm:p-6 border-b-4 border-[#fdb913] bg-gradient-to-r from-[#01b0ef] via-[#1dc0fa] to-[#0098d4] text-white shrink-0">
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-3 mb-2">
                                        <div className="w-9 h-9 bg-[#fdb913] text-slate-900 rounded-xl flex items-center justify-center shrink-0">
                                            <FileText size={18} />
                                        </div>
                                        <div>
                                            <p className="text-[10px] font-black uppercase tracking-widest text-white/95">
                                                Processo Nº {formatarNumeroProcesso(numeroCompra, anoCompra)}
                                            </p>
                                            <h2 className="text-sm font-black">Documentos do Processo</h2>
                                        </div>
                                    </div>
                                    <p className="text-xs text-white/90 line-clamp-2 sm:ml-12">
                                        {objetoCompra}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    aria-label="Fechar painel de documentos"
                                    onClick={fecharPainel}
                                    className="p-2 bg-white/20 rounded-xl hover:bg-white/30 transition-colors shrink-0"
                                >
                                    <X size={18} />
                                </button>
                            </div>

                            {/* Conteúdo principal */}
                            <div className="flex-1 overflow-y-auto">
                                {/* Visualizador PDF */}
                                <AnimatePresence>
                                    {pdfAberto && (
                                        <motion.div
                                            key="pdf-viewer"
                                            initial={{ opacity: 0, height: 0 }}
                                            animate={{ opacity: 1, height: "58vh" }}
                                            exit={{ opacity: 0, height: 0 }}
                                            className="relative border-b border-slate-100 bg-slate-50 overflow-hidden"
                                        >
                                            <div className="absolute top-0 left-0 right-0 z-10 flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-white/95 backdrop-blur-md border-b border-slate-100 shadow-sm">
                                                <div className="flex items-center gap-2 min-w-0 flex-1">
                                                    <BookOpen size={14} className="text-slate-500 shrink-0" />
                                                    <p className="text-xs font-bold text-slate-700 truncate">
                                                        {pdfAberto.titulo}
                                                    </p>
                                                </div>
                                                <div className="flex items-center gap-2 shrink-0">
                                                    <a
                                                        href={getUrlArquivo(pdfAberto)}
                                                        download={pdfAberto.titulo}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="flex items-center gap-1.5 px-3 py-1.5 bg-[#01b0ef] text-white rounded-xl text-[10px] font-black uppercase tracking-wider hover:bg-[#0098d4] transition-colors"
                                                    >
                                                        <Download size={11} /> Baixar
                                                    </a>
                                                    <a
                                                        href={getUrlArquivo(pdfAberto)}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 text-slate-700 rounded-xl text-[10px] font-black uppercase tracking-wider hover:bg-slate-200 transition-colors"
                                                    >
                                                        <ExternalLink size={11} /> Abrir
                                                    </a>
                                                    <button
                                                        type="button"
                                                        aria-label="Fechar visualização do PDF"
                                                        onClick={() => setPdfAberto(null)}
                                                        className="p-1.5 bg-slate-100 rounded-xl hover:bg-red-50 hover:text-red-600 transition-colors"
                                                    >
                                                        <X size={14} />
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="pt-12 h-full relative">
                                                {pdfCarregando && (
                                                    <div className="absolute inset-0 flex items-center justify-center bg-slate-50 z-10">
                                                        <div className="text-center">
                                                            <Loader2 className="w-10 h-10 animate-spin text-blue-500 mx-auto mb-3" />
                                                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                                                Carregando documento...
                                                            </p>
                                                        </div>
                                                    </div>
                                                )}
                                                <iframe
                                                    key={`${pdfAberto.sequencialDocumento}-${getUrlArquivo(pdfAberto)}`}
                                                    src={`https://docs.google.com/gview?url=${encodeURIComponent(getUrlArquivo(pdfAberto))}&embedded=true`}
                                                    className="w-full h-full border-0"
                                                    onLoad={() => setPdfCarregando(false)}
                                                    title={pdfAberto.titulo}
                                                />
                                            </div>
                                        </motion.div>
                                    )}
                                </AnimatePresence>

                                {/* Lista de documentos */}
                                <div className="p-5 sm:p-6 space-y-3">
                                    {loading && (
                                        <div className="flex flex-col items-center justify-center py-16 text-slate-400">
                                            <Loader2 className="w-8 h-8 animate-spin mb-3 text-[#01b0ef]" />
                                            <p className="text-[10px] font-black uppercase tracking-widest">
                                                Consultando documentos do processo...
                                            </p>
                                        </div>
                                    )}

                                    {!loading && erro && (
                                        <div className="flex flex-col items-start gap-3 p-5 bg-red-50 rounded-2xl border border-red-200">
                                            <div className="flex items-start gap-3">
                                                <AlertCircle size={18} className="text-red-500 shrink-0 mt-0.5" />
                                                <div>
                                                    <p className="text-sm text-red-800 font-bold">Erro ao consultar documentos</p>
                                                    <p className="text-xs text-red-700 mt-1">{erro}</p>
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => carregarArquivos(true)}
                                                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-red-600 text-white text-[10px] font-black uppercase tracking-wider hover:bg-red-700 transition-colors"
                                            >
                                                <RefreshCw size={12} /> Tentar novamente
                                            </button>
                                        </div>
                                    )}

                                    {!loading && !erro && fonteConsultada && arquivos.length === 0 && (
                                        <div className="text-center py-16 px-4">
                                            <div className="w-16 h-16 bg-slate-50 rounded-3xl flex items-center justify-center mx-auto mb-4">
                                                <File size={28} className="text-slate-300" />
                                            </div>
                                            <p className="text-xs font-black text-slate-500 uppercase tracking-widest mb-2">
                                                Nenhum documento localizado para este processo
                                            </p>
                                            <p className="text-xs text-slate-500 max-w-md mx-auto">
                                                {hasPncpId
                                                    ? "A consulta ao PNCP e ao repositório local foi concluída e nenhum anexo foi publicado até o momento."
                                                    : "Não há anexos publicados localmente para este cadastro histórico."}
                                            </p>
                                            {linkPncpFinal && (
                                                <a
                                                    href={linkPncpFinal}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="inline-flex items-center gap-2 mt-6 px-5 py-2.5 bg-slate-900 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-600 transition-colors"
                                                >
                                                    Verificar no PNCP <ExternalLink size={11} />
                                                </a>
                                            )}
                                        </div>
                                    )}

                                    {!loading && !erro && arquivos.length > 0 && (
                                        <>
                                            <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3">
                                                {arquivos.length} documento{arquivos.length !== 1 ? "s" : ""} disponíve{arquivos.length !== 1 ? "is" : "l"}
                                            </p>
                                            {[
                                                {
                                                    titulo: "Fase Interna / Preparatória",
                                                    lista: arquivos.filter((a) => a.faseClassificada === "interna"),
                                                },
                                                {
                                                    titulo: "Fase Externa / Sessão e Homologação",
                                                    lista: arquivos.filter((a) => a.faseClassificada === "externa"),
                                                },
                                                {
                                                    titulo: "Documentos Gerais / Complementares",
                                                    lista: arquivos.filter(
                                                        (a) => a.faseClassificada !== "interna" && a.faseClassificada !== "externa"
                                                    ),
                                                },
                                            ].map((grupo) =>
                                                grupo.lista.length > 0 ? (
                                                    <div key={grupo.titulo} className="space-y-2.5 mb-5">
                                                        <h4 className="text-[11px] font-black uppercase tracking-wider text-slate-600 border-b border-slate-100 pb-1">
                                                            {grupo.titulo} ({grupo.lista.length})
                                                        </h4>
                                                        {grupo.lista.map((arquivo, idx) => {
                                                            const cfg = getTipoConfig(arquivo.tipoDocumentoNome);
                                                            const chave = arquivo.id || `${arquivo.sequencialDocumento}-${idx}`;
                                                            const ativo =
                                                                pdfAberto?.sequencialDocumento === arquivo.sequencialDocumento &&
                                                                getUrlArquivo(pdfAberto) === getUrlArquivo(arquivo);
                                                            const fileUrl = getUrlArquivo(arquivo);
                                                            return (
                                                                <motion.div
                                                                    key={chave}
                                                                    layout
                                                                    className={`group flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 p-4 rounded-2xl border transition-all cursor-pointer ${
                                                                        ativo
                                                                            ? "border-blue-300 bg-blue-50/70 shadow-md shadow-blue-100"
                                                                            : "border-slate-200 bg-white hover:border-[#01b0ef]/50 hover:shadow-sm"
                                                                    }`}
                                                                    onClick={() => {
                                                                        setPdfAberto(ativo ? null : arquivo);
                                                                        setPdfCarregando(true);
                                                                    }}
                                                                >
                                                                    <div className="flex items-start gap-3 flex-1 min-w-0">
                                                                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center border shrink-0 ${cfg.cor}`}>
                                                                            <FileText size={16} />
                                                                        </div>
                                                                        <div className="flex-1 min-w-0">
                                                                            <p className="text-sm font-bold text-slate-800 break-words group-hover:text-blue-700 transition-colors">
                                                                                {arquivo.titulo}
                                                                            </p>
                                                                            <div className="flex flex-wrap items-center gap-2 mt-1">
                                                                                <span className={`text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full border ${cfg.cor}`}>
                                                                                    {cfg.label}
                                                                                </span>
                                                                                {arquivo.origem && (
                                                                                    <span className="text-[10px] font-bold text-slate-500">
                                                                                        {arquivo.origem}
                                                                                    </span>
                                                                                )}
                                                                                {arquivo.dataPublicacaoPncp && (
                                                                                    <span className="text-[10px] text-slate-400">
                                                                                        {new Date(arquivo.dataPublicacaoPncp).toLocaleDateString("pt-BR")}
                                                                                    </span>
                                                                                )}
                                                                            </div>
                                                                        </div>
                                                                    </div>

                                                                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                                                                        <a
                                                                            href={fileUrl}
                                                                            download={arquivo.titulo}
                                                                            target="_blank"
                                                                            rel="noopener noreferrer"
                                                                            onClick={(e) => e.stopPropagation()}
                                                                            title="Baixar arquivo"
                                                                            className="inline-flex items-center gap-1.5 px-3 py-2 text-slate-700 bg-slate-100 hover:bg-[#01b0ef] hover:text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-colors"
                                                                        >
                                                                            <Download size={12} /> Baixar
                                                                        </a>
                                                                        <a
                                                                            href={fileUrl}
                                                                            target="_blank"
                                                                            rel="noopener noreferrer"
                                                                            onClick={(e) => e.stopPropagation()}
                                                                            title="Abrir em nova aba"
                                                                            className="inline-flex items-center gap-1.5 px-3 py-2 text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-xl text-[10px] font-black uppercase tracking-wider transition-colors"
                                                                        >
                                                                            <ExternalLink size={12} /> Abrir
                                                                        </a>
                                                                    </div>
                                                                </motion.div>
                                                            );
                                                        })}
                                                    </div>
                                                ) : null
                                            )}
                                        </>
                                    )}
                                </div>
                            </div>

                            {/* Rodapé */}
                            <div className="shrink-0 px-5 sm:px-6 py-4 border-t border-slate-100 bg-slate-50">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <p className="text-[10px] text-slate-500 uppercase tracking-wider font-bold">
                                        Prefeitura de São Tomé/RN · PNCP
                                    </p>
                                    <div className="flex flex-wrap items-center gap-4">
                                        {resolvedLicitacaoId && (
                                            <Link
                                                href={`/transparencia/licitacoes/${resolvedLicitacaoId}`}
                                                onClick={fecharPainel}
                                                className="text-[10px] font-black text-slate-700 hover:text-[#01b0ef] uppercase tracking-wider transition-colors"
                                            >
                                                Página do Processo
                                            </Link>
                                        )}
                                        {linkPncpFinal && (
                                            <a
                                                href={linkPncpFinal}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="flex items-center gap-1.5 text-[10px] font-black text-blue-600 hover:text-blue-800 uppercase tracking-wider transition-colors"
                                            >
                                                Ver no PNCP <ExternalLink size={11} />
                                            </a>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </motion.aside>
                    </>
                )}
            </AnimatePresence>
        </>
    );
}
