/* Verbindung zu Home Assistant: entweder über die Verbindung der umgebenden HA-Seite (iframe)
   oder über die WebSocket-API mit dem Anmelde-Token des Browsers. Der Editor speichert kein Token dauerhaft. */

/** Eigene WebSocket-Verbindung (nur nötig, wenn der Editor nicht in HA eingebettet ist). */
export class HAConn {
  constructor(url, token, onClose){ this.url = url; this.token = token; this.onClose = onClose; this.id = 1; this.pending = new Map(); }
  open(){ return new Promise((res, rej) => {
    const ws = this.ws = new WebSocket(this.url);
    ws.onmessage = e => { const m = JSON.parse(e.data);
      if(m.type === "auth_required") ws.send(JSON.stringify({type: "auth", access_token: this.token}));
      else if(m.type === "auth_ok") res(this);
      else if(m.type === "auth_invalid") rej(new Error("Anmeldung abgelehnt"));
      else if(m.type === "result"){ const p = this.pending.get(m.id); if(p){ this.pending.delete(m.id); m.success ? p.res(m.result) : p.rej(new Error(m.error && m.error.message || "Fehler")); } } };
    ws.onerror = () => rej(new Error("Keine Verbindung"));
    ws.onclose = () => { for(const p of this.pending.values()) p.rej(new Error("Verbindung getrennt")); this.pending.clear(); if(this.onClose) this.onClose(); };
  }); }
  send(msg){ return new Promise((res, rej) => { const id = this.id++; this.pending.set(id, {res, rej}); this.ws.send(JSON.stringify({id, ...msg})); }); }
}

/** Verbindung der umgebenden HA-Oberfläche weiterverwenden (kein eigenes Token nötig). */
export class ParentConn { constructor(c){ this.c = c; } send(msg){ return this.c.sendMessagePromise(msg); } }

/** Zugriffstoken: manuell eingetragenes (nur für diese Sitzung) oder das der Anmeldung in diesem Browser. */
export async function getToken(manual){
  if(manual) return manual;
  let t; try{ t = JSON.parse(localStorage.getItem("hassTokens") || "null"); }catch(e){ t = null; }
  if(!t) return null;
  if(t.expires && Date.now() > t.expires - 30000 && t.refresh_token){
    const body = new URLSearchParams({grant_type: "refresh_token", refresh_token: t.refresh_token, client_id: t.clientId || (location.origin + "/")});
    const r = await fetch("/auth/token", {method: "POST", body}); if(!r.ok) return null;
    const j = await r.json(); t.access_token = j.access_token; t.expires = Date.now() + j.expires_in * 1000;
    try{ localStorage.setItem("hassTokens", JSON.stringify(t)); }catch(e){ /* Speicher voll: Token gilt trotzdem für diese Sitzung */ }
  }
  return t.access_token;
}

/** Verbindung herstellen: erst die der Elternseite, sonst eigene mit Token. */
export async function openConnection({manualToken, onClose}){
  try{ if(window.parent !== window && window.parent.hassConnection){ const hc = await window.parent.hassConnection; return new ParentConn(hc.conn); } }catch(e){ /* anderer Ursprung: eigene Verbindung */ }
  const token = await getToken(manualToken); if(!token) throw new Error("Kein Token – in HA anmelden oder unter ⋯ ein Token eintragen");
  return new HAConn((location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/api/websocket", token, onClose).open();
}
