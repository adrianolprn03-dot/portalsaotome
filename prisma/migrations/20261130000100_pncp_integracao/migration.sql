-- AlterTable Licitacao (additive)
ALTER TABLE "Licitacao" ADD COLUMN IF NOT EXISTS "numeroControlePncp" TEXT;
ALTER TABLE "Licitacao" ADD COLUMN IF NOT EXISTS "pncpAno" INTEGER;
ALTER TABLE "Licitacao" ADD COLUMN IF NOT EXISTS "pncpSequencial" INTEGER;
ALTER TABLE "Licitacao" ADD COLUMN IF NOT EXISTS "cnpjOrgao" TEXT;
ALTER TABLE "Licitacao" ADD COLUMN IF NOT EXISTS "codigoUnidade" TEXT;
ALTER TABLE "Licitacao" ADD COLUMN IF NOT EXISTS "nomeUnidade" TEXT;
ALTER TABLE "Licitacao" ADD COLUMN IF NOT EXISTS "modoDisputa" TEXT;
ALTER TABLE "Licitacao" ADD COLUMN IF NOT EXISTS "situacaoPncp" TEXT;
ALTER TABLE "Licitacao" ADD COLUMN IF NOT EXISTS "linkPncp" TEXT;
ALTER TABLE "Licitacao" ADD COLUMN IF NOT EXISTS "dataAtualizacaoOrigem" TIMESTAMP(3);
ALTER TABLE "Licitacao" ADD COLUMN IF NOT EXISTS "ultimaSincronizacao" TIMESTAMP(3);
ALTER TABLE "Licitacao" ADD COLUMN IF NOT EXISTS "excluidoOrigem" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Licitacao" ADD COLUMN IF NOT EXISTS "faseComplementarResponsavel" TEXT;
ALTER TABLE "Licitacao" ADD COLUMN IF NOT EXISTS "faseComplementarData" TIMESTAMP(3);
ALTER TABLE "Licitacao" ADD COLUMN IF NOT EXISTS "faseComplementarDocUrl" TEXT;
ALTER TABLE "Licitacao" ADD COLUMN IF NOT EXISTS "faseComplementarObservacao" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "Licitacao_numeroControlePncp_key" ON "Licitacao"("numeroControlePncp");

-- AlterTable Contrato (additive)
ALTER TABLE "Contrato" ADD COLUMN IF NOT EXISTS "numeroControlePncp" TEXT;
ALTER TABLE "Contrato" ADD COLUMN IF NOT EXISTS "numeroControlePncpCompra" TEXT;
ALTER TABLE "Contrato" ADD COLUMN IF NOT EXISTS "pncpAno" INTEGER;
ALTER TABLE "Contrato" ADD COLUMN IF NOT EXISTS "pncpSequencial" INTEGER;
ALTER TABLE "Contrato" ADD COLUMN IF NOT EXISTS "tipoContratoNome" TEXT;
ALTER TABLE "Contrato" ADD COLUMN IF NOT EXISTS "cnpjOrgao" TEXT;
ALTER TABLE "Contrato" ADD COLUMN IF NOT EXISTS "codigoUnidade" TEXT;
ALTER TABLE "Contrato" ADD COLUMN IF NOT EXISTS "nomeUnidade" TEXT;
ALTER TABLE "Contrato" ADD COLUMN IF NOT EXISTS "linkPncp" TEXT;
ALTER TABLE "Contrato" ADD COLUMN IF NOT EXISTS "dataAtualizacaoOrigem" TIMESTAMP(3);
ALTER TABLE "Contrato" ADD COLUMN IF NOT EXISTS "ultimaSincronizacao" TIMESTAMP(3);
ALTER TABLE "Contrato" ADD COLUMN IF NOT EXISTS "excluidoOrigem" BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX IF NOT EXISTS "Contrato_numeroControlePncp_key" ON "Contrato"("numeroControlePncp");

-- CreateTable PncpOrgaoAutorizado
CREATE TABLE IF NOT EXISTS "PncpOrgaoAutorizado" (
    "id" TEXT NOT NULL,
    "cnpj" TEXT NOT NULL,
    "razaoSocial" TEXT NOT NULL,
    "codigoIbge" TEXT NOT NULL,
    "uf" TEXT NOT NULL DEFAULT 'RN',
    "unidadesJson" TEXT NOT NULL DEFAULT '[]',
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PncpOrgaoAutorizado_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "PncpOrgaoAutorizado_cnpj_key" ON "PncpOrgaoAutorizado"("cnpj");

-- CreateTable PncpContratacaoItem
CREATE TABLE IF NOT EXISTS "PncpContratacaoItem" (
    "id" TEXT NOT NULL,
    "licitacaoId" TEXT NOT NULL,
    "numeroControlePncp" TEXT NOT NULL,
    "numeroItem" INTEGER NOT NULL,
    "descricao" TEXT NOT NULL,
    "materialOuServico" TEXT,
    "unidadeMedida" TEXT,
    "quantidade" DOUBLE PRECISION,
    "valorUnitarioEstimado" DOUBLE PRECISION,
    "valorTotal" DOUBLE PRECISION,
    "situacaoCompraItemNome" TEXT,
    "dataAtualizacaoOrigem" TIMESTAMP(3),
    "ultimaSincronizacao" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PncpContratacaoItem_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "PncpContratacaoItem_licitacaoId_fkey" FOREIGN KEY ("licitacaoId") REFERENCES "Licitacao"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "PncpContratacaoItem_licitacaoId_numeroItem_key" ON "PncpContratacaoItem"("licitacaoId", "numeroItem");

-- CreateTable PncpContratacaoResultado
CREATE TABLE IF NOT EXISTS "PncpContratacaoResultado" (
    "id" TEXT NOT NULL,
    "licitacaoId" TEXT NOT NULL,
    "numeroControlePncp" TEXT NOT NULL,
    "numeroItem" INTEGER NOT NULL,
    "ordemClassificacao" INTEGER NOT NULL DEFAULT 1,
    "nomeRazaoSocialFornecedor" TEXT,
    "niFornecedor" TEXT,
    "tipoPessoa" TEXT,
    "quantidadeHomologada" DOUBLE PRECISION,
    "valorUnitarioHomologado" DOUBLE PRECISION,
    "valorTotalHomologado" DOUBLE PRECISION,
    "situacaoCompraItemResultadoNome" TEXT,
    "dataResultado" TIMESTAMP(3),
    "dataAtualizacaoOrigem" TIMESTAMP(3),
    "ultimaSincronizacao" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PncpContratacaoResultado_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "PncpContratacaoResultado_licitacaoId_fkey" FOREIGN KEY ("licitacaoId") REFERENCES "Licitacao"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "PncpContratacaoResultado_licitacaoId_numeroItem_ordemClassificacao_key" ON "PncpContratacaoResultado"("licitacaoId", "numeroItem", "ordemClassificacao");

-- CreateTable PncpAtaRegistroPreco
CREATE TABLE IF NOT EXISTS "PncpAtaRegistroPreco" (
    "id" TEXT NOT NULL,
    "numeroControlePncpAta" TEXT NOT NULL,
    "numeroControlePncpCompra" TEXT,
    "licitacaoId" TEXT,
    "numeroAta" TEXT NOT NULL,
    "anoAta" INTEGER NOT NULL,
    "objeto" TEXT NOT NULL,
    "cnpjOrgao" TEXT NOT NULL,
    "codigoUnidade" TEXT,
    "nomeUnidade" TEXT,
    "dataAssinatura" TIMESTAMP(3),
    "vigenciaInicio" TIMESTAMP(3),
    "vigenciaFim" TIMESTAMP(3),
    "cancelado" BOOLEAN NOT NULL DEFAULT false,
    "dataCancelamento" TIMESTAMP(3),
    "linkPncp" TEXT,
    "dataPublicacaoPncp" TIMESTAMP(3),
    "dataAtualizacaoOrigem" TIMESTAMP(3),
    "ultimaSincronizacao" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PncpAtaRegistroPreco_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "PncpAtaRegistroPreco_licitacaoId_fkey" FOREIGN KEY ("licitacaoId") REFERENCES "Licitacao"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "PncpAtaRegistroPreco_numeroControlePncpAta_key" ON "PncpAtaRegistroPreco"("numeroControlePncpAta");

-- CreateTable PncpContratoTermo
CREATE TABLE IF NOT EXISTS "PncpContratoTermo" (
    "id" TEXT NOT NULL,
    "contratoId" TEXT NOT NULL,
    "numeroControlePncp" TEXT NOT NULL,
    "sequencialTermo" INTEGER NOT NULL,
    "tipoTermoNome" TEXT,
    "numeroTermo" TEXT,
    "objetoTermo" TEXT,
    "valorAcrescido" DOUBLE PRECISION,
    "dataAssinatura" TIMESTAMP(3),
    "vigenciaInicio" TIMESTAMP(3),
    "vigenciaFim" TIMESTAMP(3),
    "dataAtualizacaoOrigem" TIMESTAMP(3),
    "ultimaSincronizacao" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PncpContratoTermo_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "PncpContratoTermo_contratoId_fkey" FOREIGN KEY ("contratoId") REFERENCES "Contrato"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "PncpContratoTermo_contratoId_sequencialTermo_key" ON "PncpContratoTermo"("contratoId", "sequencialTermo");

-- CreateTable PncpPca
CREATE TABLE IF NOT EXISTS "PncpPca" (
    "id" TEXT NOT NULL,
    "idPcaPncp" TEXT NOT NULL,
    "anoPca" INTEGER NOT NULL,
    "cnpjOrgao" TEXT NOT NULL,
    "codigoUnidade" TEXT,
    "nomeUnidade" TEXT,
    "dataPublicacaoPncp" TIMESTAMP(3),
    "dataAtualizacaoOrigem" TIMESTAMP(3),
    "ultimaSincronizacao" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "linkPncp" TEXT,
    CONSTRAINT "PncpPca_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "PncpPca_idPcaPncp_key" ON "PncpPca"("idPcaPncp");

-- CreateTable PncpPcaItem
CREATE TABLE IF NOT EXISTS "PncpPcaItem" (
    "id" TEXT NOT NULL,
    "pcaId" TEXT NOT NULL,
    "numeroItem" INTEGER NOT NULL,
    "categoriaItemPcaNome" TEXT,
    "classificacaoCatalogo" TEXT,
    "codigoClasse" TEXT,
    "descricao" TEXT NOT NULL,
    "unidadeFornecimento" TEXT,
    "quantidadeEstimada" DOUBLE PRECISION,
    "valorUnitario" DOUBLE PRECISION,
    "valorTotal" DOUBLE PRECISION,
    "valorOrcamentoExercicio" DOUBLE PRECISION,
    "dataDesejada" TIMESTAMP(3),
    "unidadeRequisitante" TEXT,
    CONSTRAINT "PncpPcaItem_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "PncpPcaItem_pcaId_fkey" FOREIGN KEY ("pcaId") REFERENCES "PncpPca"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "PncpPcaItem_pcaId_numeroItem_key" ON "PncpPcaItem"("pcaId", "numeroItem");

-- CreateTable PncpDocumento
CREATE TABLE IF NOT EXISTS "PncpDocumento" (
    "id" TEXT NOT NULL,
    "identificadorOrigem" TEXT NOT NULL,
    "tipoEntidade" TEXT NOT NULL,
    "licitacaoId" TEXT,
    "ataId" TEXT,
    "contratoId" TEXT,
    "sequencialDocumento" INTEGER,
    "titulo" TEXT NOT NULL,
    "tipoDocumentoNome" TEXT,
    "faseClassificada" TEXT NOT NULL DEFAULT 'pendente_conferencia',
    "urlOriginal" TEXT NOT NULL,
    "urlCopiaLocal" TEXT,
    "linkStatus" TEXT NOT NULL DEFAULT 'pendente',
    "linkStatusCode" INTEGER,
    "tentativasDownload" INTEGER NOT NULL DEFAULT 0,
    "ultimoErro" TEXT,
    "versao" INTEGER NOT NULL DEFAULT 1,
    "versaoAnteriorId" TEXT,
    "origem" TEXT NOT NULL DEFAULT 'PNCP',
    "autorLocal" TEXT,
    "dataPublicacaoPncp" TIMESTAMP(3),
    "ultimaVerificacao" TIMESTAMP(3),
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PncpDocumento_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "PncpDocumento_licitacaoId_fkey" FOREIGN KEY ("licitacaoId") REFERENCES "Licitacao"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PncpDocumento_ataId_fkey" FOREIGN KEY ("ataId") REFERENCES "PncpAtaRegistroPreco"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PncpDocumento_contratoId_fkey" FOREIGN KEY ("contratoId") REFERENCES "Contrato"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "PncpDocumento_identificadorOrigem_key" ON "PncpDocumento"("identificadorOrigem");

-- CreateTable PncpCorrespondencia
CREATE TABLE IF NOT EXISTS "PncpCorrespondencia" (
    "id" TEXT NOT NULL,
    "tipoEntidade" TEXT NOT NULL,
    "registroLocalId" TEXT NOT NULL,
    "numeroControlePncp" TEXT NOT NULL,
    "scoreConfianca" DOUBLE PRECISION NOT NULL,
    "motivo" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pendente',
    "revisadoPor" TEXT,
    "revisadoEm" TIMESTAMP(3),
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PncpCorrespondencia_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "PncpCorrespondencia_tipoEntidade_registroLocalId_numeroControlePncp_key" ON "PncpCorrespondencia"("tipoEntidade", "registroLocalId", "numeroControlePncp");

-- CreateTable PncpSyncCheckpoint
CREATE TABLE IF NOT EXISTS "PncpSyncCheckpoint" (
    "id" TEXT NOT NULL,
    "escopo" TEXT NOT NULL,
    "modo" TEXT NOT NULL DEFAULT 'inicial',
    "dataInicioJanela" TEXT NOT NULL,
    "dataFimJanela" TEXT NOT NULL,
    "ultimaPaginaConcluida" INTEGER NOT NULL DEFAULT 0,
    "modalidadeAtual" INTEGER,
    "concluidoCargaInicial" BOOLEAN NOT NULL DEFAULT false,
    "ultimaAtualizacaoSucesso" TIMESTAMP(3),
    "atualizadoEm" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PncpSyncCheckpoint_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "PncpSyncCheckpoint_escopo_key" ON "PncpSyncCheckpoint"("escopo");

-- CreateTable PncpSyncExecucao
CREATE TABLE IF NOT EXISTS "PncpSyncExecucao" (
    "id" TEXT NOT NULL,
    "escopo" TEXT NOT NULL,
    "origemDisparo" TEXT NOT NULL DEFAULT 'manual',
    "status" TEXT NOT NULL DEFAULT 'executando',
    "iniciadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finalizadoEm" TIMESTAMP(3),
    "leaseExpiraEm" TIMESTAMP(3) NOT NULL,
    "consultados" INTEGER NOT NULL DEFAULT 0,
    "incluidos" INTEGER NOT NULL DEFAULT 0,
    "atualizados" INTEGER NOT NULL DEFAULT 0,
    "erros" INTEGER NOT NULL DEFAULT 0,
    "detalhesErrosJson" TEXT NOT NULL DEFAULT '[]',
    "resumoJson" TEXT NOT NULL DEFAULT '{}',
    CONSTRAINT "PncpSyncExecucao_pkey" PRIMARY KEY ("id")
);
