"use client";

import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import BannerPNTP from "@/components/transparencia/BannerPNTP";
import {
    FaShieldAlt,
    FaCoins,
    FaGavel,
    FaFileContract,
    FaUsers,
    FaHeadset,
    FaDatabase,
    FaArrowRight,
} from "react-icons/fa";

const atalhosCidadao = [
    {
        titulo: "Receitas e Despesas",
        desc: "Acompanhe a arrecadação municipal e a execução de empenhos, liquidações e pagamentos.",
        href: "/transparencia/despesas",
        icon: FaCoins,
    },
    {
        titulo: "Licitações e Editais",
        desc: "Consulte processos licitatórios, dispensas, inexigibilidades e documentos de contratação.",
        href: "/transparencia/licitacoes",
        icon: FaGavel,
    },
    {
        titulo: "Contratos e Obras Públicas",
        desc: "Acesse contratos administrativos, aditivos, fiscais designados e acompanhamento de obras.",
        href: "/transparencia/contratos",
        icon: FaFileContract,
    },
    {
        titulo: "Servidores e Folha de Pagamento",
        desc: "Consulte o quadro funcional, cargos, remunerações, diárias e seleções públicas.",
        href: "/transparencia/servidores",
        icon: FaUsers,
    },
    {
        titulo: "e-SIC e Ouvidoria Municipal",
        desc: "Registre pedidos de acesso à informação pela LAI ou envie manifestações à Ouvidoria.",
        href: "/servicos/esic",
        icon: FaHeadset,
    },
    {
        titulo: "Dados Abertos",
        desc: "Baixe conjuntos de dados públicos em formatos abertos e estruturados (CSV, JSON e XLSX).",
        href: "/transparencia/dados-abertos",
        icon: FaDatabase,
    },
];

export default function TransparenciaControleSocialPage() {
    return (
        <div className="min-h-screen bg-[#f4fbff]">
            <PageHeader
                title="Transparência Pública e Controle Social"
                subtitle="Acesso direto às informações financeiras, administrativas, contratações e canais de participação cidadã da Prefeitura Municipal de São Tomé/RN."
                icon={<FaShieldAlt />}
                breadcrumbs={[
                    { label: "Início", href: "/" },
                    { label: "Transparência", href: "/transparencia" },
                    { label: "Transparência e Controle Social" },
                ]}
            />

            <div className="site-container py-12 space-y-10">
                <section className="bg-white rounded-3xl border border-[#e2e8f0] p-6 sm:p-8 shadow-sm space-y-6">
                    <div className="max-w-3xl space-y-2">
                        <span className="inline-block px-3 py-1 rounded-full bg-[#e6f8ff] text-[#01b0ef] text-[11px] font-black uppercase tracking-wider">
                            Acesso à Informação • LAI e LRF
                        </span>
                        <h2 className="text-xl sm:text-2xl font-black text-slate-900">
                            Principais Áreas de Consulta ao Cidadão
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                            Todas as informações públicas do Poder Executivo Municipal estão organizadas por assunto para facilitar a consulta, o download de relatórios e o acompanhamento da gestão pública.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {atalhosCidadao.map((item) => {
                            const Icon = item.icon;
                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    className="group bg-[#f4fbff] hover:bg-white rounded-2xl border border-[#e2e8f0] hover:border-[#01b0ef] p-5 transition-all shadow-xs hover:shadow-md flex flex-col justify-between gap-4"
                                >
                                    <div className="space-y-2.5">
                                        <div className="w-10 h-10 rounded-xl bg-white border border-[#e2e8f0] text-[#01b0ef] group-hover:bg-[#01b0ef] group-hover:text-white flex items-center justify-center transition-colors">
                                            <Icon size={17} />
                                        </div>
                                        <h3 className="text-sm font-extrabold text-slate-900 group-hover:text-[#01b0ef] transition-colors">
                                            {item.titulo}
                                        </h3>
                                        <p className="text-xs text-slate-600 leading-relaxed">
                                            {item.desc}
                                        </p>
                                    </div>
                                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#01b0ef]">
                                        Acessar <FaArrowRight size={11} />
                                    </span>
                                </Link>
                            );
                        })}
                    </div>
                </section>

                <BannerPNTP />
            </div>
        </div>
    );
}
