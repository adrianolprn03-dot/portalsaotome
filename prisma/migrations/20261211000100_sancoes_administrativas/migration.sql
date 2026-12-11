-- CreateTable
CREATE TABLE IF NOT EXISTS "SancaoAdministrativa" (
    "id" TEXT NOT NULL,
    "razaoSocial" TEXT NOT NULL,
    "cpfCnpj" TEXT,
    "tipoSancao" TEXT NOT NULL,
    "numeroProcesso" TEXT,
    "numeroContrato" TEXT,
    "fundamentoLegal" TEXT,
    "orgaoSancionador" TEXT NOT NULL DEFAULT 'Prefeitura Municipal de São Tomé',
    "dataInicio" TIMESTAMP(3) NOT NULL,
    "dataFim" TIMESTAMP(3),
    "ano" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'vigente',
    "documentoUrl" TEXT,
    "observacoes" TEXT,
    "situacaoPublicacao" TEXT NOT NULL DEFAULT 'publicado',
    "dataAtualizacaoEfetiva" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SancaoAdministrativa_pkey" PRIMARY KEY ("id")
);
