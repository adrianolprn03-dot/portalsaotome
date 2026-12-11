"use client";

import { useEffect } from "react";
import Link from "next/link";
import { FaRotateRight, FaHouse, FaTriangleExclamation } from "react-icons/fa6";

export default function GlobalSegmentError({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    useEffect(() => {
        console.error("[Portal Error Boundary]", error);
    }, [error]);

    return (
        <div className="min-h-[70vh] flex items-center justify-center bg-[#f4fbff] px-6 py-16">
            <div className="max-w-lg w-full bg-white rounded-3xl border border-slate-200 p-8 sm:p-10 shadow-xl text-center space-y-6">
                <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center mx-auto">
                    <FaTriangleExclamation size={28} />
                </div>

                <div className="space-y-2">
                    <span className="text-[11px] font-black uppercase tracking-widest text-[#01b0ef] block">
                        Prefeitura Municipal de São Tomé – RN
                    </span>
                    <h1 className="text-2xl font-black text-slate-900">
                        Ocorreu uma falha temporária ao carregar esta página
                    </h1>
                    <p className="text-sm text-slate-600 leading-relaxed">
                        Nossa equipe já foi notificada pelo registro automático de erros. Você pode tentar recarregar agora ou retornar ao início do portal.
                    </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 pt-2">
                    <button
                        type="button"
                        onClick={() => reset()}
                        className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#01b0ef] hover:bg-[#0098d4] text-white font-bold text-sm transition-colors cursor-pointer"
                    >
                        <FaRotateRight size={13} /> Tentar Novamente
                    </button>
                    <Link
                        href="/"
                        className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-sm transition-colors"
                    >
                        <FaHouse size={13} /> Voltar ao Início
                    </Link>
                </div>
            </div>
        </div>
    );
}
