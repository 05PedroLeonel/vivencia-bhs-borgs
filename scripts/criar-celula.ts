// Cria a equipe e grava a "gênese" (configuração e os documentos iniciais, cifrados) em
// public/celulas/<id>.json, para o site carregar mesmo que os servidores ao vivo percam as mensagens.
//
// Uso:  node scripts/criar-celula.ts "Nome da equipe"
// As senhas de organizador são lidas da entrada padrão, uma por linha, e nunca são gravadas.
// O comando mostra o token do link (#c=...). Ele é a chave da equipe: vai em src/lib/padrao.ts
// para quem abrir o site entrar direto nela.
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { criarGenese, normalizarSenha } from "../src/lib/celula.ts";
import { idAleatorio } from "../src/lib/crypto.ts";

const nome = process.argv[2]?.trim() || "BHS Borgs";

async function lerLinhas(): Promise<string[]> {
  if (!process.stdin.isTTY) {
    let s = "";
    for await (const parte of process.stdin) s += parte;
    return s.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  }
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const lista: string[] = [];
  for (;;) {
    const s = (await rl.question(`Senha de organizador ${lista.length + 1} (Enter vazio termina): `)).trim();
    if (!s) break;
    lista.push(s);
  }
  rl.close();
  return lista;
}

const senhas = await lerLinhas();
if (!senhas.length || senhas.some((s) => normalizarSenha(s).length < 8)) {
  console.error("Informe pelo menos uma senha, com 8 caracteres ou mais (sem contar espaços).");
  process.exit(1);
}

// Reunião de demonstração para usar no próprio seminário: perguntas sobre como o site foi feito.
const reuniao = idAleatorio(6);
const perguntas = [
  { id: "p1", tipo: "nuvem", texto: "Em até 3 palavras: o que deixa um dia de trabalho bom?" },
  {
    id: "p2",
    tipo: "escolha",
    texto: "Qual destas você usaria primeiro no nosso time?",
    opcoes: ["Sorteio do seminário", "Amigo oculto ou amigolate", "Votação da confraternização", "Reunião interativa", "Roleta do almoço"],
  },
  {
    id: "p3",
    tipo: "quiz",
    texto: "Quem ajudou a programar este site?",
    opcoes: ["Uma agência de software", "O Claude, uma inteligência artificial", "Um curso online", "Um site pronto, só copiado"],
    tempo: 20,
    pontos: 100,
  },
  {
    id: "p4",
    tipo: "quiz",
    texto: "Onde este site fica hospedado?",
    opcoes: ["Num servidor da empresa", "No GitHub Pages", "No Google Drive", "No meu notebook"],
    tempo: 20,
    pontos: 100,
  },
  {
    id: "p5",
    tipo: "quiz",
    texto: "O que faz as respostas aparecerem ao vivo no telão?",
    opcoes: ["Um e-mail automático", "Uma planilha compartilhada", "Mensagens em tempo real (MQTT)", "O Bluetooth do notebook"],
    tempo: 20,
    pontos: 100,
  },
  {
    id: "p6",
    tipo: "quiz",
    texto: "Quanto custa por mês manter este site no ar?",
    opcoes: ["R$ 0", "R$ 49,90", "R$ 199", "Depende de quantas pessoas entram"],
    tempo: 20,
    pontos: 100,
  },
  { id: "p7", tipo: "nota", texto: "De 1 a 5: quanto isso deixaria os nossos encontros mais leves?" },
  { id: "p8", tipo: "texto", texto: "Que outra ideia deixaria o nosso dia a dia mais divertido?" },
];
const certas = { p3: 1, p4: 1, p5: 2, p6: 0 };

const g = await criarGenese(nome, senhas, {
  docs: [
    { rel: `reuniao/${reuniao}`, valores: { titulo: "Seminário: Vivência BHS Borgs", perguntas, criada: Date.now() } },
    { rel: `gab/${reuniao}`, valores: { certa: certas } },
    {
      rel: "sem",
      valores: {
        modo: "sortear",
        temas: [
          "Uma ferramenta que facilita o meu dia",
          "Um atendimento que me ensinou algo",
          "Segurança da informação no dia a dia",
          "Um hábito de produtividade que funciona",
          "Algo novo que aprendi este mês",
          "Uma ideia para melhorar um processo",
        ],
      },
    },
    {
      rel: "voto",
      valores: {
        pergunta: "Onde vai ser a confraternização?",
        opcoes: [
          { id: idAleatorio(5), nome: "Churrascaria", det: "" },
          { id: idAleatorio(5), nome: "Restaurante japonês", det: "" },
          { id: idAleatorio(5), nome: "Sítio com piscina", det: "" },
          { id: idAleatorio(5), nome: "Barzinho com música ao vivo", det: "" },
        ],
      },
    },
    {
      rel: "roleta",
      valores: { lugares: ["Self-service", "Marmita", "Japonês", "Hambúrguer", "Pizza", "Comida mineira", "Árabe", "Lanche natural"] },
    },
  ],
});

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pasta = path.join(raiz, "public", "celulas");
await mkdir(pasta, { recursive: true });
const arquivo = path.join(pasta, `${g.celula.id}.json`);
await writeFile(arquivo, JSON.stringify({ formato: "vivencia-genese-1", docs: g.envelopes }));

console.log(`Equipe "${nome}" criada com ${senhas.length} ${senhas.length === 1 ? "senha" : "senhas"} de organizador.`);
console.log(`Gênese: ${path.relative(raiz, arquivo)}`);
console.log(`Token do link (vai em src/lib/padrao.ts): ${g.celula.token}`);
