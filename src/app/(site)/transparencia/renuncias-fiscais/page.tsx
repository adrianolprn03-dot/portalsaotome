import { prisma } from "@/lib/prisma";
import RenunciasClientPage from "./RenunciasClientPage";

export const revalidate = 300;

export const metadata = {
  title: "Renúncias de Receitas | Transparência São Tomé",
  description: "Demonstrativo de isenções, reduções de alíquotas, anistias e subsídios fiscais.",
};

export default async function RenunciasFiscaisPage() {
  const renuncias = await prisma.renunciaFiscal.findMany({
    where: {
      ativo: true,
      situacaoPublicacao: "publicado",
    },
    orderBy: [
      { ano: "desc" },
      { categoria: "asc" },
      { valorEstimado: "desc" },
    ],
  });

  const initialData = renuncias.map((r) => ({
    id: r.id,
    descricao: r.descricao,
    categoria: r.categoria,
    modalidadeIncentivo: r.modalidadeIncentivo || "Tributário",
    baseLegal: r.baseLegal,
    valorEstimado: Number(r.valorEstimado || 0),
    valorRealizado: Number(r.valorRealizado || 0),
    beneficiarios: r.beneficiarios,
    cnpjBeneficiario: r.cnpjBeneficiario,
    projetoIncentivado: r.projetoIncentivado,
    vigencia: r.vigencia,
    ano: r.ano,
    dataUltimaConferencia: r.dataUltimaConferencia ? r.dataUltimaConferencia.toISOString() : null,
    atualizadoEm: r.atualizadoEm.toISOString(),
  }));

  return <RenunciasClientPage initialData={initialData} />;
}
