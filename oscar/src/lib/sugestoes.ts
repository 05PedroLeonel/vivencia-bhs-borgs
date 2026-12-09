// Categorias prontas do Oscar da equipe: quem organiza escolhe, edita, põe na ordem ou cria outras.

export interface Sugestao {
  titulo: string;
  descricao: string;
}

export const SUGESTOES: Sugestao[] = [
  { titulo: "Salvou o Dia", descricao: "Resolveu aquele problema quando ninguém mais sabia o que fazer." },
  { titulo: "Calma em Dia de Crise", descricao: "A pessoa mais tranquila quando tudo está pegando fogo." },
  { titulo: "Parceiro(a) de Todas as Horas", descricao: "Sempre disposto(a) a ajudar um colega, mesmo na correria." },
  { titulo: "Mestre das Planilhas", descricao: "Transforma qualquer bagunça numa planilha organizada." },
  { titulo: "Revelação do Ano", descricao: "Chegou este ano e já é parte do time." },
  { titulo: "Risada Contagiante", descricao: "Quando começa, todo mundo ri junto." },
  { titulo: "Rei/Rainha do Café", descricao: "Nunca é visto(a) sem uma caneca na mão." },
  { titulo: "Podcast do Grupo", descricao: "O áudio mais longo da semana." },
  { titulo: "Resolve Qualquer Chamado", descricao: "Não existe chamado difícil para essa pessoa." },
  { titulo: "Explica Como Ninguém", descricao: "Faz o assunto mais complicado parecer simples." },
  { titulo: "Caçador(a) de Bugs", descricao: "Acha o erro que ninguém mais viu." },
  { titulo: "Rei/Rainha do Atalho", descricao: "Conhece um atalho de teclado para tudo." },
  { titulo: "Documentação em Dia", descricao: "Deixa tudo anotado para quem vem depois." },
  { titulo: "Mentor(a) do Ano", descricao: "Ensina com paciência quem está chegando." },
  { titulo: "Ideia do Ano", descricao: "A sugestão que mudou o jeito de trabalhar." },
  { titulo: "Pontualidade Britânica", descricao: "Chega antes de todo mundo, sempre." },
  { titulo: '"Já Tô Chegando"', descricao: "Sempre atrasado(a), mas sempre chega." },
  { titulo: '"Você Está no Mudo"', descricao: "Fala um tempão antes de perceber o microfone desligado." },
  { titulo: "Câmera Sempre Ligada", descricao: "Presente de verdade em toda chamada." },
  { titulo: "Mensagem às 23h", descricao: "Teve uma ideia e já mandou no grupo." },
  { titulo: "Agenda Lotada", descricao: "Difícil achar um horário livre com essa pessoa." },
  { titulo: "Fone no Ouvido", descricao: "Concentração máxima: ninguém interrompe." },
  { titulo: "Energia de Segunda-feira", descricao: "Chega animado(a) até na segunda." },
  { titulo: "Lanche Coletivo", descricao: "Sempre traz alguma coisa para dividir com o time." },
  { titulo: "Organização Impecável", descricao: "Lista, planilha e tudo no horário." },
  { titulo: "Bagunça Organizada", descricao: "Ninguém entende, mas funciona." },
  { titulo: "Calma em Pessoa", descricao: "Nada tira essa pessoa do sério." },
  { titulo: "Otimismo Incurável", descricao: "Vê o lado bom de tudo." },
  { titulo: "Amigo(a) de Todo Mundo", descricao: "Se dá bem com qualquer pessoa." },
  { titulo: "Movido(a) a Café", descricao: "Sem café não funciona." },
  { titulo: "Formiguinha do Ano", descricao: "Ama doce mais que tudo." },
  { titulo: "Meme para Tudo", descricao: "Tem um meme para cada situação." },
  { titulo: "Rei/Rainha das Figurinhas", descricao: "Dono(a) das figurinhas mais usadas no grupo." },
  { titulo: "Visualiza e Não Responde", descricao: "Leu, mas resposta que é bom…" },
  { titulo: "Playlist do Ano", descricao: "Só tem música boa." },
  { titulo: "Fotógrafo(a) Oficial", descricao: "Sempre com o celular apontado para o time." },
  { titulo: "Foge da Foto", descricao: "Some na hora da foto em grupo." },
  { titulo: "Nerd Oficial", descricao: "Sabe tudo de algum assunto." },
  { titulo: "Sorte Grande", descricao: "Ganha qualquer sorteio." },
  { titulo: "Topa Tudo", descricao: "Topa qualquer coisa na hora." },
  { titulo: "Esforço do Ano", descricao: "Nunca desiste, mesmo cansado(a)." },
  { titulo: "Prêmio do Público", descricao: "Votação de todo mundo, na hora." },
  { titulo: "Honra ao Mérito", descricao: "Alguém que fez diferença este ano." },
  { titulo: "Destaque do Ano", descricao: "O grande prêmio da noite." },
];

/** Categorias que já vêm escolhidas num Oscar novo (quem organiza muda à vontade). */
export const PADRAO = [
  "Salvou o Dia",
  "Calma em Dia de Crise",
  "Parceiro(a) de Todas as Horas",
  "Mestre das Planilhas",
  "Revelação do Ano",
  "Risada Contagiante",
  "Rei/Rainha do Café",
  "Podcast do Grupo",
];
