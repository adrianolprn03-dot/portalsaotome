"use client";
import { useState, useEffect, useMemo } from "react";
import {
    FaSpinner,
    FaCalendar,
    FaDownload,
    FaCheckCircle,
    FaTimesCircle,
    FaArrowRight,
    FaBriefcase,
    FaWallet,
} from "react-icons/fa";
import { FaFileSignature, FaMagnifyingGlass } from "react-icons/fa6";
import { motion, AnimatePresence } from "framer-motion";
import PageHeader from "@/components/PageHeader";
import TransparencyFilters from "@/components/transparencia/TransparencyFilters";
import DataAtualizacao from "@/components/transparencia/DataAtualizacao";
import DeclaracaoInexistenciaCard from "@/components/transparencia/DeclaracaoInexistenciaCard";
import { exportToCSV, exportToJSON, exportToPDF, exportToXLSX } from "@/lib/exportUtils";
import BannerPNTP from "@/components/transparencia/BannerPNTP";
import { MUNICIPIO } from "@/config/municipio";

type Ata = {
    id: string;
    numero: string;
    tipoRegistro: "propria" | "adesao";
    objeto: string;
    fornecedor: string;
    cnpj: string;
    valor: number;
    dataRegistro: string;
    dataVencimento: string;
    secretaria: string;
    status: "vigente" | "vencida" | "cancelada";
    arquivoUrl?: string | null;
    hrefDetalhes?: string | null;
    atualizadoEm?: string | null;
};

const statusConfig: Record<string, { label: string; cor: string }> = {
    vigente: { label: "Vigente", cor: "bg-emerald-50 text-emerald-700 border-emerald-100" },
    vencida: { label: "Vencida", cor: "bg-slate-50 text-slate-600 border-slate-200" },
    cancelada: { label: "Cancelada", cor: "bg-rose-50 text-rose-700 border-rose-100" },
};

function fmt(v: number) {
    return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function extrairPrimeiroArquivoLicitacao(lic: any): string | null {
    if (lic.contratos?.[0]?.instrumentoIntegralUrl) return lic.contratos[0].instrumentoIntegralUrl;
    if (lic.editalUrl) return lic.editalUrl;
    for (const raw of [lic.fasesDocumentos, lic.documentos]) {
        if (!raw) continue;
        try {
            const arr = typeof raw === "string" ? JSON.parse(raw) : raw;
            if (Array.isArray(arr) && arr.length > 0 && arr[0]?.url) {
                return arr[0].url;
            }
        } catch {
            // Ignora JSON inválido
        }
    }
    return null;
}

export default function AtasRegistroClient() {
    const [atas, setAtas] = useState<Ata[]>([]);
    const [loading, setLoading] = useState(true);
    const [busca, setBusca] = useState("");
    const [ano, setAno] = useState("");
    const [statusFiltro, setStatusFiltro] = useState("");
    const [tipoFiltro, setTipoFiltro] = useState<"" | "propria" | "adesao">("");

    const anosDisponiveis = useMemo(() => {
        const atual = new Date().getFullYear();
        const list: string[] = [];
        for (let y = atual; y >= 2021; y--) list.push(String(y));
        return list;
    }, []);

    useEffect(() => {
        let ativo = true;
        async function fetchAtas() {
            setLoading(true);
            try {
                const licParams = new URLSearchParams({ ataRegistroPreco: "true" });
                const docParams = new URLSearchParams({ tipo: "Ata de Registro de Preços,Ata SRP,Adesão ARP" });
                if (ano) {
                    licParams.set("ano", ano);
                    docParams.set("ano", ano);
                }

                const [resLic, resDoc, resPncp] = await Promise.all([
                    fetch(`/api/licitacoes?${licParams.toString()}`, { cache: "no-store" }),
                    fetch(`/api/documentos?${docParams.toString()}`, { cache: "no-store" }),
                    fetch(`/api/pncp/atas?${ano ? `ano=${ano}` : ""}`, { cache: "no-store" }),
                ]);

                const mapped: Ata[] = [];

                if (resPncp.ok) {
                    const dataPncp = await resPncp.json();
                    for (const ata of dataPncp.items || []) {
                        const isAdesao =
                            String(ata.objeto || "").toLowerCase().includes("adesão") ||
                            String(ata.objeto || "").toLowerCase().includes("adesao") ||
                            Boolean(ata.licitacao?.adesaoArp);
                        mapped.push({
                            id: ata.id,
                            numero: `Ata ${ata.numeroAta}/${ata.anoAta} (PNCP)`,
                            tipoRegistro: isAdesao ? "adesao" : "propria",
                            objeto: ata.objeto,
                            fornecedor: ata.licitacao?.contratos?.[0]?.fornecedor || "Registro de Preços Oficial (PNCP)",
                            cnpj: ata.licitacao?.contratos?.[0]?.cnpjFornecedor
                                ? `Fornecedor CNPJ: ${ata.licitacao.contratos[0].cnpjFornecedor}`
                                : `Órgão Gerenciador: ${ata.cnpjOrgao || MUNICIPIO.cnpj}`,
                            valor: Number(ata.licitacao?.valorHomologado || ata.licitacao?.valorEstimado || 0),
                            dataRegistro: ata.dataAssinatura || ata.dataPublicacaoPncp || new Date().toISOString(),
                            dataVencimento: ata.vigenciaFim || new Date().toISOString(),
                            secretaria: ata.nomeUnidade || MUNICIPIO.nomeCompleto,
                            status: ata.cancelado
                                ? "cancelada"
                                : ata.vigenciaFim && new Date(ata.vigenciaFim) < new Date()
                                ? "vencida"
                                : "vigente",
                            arquivoUrl: ata.pncpDocumentos?.[0]?.urlOriginal || ata.linkPncp || null,
                            hrefDetalhes: ata.licitacao?.id
                                ? `/transparencia/licitacoes/${ata.licitacao.id}`
                                : ata.linkPncp || null,
                            atualizadoEm: ata.ultimaSincronizacao || ata.dataPublicacaoPncp || null,
                        });
                    }
                }

                if (resLic.ok) {
                    const dataLic = await resLic.json();
                    const listaLic = Array.isArray(dataLic.items) ? dataLic.items : [];
                    for (const lic of listaLic) {
                        const contrato = lic.contratos?.[0];
                        const statusNorm = String(lic.status || "").toLowerCase();
                        let status: "vigente" | "vencida" | "cancelada" = "vigente";
                        if (["cancelada", "revogada", "anulada", "fracassada", "deserta"].includes(statusNorm)) {
                            status = "cancelada";
                        } else if (contrato?.dataFim && new Date(contrato.dataFim).getTime() < Date.now()) {
                            status = "vencida";
                        } else if (["encerrada", "concluida"].includes(statusNorm) && !contrato) {
                            status = "vencida";
                        }

                        const dataInicio =
                            contrato?.dataInicio ||
                            lic.dataHomologacao ||
                            lic.dataPublicacao ||
                            lic.dataAbertura ||
                            lic.criadoEm;
                        const dataFim =
                            contrato?.dataFim ||
                            lic.dataEncerramento ||
                            new Date(new Date(dataInicio).getTime() + 365 * 24 * 60 * 60 * 1000).toISOString();

                        const isAdesao =
                            Boolean(lic.adesaoArp) ||
                            String(lic.modalidade || "").toLowerCase().includes("ades") ||
                            String(lic.objeto || "").toLowerCase().includes("adesão a ata") ||
                            String(lic.objeto || "").toLowerCase().includes("carona");

                        mapped.push({
                            id: `lic-${lic.id}`,
                            numero: `${lic.numero}/${lic.ano}`,
                            tipoRegistro: isAdesao ? "adesao" : "propria",
                            objeto: lic.objeto,
                            fornecedor: contrato?.fornecedor || lic.resultado || "Fornecedor homologado no processo",
                            cnpj: contrato?.cnpjFornecedor || "Conforme processo licitatório",
                            valor: Number(contrato?.valor ?? lic.valorHomologado ?? lic.valorEstimado ?? lic.valor ?? 0),
                            dataRegistro: dataInicio,
                            dataVencimento: dataFim,
                            secretaria: lic.secretaria || "Setor de Licitações",
                            status,
                            arquivoUrl: extrairPrimeiroArquivoLicitacao(lic),
                            hrefDetalhes: `/transparencia/licitacoes/${lic.id}`,
                            atualizadoEm: lic.dataAtualizacaoEfetiva || lic.ultimaSincronizacao || lic.criadoEm,
                        });
                    }
                }

                if (resDoc.ok) {
                    const dataDoc = await resDoc.json();
                    const listaDoc = Array.isArray(dataDoc) ? dataDoc : [];
                    for (const doc of listaDoc) {
                        if (doc.ativo === false) continue;
                        const docAno = doc.ano || new Date(doc.criadoEm).getFullYear();
                        const dataRegistro = doc.criadoEm || new Date().toISOString();
                        const dataVencimento = new Date(
                            new Date(dataRegistro).getTime() + 365 * 24 * 60 * 60 * 1000
                        ).toISOString();
                        const isAdesao =
                            String(doc.tipo || "").toLowerCase().includes("ades") ||
                            String(doc.titulo || "").toLowerCase().includes("ades");

                        mapped.push({
                            id: `doc-${doc.id}`,
                            numero: doc.competencia || `${docAno}`,
                            tipoRegistro: isAdesao ? "adesao" : "propria",
                            objeto: doc.descricao ? `${doc.titulo} — ${doc.descricao}` : doc.titulo,
                            fornecedor: doc.orgaoResponsavel || "Registro Oficial Publicado",
                            cnpj: "Documento Anexo",
                            valor: 0,
                            dataRegistro,
                            dataVencimento,
                            secretaria: doc.secretaria || "Administração Municipal",
                            status: "vigente",
                            arquivoUrl: doc.arquivo || doc.documentUrl || null,
                            hrefDetalhes: doc.arquivo || doc.documentUrl || null,
                            atualizadoEm: doc.dataAtualizacaoEfetiva || doc.criadoEm,
                        });
                    }
                }

                if (ativo) setAtas(mapped);
            } catch (error) {
                console.error("Erro ao carregar Atas de Registro de Preços:", error);
                if (ativo) setAtas([]);
            } finally {
                if (ativo) setLoading(false);
            }
        }
        fetchAtas();
        return () => {
            ativo = false;
        };
    }, [ano]);

    const filtradas = atas.filter((a) => {
        const b = busca.toLowerCase();
        const matchStatus = !statusFiltro || a.status === statusFiltro;
        const matchTipo = !tipoFiltro || a.tipoRegistro === tipoFiltro;
        const matchBusca =
            !busca ||
            a.objeto.toLowerCase().includes(b) ||
            a.fornecedor.toLowerCase().includes(b) ||
            a.numero.toLowerCase().includes(b) ||
            a.secretaria.toLowerCase().includes(b);
        return matchStatus && matchTipo && matchBusca;
    });

    const latestUpdateDate = useMemo(() => {
        if (atas.length === 0) return null;
        const maxTime = atas.reduce((max, a) => {
            const t = new Date(a.atualizadoEm || a.dataRegistro || 0).getTime();
            return Number.isFinite(t) && t > max ? t : max;
        }, 0);
        return maxTime > 0 ? new Date(maxTime).toLocaleDateString("pt-BR") : null;
    }, [atas]);

    const handleClearFilters = () => {
        setBusca("");
        setAno("");
        setStatusFiltro("");
        setTipoFiltro("");
    };

    const handleExport = (format: "pdf" | "csv" | "json" | "xlsx") => {
        const payload = filtradas.map((a) => ({
            Número: a.numero,
            Modalidade_Registro: a.tipoRegistro === "adesao" ? "Adesão a ARP (Carona)" : "ARP Própria",
            Objeto: a.objeto,
            Fornecedor: a.fornecedor,
            CNPJ_Orgao: a.cnpj,
            Secretaria: a.secretaria,
            Data_Registro: new Date(a.dataRegistro).toLocaleDateString("pt-BR"),
            Data_Vencimento: new Date(a.dataVencimento).toLocaleDateString("pt-BR"),
            Valor_Total: fmt(a.valor),
            Status: statusConfig[a.status]?.label,
            Arquivo: a.arquivoUrl || "Não disponível",
        }));

        const filename = `atas_registro_adesoes_${ano || "serie"}`;
        const title = `Atas de Registro de Preços e Adesões (SRP) – ${MUNICIPIO.nome}/${MUNICIPIO.uf} (${ano || "Série Histórica"})`;

        if (format === "csv") exportToCSV(payload, filename);
        else if (format === "json") exportToJSON(payload, filename);
        else if (format === "xlsx") exportToXLSX(payload, filename);
        else exportToPDF(payload, filename, title);
    };

    return (
        <div className="min-h-screen bg-[#f4fbff]">
            <PageHeader
                title="Atas de Registro de Preços e Adesões (SRP)"
                subtitle="Íntegra das Atas de Registro de Preços próprias e Adesões a Atas de outros órgãos (Carona) — Critério PNTP 8.5."
                variant="premium"
                icon={<FaFileSignature />}
                breadcrumbs={[
                    { label: "Início", href: "/" },
                    { label: "Transparência", href: "/transparencia" },
                    { label: "Atas de Registro" },
                ]}
            />

            <div className="site-container py-12 -mt-12 relative z-30 space-y-8">
                <DataAtualizacao
                    dataAtualizacao={latestUpdateDate}
                    fonte="Setor de Licitações / Contratos e PNCP"
                    variant="banner"
                />

                <TransparencyFilters
                    searchValue={busca}
                    onSearch={setBusca}
                    currentYear={ano}
                    onYearChange={setAno}
                    allowAllYears={true}
                    availableYears={anosDisponiveis}
                    hideMonthFilter={true}
                    onClear={handleClearFilters}
                    onExport={handleExport}
                    placeholder="Buscar por número da ata, objeto, órgão ou fornecedor..."
                >
                    <div className="flex flex-wrap items-center gap-3">
                        <select
                            aria-label="Filtrar por tipo de ata"
                            value={tipoFiltro}
                            onChange={(e) => setTipoFiltro(e.target.value as any)}
                            className="bg-white border border-slate-200 px-4 py-2.5 rounded-xl text-xs font-bold text-slate-800 outline-none"
                        >
                            <option value="">Todas (ARP Própria e Adesão)</option>
                            <option value="propria">ARP Própria</option>
                            <option value="adesao">Adesão a ARP (Carona)</option>
                        </select>

                        <select
                            aria-label="Filtrar por status da ata"
                            value={statusFiltro}
                            onChange={(e) => setStatusFiltro(e.target.value)}
                            className="bg-white border border-slate-200 px-4 py-2.5 rounded-xl text-xs font-bold text-slate-800 outline-none"
                        >
                            <option value="">Todos os Status</option>
                            <option value="vigente">Vigente</option>
                            <option value="vencida">Vencida</option>
                            <option value="cancelada">Cancelada</option>
                        </select>
                    </div>
                </TransparencyFilters>

                {/* Resumo */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                    <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm">
                        <span className="text-[11px] font-bold text-slate-500 uppercase block mb-2">Vigentes</span>
                        <div className="text-3xl font-black text-emerald-700">
                            {filtradas.filter((a) => a.status === "vigente").length}
                        </div>
                        <span className="text-xs text-slate-600">Atas ativas</span>
                    </div>

                    <div className="md:col-span-2 bg-gradient-to-br from-[#01b0ef] via-[#1dc0fa] to-[#0098d4] border-b-4 border-[#fdb913] rounded-3xl p-6 text-white shadow-sm relative overflow-hidden">
                        <FaWallet size={72} className="absolute right-6 top-6 opacity-15" />
                        <span className="inline-block px-3 py-1 rounded-full bg-[#fdb913] text-slate-900 text-[10px] font-black uppercase mb-2">
                            Potencial de Aquisição (SRP / Adesões)
                        </span>
                        <div className="text-3xl font-black tabular-nums">
                            {loading ? "..." : fmt(filtradas.reduce((s, a) => s + a.valor, 0))}
                        </div>
                    </div>

                    <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm">
                        <span className="text-[11px] font-bold text-slate-500 uppercase block mb-2">Total Listado</span>
                        <div className="text-3xl font-black text-slate-900">{filtradas.length}</div>
                        <span className="text-xs text-[#00557d] font-bold">
                            {filtradas.filter((a) => a.tipoRegistro === "adesao").length} adesão(ões) •{" "}
                            {filtradas.filter((a) => a.tipoRegistro === "propria").length} própria(s)
                        </span>
                    </div>
                </div>

                {/* Lista */}
                <AnimatePresence mode="wait">
                    {loading ? (
                        <div className="bg-white rounded-3xl p-16 text-center border border-slate-200">
                            <FaSpinner className="animate-spin text-[#01b0ef] text-3xl mb-3 mx-auto" />
                            <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">
                                Sincronizando Atas de Registro de Preços e Adesões...
                            </p>
                        </div>
                    ) : filtradas.length === 0 ? (
                        <div className="space-y-6">
                            <DeclaracaoInexistenciaCard
                                modulo="atas_registro"
                                criterioPntp="8.5"
                                exercicio={ano || String(new Date().getFullYear())}
                                tituloFallback="Atas de Registro de Preços e Adesões (SRP)"
                                textoFallback={`A ${MUNICIPIO.nomeCompleto} (${MUNICIPIO.uf}) informa que não há Atas de Registro de Preços ou Adesões registradas para os filtros/exercício consultados até a presente data.`}
                            />
                            <div className="bg-white rounded-3xl p-10 text-center border border-dashed border-slate-200">
                                <FaMagnifyingGlass size={28} className="mx-auto mb-3 text-slate-300" />
                                <p className="text-sm text-slate-600 mb-4">Tente limpar os filtros para visualizar outros exercícios.</p>
                                <button
                                    type="button"
                                    onClick={handleClearFilters}
                                    className="px-5 py-2.5 bg-[#01b0ef] text-white rounded-xl text-xs font-bold cursor-pointer"
                                >
                                    Ver Todos os Exercícios
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 gap-6">
                            {filtradas.map((a) => (
                                <motion.div
                                    key={a.id}
                                    initial={{ opacity: 0, y: 12 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-5"
                                >
                                    <div className="flex flex-col lg:flex-row justify-between gap-6">
                                        <div className="flex items-start gap-4">
                                            <div className="w-14 h-14 bg-[#e6f8ff] text-[#01b0ef] rounded-2xl flex items-center justify-center shrink-0 border border-[#e2e8f0]">
                                                <FaFileSignature size={24} />
                                            </div>
                                            <div>
                                                <div className="flex flex-wrap items-center gap-2 mb-2">
                                                    <h3 className="text-xl font-black text-slate-900">ARP Nº {a.numero}</h3>
                                                    <span
                                                        className={`px-3 py-1 rounded-full text-[10px] font-black uppercase border ${
                                                            a.tipoRegistro === "adesao"
                                                                ? "bg-amber-50 text-amber-800 border-amber-200"
                                                                : "bg-blue-50 text-[#00557d] border-blue-200"
                                                        }`}
                                                    >
                                                        {a.tipoRegistro === "adesao" ? "Adesão a ARP (Carona)" : "ARP Própria"}
                                                    </span>
                                                    <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase border ${statusConfig[a.status]?.cor}`}>
                                                        {a.status === "vigente" ? (
                                                            <FaCheckCircle size={10} className="mr-1 inline" />
                                                        ) : (
                                                            <FaTimesCircle size={10} className="mr-1 inline" />
                                                        )}
                                                        {statusConfig[a.status]?.label}
                                                    </span>
                                                </div>
                                                <span className="text-xs font-bold text-slate-600 bg-slate-50 px-3 py-1 rounded-lg border border-slate-200 inline-block">
                                                    Órgão: {a.secretaria}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="bg-slate-50 rounded-2xl px-6 py-4 border border-slate-200 text-right shrink-0">
                                            <span className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Valor Registrado</span>
                                            <div className="text-2xl font-black text-[#00557d] tabular-nums">{fmt(a.valor)}</div>
                                        </div>
                                    </div>

                                    <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
                                        <p className="text-[10px] font-bold text-slate-500 uppercase mb-1">Objeto do Registro de Preços</p>
                                        <p className="text-sm text-slate-800 leading-relaxed">{a.objeto}</p>
                                    </div>

                                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-center">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 bg-slate-50 rounded-xl flex items-center justify-center text-slate-500 border border-slate-200">
                                                <FaBriefcase size={16} />
                                            </div>
                                            <div>
                                                <p className="text-[10px] font-bold text-slate-500 uppercase">Fornecedor / Origem</p>
                                                <p className="text-xs font-black text-slate-900">{a.fornecedor}</p>
                                                <p className="text-[11px] font-mono text-slate-600">{a.cnpj}</p>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 bg-slate-50 rounded-xl flex items-center justify-center text-slate-500 border border-slate-200">
                                                <FaCalendar size={16} />
                                            </div>
                                            <div>
                                                <p className="text-[10px] font-bold text-slate-500 uppercase">Vigência</p>
                                                <p className="text-xs font-bold text-slate-900">
                                                    {new Date(a.dataRegistro).toLocaleDateString("pt-BR")} –{" "}
                                                    {new Date(a.dataVencimento).toLocaleDateString("pt-BR")}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="flex items-center justify-end gap-3">
                                            {a.arquivoUrl && (
                                                <a
                                                    href={a.arquivoUrl}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="px-4 py-2.5 bg-white text-slate-800 border border-slate-200 rounded-xl text-xs font-bold hover:bg-slate-50 flex items-center gap-2"
                                                >
                                                    <FaDownload size={11} /> Baixar Ata (Íntegra)
                                                </a>
                                            )}
                                            {a.hrefDetalhes && (
                                                <a
                                                    href={a.hrefDetalhes}
                                                    target={a.hrefDetalhes.startsWith("http") ? "_blank" : undefined}
                                                    rel={a.hrefDetalhes.startsWith("http") ? "noopener noreferrer" : undefined}
                                                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#01b0ef] text-white rounded-xl text-xs font-bold hover:bg-[#0098d4]"
                                                >
                                                    Detalhes <FaArrowRight size={11} />
                                                </a>
                                            )}
                                        </div>
                                    </div>
                                </motion.div>
                            ))}
                        </div>
                    )}
                </AnimatePresence>

                <div className="pt-8">
                    <BannerPNTP />
                </div>
            </div>
        </div>
    );
}
