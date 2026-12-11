# Meu Bilhete: saldo do Bilhete Único (São Paulo)

App para celular que mostra quanto crédito tem no seu Bilhete Único. Você cadastra o cartão com o saldo atual e,
a cada viagem, toca em **Ônibus** ou **Metrô / Trem**. O app desconta a passagem seguindo as regras de integração
de São Paulo e mostra o saldo, quantas viagens ainda dá para fazer e quando a integração acaba.

Tem duas formas de usar, e as duas funcionam sem internet:

- **Android:** baixe o APK na página de [versões (Releases)](https://github.com/Lucasbrandaocabral/infosptrans/releases).
- **iPhone e qualquer celular:** abra a versão web e adicione à tela inicial.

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

## Baixar e instalar

### Android (APK)

1. Abra a página de [versões (Releases)](https://github.com/Lucasbrandaocabral/infosptrans/releases) no celular.
2. Na versão mais recente, em **Assets**, toque no arquivo `meu-bilhete-vX.Y.Z.apk`.
3. Abra o arquivo baixado. Se o Android pedir, permita instalar apps desta fonte.

Para atualizar, instale o APK da versão nova por cima da antiga. Os dados continuam no celular.

### iPhone e versão web

Abra `https://lucasbrandaocabral.github.io/infosptrans/` no celular:

- **iPhone (Safari):** toque em **Compartilhar** e depois em **Adicionar à Tela de Início**.
- **Android (Chrome):** toque no menu **⋮** e depois em **Instalar app**.

Para a versão web ficar no ar, ligue o GitHub Pages uma vez: em **Settings → Pages**, escolha
**Deploy from a branch**, a branch onde está o app (por exemplo `main`) e a pasta `/ (root)`, e clique em **Save**.

## Publicar uma nova versão

Cada versão fica separada na página de Releases, com o seu próprio APK para baixar.

1. Envie as mudanças para o GitHub e atualize o [CHANGELOG.md](CHANGELOG.md).
2. No GitHub, abra **Releases → Draft a new release**.
3. Em **Choose a tag**, digite o número da versão nova, como `v1.1.0`, e escolha **Create new tag**.
   Use sempre o formato `vX.Y.Z` e um número maior que o da versão anterior.
4. Escreva o que mudou e toque em **Publish release**.

Em alguns minutos o GitHub Actions gera o APK assinado e anexa na release, junto com as instruções de instalação.
O andamento aparece na aba **Actions**, no fluxo **Publicar versão**.

### Chave de assinatura (configurar uma vez)

O Android só aceita instalar uma versão nova por cima da antiga se as duas forem assinadas com a mesma chave. A
chave fica guardada como segredo do repositório e nunca vai para o código:

1. Em **Settings → Secrets and variables → Actions**, toque em **New repository secret**.
2. Nome: `ANDROID_KEYSTORE_BASE64`. Valor: todo o texto do arquivo da chave.
3. Toque em **Add secret**.

Guarde o arquivo da chave em um lugar seguro, como seu Google Drive. Se ele se perder, as próximas versões
precisarão de uma chave nova, e aí será preciso desinstalar o app antes de instalar. Nesse caso, exporte uma cópia
de segurança antes, em **Ajustes**.

## Rodar no computador

A versão web é só HTML, CSS e JavaScript, sem etapa de build. Sirva a pasta com qualquer servidor estático:

```bash
python3 -m http.server 8080
# abra http://localhost:8080
```

O APK é gerado com [Capacitor](https://capacitorjs.com/), que coloca a versão web dentro de um app Android. Para
gerar no computador, é preciso Node.js 24, Java 21 e o Android SDK:

```bash
npm ci
npm run android:sync          # copia o app para www/ e atualiza o projeto android/
cd android && ./gradlew assembleDebug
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
sw.js                 funcionamento offline da versão web
manifest.webmanifest  instalação da versão web como app
tests/                testes automatizados
android/              projeto Android que gera o APK
capacitor.config.json configuração do app Android
scripts/build-web.mjs copia o app para www/ antes de gerar o APK
.github/workflows/    testes automáticos e publicação das versões
```

Ao alterar arquivos do app, aumente `VERSAO` em `sw.js` para que a versão web seja atualizada nos celulares.

## Privacidade

Os dados ficam só no celular, no armazenamento local do app ou do navegador. Nada é enviado para servidor algum.

## Aviso

Este é um app independente, sem ligação com a SPTrans ou com a Prefeitura de São Paulo. O saldo exibido é uma
estimativa. O valor oficial é o que aparece no validador.
