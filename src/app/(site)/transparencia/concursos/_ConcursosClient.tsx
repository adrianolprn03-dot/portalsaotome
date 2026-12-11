"use client";

import { useState, useEffect, useMemo } from "react";
import { FaBriefcase, FaCheckCircle, FaLock, FaExternalLinkAlt, FaFileAlt } from "react-icons/fa";
import { exportToPDF, exportToCSV, exportToXLSX, exportToJSON } from "@/lib/exportUtils";
import { isValidPublicUrl } from "@/lib/portal-links";
import { MESES } from "@/app/(site)/transparencia/legislacao/_LegislacaoClient";
import DataAtualizacao from "@/components/transparencia/DataAtualizacao";
import DeclaracaoInexistenciaCard from "@/components/transparencia/DeclaracaoInexistenciaCard";
import { MUNICIPIO } from "@/config/municipio";
import LRFDocumentCatalog, {
    type ActiveFilterBadge,
    type CatalogCategoryMeta,
    type CatalogItem,
    type CatalogStatCard,
} from "@/components/transparencia/LRFDocumentCatalog";

interface FaseAtoItem {
    tipo?: string;
    titulo?: string;
    data?: string;
    url?: string;
}

interface Concurso {
    id: string;
    titulo: string;
    tipo: string;
    status: string;
    vagas: string | null;
    dataPublicacao: string;
    linkEdital: string | null;
    descricao: string | null;
    fasesAtos?: string | FaseAtoItem[] | null;
    criadoEm?: string;
}

function safeParseAtos(raw: string | FaseAtoItem[] | null | undefined): FaseAtoItem[] {
    if (Array.isArray(raw)) return raw;
    if (typeof raw !== "string" || !raw.trim()) return [];
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

const getConcursoCategoryMeta = (catKey: string): CatalogCategoryMeta => {
    const lower = (catKey || "").toLowerCase();
    if (lower.includes("concurso")) {
        return {
            title: "Concursos Públicos",
            subtitle: "Editais, retificações, resultados e homologações de provimento efetivo",
            badgeStyle: "bg-blue-50 text-[#01b0ef] border-blue-200",
            icon: <FaBriefcase className="text-[#01b0ef]" size={15} />,
            itemSingular: "edital",
            itemPlural: "editais",
        };
    }
    if (lower === "pss" || lower.includes("processo") || lower.includes("seletivo")) {
        return {
            title: "Processos Seletivos Simplificados (PSS)",
            subtitle: "Seleções públicas e contratações temporárias de pessoal",
            badgeStyle: "bg-emerald-50 text-emerald-700 border-emerald-200",
            icon: <FaCheckCircle className="text-emerald-600" size={15} />,
            itemSingular: "seleção",
            itemPlural: "seleções",
        };
    }
    return {
        title: "Editais e Chamamentos Públicos",
        subtitle: "Convocações, notificações e processos públicos diversos",
        badgeStyle: "bg-amber-50 text-amber-800 border-amber-200",
        icon: <FaBriefcase className="text-amber-600" size={15} />,
        itemSingular: "edital",
        itemPlural: "editais",
    };
};

export default function ConcursosClient({
    initialData,
    typeFilter = "concurso",
    title = "Concursos e Seleções",
    subtitle = "Acompanhe os editais, listas de aprovados, classificações, homologações e nomeações (Critérios 6.6 e 6.7).",
    declaracaoModulo,
    declaracaoCriterio,
    declaracaoFallbackTexto,
}: {
    initialData: Concurso[];
    typeFilter?: string;
    title?: string;
    subtitle?: string;
    declaracaoModulo?: string;
    declaracaoCriterio?: string;
    declaracaoFallbackTexto?: string;
}) {
    const [items, setItems] = useState<Concurso[]>(initialData);
    const [loading, setLoading] = useState(false);
    const [search, setSearch] = useState("");
    const [year, setYear] = useState<number | null>(null);
    const [month, setMonth] = useState<number | null>(null);
    const [status, setStatus] = useState("TODOS");
    const [ordem, setOrdem] = useState<"desc" | "asc">("desc");

    useEffect(() => {
        let active = true;
        async function fetchData() {
            setLoading(true);
            try {
                const params = new URLSearchParams({
                    q: search,
                    year: year ? String(year) : "TODOS",
                    month: month ? String(month) : "",
                    type: typeFilter,
                    status,
                });
                const res = await fetch(`/api/concursos?${params.toString()}`);
                if (res.ok && active) {
                    const data = await res.json();
                    setItems(Array.isArray(data.items) ? data.items : []);
                }
            } catch (error) {
                console.error("Erro ao buscar dados:", error);
            } finally {
                if (active) setLoading(false);
            }
        }
        fetchData();
        return () => {
            active = false;
        };
    }, [search, year, month, status, typeFilter]);

    const handleClear = () => {
        setSearch("");
        setYear(null);
        setMonth(null);
        setStatus("TODOS");
        setOrdem("desc");
    };

    const sortedItems = useMemo(() => {
        return [...items].sort((a, b) => {
            const tA = new Date(a.dataPublicacao).getTime();
            const tB = new Date(b.dataPublicacao).getTime();
            return ordem === "desc" ? tB - tA : tA - tB;
        });
    }, [items, ordem]);

    const latestUpdateDate = useMemo(() => {
        if (sortedItems.length === 0) return null;
        const maxTime = sortedItems.reduce((max, i) => {
            const t = new Date(i.dataPublicacao || i.criadoEm || 0).getTime();
            return Number.isFinite(t) && t > max ? t : max;
        }, 0);
        return maxTime > 0 ? new Date(maxTime).toLocaleDateString("pt-BR") : null;
    }, [sortedItems]);

    const buildExportPayload = () =>
        sortedItems.map((i) => ({
            Título: i.titulo,
            Tipo: i.tipo.toUpperCase(),
            Situação: i.status === "aberto" ? "Aberto" : "Encerrado",
            Vagas: i.vagas || "N/A",
            Data_Publicacao: new Date(i.dataPublicacao).toLocaleDateString("pt-BR"),
            Atos_Complementares_6_7: safeParseAtos(i.fasesAtos).length,
            Link_Edital: i.linkEdital || "Não disponível",
        }));

    const handleExport = (format: "pdf" | "csv" | "xlsx") => {
        const dataToExport = buildExportPayload();
        const filename = `${typeFilter}_${year || "geral"}`;
        const exportTitle = `Portal da Transparência - ${title}${year ? ` (${year})` : ""}`;

        if (format === "pdf") exportToPDF(dataToExport, filename, exportTitle);
        else if (format === "csv") exportToCSV(dataToExport, filename);
        else exportToXLSX(dataToExport, filename);
    };

    const handleExportJson = () => {
        const filename = `${typeFilter}_${year || "geral"}`;
        exportToJSON(buildExportPayload(), filename, {
            titulo: `${title} — ${MUNICIPIO.nome}/${MUNICIPIO.uf}`,
        });
    };

    const availableYears = useMemo(() => {
        const set = new Set<number>([2026, 2025, 2024, 2023, 2022, 2021]);
        items.forEach((i) => {
            const y = new Date(i.dataPublicacao).getFullYear();
            if (!isNaN(y)) set.add(y);
        });
        return Array.from(set).sort((a, b) => b - a);
    }, [items]);

    const anosExibicao = useMemo(() => {
        const set = new Set<number>();
        sortedItems.forEach((i) => {
            const y = new Date(i.dataPublicacao).getFullYear();
            if (!isNaN(y)) set.add(y);
        });
        return Array.from(set).sort((a, b) => (ordem === "desc" ? b - a : a - b));
    }, [sortedItems, ordem]);

    const stats: CatalogStatCard[] = [
        {
            label: "Total de Editais",
            value: sortedItems.length,
            sublabel: "Certames e seleções catalogadas",
            icon: <FaBriefcase size={20} />,
            variant: "primary",
        },
        {
            label: "Inscrições Abertas",
            value: sortedItems.filter((i) => i.status === "aberto").length,
            sublabel: "Em andamento",
            icon: <FaCheckCircle size={20} />,
            variant: "emerald",
        },
        {
            label: "Finalizados",
            value: sortedItems.filter((i) => i.status !== "aberto").length,
            sublabel: "Certames encerrados",
            icon: <FaLock size={20} />,
            variant: "amber",
        },
    ];

    const catalogItems: CatalogItem[] = useMemo(
        () =>
            sortedItems.map((i) => {
                const pubDate = new Date(i.dataPublicacao);
                const itemYear = !isNaN(pubDate.getTime())
                    ? pubDate.getFullYear()
                    : new Date().getFullYear();
                const link = isValidPublicUrl(i.linkEdital) ? i.linkEdital! : null;
                const isViewableFile = Boolean(
                    link &&
                        (link.toLowerCase().includes(".pdf") ||
                            link.includes("drive.google.com") ||
                            link.startsWith("/uploads/"))
                );

                return {
                    id: i.id,
                    ano: itemYear,
                    categoriaKey: i.tipo || typeFilter,
                    badgeText: i.tipo.toUpperCase(),
                    secondaryPill: !isNaN(pubDate.getTime())
                        ? `Publicado em ${pubDate.toLocaleDateString("pt-BR")}`
                        : undefined,
                    tertiaryTag: i.status === "aberto" ? "Inscrições Abertas" : "Finalizado",
                    titulo: i.titulo,
                    descricao: i.descricao || undefined,
                    metaInfo: i.vagas ? `Vagas: ${i.vagas}` : undefined,
                    fileUrl: link,
                    externalOnly: link ? !isViewableFile : false,
                };
            }),
        [sortedItems, typeFilter]
    );

    const certamesComAtos = useMemo(
        () =>
            sortedItems
                .map((c) => ({ ...c, atos: safeParseAtos(c.fasesAtos) }))
                .filter((c) => c.atos.length > 0),
        [sortedItems]
    );

    const activeFilterBadges: ActiveFilterBadge[] = [];
    if (status !== "TODOS") {
        activeFilterBadges.push({
            key: "status",
            label: status === "aberto" ? "Inscrições Abertas" : "Encerrado",
            colorClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
            onClear: () => setStatus("TODOS"),
        });
    }
    if (year) {
        activeFilterBadges.push({
            key: "ano",
            label: `Ano: ${year}`,
            colorClass: "bg-amber-50 text-amber-800 border-amber-200",
            onClear: () => setYear(null),
        });
    }
    if (month) {
        activeFilterBadges.push({
            key: "mes",
            label: `Mês: ${MESES.find((m) => m.v === String(month))?.l}`,
            colorClass: "bg-blue-50 text-[#01b0ef] border-blue-200",
            onClear: () => setMonth(null),
        });
    }
    if (search) {
        activeFilterBadges.push({
            key: "busca",
            label: `"${search}"`,
            colorClass: "bg-sky-50 text-sky-800 border-sky-200",
            onClear: () => setSearch(""),
        });
    }

    return (
        <LRFDocumentCatalog
            title={title}
            subtitle={subtitle}
            icon={<FaBriefcase />}
            breadcrumbs={[
                { label: "Início", href: "/" },
                { label: "Transparência", href: "/transparencia" },
                { label: title },
            ]}
            topBanner={
                <div className="space-y-6">
                    <DataAtualizacao
                        dataAtualizacao={latestUpdateDate}
                        fonte="Secretaria de Administração / Recursos Humanos"
                        variant="banner"
                    />
                    {sortedItems.length === 0 && declaracaoModulo && (
                        <DeclaracaoInexistenciaCard
                            modulo={declaracaoModulo}
                            criterioPntp={declaracaoCriterio || "6.6"}
                            exercicio={year ? String(year) : String(new Date().getFullYear())}
                            tituloFallback={`Inexistência de ${title} no Período`}
                            textoFallback={
                                declaracaoFallbackTexto ||
                                `A ${MUNICIPIO.nomeCompleto} (${MUNICIPIO.uf}) informa que não realizou ${title.toLowerCase()} no período selecionado.`
                            }
                        />
                    )}
                </div>
            }
            stats={stats}
            loading={loading}
            loadingText="Atualizando editais e seleções..."
            totalCount={sortedItems.length}
            items={catalogItems}
            availableYears={availableYears}
            orderedYears={anosExibicao}
            yearSubtitle="Editais, Convocações e Seleções"
            listTabLabel="Editais Oficiais"
            yearGroupUnitSingular="edital"
            yearGroupUnitPlural="editais"
            tabs={[
                { id: "TODOS", label: "Todos" },
                { id: "aberto", label: "Aberto" },
                { id: "encerrado", label: "Encerrado" },
            ]}
            tabsLabel="Situação do Certame"
            activeTab={status}
            onTabChange={setStatus}
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Buscar por título ou descrição..."
            yearValue={year}
            onYearChange={setYear}
            monthOptions={MESES}
            monthValue={month}
            onMonthChange={setMonth}
            sortOrder={ordem}
            onToggleSortOrder={() => setOrdem((prev) => (prev === "desc" ? "asc" : "desc"))}
            onExport={handleExport}
            onExportJson={handleExportJson}
            activeFilterBadges={activeFilterBadges}
            hasActiveFilters={Boolean(search || year || month || status !== "TODOS")}
            onClearAllFilters={handleClear}
            getCategoryMeta={getConcursoCategoryMeta}
            emptyTitle="Nenhum registro encontrado"
            emptyDescription="Tente ajustar seus filtros ou buscar por outro termo."
            emptyIcon={<FaBriefcase size={28} />}
            bottomContent={
                certamesComAtos.length > 0 ? (
                    <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
                        <div>
                            <h2 className="text-lg font-black text-slate-900">
                                Demais Atos dos Certames — Aprovados, Classificações, Homologações e Nomeações (Critério 6.7)
                            </h2>
                            <p className="text-xs text-slate-600 mt-1">
                                Atos complementares, listas de classificação e convocações vinculadas aos editais publicados.
                            </p>
                        </div>
                        <div className="space-y-6">
                            {certamesComAtos.map((cert) => (
                                <div key={cert.id} className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                                    <h3 className="text-sm font-black text-slate-900">{cert.titulo}</h3>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                        {cert.atos.map((ato, idx) => (
                                            <a
                                                key={idx}
                                                href={ato.url || "#"}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="p-3.5 rounded-xl bg-white border border-slate-200 hover:border-[#01b0ef] flex items-center justify-between gap-3 text-xs transition-all"
                                            >
                                                <div>
                                                    <span className="inline-block px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 text-[10px] font-bold uppercase mb-1">
                                                        {ato.tipo || "Ato do Certame"}
                                                    </span>
                                                    <p className="font-bold text-slate-900">{ato.titulo}</p>
                                                    {ato.data && (
                                                        <span className="text-[11px] text-slate-500">
                                                            {new Date(`${ato.data}T00:00:00`).toLocaleDateString("pt-BR")}
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="flex items-center gap-1.5 text-[#01b0ef] font-bold shrink-0">
                                                    <FaFileAlt />
                                                    <FaExternalLinkAlt size={10} />
                                                </div>
                                            </a>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>
                ) : undefined
            }
        />
    );
}
