import { prisma } from "@/lib/prisma";
import type { Metadata } from "next";
import ConcursosClient from "../concursos/_ConcursosClient";
import { MUNICIPIO } from "@/config/municipio";

export const revalidate = 300;

export const metadata: Metadata = {
    title: "Processos Seletivos | Portal da Transparência",
    description: `Acompanhe os Processos Seletivos Simplificados (PSS) da Prefeitura de ${MUNICIPIO.nome}.`,
};

export default async function ProcessoSeletivoPage() {
    const initialData = await prisma.concurso.findMany({
        where: {
            tipo: {
                in: ["pss", "processo-seletivo", "Processo Seletivo", "Processo Seletivo Simplificado (PSS)"],
            },
            ativo: true,
        },
        orderBy: { dataPublicacao: "desc" },
        take: 50,
    });

    const formattedData = initialData.map((item) => ({
        ...item,
        dataPublicacao: item.dataPublicacao.toISOString(),
        criadoEm: item.criadoEm.toISOString(),
    }));

    return (
        <ConcursosClient
            initialData={formattedData as any}
            typeFilter="pss"
            title="Processos Seletivos"
            subtitle="Editais, listas de aprovados, classificações, convocações e resultados de PSS."
            declaracaoModulo="processo_seletivo"
            declaracaoCriterio="6.6"
            declaracaoFallbackTexto={`A ${MUNICIPIO.nomeCompleto} (${MUNICIPIO.uf}) declara que não realizou Processo Seletivo Simplificado (PSS) no exercício selecionado até a presente data.`}
        />
    );
}
