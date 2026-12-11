-- CreateTable
CREATE TABLE IF NOT EXISTS "DividaAtiva" (
    "id" TEXT NOT NULL,
    "nomeInscrito" TEXT NOT NULL,
    "cpfCnpj" TEXT,
    "tipoPessoa" TEXT NOT NULL DEFAULT 'PF',
    "tributo" TEXT NOT NULL,
    "exercicio" INTEGER NOT NULL,
    "numeroInscricao" TEXT,
    "valorOriginal" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "valorTotal" DOUBLE PRECISION NOT NULL,
    "situacao" TEXT NOT NULL DEFAULT 'Ativa',
    "dataInscricao" TIMESTAMP(3),
    "dataUltimaConferencia" TIMESTAMP(3),
    "situacaoPublicacao" TEXT NOT NULL DEFAULT 'publicado',
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DividaAtiva_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "DividaAtiva_exercicio_situacao_idx" ON "DividaAtiva"("exercicio", "situacao");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "DividaAtiva_ativo_situacaoPublicacao_idx" ON "DividaAtiva"("ativo", "situacaoPublicacao");
