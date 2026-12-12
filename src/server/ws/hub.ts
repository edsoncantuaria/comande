import type { FastifyInstance } from "fastify";
import type { WebSocket } from "@fastify/websocket";
import type { Db } from "../db/database.js";
import { getSessionUser } from "../lib/session.js";

export type WsEvent =
  | { type: "pedido.criado"; order: unknown }
  | { type: "pedido.atualizado"; order: unknown }
  | { type: "ping"; ts: string };

export interface WsHub {
  addPanelSocket(establishmentId: number, socket: WebSocket): void;
  removePanelSocket(establishmentId: number, socket: WebSocket): void;
  addOrderSocket(token: string, socket: WebSocket): void;
  removeOrderSocket(token: string, socket: WebSocket): void;
  publishToEstablishment(establishmentId: number, event: WsEvent): void;
  publishToOrder(token: string, event: WsEvent): void;
  closeAll(): void;
}

export function createWsHub(): WsHub {
  const panel = new Map<number, Set<WebSocket>>();
  const order = new Map<string, Set<WebSocket>>();

  function safeSend(socket: WebSocket, data: string) {
    try {
      if ((socket as unknown as { readyState?: number }).readyState === 1) socket.send(data);
    } catch {
      // ignore broken sockets
    }
  }

  function publish(set: Set<WebSocket> | undefined, event: WsEvent) {
    if (!set || set.size === 0) return;
    const data = JSON.stringify(event);
    for (const s of set) safeSend(s, data);
  }

  return {
    addPanelSocket(establishmentId, socket) {
      let set = panel.get(establishmentId);
      if (!set) {
        set = new Set();
        panel.set(establishmentId, set);
      }
      set.add(socket);
    },
    removePanelSocket(establishmentId, socket) {
      panel.get(establishmentId)?.delete(socket);
    },
    addOrderSocket(token, socket) {
      let set = order.get(token);
      if (!set) {
        set = new Set();
        order.set(token, set);
      }
      set.add(socket);
    },
    removeOrderSocket(token, socket) {
      order.get(token)?.delete(socket);
    },
    publishToEstablishment(establishmentId, event) {
      publish(panel.get(establishmentId), event);
    },
    publishToOrder(token, event) {
      publish(order.get(token), event);
    },
    closeAll() {
      for (const set of panel.values())
        for (const s of set)
          try {
            s.close();
          } catch {
            /* */
          }
      for (const set of order.values())
        for (const s of set)
          try {
            s.close();
          } catch {
            /* */
          }
      panel.clear();
      order.clear();
    },
  };
}

export function registerWsRoutes(app: FastifyInstance): void {
  const db: Db = app.deps.db;

  app.get("/ws/painel", { websocket: true }, (socket, req) => {
    const session = getSessionUser(db, req.cookies.azrik_session ?? req.cookies.comande_session);
    if (!session) {
      socket.send(JSON.stringify({ type: "erro", message: "Não autenticado." }));
      socket.close();
      return;
    }
    const est = db
      .prepare("SELECT id FROM establishments WHERE owner_user_id = ?")
      .get(session.userId) as { id: number } | undefined;
    if (!est) {
      socket.send(JSON.stringify({ type: "erro", message: "Estabelecimento não encontrado." }));
      socket.close();
      return;
    }
    app.deps.wsHub.addPanelSocket(est.id, socket);
    socket.send(JSON.stringify({ type: "conectado", scope: "painel" }));
    socket.on("close", () => app.deps.wsHub.removePanelSocket(est.id, socket));
    socket.on("error", () => app.deps.wsHub.removePanelSocket(est.id, socket));
  });

  app.get("/ws/pedido/:token", { websocket: true }, (socket, req) => {
    const token = (req.params as { token: string }).token;
    const row = db
      .prepare("SELECT id, public_token FROM orders WHERE public_token = ?")
      .get(token) as { id: number; public_token: string } | undefined;
    if (!row) {
      socket.send(JSON.stringify({ type: "erro", message: "Pedido não encontrado." }));
      socket.close();
      return;
    }
    app.deps.wsHub.addOrderSocket(row.public_token, socket);
    socket.send(JSON.stringify({ type: "conectado", scope: "pedido" }));
    socket.on("close", () => app.deps.wsHub.removeOrderSocket(row.public_token, socket));
    socket.on("error", () => app.deps.wsHub.removeOrderSocket(row.public_token, socket));
  });
}
