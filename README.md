# Painel de Ativos — B3

Painel pessoal de ações e indicadores da B3, publicado como aplicativo instalável.

Endereço: <https://vitorbastoni.github.io/painel-b3/>

Carteira, transações, proventos importados, token da brapi e configurações ficam **somente neste navegador** (armazenamento local). Nada disso vai para um servidor nosso. Na aba Vendas, o card do resultado do ano mostra os proventos daquele ano depois que você importa os arquivos “Proventos Recebidos” (.xlsx) da Área do Investidor. Esses lançamentos também entram no backup JSON.

Na primeira vez, neste celular ou computador, o painel abre com a carteira vazia. Para trazer os seus lançamentos, abra as configurações (ícone de engrenagem) e use **Importar backup (.json)**. Quem já abriu o painel neste navegador continua com o que está salvo nele. Para guardar uma cópia, use **Exportar backup (.json)** nas mesmas configurações.

## Instalar no Android (Chrome)

1. Abra o endereço acima no Chrome.
2. Toque no menu (⋮).
3. Toque em **Adicionar à tela inicial** ou **Instalar app**.
4. Confirme.

## Instalar no iPhone (Safari)

1. Abra o endereço no Safari.
2. Toque no botão Compartilhar.
3. Toque em **Adicionar à Tela de Início**.
4. Confirme.

## Instalar no computador

No Chrome ou no Edge, abra o painel e use o ícone de instalação na barra de endereço. No menu, o item aparece como instalar **Painel B3**.

## Sem internet

O painel abre offline com a página já salva neste aparelho. A última cotação fica neste navegador e a tela mostra o horário dela. Em pregão ela é reaproveitada por 30 minutos; fora do pregão, até haver um fechamento mais novo. Indicadores do Banco Central e afins continuam sendo buscados na rede. O que você lançou na carteira continua no navegador.

Com internet, uma versão nova do painel entra ao reabrir o aplicativo.

## Publicação

Cada atualização na branch `main` é publicada pelo GitHub Actions (workflow **Publicar no GitHub Pages**). Em Settings → Pages → Build and deployment, a origem precisa ser **GitHub Actions**.
