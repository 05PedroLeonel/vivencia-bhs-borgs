// Transporte: MQTT por WebSocket TLS em dois relays públicos ao mesmo tempo (EMQX e Mosquitto).
// Os relays só veem mensagens cifradas. Se um cair, o outro segue.
import mqtt from "mqtt";
import type { MqttClient } from "mqtt";

export const RELAYS_PADRAO = ["wss://broker.emqx.io:8084/mqtt", "wss://test.mosquitto.org:8081/mqtt"];

export interface EventosRelay {
  mensagem(topico: string, carga: Uint8Array, idx: number): void;
  status(conectados: number, total: number): void;
  conectou(idx: number): void;
}

export class Relay {
  private clientes: MqttClient[];
  private inscricoes = new Set<string>();
  private eventos: EventosRelay;
  private fechado = false;

  constructor(urls: string[], eventos: EventosRelay) {
    this.eventos = eventos;
    this.clientes = urls.map((url, idx) => this.conectar(url, idx));
  }

  private conectar(url: string, idx: number): MqttClient {
    const c = mqtt.connect(url, {
      clientId: "etp" + Math.random().toString(36).slice(2, 14),
      clean: true,
      protocolVersion: 4,
      keepalive: 30,
      connectTimeout: 15_000,
      reconnectPeriod: 4_000,
      resubscribe: false,
      queueQoSZero: false,
      // Sem Web Workers (a política de segurança do site bloqueia) e com o WebSocket nativo.
      timerVariant: "native",
      forceNativeWebSocket: true,
    });
    const status = () => {
      if (!this.fechado) this.eventos.status(this.conectados(), this.clientes.length);
    };
    c.on("connect", () => {
      if (this.fechado) return;
      const lista = [...this.inscricoes];
      const pronto = () => {
        status();
        this.eventos.conectou(idx);
      };
      if (lista.length) c.subscribe(lista, { qos: 1 }, pronto);
      else pronto();
    });
    c.on("close", status);
    c.on("offline", status);
    c.on("error", status);
    c.on("message", (topico, carga) => {
      if (!this.fechado) this.eventos.mensagem(topico, carga, idx);
    });
    return c;
  }

  conectados(): number {
    return this.clientes.filter((c) => c.connected).length;
  }

  estaConectado(idx: number): boolean {
    return Boolean(this.clientes[idx]?.connected);
  }

  get total(): number {
    return this.clientes.length;
  }

  inscrever(topicos: string[]): void {
    const novos = topicos.filter((t) => !this.inscricoes.has(t));
    novos.forEach((t) => this.inscricoes.add(t));
    if (!novos.length) return;
    for (const c of this.clientes) if (c.connected) c.subscribe(novos, { qos: 1 });
  }

  /** Publica; devolve, por relay, se a mensagem foi entregue a um cliente conectado. */
  publicar(topico: string, carga: string, opcoes: { reter?: boolean; qos?: 0 | 1; somente?: number } = {}): boolean[] {
    return this.clientes.map((c, idx) => {
      if (opcoes.somente !== undefined && opcoes.somente !== idx) return false;
      if (!c.connected) return false;
      c.publish(topico, carga, { qos: opcoes.qos ?? 1, retain: opcoes.reter ?? false });
      return true;
    });
  }

  reconectarJa(): void {
    if (this.fechado) return;
    for (const c of this.clientes) if (!c.connected && !c.reconnecting) c.reconnect();
  }

  fechar(): void {
    this.fechado = true;
    for (const c of this.clientes) c.end(true);
  }
}
