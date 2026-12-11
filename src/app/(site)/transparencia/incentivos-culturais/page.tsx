import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import IncentivosClient, {
    type ProjetoIncentivo,
    type ProgramaFomento,
} from "./_IncentivosClient";

export const metadata: Metadata = {
    title: "Incentivos Culturais e Esportivos | Portal da Transparência – Prefeitura de São Tomé",
    description: "Projetos aprovados, beneficiários e valores de fomento e incentivo à cultura e ao esporte no município (PNTP 16.4).",
};

export const revalidate = 300;

export default async function IncentivosCulturaisPage() {
    let customData: Record<string, any> = {};
    let configUpdatedAt: Date | null = null;
    try {
        const configRecord = await prisma.configuracao.findUnique({
            where: { chave: "incentivos_culturais_data" },
        });
        if (configRecord?.valor) {
            customData = JSON.parse(configRecord.valor);
            configUpdatedAt = configRecord.atualizadoEm;
        }
    } catch (e) {
        console.error("Erro ao carregar configurações de incentivos culturais:", e);
    }

    const title = customData.title || "Incentivos Culturais e Esportivos";
    const subtitle =
        customData.subtitle ||
        "Projetos aprovados, beneficiários e recursos destinados ao fomento cultural e esportivo municipal (Critério PNTP 16.4).";

    const programas: ProgramaFomento[] = Array.isArray(customData.programas)
        ? customData.programas.map((p: any, idx: number) => ({
              id: String(p.id || `prog-${idx}`),
              icone: p.icone,
              titulo: String(p.titulo || ""),
              descricao: String(p.descricao || ""),
              cor: p.cor,
              recursos: Number(p.recursos) || 0,
              projetos: Number(p.projetos) || 0,
              status: p.status || "Vigente",
          }))
        : [];

    const renunciasIncentivo = await prisma.renunciaFiscal.findMany({
        where: {
            ativo: true,
            situacaoPublicacao: "publicado",
            OR: [
                { modalidadeIncentivo: { contains: "Cultur", mode: "insensitive" } },
                { modalidadeIncentivo: { contains: "Esport", mode: "insensitive" } },
                { categoria: { contains: "Cultur", mode: "insensitive" } },
                { categoria: { contains: "Esport", mode: "insensitive" } },
            ],
        },
        orderBy: [{ ano: "desc" }, { valorEstimado: "desc" }],
    });

    const projetos: ProjetoIncentivo[] = renunciasIncentivo.map((r) => {
        const mod = `${r.modalidadeIncentivo || ""} ${r.categoria || ""}`.toLowerCase();
        const area: "Cultura" | "Esporte" = mod.includes("esport") ? "Esporte" : "Cultura";
        return {
            id: r.id,
            ano: r.ano,
            area,
            projeto: r.projetoIncentivado || r.descricao,
            beneficiario: r.beneficiarios || "Não informado",
            cpfCnpj: r.cnpjBeneficiario || null,
            valorAprovado: Number(r.valorEstimado || 0),
            valorRealizado: Number(r.valorRealizado || 0),
            baseLegal: r.baseLegal,
            vigencia: r.vigencia,
            atualizadoEm: (r.dataUltimaConferencia || r.atualizadoEm).toISOString(),
        };
    });

    const latestMs = projetos.reduce((max, p) => {
        const ms = new Date(p.atualizadoEm).getTime();
        return ms > max ? ms : max;
    }, configUpdatedAt ? configUpdatedAt.getTime() : 0);

    const ultimaAtualizacao = latestMs > 0 ? new Date(latestMs).toISOString() : null;

    return (
        <IncentivosClient
            title={title}
            subtitle={subtitle}
            projetos={projetos}
            programas={programas}
            ultimaAtualizacao={ultimaAtualizacao}
        />
    );
}
