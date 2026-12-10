// Tipos mínimos do ambiente (sem depender dos tipos do Vite).
declare module "*.css";

interface ImportMetaEnv {
  readonly DEV: boolean;
  readonly PROD: boolean;
  readonly BASE_URL: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/** Versão desta publicação (data e hora do build). */
declare const __VERSAO__: string;
