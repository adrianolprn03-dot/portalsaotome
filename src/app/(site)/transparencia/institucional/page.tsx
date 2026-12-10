export const revalidate = 300;
import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import {
    Building2, MapPin, Phone, Mail, Clock, Globe,
    FileText, Users, ChevronRight, ExternalLink,
    Shield, Award, Landmark, Download, Info
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import LeiEstruturaButtons from "@/components/transparencia/LeiEstruturaButtons";

export const metadata: Metadata = {
    title: "Dados Institucionais | Portal da Transparência – São Tomé/RN",
    description: "Informações oficiais da Prefeitura Municipal de São Tomé – RN: CNPJ, endereço, organograma, competências e símbolos municipais, em conformidade com a PNTP 2026.",
};

async function getConfig(chave: string, padrao: string) {
    try {
        const config = await prisma.configuracao.findUnique({ where: { chave } });
        return config?.valor || padrao;
    } catch {
        return padrao;
    }
}

async function getSecretarias() {
    try {
        return await prisma.secretaria.findMany({
            where: { ativa: true },
            orderBy: { ordem: "asc" },
            select: {
                id: true,
                nome: true,
                slug: true,
                secretario: true,
                contato: true,
                endereco: true,
                horarioFuncionamento: true,
                email: true,
                telefone: true,
            }
        });
    } catch {
        return [];
    }
}

const competenciasPadrao = [
    "Administrar os serviços públicos municipais com eficiência, transparência e responsabilidade",
    "Elaborar e executar o Plano Plurianual (PPA), a Lei de Diretrizes Orçamentárias (LDO) e a Lei Orçamentária Anual (LOA)",
    "Garantir a prestação dos serviços de saúde, educação, assistência social, infraestrutura e meio ambiente",
    "Arrecadar tributos municipais e aplicar os recursos com observância aos princípios constitucionais",
    "Promover o desenvolvimento urbano e rural do território municipal",
    "Assegurar o acesso à informação pública, nos termos da Lei nº 12.527/2011 (LAI)",
    "Executar programas e projetos em parceria com o Estado e a União conforme convênios firmados",
];

export default async function InstitucionalPage() {
    const [
        razaoSocial, cnpj, endereco, cep, horario, email, telefone, site,
        prefeitoNome, viceNome, secretarias, competenciasRaw,
        simboloBrasao, simboloBandeira, simboloHino, simboloHinoAudio
    ] = await Promise.all([
        getConfig("municipio_nome", "Prefeitura Municipal de São Tomé"),
        getConfig("cnpj", "08.080.210/0001-49"),
        getConfig("endereco_sede", "Praça Antônio Assunção, s/n – Centro"),
        getConfig("cep", "59.400-000"),
        getConfig("horario_funcionamento", "Segunda a Sexta, das 07h às 13h"),
        getConfig("contato_email", "contato@saotome.rn.gov.br"),
        getConfig("contato_telefone", "(84) 99211-5922"),
        getConfig("site_url", "www.saotome.rn.gov.br"),
        getConfig("prefeito_nome", "Josinaldo Amaro de Lima (Gá)"),
        getConfig("vice_nome", "Lucinário Félix de Carvalho (Naro)"),
        getSecretarias(),
        getConfig("institucional_competencias", ""),
        getConfig("simbolo_brasao", ""),
        getConfig("simbolo_bandeira", ""),
        getConfig("simbolo_hino", ""),
        getConfig("simbolo_hino_audio", ""),
    ]);

    const fichaBasica = [
        { label: "Razão Social", value: razaoSocial, icon: Building2 },
        { label: "CNPJ", value: cnpj, icon: FileText },
        { label: "Endereço da Sede", value: `${endereco} – São Tomé/RN`, icon: MapPin },
        { label: "CEP", value: cep, icon: Globe },
        { label: "Horário de Atendimento", value: horario, icon: Clock },
        { label: "E-mail Oficial", value: email, icon: Mail },
        { label: "Telefone", value: telefone, icon: Phone },
        { label: "Portal Oficial", value: site, icon: Globe },
    ];

    const competenciasCustom = competenciasRaw
        .split(/\r?\n/)
        .map((linha) => linha.trim())
        .filter(Boolean);
    const competencias = competenciasCustom.length > 0 ? competenciasCustom : competenciasPadrao;

    return (
        <div className="min-h-screen bg-[#f4fbff]">
            <PageHeader
                title="Dados Institucionais"
                subtitle="Identificação, competências, estrutura organizacional e localização da Prefeitura Municipal de São Tomé/RN."
                variant="premium"
                icon={<Landmark />}
                breadcrumbs={[
                    { label: "Início", href: "/" },
                    { label: "Transparência", href: "/transparencia" },
                    { label: "Dados Institucionais" }
                ]}
            />

            <div className="max-w-[1240px] mx-auto px-6 py-12 space-y-12">

                {/* Banner PNTP */}
                <div className="bg-gradient-to-r from-[#01b0ef] via-[#1dc0fa] to-[#0098d4] border-b-4 border-[#fdb913] rounded-[2.5rem] p-8 flex flex-col md:flex-row items-center gap-6 relative overflow-hidden shadow-xl shadow-[#01b0ef]/20">
                    <div className="absolute top-0 right-0 w-64 h-64 bg-white/15 rounded-full blur-3xl -mr-32 -mt-32 pointer-events-none" />
                    <div className="w-14 h-14 bg-[#fdb913] text-slate-900 rounded-2xl flex items-center justify-center shadow-lg shrink-0">
                        <Shield size={26} />
                    </div>
                    <div className="flex-1">
                        <p className="text-[10px] font-black text-slate-900 bg-[#fdb913] px-3 py-1 rounded-full w-fit uppercase tracking-widest mb-2">PNTP 2026 — Conformidade</p>
                        <p className="text-white font-bold text-sm leading-relaxed">
                            Esta página atende ao <strong>Art. 8º, §1º da Lei nº 12.527/2011 (LAI)</strong> e aos critérios do
                            Programa Nacional de Transparência Pública (PNTP 2026), publicando os dados de identificação
                            institucional, competências, estrutura e localização da entidade.
                        </p>
                    </div>
                    <Link
                        href="/transparencia/radar"
                        className="shrink-0 flex items-center gap-2 px-6 py-3 bg-[#fdb913] text-slate-900 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-[#e5a60d] transition-all shadow-md"
                    >
                        <Award size={14} /> Ver Radar PNTP
                    </Link>
                </div>

                {/* Grid Principal */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">

                    {/* Ficha Cadastral */}
                    <div className="lg:col-span-2 space-y-10">
                        <section className="bg-white rounded-[3rem] p-10 shadow-xl shadow-gray-200/40 border border-white">
                            <h2 className="text-2xl font-black text-gray-800 uppercase tracking-tighter mb-8 flex items-center gap-4">
                                <span className="w-12 h-12 bg-blue-600 text-white rounded-2xl flex items-center justify-center shadow-lg">
                                    <Building2 size={20} />
                                </span>
                                Identificação da Entidade
                            </h2>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                {fichaBasica.map((item) => (
                                    <div
                                        key={item.label}
                                        className="group bg-gray-50 hover:bg-white hover:shadow-lg rounded-2xl p-5 border border-gray-100 transition-all duration-300"
                                    >
                                        <p className="text-[9px] font-black text-blue-500 uppercase tracking-widest mb-2">{item.label}</p>
                                        <div className="flex items-center gap-3">
                                            <item.icon size={14} className="text-gray-400 shrink-0" />
                                            <p className="text-gray-700 font-bold text-sm break-all">{item.value}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </section>

                        {/* Competências */}
                        <section className="bg-white rounded-[3rem] p-10 shadow-xl shadow-gray-200/40 border border-white">
                            <h2 className="text-2xl font-black text-gray-800 uppercase tracking-tighter mb-8 flex items-center gap-4">
                                <span className="w-12 h-12 bg-emerald-500 text-white rounded-2xl flex items-center justify-center shadow-lg">
                                    <FileText size={20} />
                                </span>
                                Competências Institucionais
                            </h2>

                            {/* Base Legal - Lei da Estrutura */}
                            <div className="mb-8 p-6 bg-gradient-to-r from-emerald-50 to-teal-50/30 rounded-3xl border border-emerald-100 flex flex-col md:flex-row items-center justify-between gap-4 shadow-sm group hover:border-emerald-200 transition-all">
                                <div className="flex items-start gap-4 w-full">
                                    <div className="w-12 h-12 bg-emerald-600 text-white rounded-xl flex items-center justify-center shrink-0 shadow-md">
                                        <FileText size={22} className="text-white" />
                                    </div>
                                    <div>
                                        <h4 className="text-sm font-black text-slate-800 uppercase tracking-tight">Lei da Estrutura Organizacional</h4>
                                        <p className="text-xs font-semibold text-slate-500 mt-1">Lei Complementar nº 16/2022 — Dispõe sobre a organização administrativa do município.</p>
                                    </div>
                                </div>
                                <div className="shrink-0 w-full md:w-auto">
                                    <LeiEstruturaButtons pdfUrl="/uploads/LEI-COMPLEMENTAR-16-2022_compressed.pdf" />
                                </div>
                            </div>

                            <p className="text-gray-500 text-sm font-medium mb-6 leading-relaxed italic">
                                Conforme a Lei Orgânica Municipal e o Art. 8º, I da Lei nº 12.527/2011.
                            </p>
                            <ul className="space-y-3">
                                {competencias.map((c, i) => (
                                    <li key={i} className="flex items-start gap-4 group">
                                        <span className="shrink-0 w-7 h-7 bg-emerald-50 text-emerald-600 rounded-lg flex items-center justify-center text-[11px] font-black mt-0.5 group-hover:bg-emerald-500 group-hover:text-white transition-all">
                                            {i + 1}
                                        </span>
                                        <p className="text-gray-600 text-sm font-medium leading-relaxed">{c}</p>
                                    </li>
                                ))}
                            </ul>
                        </section>

                        {/* Organograma / Estrutura */}
                        <section className="bg-white rounded-[3rem] p-10 shadow-xl shadow-gray-200/40 border border-white">
                            <h2 className="text-2xl font-black text-gray-800 uppercase tracking-tighter mb-8 flex items-center gap-4">
                                <span className="w-12 h-12 bg-indigo-500 text-white rounded-2xl flex items-center justify-center shadow-lg">
                                    <Users size={20} />
                                </span>
                                Estrutura Organizacional
                            </h2>

                            {/* Base Legal - Lei de Criação da Estrutura */}
                            <div className="mb-8 p-6 bg-gradient-to-r from-indigo-50 to-blue-50/50 rounded-3xl border border-indigo-100 flex flex-col md:flex-row items-center justify-between gap-4 shadow-sm group hover:border-indigo-200 transition-all">
                                <div className="flex items-start gap-4 w-full">
                                    <div className="w-12 h-12 bg-indigo-600 text-white rounded-xl flex items-center justify-center shrink-0 shadow-md">
                                        <FileText size={22} />
                                    </div>
                                    <div>
                                        <h4 className="text-sm font-black text-slate-800 uppercase tracking-tight">Lei da Estrutura Organizacional</h4>
                                        <p className="text-xs font-semibold text-slate-500 mt-1">Lei Complementar nº 16/2022 — Dispõe sobre a organização administrativa do município.</p>
                                    </div>
                                </div>
                                <div className="shrink-0 w-full md:w-auto">
                                    <LeiEstruturaButtons pdfUrl="/uploads/LEI-COMPLEMENTAR-16-2022_compressed.pdf" />
                                </div>
                            </div>

                            {/* Gestores */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-8">
                                {[
                                    { cargo: "Prefeito Municipal", nome: prefeitoNome, cor: "bg-blue-600" },
                                    { cargo: "Vice-Prefeito", nome: viceNome, cor: "bg-indigo-500" },
                                ].map((g) => (
                                    <div key={g.cargo} className="flex items-center gap-4 bg-gray-50 rounded-2xl p-5 border border-gray-100">
                                        <div className={`w-12 h-12 ${g.cor} text-white rounded-xl flex items-center justify-center text-lg font-black`}>
                                            {g.nome.charAt(0)}
                                        </div>
                                        <div>
                                            <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1">{g.cargo}</p>
                                            <p className="text-gray-800 font-black text-sm">{g.nome}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Secretarias */}
                            {secretarias.length > 0 ? (
                                <div className="space-y-2">
                                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-4">Secretarias Municipais</p>
                                    {secretarias.map((s) => (
                                        <Link
                                            key={s.id}
                                            href={`/secretarias/${s.slug}`}
                                            className="group flex items-center justify-between gap-4 bg-gray-50 hover:bg-indigo-50 rounded-xl px-5 py-3 border border-gray-100 hover:border-indigo-200 transition-all"
                                        >
                                            <div className="min-w-0">
                                                <p className="text-sm font-bold text-gray-700 group-hover:text-indigo-700">{s.nome}</p>
                                                {(s.secretario || s.contato) && (
                                                    <p className="text-[11px] text-gray-500 font-medium">
                                                        {s.secretario || ""}
                                                        {s.secretario && s.contato ? ` — ${s.contato}` : s.contato || ""}
                                                    </p>
                                                )}
                                                {s.endereco && (
                                                    <p className="text-[11px] text-gray-400 truncate mt-0.5">
                                                        {s.endereco}
                                                    </p>
                                                )}
                                            </div>
                                            <ChevronRight size={14} className="text-gray-300 group-hover:text-indigo-500 shrink-0" />
                                        </Link>
                                    ))}
                                </div>
                            ) : (
                                <div className="bg-gray-50 rounded-2xl p-6 text-center">
                                    <p className="text-sm text-gray-400 font-medium">
                                        Estrutura organizacional disponível no{" "}
                                        <Link href="/a-prefeitura/estrutura" className="text-indigo-500 font-bold hover:underline">
                                            Organograma Municipal
                                        </Link>.
                                    </p>
                                </div>
                            )}

                            <Link
                                href="/a-prefeitura/estrutura"
                                className="mt-6 inline-flex items-center gap-2 text-[10px] font-black text-indigo-600 uppercase tracking-widest hover:text-indigo-800 transition-colors"
                            >
                                Ver organograma completo <ExternalLink size={11} />
                            </Link>
                        </section>

                        {/* Símbolos Municipais */}
                        <section className="bg-white rounded-[3rem] p-10 shadow-xl shadow-[#01b0ef]/10 border border-sky-100">
                            <h2 className="text-2xl font-black text-slate-900 uppercase tracking-tighter mb-8 flex items-center gap-4">
                                <span className="w-12 h-12 bg-[#fdb913] text-slate-900 rounded-2xl flex items-center justify-center shadow-lg">
                                    <Award size={20} />
                                </span>
                                Símbolos Municipais
                            </h2>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                                {/* Brasão e Bandeira */}
                                <div className="space-y-6">
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="bg-[#f4fbff] rounded-2xl p-6 border border-sky-100 flex flex-col items-center gap-4 group hover:border-[#fdb913] transition-all">
                                            <p className="text-[9px] font-black text-[#01b0ef] uppercase tracking-widest">Brasão Oficial</p>
                                            <div className="w-24 h-24 relative flex items-center justify-center">
                                                {simboloBrasao ? (
                                                    <img src={simboloBrasao} alt="Brasão" className="max-w-full max-h-full object-contain" />
                                                ) : (
                                                    <Award size={40} className="text-gray-200" />
                                                )}
                                            </div>
                                        </div>
                                        <div className="bg-[#f4fbff] rounded-2xl p-6 border border-sky-100 flex flex-col items-center gap-4 group hover:border-[#fdb913] transition-all">
                                            <p className="text-[9px] font-black text-[#01b0ef] uppercase tracking-widest">Bandeira Municipal</p>
                                            <div className="w-24 h-24 relative flex items-center justify-center">
                                                {simboloBandeira ? (
                                                    <img src={simboloBandeira} alt="Bandeira" className="max-w-full max-h-full object-contain" />
                                                ) : (
                                                    <Award size={40} className="text-gray-200" />
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="bg-[#fff4d4] rounded-2xl p-6 border border-[#fdb913]/40">
                                        <p className="text-[10px] font-bold text-slate-900 leading-relaxed italic">
                                            "O brasão e a bandeira constituem a identidade visual máxima do município, representando sua história, valores e soberania."
                                        </p>
                                    </div>
                                </div>

                                {/* Hino */}
                                <div className="bg-[#f4fbff] rounded-2xl p-8 border border-sky-100 flex flex-col">
                                    <p className="text-[9px] font-black text-[#01b0ef] uppercase tracking-widest mb-4">Hino Municipal</p>
                                    <div className="flex-1">
                                        <p className="text-[11px] text-slate-600 font-medium leading-relaxed line-clamp-[8] whitespace-pre-line">
                                            {simboloHino || "A letra do hino oficial está disponível para consulta nos canais de transparência municipal."}
                                        </p>
                                    </div>
                                    <div className="mt-6 pt-6 border-t border-sky-100">
                                        {simboloHinoAudio && (
                                            <audio controls src={simboloHinoAudio} className="w-full h-8 mb-4" />
                                        )}
                                        <Link
                                            href="/transparencia/simbolos"
                                            className="inline-flex items-center gap-2 text-[10px] font-black text-[#01b0ef] uppercase tracking-widest hover:text-[#0098d4] transition-colors"
                                        >
                                            Ver hino completo e baixar <ChevronRight size={12} />
                                        </Link>
                                    </div>
                                </div>
                            </div>
                        </section>
                    </div>

                    {/* Sidebar */}
                    <div className="space-y-8">
                        {/* Localização */}
                        <div className="bg-gradient-to-br from-[#01b0ef] via-[#1dc0fa] to-[#0098d4] border-t-4 border-[#fdb913] rounded-[3rem] p-8 text-white shadow-2xl shadow-[#01b0ef]/20 overflow-hidden relative">
                            <div className="absolute top-0 right-0 w-48 h-48 bg-white/15 rounded-full blur-3xl -mr-24 -mt-24 pointer-events-none" />
                            <h3 className="text-base font-black uppercase tracking-tighter mb-6 flex items-center gap-3">
                                <span className="w-9 h-9 rounded-xl bg-[#fdb913] text-slate-900 flex items-center justify-center shrink-0">
                                    <MapPin size={18} />
                                </span>
                                Localização da Sede
                            </h3>
                            {/* Mapa embed */}
                            <div className="rounded-2xl overflow-hidden mb-6 border-2 border-white/40 bg-white">
                                <iframe
                                    title="Localização da Prefeitura de São Tomé"
                                    src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3907.6!2d-36.01!3d-6.15!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x0%3A0x0!2zNsKwMDknMDAuMCJTIDM2wrAwMCcwMC4wIlc!5e0!3m2!1spt-BR!2sbr!4v1"
                                    width="100%"
                                    height="180"
                                    style={{ border: 0 }}
                                    allowFullScreen
                                    loading="lazy"
                                    referrerPolicy="no-referrer-when-downgrade"
                                />
                            </div>
                            <div className="space-y-4">
                                <div className="flex items-start gap-3">
                                    <MapPin size={14} className="text-[#fdb913] shrink-0 mt-1" />
                                    <p className="text-sm font-medium text-white/95 leading-snug">
                                        {endereco}<br />
                                        São Tomé – RN<br />
                                        CEP: {cep}
                                    </p>
                                </div>
                                <div className="flex items-center gap-3">
                                    <Clock size={14} className="text-blue-400 shrink-0" />
                                    <p className="text-sm font-medium text-white/70">{horario}</p>
                                </div>
                                <div className="pt-4 border-t border-white/10 space-y-3">
                                    <div className="flex items-center gap-3">
                                        <Phone size={14} className="text-blue-400 shrink-0" />
                                        <p className="text-sm font-bold">{telefone}</p>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <Mail size={14} className="text-blue-400 shrink-0" />
                                        <a href={`mailto:${email}`} className="text-sm font-bold hover:text-blue-300 transition-colors break-all">
                                            {email}
                                        </a>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Links Rápidos */}
                        <div className="bg-white rounded-[3rem] p-8 shadow-xl shadow-gray-200/40 border border-white">
                            <h3 className="text-base font-black text-gray-800 uppercase tracking-tighter mb-6 flex items-center gap-3">
                                <Info size={18} className="text-indigo-500" />
                                Links Relacionados
                            </h3>
                            <div className="space-y-3">
                                {[
                                    { label: "Gestores Municipais", href: "/transparencia/gestores", desc: "Prefeito e Vice-Prefeito" },
                                    { label: "Carta de Serviços", href: "/transparencia/carta-servicos", desc: "Serviços ao Cidadão" },
                                    { label: "Estrutura Organizacional", href: "/a-prefeitura/estrutura", desc: "Organograma completo" },
                                    { label: "Lei da Estrutura (PDF)", href: "/uploads/LEI-COMPLEMENTAR-16-2022_compressed.pdf", desc: "Lei Complementar nº 16/2022", target: "_blank" },
                                    { label: "Símbolos Municipais", href: "/transparencia/simbolos", desc: "Brasão, bandeira e hino" },
                                    { label: "Lei Orgânica", href: "/transparencia/lei-organica", desc: "Legislação base do município" },
                                    { label: "Ouvidoria", href: "/servicos/ouvidoria", desc: "Fale com a gestão" },
                                ].map((l) => (
                                    <Link
                                        key={l.href}
                                        href={l.href}
                                        target={"target" in l ? l.target : undefined}
                                        rel={"target" in l && l.target === "_blank" ? "noopener noreferrer" : undefined}
                                        className="group flex items-center justify-between p-3 rounded-xl bg-gray-50 hover:bg-indigo-50 border border-gray-100 hover:border-indigo-200 transition-all"
                                    >
                                        <div>
                                            <p className="text-xs font-black text-gray-700 group-hover:text-indigo-700">{l.label}</p>
                                            <p className="text-[9px] text-gray-400 font-medium">{l.desc}</p>
                                        </div>
                                        <ChevronRight size={14} className="text-gray-300 group-hover:text-indigo-400" />
                                    </Link>
                                ))}
                            </div>
                        </div>

                        {/* Atualização */}
                        <div className="bg-emerald-50 border border-emerald-100 rounded-[2.5rem] p-6">
                            <p className="text-[9px] font-black text-emerald-600 uppercase tracking-widest mb-2">Atualização dos Dados</p>
                            <p className="text-xs text-emerald-800 font-medium leading-relaxed">
                                Informações atualizadas conforme a periodicidade exigida pelo Art. 8º da Lei nº 12.527/2011.
                                Dados dinâmicos sincronizados com o painel administrativo.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
