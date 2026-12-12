# Regras do Projeto — Portal Municipal de São Tomé/RN

## 1. Atualização Automática na Vercel (Obrigatório após alterações)
Sempre que qualquer alteração de código, configuração ou conteúdo for concluída e validada neste projeto (`npx tsc --noEmit`, `npm run lint` e `npm run build` conforme aplicável):

1. Conferir os arquivos alterados com `git status --short` (nunca incluir `.env*` ou `.vercel`).
2. Realizar `git commit` descritivo e `git push origin master`.
3. Publicar imediatamente a atualização em produção na Vercel executando `vercel --prod --yes` (ou confirmar o deploy automático com `vercel ls portal-sao-tome` caso a integração GitHub ↔ Vercel já esteja conectada na conta Vercel em `https://vercel.com/account/login-connections`).
4. Confirmar o deploy com `vercel ls portal-sao-tome` garantindo status `Ready` em `Production` para `https://portalsaotome.vercel.app`.

## 2. Padrão de Linguagem Pública
Novas páginas ou componentes públicos (`src/app/(site)/**` e `src/components/**`, exceto `src/components/admin/**`) devem seguir estritamente [docs/PADRAO_LINGUAGEM_PUBLICA.md](./docs/PADRAO_LINGUAGEM_PUBLICA.md), mantendo metadados PNTP/Atricon apenas no painel administrativo (`/admin`) e em `src/lib/public-presentation.ts`.
