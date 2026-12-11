"use client";
import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
    Search,
    Menu,
    X,
    ChevronDown,
    Phone,
    Lock,
    ArrowUpRight,
} from "lucide-react";
import BuscaGlobal from "./BuscaGlobal";
import AccessibilityToolbar from "./AccessibilityToolbar";

type NavChild = {
    label: string;
    desc: string;
    href: string;
};

type NavItem =
    | {
          label: string;
          href: string;
          hasDropdown: false;
      }
    | {
          label: string;
          hasDropdown: true;
          children: NavChild[];
      };

const navItems: NavItem[] = [
    { label: "Início", href: "/", hasDropdown: false },
    {
        label: "O Município",
        hasDropdown: true,
        children: [
            { label: "A Prefeitura", desc: "Sede, missão e dados oficiais", href: "/a-prefeitura" },
            { label: "Prefeito e Vice", desc: "Gestão executiva municipal", href: "/a-prefeitura/prefeito" },
            { label: "Secretarias Municipais", desc: "Órgãos, gestores e contatos", href: "/secretarias" },
            { label: "Estrutura Administrativa", desc: "Organograma oficial e pastas", href: "/a-prefeitura/estrutura" },
            { label: "História de São Tomé", desc: "Origens, cultura e patrimônio", href: "/a-prefeitura/historia" },
        ],
    },
    {
        label: "Transparência",
        hasDropdown: true,
        children: [
            { label: "Portal da Transparência", desc: "Central completa PNTP 2026", href: "/transparencia" },
            { label: "Receitas e Despesas", desc: "Execução financeira em tempo real", href: "/transparencia/despesas" },
            { label: "Licitações e Editais", desc: "Certames, pregões e dispensas", href: "/transparencia/licitacoes" },
            { label: "Contratos e Atas SRP", desc: "Instrumentos celebrados e aditivos", href: "/transparencia/contratos" },
            { label: "Obras Públicas", desc: "Acompanhamento físico e financeiro", href: "/transparencia/obras" },
            { label: "Servidores e Folha", desc: "Quadro funcional e remunerações", href: "/transparencia/servidores" },
            { label: "Legislação Municipal", desc: "Leis, decretos e portarias", href: "/transparencia/legislacao" },
            { label: "Dados Abertos", desc: "Catálogo em CSV, JSON e API", href: "/transparencia/dados-abertos" },
            { label: "Radar PNTP 2026", desc: "Índice de transparência ATRICON", href: "/transparencia/radar" },
        ],
    },
    {
        label: "Informativos",
        hasDropdown: true,
        children: [
            { label: "Notícias Municipais", desc: "Ações e comunicados oficiais", href: "/noticias" },
            { label: "Agenda do Executivo", desc: "Compromissos oficiais da gestão", href: "/a-prefeitura/agenda" },
            { label: "Galeria de Fotos", desc: "Registros de obras e eventos", href: "/galeria" },
        ],
    },
    {
        label: "Serviços",
        hasDropdown: true,
        children: [
            { label: "Saúde e Unidades UBS", desc: "Postos, médicos e medicamentos SUS", href: "/unidades-de-saude" },
            { label: "Educação e Escolas", desc: "Rede municipal de ensino e vagas", href: "/unidades-escolares" },
            { label: "Assistência Social", desc: "CRAS, programas e benefícios", href: "/socioassistencial" },
            { label: "Cultura e Esporte", desc: "Projetos culturais e espaços", href: "/servicos/cultura" },
            { label: "Carta de Serviços", desc: "Catálogo completo ao cidadão", href: "/transparencia/carta-servicos" },
        ],
    },
    {
        label: "Cidadão",
        hasDropdown: true,
        children: [
            { label: "Ouvidoria Municipal", desc: "Denúncias, sugestões e elogios", href: "/servicos/ouvidoria" },
            { label: "e-SIC (Acesso à Informação)", desc: "Solicite informações pela LAI", href: "/servicos/esic" },
            { label: "Consultar Protocolo", desc: "Acompanhe sua manifestação", href: "/servicos/consulta-protocolo" },
            { label: "Perguntas Frequentes (FAQ)", desc: "Dúvidas comuns respondidas", href: "/transparencia/faq" },
            { label: "Glossário e LGPD", desc: "Termos técnicos e privacidade", href: "/privacidade" },
        ],
    },
];

function matchesPath(pathname: string | null, href: string): boolean {
    if (!pathname) return false;
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
}

export default function Header() {
    const [mobileOpen, setMobileOpen] = useState(false);
    const [scrolled, setScrolled] = useState(false);
    const [openDropdown, setOpenDropdown] = useState<number | null>(null);
    const pathname = usePathname();
    const [logo, setLogo] = useState("/logo_oficial.png");
    const [isSearchOpen, setIsSearchOpen] = useState(false);
    const navRef = useRef<HTMLElement | null>(null);
    const openedByHoverRef = useRef<number | null>(null);

    useEffect(() => {
        const fetchLogo = async () => {
            try {
                const res = await fetch("/api/admin/configuracoes?public=1");
                if (res.ok) {
                    const data = await res.json();
                    const brasao = data.find((c: any) => c.chave === "simbolo_brasao")?.valor;
                    if (brasao) setLogo(brasao);
                }
            } catch (error) {
                console.error("Erro ao carregar logos:", error);
            }
        };
        fetchLogo();
    }, []);

    useEffect(() => {
        openedByHoverRef.current = null;
        setOpenDropdown(null);
        setMobileOpen(false);
    }, [pathname]);

    useEffect(() => {
        const handleScroll = () => {
            setScrolled(window.scrollY > 16);
        };
        window.addEventListener("scroll", handleScroll);
        return () => window.removeEventListener("scroll", handleScroll);
    }, []);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
                e.preventDefault();
                setIsSearchOpen((prev) => !prev);
            }
            if (e.key === "Escape") {
                setIsSearchOpen(false);
                openedByHoverRef.current = null;
                setOpenDropdown(null);
                setMobileOpen(false);
            }
        };
        const handleClickOutside = (e: MouseEvent) => {
            if (navRef.current && !navRef.current.contains(e.target as Node)) {
                openedByHoverRef.current = null;
                setOpenDropdown(null);
            }
        };
        const handleOpenSearchEvent = () => setIsSearchOpen(true);
        window.addEventListener("keydown", handleKeyDown);
        window.addEventListener("open-global-search", handleOpenSearchEvent);
        document.addEventListener("mousedown", handleClickOutside);
        return () => {
            window.removeEventListener("keydown", handleKeyDown);
            window.removeEventListener("open-global-search", handleOpenSearchEvent);
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, []);

    return (
        <header className="w-full z-50 fixed top-0 left-0 right-0">
            <AccessibilityToolbar />

            {/* MAIN NAVBAR */}
            <div
                id="menu-principal"
                tabIndex={-1}
                className={`w-full transition-all duration-300 relative outline-none ${
                    scrolled
                        ? "h-[72px] bg-white/95 backdrop-blur-xl border-b-2 border-[#01b0ef]/20 shadow-civic"
                        : "h-[80px] bg-white/95 backdrop-blur-lg border-b border-[#01b0ef]/15"
                }`}
            >
                <div className="site-container h-full flex items-center justify-between gap-4">
                    {/* Brand Lockup */}
                    <div className="flex items-center gap-3 shrink-0">
                        <Link
                            href="/"
                            aria-label="Página inicial — Prefeitura Municipal de São Tomé"
                            className="flex items-center gap-3.5 group"
                        >
                            <img
                                src={logo}
                                alt="Prefeitura Municipal de São Tomé"
                                className="object-contain h-10 w-auto md:h-12 group-hover:scale-105 transition-transform duration-300 shrink-0"
                            />
                        </Link>
                    </div>

                    {/* Desktop Navigation */}
                    <nav ref={navRef} className="hidden lg:flex items-center gap-1" aria-label="Navegação Principal">
                        {navItems.map((item, index) => {
                            if (!item.hasDropdown) {
                                const isActive = matchesPath(pathname, item.href);
                                return (
                                    <Link
                                        key={item.label}
                                        href={item.href}
                                        aria-current={isActive ? "page" : undefined}
                                        className={`h-10 px-3 xl:px-3.5 flex items-center gap-1.5 text-[13px] font-semibold rounded-xl transition-all duration-200 whitespace-nowrap shrink-0 ${
                                            isActive
                                                ? "text-[#01b0ef] bg-[#01b0ef]/10 font-bold"
                                                : "text-slate-700 hover:text-[#01b0ef] hover:bg-[#01b0ef]/5"
                                        }`}
                                    >
                                        <span>{item.label}</span>
                                    </Link>
                                );
                            }

                            const isActive = item.children.some((sub) => matchesPath(pathname, sub.href));
                            const isDropdownOpen = openDropdown === index;

                            return (
                                <div
                                    key={item.label}
                                    className="relative py-3"
                                    onMouseEnter={() => {
                                        if (openDropdown !== index) {
                                            openedByHoverRef.current = index;
                                            setOpenDropdown(index);
                                        }
                                    }}
                                    onMouseLeave={() => {
                                        openedByHoverRef.current = null;
                                        setOpenDropdown(null);
                                    }}
                                >
                                    <button
                                        type="button"
                                        aria-expanded={isDropdownOpen}
                                        aria-haspopup="menu"
                                        onClick={() => {
                                            if (openedByHoverRef.current === index) {
                                                openedByHoverRef.current = null;
                                                setOpenDropdown(index);
                                                return;
                                            }
                                            setOpenDropdown((prev) => (prev === index ? null : index));
                                        }}
                                        className={`h-10 px-3 xl:px-3.5 flex items-center gap-1.5 text-[13px] font-semibold rounded-xl transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer ${
                                            isActive || isDropdownOpen
                                                ? "text-[#01b0ef] bg-[#01b0ef]/10 font-bold"
                                                : "text-slate-700 hover:text-[#01b0ef] hover:bg-[#01b0ef]/5"
                                        }`}
                                    >
                                        <span>{item.label}</span>
                                        <ChevronDown
                                            size={14}
                                            className={`transition-transform duration-200 opacity-70 shrink-0 ${
                                                isDropdownOpen ? "rotate-180 text-[#01b0ef]" : ""
                                            }`}
                                        />
                                    </button>

                                    {/* Mega Dropdown Menu */}
                                    {isDropdownOpen && (
                                        <div
                                            role="menu"
                                            className="absolute top-full left-0 pt-1.5 w-80 animate-dropdown-fade z-50"
                                        >
                                            <div className="bg-white rounded-2xl p-2.5 shadow-civic-xl border border-[#01b0ef]/20 overflow-hidden">
                                                <div className="h-1 w-full heraldic-stripe rounded-full mb-2" />
                                                <div className="space-y-0.5">
                                                    {item.children.map((sub) => {
                                                        const subActive = matchesPath(pathname, sub.href);
                                                        return (
                                                            <Link
                                                                key={sub.href}
                                                                href={sub.href}
                                                                role="menuitem"
                                                                aria-current={subActive ? "page" : undefined}
                                                                onClick={() => setOpenDropdown(null)}
                                                                className={`flex items-start justify-between gap-3 px-3.5 py-2.5 rounded-xl transition-all group/sub ${
                                                                    subActive
                                                                        ? "bg-[#01b0ef]/10"
                                                                        : "hover:bg-[#01b0ef]/10"
                                                                }`}
                                                            >
                                                                <div>
                                                                    <div
                                                                        className={`text-[13px] font-bold transition-colors ${
                                                                            subActive
                                                                                ? "text-[#01b0ef]"
                                                                                : "text-slate-800 group-hover/sub:text-[#01b0ef]"
                                                                        }`}
                                                                    >
                                                                        {sub.label}
                                                                    </div>
                                                                    <div className="text-[11px] text-slate-500 font-normal leading-snug mt-0.5">
                                                                        {sub.desc}
                                                                    </div>
                                                                </div>
                                                                <ArrowUpRight
                                                                    size={14}
                                                                    className="text-slate-300 group-hover/sub:text-[#fdb913] group-hover/sub:translate-x-0.5 group-hover/sub:-translate-y-0.5 transition-all shrink-0 mt-1"
                                                                />
                                                            </Link>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                        <Link
                            href="/contato"
                            aria-current={matchesPath(pathname, "/contato") ? "page" : undefined}
                            className={`h-10 px-3 xl:px-3.5 flex items-center gap-1.5 text-[13px] font-semibold rounded-xl transition-all whitespace-nowrap shrink-0 ${
                                matchesPath(pathname, "/contato")
                                    ? "text-[#01b0ef] bg-[#01b0ef]/10 font-bold"
                                    : "text-slate-700 hover:text-[#01b0ef] hover:bg-[#01b0ef]/5"
                            }`}
                        >
                            Contato
                        </Link>
                    </nav>

                    {/* Right Action Cluster */}
                    <div className="flex items-center gap-2.5 shrink-0">
                        {/* Command Search Button */}
                        <button
                            id="busca"
                            type="button"
                            onClick={() => setIsSearchOpen(true)}
                            className="h-10 px-3.5 rounded-xl bg-[#01b0ef]/10 hover:bg-[#01b0ef]/15 text-slate-700 hover:text-slate-900 border border-[#01b0ef]/20 flex items-center gap-2.5 transition-all text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
                            title="Buscar no portal (Ctrl + K)"
                            aria-label="Abrir busca no portal"
                        >
                            <Search size={16} className="text-[#01b0ef] shrink-0" />
                            <span className="hidden xl:inline text-slate-600">Buscar...</span>
                            <kbd className="hidden xl:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono font-semibold text-[#007bb0] bg-white rounded border border-[#01b0ef]/25 whitespace-nowrap">
                                Ctrl K
                            </kbd>
                        </button>

                        {/* Admin Link */}
                        <Link
                            href="/admin"
                            className="w-10 h-10 flex items-center justify-center rounded-xl bg-[#fdb913]/15 text-slate-700 hover:bg-[#fdb913] hover:text-slate-900 transition-all border border-[#fdb913]/40 shrink-0"
                            title="Painel Administrativo"
                            aria-label="Painel Administrativo"
                        >
                            <Lock size={16} />
                        </Link>

                        {/* Mobile Menu Trigger */}
                        <button
                            type="button"
                            onClick={() => setMobileOpen(!mobileOpen)}
                            className="lg:hidden w-10 h-10 flex items-center justify-center rounded-xl bg-[#01b0ef] text-white hover:bg-[#0098d4] transition-all shadow-sm shrink-0 cursor-pointer"
                            aria-label={mobileOpen ? "Fechar menu" : "Abrir menu"}
                            aria-expanded={mobileOpen}
                        >
                            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
                        </button>
                    </div>
                </div>
            </div>

            {/* Mobile Drawer */}
            {mobileOpen && (
                <div className="lg:hidden fixed inset-0 top-[108px] bg-white/98 backdrop-blur-xl z-40 overflow-y-auto animate-fade-in px-5 py-6 border-t border-[#01b0ef]/20">
                    <div className="max-w-lg mx-auto flex flex-col gap-6 pb-12">
                        {navItems.map((item) => (
                            <div key={item.label} className="flex flex-col gap-2">
                                <div className="text-xs font-bold uppercase tracking-wider text-[#01b0ef] px-2 flex items-center gap-2">
                                    <span className="w-2 h-2 rounded-full bg-[#fdb913]" />
                                    {item.label}
                                </div>
                                <div className="grid grid-cols-1 gap-1.5">
                                    {(item.hasDropdown
                                        ? item.children
                                        : [{ label: item.label, desc: "Página inicial", href: item.href }]
                                    ).map((sub) => (
                                        <Link
                                            key={sub.href}
                                            href={sub.href}
                                            onClick={() => setMobileOpen(false)}
                                            className="flex items-center justify-between px-4 py-3 text-slate-800 font-semibold text-sm bg-[#eefaff]/60 hover:bg-[#01b0ef]/10 border border-[#01b0ef]/15 rounded-xl transition-all"
                                        >
                                            <span>{sub.label}</span>
                                            <ArrowUpRight size={15} className="text-[#01b0ef]" />
                                        </Link>
                                    ))}
                                </div>
                            </div>
                        ))}
                        <Link
                            href="/contato"
                            onClick={() => setMobileOpen(false)}
                            className="btn-primary w-full py-4 text-center"
                        >
                            <Phone size={16} />
                            <span>Falar com a Prefeitura</span>
                        </Link>
                    </div>
                </div>
            )}

            {/* Search Command Modal */}
            {isSearchOpen && (
                <div className="fixed inset-0 z-[100] flex items-start justify-center pt-20 px-4 md:pt-28">
                    <div
                        className="absolute inset-0 bg-[#01b0ef]/25 backdrop-blur-md animate-fade-in"
                        onClick={() => setIsSearchOpen(false)}
                    />
                    <div className="relative w-full max-w-2xl animate-fade-in-up">
                        <BuscaGlobal onClose={() => setIsSearchOpen(false)} />
                    </div>
                </div>
            )}
        </header>
    );
}
