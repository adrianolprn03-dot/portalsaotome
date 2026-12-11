import Link from "next/link";
import { FaHouse, FaMagnifyingGlass, FaShieldHalved, FaFileLines } from "react-icons/fa6";

export default function NotFound() {
    return (
        <div className="min-h-[70vh] flex items-center justify-center bg-[#f4fbff] px-6 py-16">
            <div className="max-w-2xl w-full bg-white rounded-3xl border border-slate-200 p-8 sm:p-12 shadow-xl text-center space-y-6">
                <div className="inline-flex items-center justify-center px-4 py-1.5 rounded-full bg-blue-50 text-[#01b0ef] border border-blue-200 text-xs font-black uppercase tracking-widest">
                    Erro 404 • Página Não Encontrada
                </div>

                <div className="space-y-2">
                    <h1 className="text-3xl sm:text-4xl font-black text-slate-900">
                        Não encontramos o endereço solicitado
                    </h1>
                    <p className="text-sm text-slate-600 leading-relaxed max-w-xl mx-auto">
                        O conteúdo pode ter sido movido ou atualizado no Portal da Prefeitura Municipal de São Tomé/RN. Utilize os atalhos oficiais abaixo para continuar sua consulta.
                    </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-left">
                    <Link
                        href="/"
                        className="p-4 rounded-2xl border border-slate-200 hover:border-[#01b0ef] hover:bg-blue-50/40 transition flex items-center gap-3"
                    >
                        <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#01b0ef] flex items-center justify-center shrink-0">
                            <FaHouse size={16} />
                        </div>
                        <div>
                            <div className="font-black text-sm text-slate-900">Página Inicial</div>
                            <div className="text-xs text-slate-500">Portal Institucional São Tomé/RN</div>
                        </div>
                    </Link>

                    <Link
                        href="/transparencia"
                        className="p-4 rounded-2xl border border-slate-200 hover:border-[#01b0ef] hover:bg-blue-50/40 transition flex items-center gap-3"
                    >
                        <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                            <FaShieldHalved size={16} />
                        </div>
                        <div>
                            <div className="font-black text-sm text-slate-900">Portal da Transparência</div>
                            <div className="text-xs text-slate-500">Receitas, despesas, contratos e PNTP</div>
                        </div>
                    </Link>

                    <Link
                        href="/servicos/esic"
                        className="p-4 rounded-2xl border border-slate-200 hover:border-[#01b0ef] hover:bg-blue-50/40 transition flex items-center gap-3"
                    >
                        <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                            <FaFileLines size={16} />
                        </div>
                        <div>
                            <div className="font-black text-sm text-slate-900">e-SIC / Acesso à Informação</div>
                            <div className="text-xs text-slate-500">Solicitar documentos pela LAI</div>
                        </div>
                    </Link>

                    <Link
                        href="/busca"
                        className="p-4 rounded-2xl border border-slate-200 hover:border-[#01b0ef] hover:bg-blue-50/40 transition flex items-center gap-3"
                    >
                        <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0">
                            <FaMagnifyingGlass size={16} />
                        </div>
                        <div>
                            <div className="font-black text-sm text-slate-900">Busca Unificada</div>
                            <div className="text-xs text-slate-500">Pesquisar no site e transparência</div>
                        </div>
                    </Link>
                </div>
            </div>
        </div>
    );
}
