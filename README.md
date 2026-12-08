# Meu Bilhete: saldo do Bilhete Único (São Paulo)

App para celular que mostra quanto crédito tem no seu Bilhete Único. Você cadastra o cartão com o saldo atual e,
a cada viagem, toca em **Ônibus** ou **Metrô / Trem**. O app desconta a passagem seguindo as regras de integração
de São Paulo e mostra o saldo, quantas viagens ainda dá para fazer e quando a integração acaba.

Funciona em Android e iPhone, direto do navegador. Dá para instalar na tela inicial como um app, e ele funciona
sem internet.

## O que o app faz

- Mostra o saldo estimado e quantas viagens de ônibus ainda dá para fazer
- Desconta cada viagem com as regras do Bilhete Único:
  - até 4 ônibus em 3 horas pagando uma tarifa
  - integração ônibus + metrô/trem: até 3 ônibus e 1 metrô/trem em 3 horas, com o metrô/trem nas 2 primeiras horas
  - meia tarifa para cartão de estudante
- Mostra antes de você passar quanto vai ser cobrado ("Grátis · integração", "R$ 4,08 · integração" etc.)
- Registra recargas, com atalhos de R$ 20, 50, 100 e 200
- **Corrigir saldo**: digite o valor que aparece no visor do validador e o app se acerta
- Avisa quando o saldo está baixo
- Vários cartões (ex.: trabalho e escola), cada um com sua integração
- Histórico por dia, gasto dos últimos 7 e 30 dias e botão de desfazer
- Cópia de segurança (exportar e importar) para trocar de celular
- Tema claro e escuro, funciona offline

## Por que o app não lê o saldo direto do cartão

O saldo do Bilhete Único fica gravado no chip do cartão, protegido por chaves de segurança da SPTrans. Não
existe serviço público (site ou API) para consultar o saldo pelo número do cartão. Só leitores autorizados
conseguem ler o chip: os validadores, os terminais de autoatendimento e os apps de recarga credenciados.

Por isso o app calcula o saldo a partir das viagens e recargas que você registra. Sempre que passar na catraca,
o visor do validador mostra o saldo oficial. Se estiver diferente do app, toque em **Corrigir saldo**.

## Como instalar no celular

Depois de publicar o app (veja abaixo), abra o endereço no celular:

- **Android (Chrome):** toque no menu **⋮** e depois em **Instalar app** ou **Adicionar à tela inicial**.
- **iPhone (Safari):** toque em **Compartilhar** e depois em **Adicionar à Tela de Início**.

## Publicar no GitHub Pages (grátis)

1. No GitHub, abra o repositório e vá em **Settings → Pages**.
2. Em **Build and deployment**, escolha **Source: Deploy from a branch**.
3. Escolha a branch `main` e a pasta `/ (root)` e clique em **Save**.
4. Em um ou dois minutos o app estará em `https://lucasbrandaocabral.github.io/infosptrans/`.

## Rodar no computador

O app é só HTML, CSS e JavaScript, sem etapa de build. Sirva a pasta com qualquer servidor estático:

```bash
python3 -m http.server 8080
# abra http://localhost:8080
```

## Testes

Os testes cobrem as regras de tarifa e integração, a leitura de valores em reais e o armazenamento. Eles usam o
executor de testes do próprio Node.js (versão 18 ou mais nova), sem dependências:

```bash
npm test
```

## Tarifas

Os valores padrão são os da Portaria SMT.GAB nº 005/2026, em vigor desde 06/01/2026:

| Tarifa                            | Valor   |
| --------------------------------- | ------- |
| Ônibus municipal                  | R$ 5,30 |
| Metrô / Trem                      | R$ 5,40 |
| Integração ônibus + metrô/trem    | R$ 9,38 |

Quando a tarifa mudar, dá para ajustar os valores e as regras de integração no app, em **Ajustes**. Para mudar o
padrão no código, edite `TARIFAS_PADRAO` e `REGRAS_PADRAO` em `js/tarifas.js`.

## Estrutura

```
index.html            página do app
css/app.css           visual
js/app.js             telas e interação
js/tarifas.js         regras de cobrança e integração
js/bilhete.js         viagens, recargas, correções e desfazer
js/armazenamento.js   dados salvos no celular e cópia de segurança
js/dinheiro.js        formatação e leitura de valores em reais
sw.js                 funcionamento offline
manifest.webmanifest  instalação como app
tests/                testes automatizados
```

Ao alterar arquivos do app, aumente `VERSAO` em `sw.js` para que os celulares baixem a versão nova.

## Privacidade

Os dados ficam só no celular, no armazenamento local do navegador. Nada é enviado para servidor algum.

## Aviso

Este é um app independente, sem ligação com a SPTrans ou com a Prefeitura de São Paulo. O saldo exibido é uma
estimativa. O valor oficial é o que aparece no validador.
