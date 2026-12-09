# Vivência BHS Borgs

Site da equipe para deixar o dia a dia mais leve e interativo:

- **Seminário das sextas**: pessoas, temas e datas, com sorteio de quem apresenta em cada sexta.
- **Amigo oculto e amigolate**: inscrição com lista de desejos e sorteio secreto. Cada pessoa vê só quem tirou, e o telão faz a revelação, um por vez.
- **Confraternização**: opções de lugar e votação pelo celular, com o resultado no telão.
- **Reunião interativa**: quem organiza monta as perguntas (escolha uma, várias opções, resposta escrita, nuvem de palavras, nota de 1 a 5 e quiz com tempo e pontos) e conduz ao vivo.
- **Roleta do almoço**: a roleta gira ao mesmo tempo no celular de todo mundo e para no mesmo lugar.
- **Dia do Oscar**: o Oscar da equipe, com categorias de trabalho, indicação e votação pelo celular e a revelação no telão. É um site à parte, na pasta `oscar/`, publicado junto em `/oscar/`.
- **Telão**: a tela do notebook no projetor (link com `&telao=1`). Os celulares acompanham o que está no telão.

## Como funciona

- Site estático (HTML, CSS e JavaScript) publicado de graça no **GitHub Pages**, pelo workflow em `.github/workflows/pages.yml`.
- A parte **ao vivo** usa **MQTT** (mensagens em tempo real) por WebSocket, em dois servidores públicos gratuitos ao mesmo tempo: `broker.emqx.io` e `test.mosquitto.org`. Se um cair, o outro segura.
- Tudo o que passa pelos servidores vai **cifrado** (AES-GCM) e **assinado** (ECDSA). Votos e respostas só os organizadores leem; o resultado do amigo oculto de cada pessoa só ela (e quem organiza) lê.
- A senha de organizador **não fica no código**: ela abre, no aparelho de quem digita, as chaves de organizador guardadas cifradas.
- Linguagens e ferramentas: **TypeScript**, **React** e **CSS**, com build pelo **Vite** e testes pelo test runner do **Node**.

## No computador

```sh
npm install
npm run dev      # abre em http://127.0.0.1:4321
npm test         # testes do núcleo (sorteios, votos, quiz…)
npm run build    # gera a pasta dist/
```

O Oscar da equipe tem os mesmos comandos dentro da pasta `oscar/`. Na publicação, a pasta `oscar/dist` vai para `dist/oscar`.
