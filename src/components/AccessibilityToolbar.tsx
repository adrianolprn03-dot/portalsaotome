"use client";
import { useAccessibility } from "./AccessibilityProvider";
import { Contrast, Network, Accessibility } from "lucide-react";
import Link from "next/link";

export default function AccessibilityToolbar() {
    const {
        highContrast,
        fontScale,
        canIncreaseFont,
        canDecreaseFont,
        toggleHighContrast,
        increaseFontSize,
        decreaseFontSize,
        resetFontSize,
    } = useAccessibility();

    const handleSearchShortcut = (e: React.MouseEvent<HTMLAnchorElement>) => {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent("open-global-search"));
        const btn = document.getElementById("busca");
        if (btn) btn.focus();
    };

    return (
        <div
            role="region"
            aria-label="Barra de acessibilidade e atalhos e-MAG"
            className="bg-[#00557d] text-white min-h-[40px] w-full border-b border-white/20 overflow-x-auto no-scrollbar relative z-[100] text-xs"
        >
            <div className="site-container min-h-[40px] py-1 flex items-center justify-between gap-2">
                <div className="flex items-center gap-4 shrink-0">
                    {/* Identificação Oficial */}
                    <div className="flex items-center gap-2 text-[11px] font-bold">
                        <span className="w-2 h-2 rounded-full bg-[#fdb913] shrink-0" aria-hidden="true" />
                        <span className="tracking-wide uppercase font-heading text-white">
                            São Tomé • RN
                        </span>
                        <span className="hidden sm:inline text-white/90 font-medium">
                            | Portal Oficial
                        </span>
                    </div>

                    {/* Atalhos e-MAG (Alt+1 a Alt+4) */}
                    <div className="hidden lg:flex items-center gap-3.5 text-[11px] text-white border-l border-white/25 pl-4 font-medium whitespace-nowrap">
                        <a
                            href="#conteudo-principal"
                            accessKey="1"
                            className="hover:text-[#fdb913] transition-colors flex items-center gap-1"
                        >
                            <span>Conteúdo</span>
                            <kbd className="px-1.5 py-0.5 text-[10px] font-mono font-bold bg-white/20 rounded text-white">
                                1
                            </kbd>
                        </a>
                        <a
                            href="#menu-principal"
                            accessKey="2"
                            className="hover:text-[#fdb913] transition-colors flex items-center gap-1"
                        >
                            <span>Menu</span>
                            <kbd className="px-1.5 py-0.5 text-[10px] font-mono font-bold bg-white/20 rounded text-white">
                                2
                            </kbd>
                        </a>
                        <a
                            href="#busca"
                            accessKey="3"
                            onClick={handleSearchShortcut}
                            className="hover:text-[#fdb913] transition-colors flex items-center gap-1"
                        >
                            <span>Busca</span>
                            <kbd className="px-1.5 py-0.5 text-[10px] font-mono font-bold bg-white/20 rounded text-white">
                                3
                            </kbd>
                        </a>
                        <a
                            href="#rodape"
                            accessKey="4"
                            className="hover:text-[#fdb913] transition-colors flex items-center gap-1"
                        >
                            <span>Rodapé</span>
                            <kbd className="px-1.5 py-0.5 text-[10px] font-mono font-bold bg-white/20 rounded text-white">
                                4
                            </kbd>
                        </a>
                    </div>
                </div>

                {/* Controles de Acessibilidade e Símbolo em Destaque */}
                <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                    <button
                        type="button"
                        onClick={toggleHighContrast}
                        aria-pressed={highContrast}
                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md transition-all text-[11px] font-bold whitespace-nowrap cursor-pointer border ${
                            highContrast
                                ? "bg-[#fdb913] text-slate-950 border-[#fdb913]"
                                : "bg-white/15 hover:bg-white/25 text-white border-white/25"
                        }`}
                        title="Alternar Alto Contraste"
                        aria-label="Alternar Alto Contraste"
                    >
                        <Contrast size={14} className={highContrast ? "text-slate-950" : "text-[#fdb913]"} aria-hidden="true" />
                        <span className="hidden sm:inline">Alto Contraste</span>
                        <span className="sm:hidden">Contraste</span>
                    </button>

                    {/* Redimensionamento de Texto (A- / A / A+) */}
                    <div
                        role="group"
                        aria-label="Tamanho da fonte"
                        className="flex items-center bg-white/15 rounded-md p-0.5 border border-white/25"
                    >
                        <button
                            type="button"
                            onClick={decreaseFontSize}
                            disabled={!canDecreaseFont}
                            className="px-2 h-6 flex items-center justify-center hover:bg-white/25 disabled:opacity-40 rounded text-[11px] font-extrabold text-white transition-colors cursor-pointer disabled:cursor-not-allowed"
                            title="Diminuir Fonte (A-)"
                            aria-label="Diminuir tamanho da fonte"
                        >
                            A-
                        </button>
                        <button
                            type="button"
                            onClick={resetFontSize}
                            className="px-2 h-6 flex items-center justify-center hover:bg-white/25 rounded text-[11px] font-mono font-extrabold text-white transition-colors cursor-pointer border-x border-white/20"
                            title="Restaurar Fonte Padrão (100%)"
                            aria-label={`Restaurar tamanho padrão da fonte (atual ${fontScale}%)`}
                        >
                            {fontScale === 100 ? "A" : `${fontScale}%`}
                        </button>
                        <button
                            type="button"
                            onClick={increaseFontSize}
                            disabled={!canIncreaseFont}
                            className="px-2 h-6 flex items-center justify-center hover:bg-white/25 disabled:opacity-40 rounded text-[11px] font-extrabold text-white transition-colors cursor-pointer disabled:cursor-not-allowed"
                            title="Aumentar Fonte (A+)"
                            aria-label="Aumentar tamanho da fonte"
                        >
                            A+
                        </button>
                    </div>

                    <Link
                        href="/mapa-do-site"
                        className="hidden md:flex items-center gap-1.5 text-white hover:text-[#fdb913] transition-colors whitespace-nowrap text-[11px] font-bold border-l border-white/25 pl-3"
                    >
                        <Network size={13} aria-hidden="true" />
                        <span>Mapa do Site</span>
                    </Link>

                    {/* Símbolo Universal de Acessibilidade em Destaque (Critério 13.1 — visível em todos os tamanhos de tela) */}
                    <Link
                        href="/transparencia/acessibilidade"
                        className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-md bg-[#fdb913] hover:bg-[#e5a60d] text-slate-950 font-extrabold text-[11px] transition-colors whitespace-nowrap shadow-sm"
                        title="Acessibilidade Digital — Declaração e Recursos (e-MAG / WCAG)"
                        aria-label="Acessibilidade Digital"
                    >
                        <Accessibility size={16} aria-hidden="true" />
                        <span className="hidden sm:inline">Acessibilidade</span>
                    </Link>
                </div>
            </div>
        </div>
    );
}
