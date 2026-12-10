// Sobre e privacidade: como funciona e o que fica onde, sem promessas vagas.
import { Folha } from "../ui/comum";

export function Sobre({ aberto, aoFechar }: { aberto: boolean; aoFechar: () => void }) {
  return (
    <Folha aberta={aberto} aoFechar={aoFechar} titulo="Sobre e privacidade" larga>
      <div className="texto-longo">
        <h2>Como funciona</h2>
        <ol>
          <li>Você entra pelo QR Code do telão ou pelo link que o organizador mandou.</li>
          <li>Coloca o seu nome e uma foto. É ela que aparece no telão se você for indicado ou ganhar.</li>
          <li>
            Os organizadores mostram uma categoria por vez. Dependendo da categoria, a votação já decide ou primeiro o
            pessoal indica e os mais indicados vão para a votação final.
          </li>
          <li>
            A votação abre no seu celular por alguns segundos: você escolhe, toca em Enviar e confirma. O celular avisa
            quando o voto chegou.
          </li>
          <li>
            Quando o organizador libera, o telão abre o envelope e mostra quem ganhou. Quem ganha pode baixar o card do
            prêmio.
          </li>
        </ol>
        <h2>Quem vê o quê</h2>
        <ul>
          <li>Quem está na sala vê o seu nome e a sua foto.</li>
          <li>
            O voto é secreto: ele vai criptografado de ponta a ponta e só os aparelhos dos organizadores conseguem contar. No
            telão aparecem só os números: quantas pessoas votaram e a porcentagem de cada indicado.
          </li>
          <li>Ninguém vota em si mesmo, a não ser que os organizadores liberem.</li>
          <li>O link da sala é a chave de entrada. Compartilhe só com quem faz parte.</li>
        </ul>
        <h2>Onde ficam os dados</h2>
        <p>Não há cadastro com e-mail, anúncios, analytics nem servidor ou banco de dados próprio.</p>
        <table className="tabela">
          <thead>
            <tr>
              <th>Onde</th>
              <th>O que acontece</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Seu celular</td>
              <td>
                Se você escolher lembrar, guarda a sala, o seu nome e a sua foto. Se não, apaga tudo ao fechar o site.
              </td>
            </tr>
            <tr>
              <td>Celulares dos organizadores</td>
              <td>Guardam uma cópia de tudo para contar os votos e conduzir a cerimônia.</td>
            </tr>
            <tr>
              <td>Relays EMQX e Mosquitto</td>
              <td>
                Levam as mensagens entre os celulares e guardam a última versão de cada uma, sempre criptografadas.
                Recebem dados técnicos de conexão (como o IP).
              </td>
            </tr>
            <tr>
              <td>GitHub Pages</td>
              <td>Entrega o site; o GitHub recebe as requisições de acesso.</td>
            </tr>
          </tbody>
        </table>
        <h2>Limites, com sinceridade</h2>
        <ul>
          <li>
            Os relays são serviços públicos e gratuitos, sem garantia de funcionamento. Se um falhar, o outro segue.
          </li>
          <li>
            Limpar os dados do navegador apaga você deste celular. Guarde o <strong>código para outro celular</strong>{" "}
            (toque na sua foto, no alto da tela).
          </li>
          <li>As fotos são reduzidas no próprio celular antes de sair: elas viajam junto com as mensagens da sala.</li>
        </ul>
        <p className="dica pequena">
          Forma de conectar os celulares inspirada no jogo Dizisso (github.com/viniciusrp64/dizisso).
        </p>
        <p className="dica pequena">Versão {__VERSAO__}</p>
      </div>
    </Folha>
  );
}
