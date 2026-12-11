import type { Metadata } from "next";
import PlanoEstrategicoClient from "./_PlanoEstrategicoClient";

export const metadata: Metadata = {
    title: "Plano Estratégico Institucional | Prefeitura de São Tomé – RN",
    description: "Diretrizes, metas e Plano Estratégico Institucional do Município de São Tomé/RN (PNTP 11.7).",
};

export default function PlanoEstrategicoPage() {
    return <PlanoEstrategicoClient />;
}
