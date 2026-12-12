"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import RelatoriosFiscaisTemplate from "@/components/transparencia/RelatoriosFiscaisTemplate";
import SiconfiDashboard from "@/components/transparencia/integracao/SiconfiDashboard";
import { FaChartLine } from "react-icons/fa";

function LRFContent() {
    const searchParams = useSearchParams();
    const rawTab = (searchParams.get("tab") || "").toUpperCase();
    const initialTab = rawTab === "RREO" || rawTab === "RGF" ? rawTab : undefined;
    const initialSiconfiTipo: "rreo" | "rgf" = rawTab === "RGF" ? "rgf" : "rreo";

    return (
        <RelatoriosFiscaisTemplate
            title="Transparência Fiscal (LRF)"
            subtitle="Acesse os Relatórios Resumidos da Execução Orçamentária (RREO) e os Relatórios de Gestão Fiscal (RGF)."
            icon={<FaChartLine />}
            tipo="LRF"
            breadcrumbLabel="LRF"
            showTabs={["RREO", "RGF"]}
            initialTab={initialTab}
            bottomContent={
                <section aria-label="Consulta Oficial SICONFI em Tempo Real" className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                            <h2 className="text-xl font-black text-slate-900 tracking-tight">
                                Consulta Oficial em Tempo Real e Série Histórica — SICONFI / Tesouro Nacional
                            </h2>
                            <p className="text-xs text-slate-600 font-medium">
                                Demonstrativos fiscais (RGF e RREO) consultados diretamente na base oficial da Secretaria do Tesouro Nacional (STN).
                            </p>
                        </div>
                    </div>
                    <SiconfiDashboard initialTipo={initialSiconfiTipo} />
                </section>
            }
        />
    );
}

export default function LRFPage() {
    return (
        <Suspense fallback={<div className="site-container py-16 text-center text-sm font-bold text-slate-500">Carregando Transparência Fiscal...</div>}>
            <LRFContent />
        </Suspense>
    );
}
