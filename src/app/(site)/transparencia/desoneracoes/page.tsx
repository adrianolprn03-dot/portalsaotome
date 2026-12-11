import { prisma } from "@/lib/prisma";
import DesoneracoesClientPage from "./DesoneracoesClientPage";

export const revalidate = 300;

export const metadata = {
  title: "Desonerações Fiscais | Transparência São Tomé",
  description: "Detalhamento dos beneficiários de incentivos, isenções e desonerações tributárias concedidas pelo município.",
};

export default async function DesoneracoesPage() {
  const renuncias = await prisma.renunciaFiscal.findMany({
    where: {
      ativo: true,
      situacaoPublicacao: "publicado",
    },
    orderBy: [
      { ano: "desc" },
      { valorEstimado: "desc" },
    ],
  });

  const initialData = renuncias.map((r) => ({
    id: r.id,
    tipo: r.descricao,
    categoria: r.categoria,
    modalidadeIncentivo: r.modalidadeIncentivo || "Tributário",
    beneficiario: r.beneficiarios,
    cnpjBeneficiario: r.cnpjBeneficiario,
    fundamentoLegal: r.baseLegal,
    valorRenunciado: Number(r.valorEstimado || 0),
    valorRealizado: Number(r.valorRealizado || 0),
    vigencia: r.vigencia,
    ano: r.ano,
    dataUltimaConferencia: r.dataUltimaConferencia ? r.dataUltimaConferencia.toISOString() : null,
    atualizadoEm: r.atualizadoEm.toISOString(),
  }));

  return <DesoneracoesClientPage initialData={initialData} />;
}
