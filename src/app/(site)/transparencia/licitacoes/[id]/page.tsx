import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import PageHeader from "@/components/PageHeader";
import LicitacaoDetalheExport from "@/components/transparencia/LicitacaoDetalheExport";
import { FaArrowLeft, FaCalendar, FaExternalLinkAlt, FaFileAlt, FaGavel, FaShieldAlt } from "react-icons/fa";

export const dynamic = "force-dynamic";

function fmtMoeda(v?: number | null) {
    if (v === null || v === undefined) return "Não informado";
    return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function fmtData(d?: Date | string | null) {
    if (!d) return "—";
    return new Date(d).toLocaleDateString("pt-BR");
}

function parseJsonArray<T>(raw?: string | null): T[] {
    if (!raw) return [];
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

export default async function LicitacaoDetalhePage({ params }: { params: { id: string } }) {
    const lic = await prisma.licitacao.findUnique({
        where: { id: params.id },
        include: {
            itens: { orderBy: { numeroItem: "asc" } },
            resultados: { orderBy: [{ numeroItem: "asc" }, { ordemClassificacao: "asc" }] },
            atas: { orderBy: { anoAta: "desc" } },
            contratos: { orderBy: { criadoEm: "desc" } },
            pncpDocumentos: { orderBy: [{ faseClassificada: "asc" }, { sequencialDocumento: "asc" }] },
        },
    });

    if (!lic || lic.situacaoPublicacao !== "publicado") notFound();

    const fasesLocais = parseJsonArray<{ fase?: string; tipo?: string; titulo?: string; url?: string }>(
        lic.fasesDocumentos
    );
    const docsGeraisLocais = parseJsonArray<{ tipo?: string; titulo?: string; nome?: string; url?: string }>(
        lic.documentos
    );

    const locaisInternos = fasesLocais.filter((d) => (d.fase || "").toLowerCase().includes("interna"));
    const locaisExternos = fasesLocais.filter((d) => (d.fase || "").toLowerCase().includes("externa"));
    const locaisOutros = fasesLocais.filter(
        (d) =>
            !(d.fase || "").toLowerCase().includes("interna") &&
            !(d.fase || "").toLowerCase().includes("externa")
    );

    const eventos = [
        lic.dataPublicacao ? { data: lic.dataPublicacao, titulo: "Publicação Oficial", origem: lic.numeroControlePncp ? "PNCP" : "Portal Municipal" } : null,
        lic.dataAbertura ? { data: lic.dataAbertura, titulo: "Abertura / Recebimento de Propostas", origem: lic.numeroControlePncp ? "PNCP" : "Portal Municipal" } : null,
        lic.dataEncerramento ? { data: lic.dataEncerramento, titulo: "Encerramento de Propostas", origem: "PNCP" } : null,
        lic.dataHomologacao ? { data: lic.dataHomologacao, titulo: "Homologação", origem: "Portal Municipal" } : null,
    ].filter(Boolean) as Array<{ data: Date; titulo: string; origem: string }>;

    const docsInternos = lic.pncpDocumentos.filter((d) => d.faseClassificada === "interna");
    const docsExternos = lic.pncpDocumentos.filter((d) => d.faseClassificada === "externa");
    const docsPendentes = lic.pncpDocumentos.filter((d) => d.faseClassificada === "pendente_conferencia");

    const dataAtualizacaoRef = lic.dataUltimaConferencia || lic.dataAtualizacaoEfetiva || lic.ultimaSincronizacao || lic.criadoEm;

    const exportDocs = [
        ...(lic.editalUrl ? [{ fase: "Edital", titulo: "Edital / Aviso Principal", url: lic.editalUrl }] : []),
        ...lic.pncpDocumentos.map((d) => ({
            fase: d.faseClassificada || "PNCP",
            titulo: d.titulo,
            url: d.urlCopiaLocal || d.urlOriginal,
        })),
        ...fasesLocais.map((d) => ({
            fase: d.fase || "Municipal",
            titulo: d.titulo || d.tipo || "Documento",
            url: d.url || "",
        })),
        ...docsGeraisLocais.map((d) => ({
            fase: "Anexo Geral",
            titulo: d.titulo || d.nome || d.tipo || "Documento",
            url: d.url || "",
        })),
    ];

    const exportItens = lic.itens.map((it) => {
        const res = lic.resultados.find((r) => r.numeroItem === it.numeroItem);
        return {
            numeroItem: it.numeroItem,
            descricao: it.descricao,
            quantidade: it.quantidade,
            unidadeMedida: it.unidadeMedida,
            valorTotal: it.valorTotal,
            fornecedor: res?.nomeRazaoSocialFornecedor || null,
            valorHomologado: res?.valorTotalHomologado || null,
        };
    });

    return (
        <div className="min-h-screen bg-[#f4fbff] text-slate-900 pb-16">
            <PageHeader
                title={`Licitação ${lic.numero}`}
                subtitle={lic.objeto}
                variant="premium"
                icon={<FaGavel />}
                breadcrumbs={[
                    { label: "Início", href: "/" },
                    { label: "Transparência", href: "/transparencia" },
                    { label: "Licitações", href: "/transparencia/licitacoes" },
                    { label: lic.numero },
                ]}
            />

            <main className="site-container -mt-10 relative z-30 space-y-6">
                <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                        <Link href="/transparencia/licitacoes" className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 hover:text-[#01b0ef]">
                            <FaArrowLeft /> Voltar para Licitações
                        </Link>
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-bold">
                                Atualizado em {new Date(dataAtualizacaoRef).toLocaleDateString("pt-BR")}
                            </span>
                            {lic.ultimaSincronizacao && (
                                <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                                    PNCP: {new Date(lic.ultimaSincronizacao).toLocaleString("pt-BR")}
                                </span>
                            )}
                            <LicitacaoDetalheExport
                                numero={lic.numero}
                                modalidade={lic.modalidade}
                                objeto={lic.objeto}
                                status={lic.situacaoPncp || lic.status}
                                valorEstimado={lic.valorEstimado ?? lic.valor}
                                valorHomologado={lic.valorHomologado}
                                itens={exportItens}
                                documentos={exportDocs}
                            />
                            {lic.linkPncp && (
                                <a
                                    href={lic.linkPncp}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700"
                                >
                                    Ver no PNCP <FaExternalLinkAlt size={10} />
                                </a>
                            )}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                            <span className="text-[10px] font-bold uppercase text-slate-500 block">Situação Oficial (PNCP / Local)</span>
                            <span className="font-black text-slate-900 text-sm">{lic.situacaoPncp || lic.status}</span>
                        </div>
                        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                            <span className="text-[10px] font-bold uppercase text-slate-500 block">Modalidade / Processo</span>
                            <span className="font-black text-slate-900 text-sm">{lic.modalidade} · {lic.numeroProcesso || lic.numero}</span>
                        </div>
                        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                            <span className="text-[10px] font-bold uppercase text-slate-500 block">Valor Estimado</span>
                            <span className="font-black text-slate-900 text-sm">{fmtMoeda(lic.valorEstimado ?? lic.valor)}</span>
                        </div>
                        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-100">
                            <span className="text-[10px] font-bold uppercase text-emerald-700 block">Valor Homologado</span>
                            <span className="font-black text-emerald-800 text-sm">{fmtMoeda(lic.valorHomologado)}</span>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <section className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                            <h2 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-2">
                                <FaCalendar className="text-[#01b0ef]" /> Linha do Tempo de Eventos Comprovados
                            </h2>
                            {eventos.length === 0 ? (
                                <p className="text-xs text-slate-500">Nenhum evento datado informado na origem até o momento.</p>
                            ) : (
                                <ul className="space-y-2 text-xs">
                                    {eventos.map((ev, idx) => (
                                        <li key={idx} className="flex items-center justify-between bg-white p-3 rounded-xl border border-slate-100">
                                            <span className="font-bold text-slate-800">{ev.titulo}</span>
                                            <span className="text-slate-600">
                                                {fmtData(ev.data)} · <span className="text-[10px] font-bold text-[#01b0ef]">{ev.origem}</span>
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </section>

                        <section className="p-5 rounded-2xl bg-amber-50/60 border border-amber-200 space-y-2">
                            <h2 className="text-xs font-black uppercase tracking-wider text-amber-900 flex items-center gap-2">
                                <FaShieldAlt /> Fase Administrativa Complementar (Municipal)
                            </h2>
                            {lic.faseComplementarResponsavel || lic.faseComplementarObservacao || lic.faseComplementarDocUrl ? (
                                <div className="text-xs space-y-1 text-amber-950">
                                    <p><strong>Responsável:</strong> {lic.faseComplementarResponsavel || "Não informado"}</p>
                                    <p><strong>Data:</strong> {fmtData(lic.faseComplementarData)}</p>
                                    {lic.faseComplementarObservacao && <p><strong>Observação:</strong> {lic.faseComplementarObservacao}</p>}
                                    {lic.faseComplementarDocUrl && (
                                        <a href={lic.faseComplementarDocUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-bold underline">
                                            Abrir Documento de Suporte <FaExternalLinkAlt size={10} />
                                        </a>
                                    )}
                                </div>
                            ) : (
                                <p className="text-xs font-semibold text-amber-800">
                                    Documentação complementar consolidada nos anexos do processo abaixo.
                                </p>
                            )}
                        </section>
                    </div>
                </div>

                {/* Documentos por Fase (Critérios 8.2, 8.3 e 8.4) */}
                <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-5">
                    <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                        <FaFileAlt className="text-[#01b0ef]" /> Documentos das Fases Interna e Externa, Editais e Anexos (8.2–8.4)
                    </h2>
                    {lic.editalUrl && (
                        <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <div className="text-[10px] font-black uppercase text-blue-700">Instrumento Convocatório / Edital</div>
                                <div className="text-xs font-bold text-slate-800">Arquivo Principal da Contratação</div>
                            </div>
                            <a href={lic.editalUrl} target="_blank" rel="noopener noreferrer" className="px-4 py-2 rounded-xl bg-[#01b0ef] text-white text-xs font-bold hover:bg-[#0098d4]">
                                Abrir Edital
                            </a>
                        </div>
                    )}

                    {/* Fases Interna e Externa (PNCP + Municipal unificados) */}
                    {[
                        { titulo: "Fase Interna / Preparatória (ETP, TR, Parecer Jurídico, Autorização)", pncp: docsInternos, locais: locaisInternos },
                        { titulo: "Fase Externa / Sessão, Atas, Julgamento e Homologação", pncp: docsExternos, locais: locaisExternos },
                    ].map((grupo) =>
                        grupo.pncp.length > 0 || grupo.locais.length > 0 ? (
                            <div key={grupo.titulo} className="space-y-2">
                                <h3 className="text-xs font-black uppercase text-slate-600">{grupo.titulo}</h3>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    {grupo.pncp.map((doc) => (
                                        <a
                                            key={doc.id}
                                            href={doc.urlCopiaLocal || doc.urlOriginal}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="p-3.5 rounded-xl border border-slate-200 hover:border-[#01b0ef] flex items-center justify-between gap-2 text-xs bg-slate-50"
                                        >
                                            <div>
                                                <div className="font-bold text-slate-800">{doc.titulo}</div>
                                                <div className="text-[10px] text-slate-500">
                                                    {doc.tipoDocumentoNome || "Documento"} · v{doc.versao} · Origem: {doc.origem}
                                                </div>
                                            </div>
                                            <FaExternalLinkAlt size={11} className="text-[#01b0ef] shrink-0" />
                                        </a>
                                    ))}
                                    {grupo.locais.map((d, i) => (
                                        <a
                                            key={`loc-${i}`}
                                            href={d.url || "#"}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="p-3.5 rounded-xl border border-slate-200 hover:border-[#01b0ef] flex items-center justify-between gap-2 text-xs bg-slate-50"
                                        >
                                            <span className="font-bold text-slate-800">{d.tipo ? `${d.tipo}: ` : ""}{d.titulo}</span>
                                            <FaExternalLinkAlt size={11} className="text-[#01b0ef] shrink-0" />
                                        </a>
                                    ))}
                                </div>
                            </div>
                        ) : null
                    )}

                    {(docsPendentes.length > 0 || locaisOutros.length > 0 || docsGeraisLocais.length > 0) && (
                        <div className="space-y-2">
                            <h3 className="text-xs font-black uppercase text-slate-600">Demais Anexos e Documentos do Processo</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {docsPendentes.map((doc) => (
                                    <a
                                        key={doc.id}
                                        href={doc.urlCopiaLocal || doc.urlOriginal}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="p-3.5 rounded-xl border border-slate-200 hover:border-[#01b0ef] flex items-center justify-between gap-2 text-xs bg-slate-50"
                                    >
                                        <div>
                                            <div className="font-bold text-slate-800">{doc.titulo}</div>
                                            <div className="text-[10px] text-slate-500">
                                                {doc.tipoDocumentoNome || "Documento"} · v{doc.versao} · Origem: {doc.origem}
                                            </div>
                                        </div>
                                        <FaExternalLinkAlt size={11} className="text-[#01b0ef] shrink-0" />
                                    </a>
                                ))}
                                {locaisOutros.map((d, i) => (
                                    <a key={`out-${i}`} href={d.url || "#"} target="_blank" rel="noopener noreferrer" className="p-3.5 rounded-xl border border-slate-200 text-xs flex justify-between items-center bg-slate-50">
                                        <span className="font-bold">{d.tipo ? `${d.tipo}: ` : ""}{d.titulo}</span>
                                        <FaExternalLinkAlt size={11} className="text-[#01b0ef]" />
                                    </a>
                                ))}
                                {docsGeraisLocais.map((d, i) =>
                                    d.url ? (
                                        <a key={`ger-${i}`} href={d.url} target="_blank" rel="noopener noreferrer" className="p-3.5 rounded-xl border border-slate-200 text-xs flex justify-between items-center bg-slate-50">
                                            <span className="font-bold">{d.titulo || d.nome || d.tipo || `Anexo ${i + 1}`}</span>
                                            <FaExternalLinkAlt size={11} className="text-[#01b0ef]" />
                                        </a>
                                    ) : null
                                )}
                            </div>
                        </div>
                    )}
                </section>

                {/* Itens e Resultados */}
                {lic.itens.length > 0 && (
                    <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-4">
                        <h2 className="text-base font-black text-slate-900">Itens e Resultados Homologados ({lic.itens.length})</h2>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead>
                                    <tr className="border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                                        <th className="py-2 pr-4">Item</th>
                                        <th className="py-2 pr-4">Descrição</th>
                                        <th className="py-2 pr-4">Qtd / Unid</th>
                                        <th className="py-2 pr-4">Estimado</th>
                                        <th className="py-2">Resultado / Fornecedor</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {lic.itens.map((it) => {
                                        const res = lic.resultados.filter((r) => r.numeroItem === it.numeroItem);
                                        return (
                                            <tr key={it.id}>
                                                <td className="py-3 pr-4 font-bold">{it.numeroItem}</td>
                                                <td className="py-3 pr-4 max-w-md">{it.descricao}</td>
                                                <td className="py-3 pr-4">{it.quantidade ?? "—"} {it.unidadeMedida || ""}</td>
                                                <td className="py-3 pr-4 font-semibold">{fmtMoeda(it.valorTotal)}</td>
                                                <td className="py-3">
                                                    {res.length === 0 ? (
                                                        <span className="text-slate-400">Sem resultado homologado</span>
                                                    ) : (
                                                        res.map((r) => (
                                                            <div key={r.id} className="text-emerald-700 font-semibold">
                                                                {r.nomeRazaoSocialFornecedor || "Fornecedor"} · {fmtMoeda(r.valorTotalHomologado)}
                                                            </div>
                                                        ))
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </section>
                )}

                {/* Contratos e Atas Vinculados */}
                {(lic.atas.length > 0 || lic.contratos.length > 0) && (
                    <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-4">
                        <h2 className="text-base font-black text-slate-900">Atas SRP e Contratos Vinculados</h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                            {lic.atas.map((a) => (
                                <div key={a.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                                    <div className="font-black text-slate-900">Ata SRP {a.numeroAta}/{a.anoAta}</div>
                                    <div className="text-slate-600">{a.objeto}</div>
                                    <div className="text-[11px] text-slate-500">Vigência: {fmtData(a.vigenciaInicio)} a {fmtData(a.vigenciaFim)}</div>
                                </div>
                            ))}
                            {lic.contratos.map((c) => (
                                <div key={c.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                                    <div className="font-black text-slate-900">Contrato {c.numero} · {c.fornecedor}</div>
                                    <div className="text-slate-600">{c.objeto}</div>
                                    <div className="text-[11px] text-emerald-700 font-bold">{fmtMoeda(c.valor)} · {c.status}</div>
                                </div>
                            ))}
                        </div>
                    </section>
                )}
            </main>
        </div>
    );
}
