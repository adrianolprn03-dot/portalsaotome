import type { Metadata } from "next";
import PlanoContratacaoClient from "./_PlanoContratacaoClient";

export const metadata: Metadata = {
    title: "Plano Anual de Contratação (PCA) | Prefeitura de São Tomé – RN",
    description: "Plano de Contratações Anual (PCA) integrado ao PNCP e documentos municipais da Administração.",
};

export default function PlanoContratacaoPage() {
    return <PlanoContratacaoClient />;
}
