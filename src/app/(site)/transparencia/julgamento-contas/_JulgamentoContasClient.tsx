"use client";
import RelatoriosFiscaisTemplate from "@/components/transparencia/RelatoriosFiscaisTemplate";
import DeclaracaoInexistenciaCard from "@/components/transparencia/DeclaracaoInexistenciaCard";
import { FaGavel } from "react-icons/fa";

export default function JulgamentoContasPage() {
    return (
        <RelatoriosFiscaisTemplate
            title="Julgamento de Contas (Câmara)"
            subtitle="Resultados do julgamento das contas do Poder Executivo realizado pela Câmara Municipal de São Tomé."
            icon={<FaGavel />}
            tipo="JULGAMENTO_CAMARA"
            breadcrumbLabel="Julgamento de Contas"
            declaracao={
                <DeclaracaoInexistenciaCard
                    modulo="julgamento_contas"
                    criterioPntp="11.4"
                    tituloFallback="Situação do Julgamento das Contas pela Câmara Municipal"
                    textoFallback="A Prefeitura Municipal de São Tomé/RN informa que os decretos legislativos e resultados de julgamento das contas já apreciadas encontram-se publicados nesta seção e que os demais exercícios sem publicação de julgamento aguardam conclusão do processo legislativo pela Câmara Municipal."
                />
            }
        />
    );
}
