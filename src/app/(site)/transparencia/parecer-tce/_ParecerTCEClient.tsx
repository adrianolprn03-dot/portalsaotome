"use client";
import RelatoriosFiscaisTemplate from "@/components/transparencia/RelatoriosFiscaisTemplate";
import DeclaracaoInexistenciaCard from "@/components/transparencia/DeclaracaoInexistenciaCard";
import { FaBalanceScale } from "react-icons/fa";

export default function ParecerTCEPage() {
    return (
        <RelatoriosFiscaisTemplate
            title="Pareceres Prévios do TCE"
            subtitle="Acompanhe a apreciação das contas anuais pelo Tribunal de Contas do Estado (TCE-RN)."
            icon={<FaBalanceScale />}
            tipo="PARECER_TCE"
            breadcrumbLabel="Parecer TCE"
            declaracao={
                <DeclaracaoInexistenciaCard
                    modulo="parecer_tce"
                    criterioPntp="11.3"
                    tituloFallback="Situação dos Pareceres Prévios do TCE/RN (Contas Anuais)"
                    textoFallback="A Prefeitura Municipal de São Tomé/RN informa que os pareceres prévios emitidos pelo TCE/RN encontram-se publicados acima conforme disponibilidade oficial e que eventuais exercícios ainda sem acórdão definitivo aguardam apreciação técnica pela Corte de Contas."
                />
            }
        />
    );
}
