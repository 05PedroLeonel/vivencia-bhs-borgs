// Armazenamento local com prefixo e sem estourar erro (modo privado, cota cheia, etc.).
// Dois modos: "lembrar neste celular" (localStorage) ou "só agora" (sessionStorage: some ao fechar a aba,
// bom para celular emprestado ou aparelho que várias pessoas usam).

let prefixo = "vivencia";
let sessao = false;

/** Em localhost dá para simular vários aparelhos no mesmo navegador: ?perfil=2 */
export function definirPrefixo(p: string): void {
  prefixo = p;
}

function armazem(noAparelho: boolean): Storage | null {
  try {
    return sessao && !noAparelho ? sessionStorage : localStorage;
  } catch {
    return null;
  }
}

/** Lê o modo desta aba (chame antes de abrir a sala). */
export function iniciarModo(): void {
  try {
    sessao = sessionStorage.getItem(`${prefixo}.sessao`) === "1";
  } catch {
    sessao = false;
  }
}

/** true = nada fica guardado depois que a aba fecha. */
export function emModoSessao(): boolean {
  return sessao;
}

export function usarSessao(ligar: boolean): void {
  sessao = ligar;
  try {
    if (ligar) sessionStorage.setItem(`${prefixo}.sessao`, "1");
    else sessionStorage.removeItem(`${prefixo}.sessao`);
  } catch {
    /* sem armazenamento */
  }
}

/** noAparelho = sempre no localStorage, mesmo no modo "só agora" (ex.: lista de salas salvas). */
export function ler<T>(chave: string, noAparelho = false): T | undefined {
  try {
    const s = armazem(noAparelho)?.getItem(`${prefixo}.${chave}`);
    return s ? (JSON.parse(s) as T) : undefined;
  } catch {
    return undefined;
  }
}

export function gravar(chave: string, valor: unknown, noAparelho = false): boolean {
  try {
    const a = armazem(noAparelho);
    if (!a) return false;
    a.setItem(`${prefixo}.${chave}`, JSON.stringify(valor));
    return true;
  } catch {
    return false;
  }
}

export function apagar(chave: string, noAparelho = false): void {
  try {
    armazem(noAparelho)?.removeItem(`${prefixo}.${chave}`);
  } catch {
    /* sem armazenamento */
  }
}

/** Apaga tudo que começa com a chave, nos dois armazenamentos. */
export function apagarComeco(comeco: string): void {
  for (const a of [() => localStorage, () => sessionStorage]) {
    try {
      const s = a();
      const alvo = `${prefixo}.${comeco}`;
      const chaves: string[] = [];
      for (let i = 0; i < s.length; i++) {
        const k = s.key(i);
        if (k && k.startsWith(alvo)) chaves.push(k);
      }
      chaves.forEach((k) => s.removeItem(k));
    } catch {
      /* sem armazenamento */
    }
  }
}

/**
 * Desta aba: sobrevive a recarregar a página, mas não passa para outra aba ou janela. Serve para a pessoa e o
 * modo: duas janelas do mesmo navegador (ex.: duas janelas anônimas) continuam sendo pessoas diferentes.
 */
export function lerAba<T>(chave: string): T | undefined {
  try {
    const s = sessionStorage.getItem(`${prefixo}.aba.${chave}`);
    return s ? (JSON.parse(s) as T) : undefined;
  } catch {
    return undefined;
  }
}

export function gravarAba(chave: string, valor: unknown): void {
  try {
    sessionStorage.setItem(`${prefixo}.aba.${chave}`, JSON.stringify(valor));
  } catch {
    /* sem armazenamento */
  }
}

export function apagarAba(chave: string): void {
  try {
    sessionStorage.removeItem(`${prefixo}.aba.${chave}`);
  } catch {
    /* sem armazenamento */
  }
}
