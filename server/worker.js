// Cloudflare Worker: serves the game and passes messages between the people playing it. Nothing is stored.
const clean = s => String(s || '').replace(/[^\p{L}\p{N} ._'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16) || 'Guest';
const nums = (a, n) => Array.isArray(a) && a.length === n && a.every(v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e5);
const MAX = 40, PER_SECOND = 20;

export default {
  async fetch(req, env) {
    const url = new URL(req.url); if (url.pathname !== '/ws') return env.ASSETS.fetch(req);
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('This address is for the game.', { status: 426 });
    let from; try { from = new URL(req.headers.get('Origin')).host; } catch { } if (from !== url.host) return new Response('Not allowed', { status: 403 });
    return env.ROOM.get(env.ROOM.idFromName('farm3')).fetch(req);
  }
};

export class Room {
  constructor(state) { this.state = state; this.rate = new WeakMap(); }
  async fetch() {
    if (this.state.getWebSockets().length >= MAX) return new Response('Full', { status: 503 });
    const [client, server] = Object.values(new WebSocketPair()); this.state.acceptWebSocket(server); return new Response(null, { status: 101, webSocket: client });
  }
  all(msg, not) { const s = JSON.stringify(msg); for (const w of this.state.getWebSockets()) if (w !== not && w.deserializeAttachment()?.id) try { w.send(s); } catch { } }
  webSocketMessage(ws, data) {
    if (typeof data !== 'string' || data.length > 600) return ws.close(1009, 'Too long');
    const now = Date.now(), r = this.rate.get(ws) || { t: now, n: 0 }; if (now - r.t > 1000) { r.t = now; r.n = 0; } r.n++; this.rate.set(ws, r); if (r.n > PER_SECOND) return;
    let m; try { m = JSON.parse(data); } catch { return; } const me = ws.deserializeAttachment();
    if (!me) { // the first message says who you are
      if (m?.t !== 'j') return; const others = this.state.getWebSockets().map(w => w.deserializeAttachment()).filter(Boolean), id = others.reduce((a, o) => Math.max(a, o.id), 0) + 1, n = clean(m.n);
      ws.serializeAttachment({ id, n }); ws.send(JSON.stringify({ t: 'w', id, p: others })); this.all({ t: '+', id, n }, ws); return;
    }
    if (m?.t === 's' && nums(m.s, 10)) this.all({ t: 's', id: me.id, s: m.s, ...(nums(m.f, 8) ? { f: m.f } : {}) }, ws);
    else if (m?.t === 'h') for (const w of this.state.getWebSockets()) if (w.deserializeAttachment()?.id === m.to) w.send(JSON.stringify({ t: 'h', id: me.id }));
  }
  leave(ws) { const me = ws.deserializeAttachment(); if (!me) return; ws.serializeAttachment(null); this.all({ t: '-', id: me.id }, ws); }
  webSocketClose(ws) { this.leave(ws); try { ws.close(); } catch { } }
  webSocketError(ws) { this.leave(ws); }
}
