import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Política de segurança de conteúdo do site publicado: só scripts próprios
// e conexões com o próprio site e os dois relays.
const CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self' wss://broker.emqx.io:8084 wss://test.mosquitto.org:8081",
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "object-src 'none'",
  "frame-src 'none'",
  "worker-src 'none'",
].join("; ");

// Versão desta publicação: vai no código e em versao.json. Página aberta com versão velha mostra "Atualizar".
const VERSAO = new Date().toISOString().replace(/\D/g, "").slice(0, 14);

export default defineConfig({
  base: "./",
  define: { __VERSAO__: JSON.stringify(VERSAO) },
  plugins: [
    react(),
    {
      name: "oscar-bhs-versao",
      apply: "build",
      generateBundle() {
        this.emitFile({ type: "asset", fileName: "versao.json", source: JSON.stringify({ v: VERSAO }) });
      },
    },
    {
      name: "oscar-bhs-csp",
      apply: "build",
      transformIndexHtml: {
        order: "post",
        handler: () => [
          { tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content: CSP }, injectTo: "head-prepend" },
        ],
      },
    },
  ],
  build: { target: "es2022", sourcemap: false, chunkSizeWarningLimit: 900 },
  server: { host: "127.0.0.1", port: 4321, strictPort: true },
});
