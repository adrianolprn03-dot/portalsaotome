# Padrão de Linguagem e Apresentação Pública

Este guia estabelece a regra permanente para todas as páginas públicas (`src/app/(site)/**`) e componentes públicos (`src/components/**`, exceto `src/components/admin/**`) do Portal da Prefeitura Municipal de São Tomé/RN.

## 1. Princípio Geral
A interface pública deve ser centrada no cidadão, utilizando linguagem clara, objetiva e institucional, sem jargões de auditoria interna.

## 2. O que NÃO exibir na interface pública
- Números de critérios da Atricon / PNTP (ex.: `(8.1)`, `Critério 19.2`, `Item 18.3`).
- Identificadores de dimensões do PNTP (ex.: `Dimensão 18`, `Dimensão 19`).
- Etiquetas e selos técnicos (ex.: `PNTP 2026`, `PNTP 2026 · Base Única`, `Transparência Ativa Certificada`, `Tabela PNTP`, `Conformidade PNTP`).
- Textos explicativos redundantes sobre atendimento a critérios ou cartilhas de avaliação.
- Classificações técnicas internas nos filtros e cards públicos (`ESSENCIAL`, `OBRIGATÓRIO`, `RECOMENDADO` do PNTP).
- Atalhos destinados ao acompanhamento administrativo do PNTP.

## 3. Separação entre metadados internos e UI pública
- Utilize `MetadadosConformidadeInterna` (definido em `src/lib/public-presentation.ts`) quando precisar manter `criterioPntp` ou `dimensaoPntp` internamente para integração com `/admin/pntp` ou consulta em `/api/declaracoes`.
- Nunca renderize esses códigos em títulos, subtítulos, abas, botões, cards, tabelas, filtros ou arquivos exportados ao cidadão.
- Os componentes compartilhados `BannerPNTP` e `DeclaracaoInexistenciaCard` aceitam `criterio` / `criterioPntp` apenas como metadado interno e não os exibem na interface pública.

## 4. O que PRESERVAR integralmente
- Números de leis, decretos, artigos, processos administrativos, licitações, contratos, datas, valores e CNPJ.
- Fundamentações legais pertinentes (LAI — Lei nº 12.527/2011, LRF — LC nº 101/2000, LC nº 131/2009, LGPD — Lei nº 13.709/2018, Lei nº 14.133/2021, e-MAG).
- Referências legítimas a sistemas oficiais externos (PNCP, SICONFI/STN, SIAFIC, SUS, CNES, e-SIC).
- Conteúdo integral de documentos oficiais aprovados e declarações de inexistência cadastradas no banco.
- Todo o painel administrativo (`/admin/**`) e seus indicadores PNTP.
