"use strict";
(() => {
  // src/editor/util.js
  var $ = (id) => document.getElementById(id);
  var clone = (o) => JSON.parse(JSON.stringify(o));
  var r1 = (v) => Math.round(v * 10) / 10;
  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  }
  function rot(cx, cy, deg) {
    return `rotate(${deg || 0} ${cx} ${cy})`;
  }
  function load(k) {
    try {
      return JSON.parse(localStorage.getItem(k) || "null");
    } catch (e) {
      return null;
    }
  }
  function save(k, v) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
      return true;
    } catch (e) {
      return false;
    }
  }

  // src/editor/geometry.js
  function padNum(t) {
    return String(t).replace(/(-?)(\d+(?:[.,]\d+)?)/, (_, sign, m) => {
      const d = m.replace(/\D/g, "").length;
      return sign + (d < 4 ? "0".repeat(4 - d) + m : m);
    });
  }
  function wedge(cx, cy, c) {
    const r = c.range || 250, a = (c.angle || 100) * Math.PI / 180, d = (c.dir || 0) * Math.PI / 180;
    if ((c.angle || 100) >= 359) return `M${r1(cx - r)} ${r1(cy)}A${r} ${r} 0 1 1 ${r1(cx + r)} ${r1(cy)}A${r} ${r} 0 1 1 ${r1(cx - r)} ${r1(cy)}Z`;
    const p0 = [cx + r * Math.cos(d - a / 2), cy + r * Math.sin(d - a / 2)], p1 = [cx + r * Math.cos(d + a / 2), cy + r * Math.sin(d + a / 2)];
    return `M${r1(cx)} ${r1(cy)}L${r1(p0[0])} ${r1(p0[1])}A${r} ${r} 0 ${a > Math.PI ? 1 : 0} 1 ${r1(p1[0])} ${r1(p1[1])}Z`;
  }
  function projOnSeg(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy || 1;
    let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / L;
    t = Math.max(0, Math.min(1, t));
    const q = { x: a.x + t * dx, y: a.y + t * dy };
    return { q, d: Math.hypot(p.x - q.x, p.y - q.y), t };
  }
  function bbox(items) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const add = (x, y, m = 0) => {
      x0 = Math.min(x0, x - m);
      y0 = Math.min(y0, y - m);
      x1 = Math.max(x1, x + m);
      y1 = Math.max(y1, y + m);
    };
    for (const it of items) {
      if (it.type === "wall" || it.type === "line") {
        add(it.x1, it.y1, (it.t || 4) / 2);
        add(it.x2, it.y2, (it.t || 4) / 2);
      } else if ("w" in it && "h" in it) {
        add(it.x, it.y);
        add(it.x + it.w, it.y + it.h);
      } else if (it.type === "door" || it.type === "window" || it.type === "opening") {
        add(it.x, it.y, it.w);
      } else if (it.type === "text") {
        add(it.x, it.y - it.size, 0);
        add(it.x + (it.text || "").length * it.size * 0.62, it.y);
      } else if (it.type === "entity") {
        add(it.x, it.y, 30);
      }
    }
    if (x0 === Infinity) return { x: 0, y: 0, w: 800, h: 800 };
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  function wallPoly(it) {
    const dx = it.x2 - it.x1, dy = it.y2 - it.y1, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, nx = -uy, ny = ux, h = (it.t || 12) / 2;
    const e = it.cap === "butt" ? 0 : h;
    const ax = it.x1 - ux * e, ay = it.y1 - uy * e, bx = it.x2 + ux * e, by = it.y2 + uy * e;
    return `${r1(ax + nx * h)},${r1(ay + ny * h)} ${r1(bx + nx * h)},${r1(by + ny * h)} ${r1(bx - nx * h)},${r1(by - ny * h)} ${r1(ax - nx * h)},${r1(ay - ny * h)}`;
  }

  // src/editor/catalog.js
  var CATALOG = [
    ["Licht", [["lamp", "Lampe", "lightbulb", 1], ["ceiling", "Deckenlampe", "ceiling-light", 1], ["spot", "Spots", "light-recessed", 1], ["wall_lamp", "Wandlampe", "wall-sconce-round", 1], ["floorlamp", "Stehlampe", "floor-lamp", 1], ["desklamp", "Tischlampe", "desk-lamp", 1], ["bedlamp", "Nachttischlampe", "lamp", 1], ["pendant", "H\xE4ngelampe", "ceiling-light-multiple", 1], ["led", "LED-Streifen", "led-strip-variant", 1], ["fairy", "Lichterkette", "string-lights", 1], ["outdoor_lamp", "Au\xDFenlampe", "outdoor-lamp", 1], ["coach_lamp", "Hoflampe", "coach-lamp", 1]]],
    ["Steckdosen & Schalter", [["socket", "Steckdose", "power-socket-de", 1], ["socket_double", "Doppelsteckdose", "power-socket-eu", 1], ["power_strip", "Steckerleiste", "power-plug-outline", 1], ["switch", "Lichtschalter", "light-switch", 1], ["button", "Taster", "gesture-tap-button", 0], ["dimmer", "Dimmer", "knob", 1], ["relay", "Relais / Aktor", "electric-switch", 1], ["fusebox", "Sicherungskasten", "fuse", 0]]],
    ["K\xFCche", [["fridge", "K\xFChlschrank", "fridge", 0], ["freezer", "Gefrierschrank", "fridge-industrial", 0], ["stove", "Herd", "stove", 0], ["oven", "Backofen", "toaster-oven", 0], ["microwave", "Mikrowelle", "microwave", 0], ["dishwasher", "Sp\xFClmaschine", "dishwasher", 0], ["coffee", "Kaffeemaschine", "coffee-maker", 1], ["kettle", "Wasserkocher", "kettle", 1], ["hood", "Dunstabzug", "fan-chevron-up", 1], ["toaster", "Toaster", "toaster", 1]]],
    ["Haushalt", [["washer", "Waschmaschine", "washing-machine", 0], ["dryer", "Trockner", "tumble-dryer", 0], ["vacuum", "Saugroboter", "robot-vacuum", 0], ["iron", "B\xFCgeleisen", "iron", 0], ["aquarium", "Aquarium", "fishbowl", 1], ["plant", "Pflanze / Bew\xE4sserung", "sprout", 0], ["bed", "Bett", "bed", 0], ["sofa", "Sofa", "sofa", 0], ["mirror", "Spiegel", "mirror", 1]]],
    ["Klima & Heizung", [["climate", "Raumklima", "thermometer", 0], ["thermostat", "Thermostat", "thermostat", 0], ["radiator", "Heizk\xF6rper", "radiator", 0], ["heater", "Heizl\xFCfter", "heat-wave", 1], ["floor_heating", "Fu\xDFbodenheizung", "heating-coil", 0], ["fireplace", "Kamin", "fireplace", 0], ["ac", "Klimaanlage", "air-conditioner", 1], ["fan", "Ventilator", "fan", 1], ["vent", "L\xFCftung", "hvac", 0], ["bath_fan", "Badl\xFCfter", "fan-chevron-up", 1], ["purifier", "Luftreiniger", "air-purifier", 1], ["dehumidifier", "Luftentfeuchter", "air-humidifier-off", 1], ["humidifier", "Luftbefeuchter", "air-humidifier", 1], ["boiler", "Warmwasser", "water-boiler", 0], ["heatpump", "W\xE4rmepumpe", "heat-pump", 0]]],
    ["Energie", [["pv", "Solarmodul", "solar-panel", 0], ["inverter", "Wechselrichter", "solar-power-variant", 0], ["battery", "Speicher", "home-battery", 0], ["meter", "Stromz\xE4hler", "meter-electric", 0], ["gasmeter", "Gasz\xE4hler", "meter-gas", 0], ["watermeter", "Wasserz\xE4hler", "water-pump", 0], ["wallbox", "Wallbox", "ev-station", 0], ["car", "Auto", "car-electric", 0], ["ebike", "E-Bike", "bicycle-electric", 0], ["generator", "Powerstation", "battery-charging-high", 0]]],
    ["Sicherheit & Sensoren", [["motion", "Bewegungsmelder", "motion-sensor", 0], ["presence", "Pr\xE4senzmelder", "account-eye", 0], ["contact", "T\xFCr-/Fensterkontakt", "door-open", 0], ["smoke", "Rauchmelder", "smoke-detector", 0], ["co", "CO-Melder", "molecule-co", 0], ["water", "Wassermelder", "water-alert", 0], ["lux", "Helligkeit", "brightness-5", 0], ["camera", "Kamera", "cctv", 0], ["doorbell", "T\xFCrklingel", "doorbell", 0], ["lock", "T\xFCrschloss", "lock", 1], ["alarm", "Alarmanlage", "shield-home", 0], ["siren", "Sirene", "alarm-light", 1]]],
    ["Multimedia & IT", [["tv", "Fernseher", "television", 1], ["speaker", "Lautsprecher", "speaker", 0], ["soundbar", "Soundbar", "soundbar", 1], ["console", "Spielkonsole", "controller", 1], ["mediaplayer", "Mediaplayer", "play-box", 0], ["pc", "Computer", "desktop-tower", 0], ["laptop", "Laptop", "laptop", 0], ["monitor", "Monitor", "monitor", 1], ["printer", "Drucker", "printer", 1], ["printer3d", "3D-Drucker", "printer-3d", 1], ["server", "Server", "server", 0], ["nas", "NAS", "nas", 0], ["router", "Router", "router-wireless", 0], ["ap", "Access Point", "access-point", 0], ["phone", "Handy laden", "cellphone-charging", 1]]],
    ["Au\xDFen & Sonstiges", [["blind", "Rollladen", "roller-shade", 0], ["awning", "Markise", "awning-outline", 0], ["curtain", "Vorhang", "curtains", 0], ["garage", "Garagentor", "garage", 0], ["gate", "Tor", "gate", 0], ["pump", "Pumpe", "pump", 1], ["valve", "Ventil", "valve", 1], ["sprinkler", "Rasensprenger", "sprinkler-variant", 1], ["mower", "M\xE4hroboter", "robot-mower", 0], ["pool", "Pool", "pool", 0], ["mailbox", "Briefkasten", "mailbox", 0], ["trash", "M\xFClltonne", "trash-can", 0], ["compressor", "Kompressor / Werkzeug", "tools", 1], ["pet", "Haustier", "paw", 0], ["other", "Sonstiges", "shape", 0]]]
  ];
  var OBJ = {};
  for (const [c, list] of CATALOG) for (const [k, n, ic, t] of list) OBJ[k] = [n, "mdi:" + ic, c, t];
  var POPUP = /* @__PURE__ */ new Set(["socket", "socket_double", "power_strip", "relay"]);
  var INWALL = /* @__PURE__ */ new Set(["socket", "socket_double", "switch", "button", "dimmer", "fusebox"]);
  var CONE = /* @__PURE__ */ new Set(["motion", "presence", "camera"]);

  // src/editor/ha-connection.js
  var HAConn = class {
    constructor(url, token, onClose) {
      this.url = url;
      this.token = token;
      this.onClose = onClose;
      this.id = 1;
      this.pending = /* @__PURE__ */ new Map();
    }
    open() {
      return new Promise((res, rej) => {
        const ws = this.ws = new WebSocket(this.url);
        ws.onmessage = (e) => {
          const m = JSON.parse(e.data);
          if (m.type === "auth_required") ws.send(JSON.stringify({ type: "auth", access_token: this.token }));
          else if (m.type === "auth_ok") res(this);
          else if (m.type === "auth_invalid") rej(new Error("Anmeldung abgelehnt"));
          else if (m.type === "result") {
            const p = this.pending.get(m.id);
            if (p) {
              this.pending.delete(m.id);
              m.success ? p.res(m.result) : p.rej(new Error(m.error && m.error.message || "Fehler"));
            }
          }
        };
        ws.onerror = () => rej(new Error("Keine Verbindung"));
        ws.onclose = () => {
          for (const p of this.pending.values()) p.rej(new Error("Verbindung getrennt"));
          this.pending.clear();
          if (this.onClose) this.onClose();
        };
      });
    }
    send(msg) {
      return new Promise((res, rej) => {
        const id = this.id++;
        this.pending.set(id, { res, rej });
        this.ws.send(JSON.stringify({ id, ...msg }));
      });
    }
  };
  var ParentConn = class {
    constructor(c) {
      this.c = c;
    }
    send(msg) {
      return this.c.sendMessagePromise(msg);
    }
  };
  async function getToken(manual) {
    if (manual) return manual;
    let t;
    try {
      t = JSON.parse(localStorage.getItem("hassTokens") || "null");
    } catch (e) {
      t = null;
    }
    if (!t) return null;
    if (t.expires && Date.now() > t.expires - 3e4 && t.refresh_token) {
      const body = new URLSearchParams({ grant_type: "refresh_token", refresh_token: t.refresh_token, client_id: t.clientId || location.origin + "/" });
      const r = await fetch("/auth/token", { method: "POST", body });
      if (!r.ok) return null;
      const j = await r.json();
      t.access_token = j.access_token;
      t.expires = Date.now() + j.expires_in * 1e3;
      try {
        localStorage.setItem("hassTokens", JSON.stringify(t));
      } catch (e) {
      }
    }
    return t.access_token;
  }
  async function openConnection({ manualToken, onClose }) {
    try {
      if (window.parent !== window && window.parent.hassConnection) {
        const hc = await window.parent.hassConnection;
        return new ParentConn(hc.conn);
      }
    } catch (e) {
    }
    const token = await getToken(manualToken);
    if (!token) throw new Error("Kein Token \u2013 in HA anmelden oder unter \u22EF ein Token eintragen");
    return new HAConn((location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/api/websocket", token, onClose).open();
  }

  // src/editor/demo.js
  var demo_default = {
    version: 2,
    dashboard: "",
    floors: [{
      id: "eg",
      name: "Erdgeschoss",
      view: "",
      items: [
        { id: "w1", type: "wall", x1: 8.5, y1: 0, x2: 8.5, y2: 600, t: 17, cap: "butt" },
        { id: "w2", type: "wall", x1: 591.5, y1: 0, x2: 591.5, y2: 600, t: 17, cap: "butt" },
        { id: "w3", type: "wall", x1: 17, y1: 15, x2: 200, y2: 15, t: 30, cap: "butt" },
        { id: "w4", type: "wall", x1: 330, y1: 15, x2: 583, y2: 15, t: 30, cap: "butt" },
        { id: "w5", type: "wall", x1: 17, y1: 585, x2: 583, y2: 585, t: 30, cap: "butt" },
        { id: "w6", type: "wall", x1: 300, y1: 30, x2: 300, y2: 280, t: 12, cap: "butt" },
        { id: "w7", type: "wall", x1: 300, y1: 380, x2: 300, y2: 570, t: 12, cap: "butt" },
        { id: "w8", type: "wall", x1: 17, y1: 330, x2: 294, y2: 330, t: 12, cap: "butt" },
        { id: "win1", type: "window", x: 265, y: 15, w: 130, t: 30, rot: 0, entity: "" },
        { id: "door1", type: "door", x: 300, y: 330, w: 100, t: 12, rot: 90, swing: "l", side: "i" },
        { id: "t1", type: "text", x: 40, y: 80, text: "WOHNEN", size: 22, anchor: "start", muted: false },
        { id: "t2", type: "text", x: 330, y: 80, text: "K\xDCCHE", size: 22, anchor: "start", muted: false },
        { id: "t3", type: "text", x: 40, y: 380, text: "SCHLAFEN", size: 22, anchor: "start", muted: false },
        { id: "e1", type: "entity", x: 150, y: 200, entity: "light.wohnzimmer", mode: "icon", hide: true, icon: "", tap: "toggle", size: 20 },
        { id: "e2", type: "entity", x: 450, y: 200, entities: ["sensor.kueche_temperatur"], mode: "value", hide: true, size: 11 }
      ]
    }]
  };

  // src/editor/main.js
  var INITIAL = window.GRUNDRISS_INITIAL || demo_default;
  var LS_MODEL = "grundriss-editor-model-v1";
  var LS_SET = "grundriss-editor-settings-v1";
  var COL = { wall: "#8f9aa6", room: "rgba(140,150,160,0.10)", win: "#5fa8d3", text: "#8f9aa6" };
  var model = migrate(load(LS_MODEL) || clone(INITIAL));
  function migrate(m) {
    if ((m.version || 1) >= 2) return m;
    for (const fl of m.floors) {
      const its = fl.items;
      for (const it of its) if (it.type === "entity" && it.mode === "value" && !it.entities) {
        it.entities = [it.entity];
        delete it.entity;
      }
      for (const t of its.filter((i) => i.type === "entity" && i.mode === "value" && i.entities.length === 1 && /temperat/.test(i.entities[0]))) {
        const hum = its.find((i) => i !== t && i.type === "entity" && i.mode === "value" && i.entities.length === 1 && /humid|feucht/.test(i.entities[0]) && (i.entities[0].replace(/humidity|luftfeuchtigkeit/g, "") === t.entities[0].replace(/temperature|temperatur/g, "") || Math.hypot(i.x - t.x, i.y - t.y) < 70));
        if (hum) {
          t.entities.push(hum.entities[0]);
          delete t.color;
          t.size = 11;
          fl.items = its.splice(its.indexOf(hum), 1) && its;
        }
      }
      for (const s of its.filter((i) => i.type === "entity" && i.mode === "icon" && /^binary_sensor\..*(fenster|tur|tür|door|window)/.test(i.entity || ""))) {
        let best = null, bd = 170;
        for (const c of its.filter((i) => (i.type === "window" || i.type === "door" || i.type === "opening") && !i.entity)) {
          const d = Math.hypot(c.x - s.x, c.y - s.y);
          if (d < bd && (d < 90 || /fenster/.test(s.entity) && Math.min(Math.abs(c.x - s.x), Math.abs(c.y - s.y)) < 30)) {
            bd = d;
            best = c;
          }
        }
        if (best) best.entity = s.entity;
        if (s.icon === "mdi:door" || s.icon === "mdi:window-closed-variant") s.icon = "";
      }
    }
    m.version = 2;
    return m;
  }
  var LS_ICONS = "grundriss-editor-mdi-v1";
  var ICONS = load(LS_ICONS) || {};
  var iconQueue = /* @__PURE__ */ new Set();
  var iconTimer = null;
  function mdiPath(ic) {
    if (!ic) return "";
    if (ICONS[ic]) return ICONS[ic];
    iconQueue.add(ic);
    clearTimeout(iconTimer);
    iconTimer = setTimeout(loadIcons, 60);
    return "";
  }
  async function loadIcons() {
    let pw = null;
    try {
      if (window.parent !== window && window.parent.customElements.get("ha-icon")) pw = window.parent;
    } catch (e) {
    }
    if (!pw || !iconQueue.size) return;
    const list = [...iconQueue].filter((ic) => !ICONS[ic]);
    iconQueue.clear();
    if (!list.length) return;
    const host = pw.document.createElement("div");
    host.style.cssText = "position:fixed;left:-9999px;top:0;width:24px;height:24px;overflow:hidden;pointer-events:none";
    pw.document.body.appendChild(host);
    const els = list.map((ic) => {
      const e = pw.document.createElement("ha-icon");
      e.icon = ic;
      host.appendChild(e);
      return [ic, e];
    });
    for (let t = 0; t < 50 && els.length; t++) {
      await new Promise((r) => setTimeout(r, 100));
      for (let i = els.length - 1; i >= 0; i--) {
        const [ic, e] = els[i], sv = e.shadowRoot && e.shadowRoot.querySelector("ha-svg-icon");
        const d = sv && (sv.path || sv.shadowRoot && sv.shadowRoot.querySelector("path") && sv.shadowRoot.querySelector("path").getAttribute("d"));
        if (d) {
          ICONS[ic] = d;
          els.splice(i, 1);
        }
      }
    }
    host.remove();
    try {
      localStorage.setItem(LS_ICONS, JSON.stringify(ICONS));
    } catch (e) {
    }
    renderPlan();
    document.querySelectorAll("[data-ic]").forEach((el) => {
      if (ICONS[el.dataset.ic]) el.innerHTML = iconInline(el.dataset.ic, +el.dataset.px || 20);
    });
  }
  var iconInline = (ic, size) => {
    const d = mdiPath(ic);
    return d ? `<svg viewBox="0 0 24 24" width="${size}" height="${size}" style="display:block"><path d="${d}" fill="currentColor"/></svg>` : `<b style="font-size:${size * 0.6}px">${esc((ic || "?").replace("mdi:", "").slice(0, 2))}</b>`;
  };
  var iconSlot = (ic, size) => `<span data-ic="${esc(ic)}" data-px="${size}">${iconInline(ic, size)}</span>`;
  function iconSvg(ic, x, y, size, fill) {
    const d = mdiPath(ic);
    if (!d) return `<text x="${x}" y="${y + 5}" text-anchor="middle" style="font:700 13px sans-serif;fill:${fill};pointer-events:none">${esc((ic || "?").replace("mdi:", "").slice(0, 2))}</text>`;
    return `<path d="${d}" transform="translate(${r1(x - size / 2)} ${r1(y - size / 2)}) scale(${size / 24})" fill="${fill}" pointer-events="none"/>`;
  }
  var SWITCHY = /^(light|switch|fan|input_boolean)\./;
  var ACTIONS = [["toggle", "schalten"], ["more-info", "Details"], ["popup", "Auswahl mit Verbrauch"], ["confirm", "Pop-up: best\xE4tigen \u2192 aus"], ["none", "nichts"]];
  var isObj = (i) => i && i.type === "entity" && i.mode === "icon" && !!i.obj;
  var isCut = (i) => i && (i.type === "door" || i.type === "window" || i.type === "opening");
  function cutAt(x, y) {
    let best = null, bd = Infinity;
    for (const c of floor().items.filter(isCut)) {
      const a = -(+c.rot || 0) * Math.PI / 180, dx = x - c.x, dy = y - c.y;
      const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
      if (Math.abs(lx) <= c.w / 2 + 15 && Math.abs(ly) <= Math.max(c.t || 30, 40) / 2 + 20) {
        const d = Math.hypot(lx, ly);
        if (d < bd) {
          bd = d;
          best = c;
        }
      }
    }
    return best;
  }
  var contactOf = (it) => {
    const l = ents(it);
    return l.find((e) => e.startsWith("binary_sensor.")) || l.find((e) => e.startsWith("cover.")) || null;
  };
  var isCover = (e) => /^cover\./.test(e || "");
  var cutName = (c) => c.type === "door" ? "T\xFCr" : c.type === "window" ? "Fenster" : "Durchbruch";
  var showPalette = false;
  var isFree = (it) => it.obj ? !!(OBJ[it.obj] && OBJ[it.obj][2] === "Licht") : /^light\./.test(it.entity || "");
  var VCOL = { temperature: "#ff8a65", humidity: "#64b5f6", power: "#ffd54f", energy: "#ffd54f", illuminance: "#ffe082", co2: "#a5d6a7", battery: "#a5d6a7" };
  var baseVB = (fl) => {
    const b = bbox(fl.items.filter((i) => i.type !== "entity"));
    return b;
  };
  var planW = (fl) => baseVB(fl).w + 20;
  var symU = (fl) => planW(fl) * (fl.symPct || 4.4) / 100;
  var fontU = (fl) => planW(fl) * (fl.fontPct || 3.3) / 100;
  var dotR = (it) => symU(floor()) / 2;
  var _cv = null;
  function textW(t, F) {
    if (!_cv) _cv = document.createElement("canvas").getContext("2d");
    _cv.font = `600 ${F}px Roboto, Arial, sans-serif`;
    return _cv.measureText(t).width * 1.08;
  }
  function valText(e) {
    const s = hass.states[e];
    if (s) {
      const u = s.attributes.unit_of_measurement;
      return padNum(s.state + (u ? " " + u : ""));
    }
    return "0000 W";
  }
  function valsBox(list, F, stack) {
    if (!list.length) return { w: 0, h: 0 };
    const ws = list.map((e) => (typeof e === "object" && e.icon ? F * 1.1 : 0) + textW(valText(eid(e)), F));
    return stack ? { w: Math.max(...ws), h: list.length * F * 1.15 } : { w: ws.reduce((a, b) => a + b, 0) + F * 0.4 * (ws.length - 1), h: F * 1.15 };
  }
  var isStack = (it) => it.stack !== "off";
  var symOf = (it, fl) => symU(fl) * (it.size || 20) / 20;
  var fontOf = (it, fl) => it.mode === "value" ? fontU(fl) * (it.size || 11) / 11 : fontU(fl) * (it.vsize || 10) / 10;
  function sizeOf(it, fl) {
    fl = fl || floor();
    const F = fontOf(it, fl);
    if (it.mode === "value") {
      const v2 = valsBox(entries(it), F, isStack(it));
      return { w: Math.max(v2.w, F), h: Math.max(v2.h, F) };
    }
    const S = symOf(it, fl), v = valsBox(it.values || [], F, isStack(it));
    return { w: S + (v.w ? S * 0.15 + v.w : 0), h: Math.max(S, v.h) };
  }
  function boxOf(it, fl) {
    const { w, h } = sizeOf(it, fl), st = it.stick || [0, 0];
    return { x: st[0] > 0 ? it.x : st[0] < 0 ? it.x - w : it.x - w / 2, y: st[1] > 0 ? it.y : st[1] < 0 ? it.y - h : it.y - h / 2, w, h };
  }
  var ctr = (it) => {
    const b = boxOf(it);
    return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
  };
  var boxHit = (a, b, m) => a.x < b.x + b.w + m && b.x < a.x + a.w + m && a.y < b.y + b.h + m && b.y < a.y + a.h + m;
  function unclash(it, fl) {
    fl = fl || floor();
    const m = symU(fl) * 0.12, others = fl.items.filter((o) => o !== it && o.type === "entity").map((o) => boxOf(o, fl));
    const sz = sizeOf(it, fl), st = it.stick || [0, 0];
    const boxAt = (x, y) => ({ x: st[0] > 0 ? x : st[0] < 0 ? x - sz.w : x - sz.w / 2, y: st[1] > 0 ? y : st[1] < 0 ? y - sz.h : y - sz.h / 2, w: sz.w, h: sz.h });
    const free = (x, y) => {
      const A = boxAt(x, y);
      return !others.some((B) => boxHit(A, B, m));
    };
    if (free(it.x, it.y)) return false;
    const step = symU(fl) / 4;
    for (let k = 1; k <= 80; k++) {
      const ring = [];
      if (it.stick) {
        for (const d of [k, -k]) ring.push(it.stick[0] ? [0, d * step] : [d * step, 0]);
      } else for (let i = -k; i <= k; i++) for (let j = -k; j <= k; j++) if (Math.max(Math.abs(i), Math.abs(j)) === k) ring.push([i * step, j * step]);
      ring.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
      for (const [dx, dy] of ring) if (free(it.x + dx, it.y + dy)) {
        it.x = r1(it.x + dx);
        it.y = r1(it.y + dy);
        return true;
      }
    }
    return false;
  }
  function roomPath(fl, it, vb) {
    const g = 8, W = Math.ceil(vb[2] / g), H = Math.ceil(vb[3] / g), blk = new Uint8Array(W * H);
    const polys = fl.items.filter((i) => i.type === "wall").map((w) => wallPoly(w).split(" ").map((q) => q.split(",").map(Number)));
    for (const c of fl.items.filter(isCut)) {
      const a = (+c.rot || 0) * Math.PI / 180, t = (c.t || 30) / 2, hw = c.w / 2;
      polys.push([[-hw, -t], [hw, -t], [hw, t], [-hw, t]].map(([x, y]) => [c.x + x * Math.cos(a) - y * Math.sin(a), c.y + x * Math.sin(a) + y * Math.cos(a)]));
    }
    for (const b of fl.items.filter((i) => i.type === "block")) polys.push([[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h]]);
    const inPoly = (x, y, P) => {
      let r = false;
      for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
        const [xi, yi] = P[i], [xj, yj] = P[j];
        if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) r = !r;
      }
      return r;
    };
    for (const P of polys) {
      const xs = P.map((q) => q[0]), ys = P.map((q) => q[1]);
      const i0 = Math.max(0, Math.floor((Math.min(...xs) - vb[0]) / g) - 1), i1 = Math.min(W - 1, Math.ceil((Math.max(...xs) - vb[0]) / g) + 1);
      const j0 = Math.max(0, Math.floor((Math.min(...ys) - vb[1]) / g) - 1), j1 = Math.min(H - 1, Math.ceil((Math.max(...ys) - vb[1]) / g) + 1);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = vb[0] + i * g, y = vb[1] + j * g;
        if ([[0.5, 0.5], [0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9]].some(([a, b]) => inPoly(x + a * g, y + b * g, P))) blk[j * W + i] = 1;
      }
    }
    const C = ctr(it), si0 = Math.floor((C.x - vb[0]) / g), sj0 = Math.floor((C.y - vb[1]) / g);
    const fill = (B, rad) => {
      let si = si0, sj = sj0, ok = false;
      for (let r = 0; r <= rad && !ok; r++) for (let dj = -r; dj <= r && !ok; dj++) for (let di = -r; di <= r && !ok; di++) {
        const i = si0 + di, j = sj0 + dj;
        if (i >= 0 && j >= 0 && i < W && j < H && !B[j * W + i]) {
          si = i;
          sj = j;
          ok = true;
        }
      }
      if (!ok) return null;
      const seen2 = new Uint8Array(W * H), q = [sj * W + si];
      seen2[q[0]] = 1;
      let n2 = 0;
      while (q.length) {
        const k = q.pop(), i = k % W, j = (k - i) / W;
        n2++;
        if (i === 0 || j === 0 || i === W - 1 || j === H - 1) return null;
        for (const m of [k - 1, k + 1, k - W, k + W]) if (!seen2[m] && !B[m]) {
          seen2[m] = 1;
          q.push(m);
        }
      }
      return n2 > W * H * 0.6 ? null : seen2;
    };
    const dil = (A, r) => {
      const T = new Uint8Array(W * H), O = new Uint8Array(W * H);
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (A[j * W + i]) for (let x = Math.max(0, i - r); x <= Math.min(W - 1, i + r); x++) T[j * W + x] = 1;
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (T[j * W + i]) for (let y = Math.max(0, j - r); y <= Math.min(H - 1, j + r); y++) O[y * W + i] = 1;
      return O;
    };
    let seen = fill(blk, 5);
    if (!seen) {
      const r = 7, core = fill(dil(blk, r), r + 6);
      if (!core) return null;
      const grown = dil(core, r);
      seen = new Uint8Array(W * H);
      for (let k = 0; k < W * H; k++) seen[k] = grown[k] && !blk[k] ? 1 : 0;
    }
    let n = 0, sx = 0, sy = 0;
    for (let k = 0; k < W * H; k++) if (seen[k]) {
      n++;
      sx += k % W;
      sy += Math.floor(k / W);
    }
    if (!n) return null;
    const d = [];
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (seen[j * W + i]) {
      let k = i;
      while (k < W && seen[j * W + k]) k++;
      d.push(`M${r1(vb[0] + i * g)} ${r1(vb[1] + j * g)}h${(k - i) * g}v${g}h${-(k - i) * g}z`);
      i = k;
    }
    return { d: d.join(""), cx: r1(vb[0] + (sx / n + 0.5) * g), cy: r1(vb[1] + (sy / n + 0.5) * g) };
  }
  function unclashAll(fl) {
    for (const it of fl.items.filter((i) => i.type === "entity")) unclash(it, fl);
  }
  var inWall = (it) => isObj(it) && INWALL.has(it.obj);
  var hasCone = (it) => isObj(it) && CONE.has(it.obj);
  function place(it, p, items, force) {
    if (isFree(it) && !inWall(it)) return false;
    const st = wallStick(p, it, items, force || inWall(it));
    if (st) {
      it.x = st.x;
      it.y = st.y;
      it.stick = st.n;
      return true;
    }
    return false;
  }
  function settle(fl) {
    for (const it of fl.items.filter((i) => i.type === "entity")) {
      if (isObj(it) && POPUP.has(it.obj) && !it.tapSet && it.tap === "toggle") it.tap = "popup";
      if (inWall(it)) {
        if (!it.stick) place(it, it, fl.items, true);
        continue;
      }
      if (isFree(it) || it.stick) continue;
      const w = nearestWall(it, 400, fl.items);
      if (w && w.d < (w.wall.t || 12) / 2 + dotR(it) * 0.8) place(it, it, fl.items, true);
    }
    unclashAll(fl);
  }
  function wallStick(p, it, items, force) {
    const r = dotR(it), w = nearestWall(p, force ? 400 : 200, items);
    if (!w) return null;
    const W = w.wall, h = (W.t || 12) / 2, d = w.d;
    if (!force && d > h + r + 22) return null;
    let nx = p.x - w.q.x, ny = p.y - w.q.y;
    const L = Math.hypot(nx, ny);
    if (L < 0.01) {
      const dx = W.x2 - W.x1, dy = W.y2 - W.y1, l = Math.hypot(dx, dy) || 1;
      nx = -dy / l;
      ny = dx / l;
      const B = bbox((items || floor().items).filter((i) => i.type === "wall")), cx = B.x + B.w / 2, cy = B.y + B.h / 2;
      if (nx * (cx - w.q.x) + ny * (cy - w.q.y) < 0) {
        nx = -nx;
        ny = -ny;
      }
    } else {
      nx /= L;
      ny /= L;
    }
    if (Math.abs(nx) >= Math.abs(ny)) {
      nx = Math.sign(nx);
      ny = 0;
    } else {
      ny = Math.sign(ny);
      nx = 0;
    }
    return { x: r1(w.q.x + nx * (h + 2)), y: r1(w.q.y + ny * (h + 2)), n: [nx, ny] };
  }
  var eid = (e) => typeof e === "string" ? e : e.entity;
  var ents = (it) => (it.entities ? it.entities.map(eid) : it.entity ? [it.entity] : []).concat(it.group || [], (it.values || []).map(eid));
  function mergeTarget(a) {
    const A = ctr(a);
    return floor().items.find((i) => i !== a && i.type === "entity" && (ents(i).length || isObj(i)) && (i.mode === "value" || a.mode === "value" || isObj(i) || isObj(a)) && !(isObj(i) && isObj(a) && !(OBJ[i.obj] && OBJ[i.obj][3] && OBJ[a.obj] && OBJ[a.obj][3])) && ((B) => A.x > B.x && A.x < B.x + B.w && A.y > B.y && A.y < B.y + B.h)(boxOf(i)));
  }
  var entries = (it) => it.mode === "value" ? (it.entities || [it.entity]).filter(Boolean) : it.entity ? [it.icon ? { entity: it.entity, icon: it.icon } : it.entity] : [];
  function mergeInto(b, a) {
    const list = entries(b).slice();
    for (const e of entries(a)) {
      const i = list.findIndex((x) => eid(x) === eid(e));
      if (i < 0) list.push(e);
      else if (typeof e !== "string" && typeof list[i] === "string") list[i] = e;
    }
    b.size = b.mode === "value" && b.size ? b.size : 11;
    b.entities = list;
    b.mode = "value";
    delete b.entity;
    delete b.icon;
    delete b.tap;
    delete b.hl;
    delete b.color;
  }
  var SS_TOKEN = "grundriss-editor-token";
  var settings = Object.assign({ dashboard: model.dashboard || "" }, load(LS_SET) || {});
  delete settings.token;
  var sessionToken = "";
  try {
    sessionToken = sessionStorage.getItem(SS_TOKEN) || "";
  } catch (e) {
  }
  var dashUrl = () => settings.dashboard || null;
  var floorId = model.floors[0].id;
  var tool = "select";
  var selId = null;
  var view = { x: -60, y: -160, w: 920, h: 1100 };
  var undoStack = [];
  var redoStack = [];
  var hass = { conn: null, states: {} };
  var gesture = null;
  function store() {
    save(LS_MODEL, model);
    save(LS_SET, settings);
  }
  var floor = () => model.floors.find((f) => f.id === floorId);
  var item = (id) => floor().items.find((i) => i.id === id);
  var newId = () => "i" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  function setStatus(t, cls) {
    const s = $("status");
    s.textContent = t;
    s.className = "status " + (cls || "");
  }
  function commit() {
    undoStack.push(JSON.stringify(model));
    if (undoStack.length > 120) undoStack.shift();
    redoStack = [];
  }
  function changed() {
    model.editedAt = Date.now();
    store();
    render();
  }
  function updUndo() {
    $("fabUndo").disabled = $("undo").disabled = !undoStack.length;
    $("fabRedo").disabled = $("redo").disabled = !redoStack.length;
  }
  function undo() {
    if (!undoStack.length) return;
    redoStack.push(JSON.stringify(model));
    model = JSON.parse(undoStack.pop());
    fixFloor();
    selId = null;
    changed();
  }
  function redo() {
    if (!redoStack.length) return;
    undoStack.push(JSON.stringify(model));
    model = JSON.parse(redoStack.pop());
    fixFloor();
    selId = null;
    changed();
  }
  function fixFloor() {
    if (!floor()) floorId = model.floors[0].id;
  }
  var GRID = 5;
  var snapV = (v) => $("optSnap").checked ? Math.round(v / GRID) * GRID : r1(v);
  function snapPt(p, exceptId) {
    let best = null, bd = 14 * view.w / 900;
    for (const it of floor().items) {
      if (it.type !== "wall" || it.id === exceptId) continue;
      for (const q of [[it.x1, it.y1], [it.x2, it.y2]]) {
        const d = Math.hypot(q[0] - p.x, q[1] - p.y);
        if (d < bd) {
          bd = d;
          best = { x: q[0], y: q[1] };
        }
      }
    }
    return best || { x: snapV(p.x), y: snapV(p.y) };
  }
  function nearestWall(p, maxD, items) {
    let best = null;
    for (const it of items || floor().items) {
      if (it.type !== "wall") continue;
      const r = projOnSeg(p, { x: it.x1, y: it.y1 }, { x: it.x2, y: it.y2 });
      if (r.d < maxD && (!best || r.d < best.d)) best = { wall: it, ...r };
    }
    return best;
  }
  function planMarkup(fl, opts) {
    const items = fl.items, b = bbox(items.filter((i) => i.type !== "entity" || opts.editor));
    const out = [];
    const cuts = items.filter((i) => i.type === "door" || i.type === "window" || i.type === "opening");
    const mid = "m" + fl.id;
    out.push(`<defs><mask id="${mid}" maskUnits="userSpaceOnUse" x="${b.x - 500}" y="${b.y - 500}" width="${b.w + 1e3}" height="${b.h + 1e3}"><rect x="${b.x - 500}" y="${b.y - 500}" width="${b.w + 1e3}" height="${b.h + 1e3}" fill="#fff"/>` + cuts.map((c) => `<rect x="${r1(c.x - c.w / 2)}" y="${r1(c.y - (c.t || 30) / 2 - 1)}" width="${c.w}" height="${(c.t || 30) + 2}" fill="#000" transform="${rot(c.x, c.y, c.rot)}"/>`).join("") + `</mask></defs>`);
    for (const it of items.filter((i) => i.type === "area")) {
      out.push(`<rect data-id="${it.id}" x="${it.x}" y="${it.y}" width="${it.w}" height="${it.h}" ` + (it.style === "dashed" ? `fill="none" stroke="${COL.wall}" stroke-width="2" stroke-dasharray="6 6" opacity=".7"/>` : `fill="${COL.wall}" opacity="${it.opacity ?? 0.12}"/>`));
      if (opts.editor) out.push(`<rect data-id="${it.id}" x="${it.x}" y="${it.y}" width="${it.w}" height="${it.h}" fill="transparent" style="pointer-events:all"/>`);
    }
    for (const it of items.filter((i) => i.type === "line"))
      out.push(`<line data-id="${it.id}" x1="${it.x1}" y1="${it.y1}" x2="${it.x2}" y2="${it.y2}" stroke="${COL.wall}" stroke-width="${it.t || 2}" ${it.dashed ? 'stroke-dasharray="6 6"' : ""} opacity=".6"/>`);
    for (const it of items.filter((i) => i.type === "stairs")) {
      const n = Math.max(2, it.steps | 0), lines = [];
      for (let k = 1; k < n; k++) {
        if (it.dir === "h") {
          const x = r1(it.x + it.w * k / n);
          lines.push(`<line x1="${x}" y1="${it.y}" x2="${x}" y2="${it.y + it.h}"/>`);
        } else {
          const y = r1(it.y + it.h * k / n);
          lines.push(`<line x1="${it.x}" y1="${y}" x2="${it.x + it.w}" y2="${y}"/>`);
        }
      }
      out.push(`<g data-id="${it.id}" fill="none" stroke="${COL.wall}" stroke-width="2" opacity=".7"><rect x="${it.x}" y="${it.y}" width="${it.w}" height="${it.h}"/>${lines.join("")}</g>`);
    }
    out.push(`<g mask="url(#${mid})" fill="${COL.wall}">` + items.filter((i) => i.type === "wall").map((it) => `<polygon data-id="${it.id}" points="${wallPoly(it)}"/>`).join("") + items.filter((i) => i.type === "block").map((it) => `<rect data-id="${it.id}" x="${it.x}" y="${it.y}" width="${it.w}" height="${it.h}"/>`).join("") + `</g>`);
    for (const c of cuts) {
      const t = c.t || 30, x0 = c.x - c.w / 2, g = [];
      if (c.type === "window") {
        g.push(`<line x1="${r1(x0)}" y1="${c.y}" x2="${r1(x0 + c.w)}" y2="${c.y}" stroke="${COL.win}" stroke-width="3"/>`);
        g.push(`<line x1="${r1(x0)}" y1="${r1(c.y - t / 2)}" x2="${r1(x0)}" y2="${r1(c.y + t / 2)}" stroke="${COL.wall}" stroke-width="2"/><line x1="${r1(x0 + c.w)}" y1="${r1(c.y - t / 2)}" x2="${r1(x0 + c.w)}" y2="${r1(c.y + t / 2)}" stroke="${COL.wall}" stroke-width="2"/>`);
      } else if (c.type === "door") {
        const flip = c.swing === "r", side = c.side === "o" ? -1 : 1;
        const hx = flip ? x0 + c.w : x0, hy = c.y + side * t / 2, ex = flip ? x0 : x0 + c.w;
        const ly = hy + side * c.w;
        if (c.entity && !opts.editor) g.push(`<path d="M${r1(hx)} ${r1(ly)}A${c.w} ${c.w} 0 0 ${(flip ? 1 : 0) ^ (side < 0 ? 1 : 0)} ${r1(ex)} ${r1(hy)}" fill="none" stroke="${COL.wall}" stroke-width="1.5" stroke-dasharray="3 5" opacity=".35"/>`);
        else g.push(`<path d="M${r1(hx)} ${r1(hy)}L${r1(hx)} ${r1(ly)}A${c.w} ${c.w} 0 0 ${(flip ? 1 : 0) ^ (side < 0 ? 1 : 0)} ${r1(ex)} ${r1(hy)}" fill="none" stroke="${COL.wall}" stroke-width="2" opacity=".6"/>`);
      } else {
        g.push(`<line x1="${r1(x0)}" y1="${r1(c.y - t / 2)}" x2="${r1(x0)}" y2="${r1(c.y + t / 2)}" stroke="${COL.wall}" stroke-width="2" stroke-dasharray="4 4" opacity=".6"/><line x1="${r1(x0 + c.w)}" y1="${r1(c.y - t / 2)}" x2="${r1(x0 + c.w)}" y2="${r1(c.y + t / 2)}" stroke="${COL.wall}" stroke-width="2" stroke-dasharray="4 4" opacity=".6"/>`);
      }
      out.push(`<g data-id="${c.id}" transform="${rot(c.x, c.y, c.rot)}">${g.join("")}</g>`);
    }
    for (const it of items.filter((i) => i.type === "text"))
      out.push(`<text data-id="${it.id}" x="${it.x}" y="${it.y}" text-anchor="${it.anchor || "start"}" fill="${COL.text}" font-size="${it.size || 22}" font-weight="500" letter-spacing="1.5" font-family="Roboto,Arial,sans-serif"${it.muted ? ' opacity=".6"' : ""}>${esc(it.text)}</text>`);
    if (opts.editor) {
      const hit = [];
      const prio = { stairs: 1, block: 1, line: 2, door: 3, window: 3, opening: 3 };
      for (const it of [...items].filter((i) => i.type in prio).sort((p, q) => prio[p.type] - prio[q.type])) {
        if (it.type === "door" || it.type === "window" || it.type === "opening") {
          const t = Math.max(it.t || 30, 40);
          hit.push(`<rect data-id="${it.id}" x="${r1(it.x - it.w / 2)}" y="${r1(it.y - t / 2)}" width="${it.w}" height="${t}" transform="${rot(it.x, it.y, it.rot)}"/>`);
        } else if (it.type === "stairs" || it.type === "block") hit.push(`<rect data-id="${it.id}" x="${it.x}" y="${it.y}" width="${it.w}" height="${it.h}"/>`);
        else if (it.type === "line") hit.push(`<line data-id="${it.id}" x1="${it.x1}" y1="${it.y1}" x2="${it.x2}" y2="${it.y2}" stroke="transparent" stroke-width="24"/>`);
      }
      out.push(`<g fill="transparent" style="pointer-events:all">${hit.join("")}</g>`);
      for (const it of items.filter((i) => i.type === "text")) out.push(`<text data-id="${it.id}" x="${it.x}" y="${it.y}" text-anchor="${it.anchor || "start"}" font-size="${it.size || 22}" font-weight="500" letter-spacing="1.5" fill="transparent" style="pointer-events:all">${esc(it.text)}</text>`);
    }
    return { body: out.join(""), bbox: b };
  }
  function exportSVG(fl) {
    const p = planMarkup(fl, { editor: false });
    const b0 = baseVB(fl), m = 10;
    let x0 = b0.x, y0 = b0.y, x1 = b0.x + b0.w, y1 = b0.y + b0.h;
    for (const it of fl.items.filter((i) => i.type === "entity" && ents(i).length)) {
      const B = boxOf(it, fl);
      x0 = Math.min(x0, B.x);
      y0 = Math.min(y0, B.y);
      x1 = Math.max(x1, B.x + B.w);
      y1 = Math.max(y1, B.y + B.h);
    }
    const vb = [Math.floor(x0 - m), Math.floor(y0 - m), Math.ceil(x1 - x0 + 2 * m), Math.ceil(y1 - y0 + 2 * m)];
    return { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.join(" ")}">${p.body}</svg>`, vb };
  }
  var svg = $("svg");
  function friendly(e) {
    const s = hass.states[e];
    return s ? s.attributes.friendly_name || e : e;
  }
  function stateText(e) {
    const s = hass.states[e];
    if (!s) return null;
    const u = s.attributes.unit_of_measurement;
    return s.state + (u ? " " + u : "");
  }
  function render() {
    renderPlan();
    renderSide();
  }
  function renderPlan() {
    renderTabs();
    const fl = floor(), p = planMarkup(fl, { editor: true });
    svg.setAttribute("viewBox", `${view.x} ${view.y} ${view.w} ${view.h}`);
    const parts = [p.body];
    if ($("optDevices").checked) {
      for (const it of fl.items.filter((i) => hasCone(i) && i.cone && i.cone.show !== "off")) {
        const C = ctr(it);
        parts.push(`<path d="${wedge(C.x, C.y, it.cone)}" fill="rgba(100,181,246,.13)" stroke="rgba(100,181,246,.55)" stroke-width="${1.5 * px()}" stroke-dasharray="${6 * px()} ${4 * px()}" pointer-events="none"/>`);
      }
      for (const it of fl.items.filter((i) => i.type === "entity")) {
        const B = boxOf(it, fl), F = fontOf(it, fl), out = [];
        out.push(`<rect x="${r1(B.x)}" y="${r1(B.y)}" width="${r1(B.w)}" height="${r1(B.h)}" fill="rgba(0,0,0,.001)" stroke="rgba(255,255,255,.18)" stroke-width="${1 * px()}" stroke-dasharray="${3 * px()} ${3 * px()}"/>`);
        const drawVals = (list, x0, yc) => {
          const st = isStack(it), n = list.length;
          let x = x0;
          list.forEach((e, k) => {
            const en = eid(e), so = hass.states[en], col = typeof e === "object" && e.color || so && VCOL[so.attributes.device_class] || "#e3e8ee";
            const y = st ? yc - n * F * 1.15 / 2 + F * 1.15 * (k + 0.5) : yc, xx = st ? x0 : x, ic = typeof e === "object" && e.icon;
            if (ic) out.push(iconSvg(ic, xx + F * 0.5, y, F, col));
            const t = so ? stateText(en) : "\u2026";
            out.push(`<text x="${r1(xx + (ic ? F * 1.1 : 0))}" y="${r1(y + F * 0.36)}" style="font:600 ${r1(F)}px Roboto,Arial,sans-serif;fill:${col};pointer-events:none">${esc(t)}</text>`);
            if (!st) x += (ic ? F * 1.1 : 0) + textW(valText(en), F) + F * 0.4;
          });
        };
        if (it.mode === "value") drawVals(entries(it), B.x, B.y + B.h / 2);
        else {
          const S = symOf(it, fl), o = isObj(it) ? OBJ[it.obj] || OBJ.other : null, so = hass.states[it.entity];
          const on = so && ["on", "open", "opening", "heat", "playing", "home", "unlocked", "detected"].includes(so.state), un = !so || so.state === "unavailable";
          const ic = it.icon || (o ? o[1] : so && so.attributes.icon) || { light: "mdi:lightbulb", switch: "mdi:toggle-switch", binary_sensor: "mdi:checkbox-blank-circle-outline", sensor: "mdi:gauge", cover: "mdi:window-shutter" }[(it.entity || "").split(".")[0]] || "mdi:help-circle-outline";
          out.push(iconSvg(ic, B.x + S / 2, B.y + B.h / 2, S, it.entity ? on ? "#ffc107" : un ? "#7a828c" : "#5b9bd5" : "#93a0ad"));
          const n = (it.group || []).length;
          if (n) out.push(`<text x="${r1(B.x + S)}" y="${r1(B.y + S * 0.3)}" text-anchor="middle" style="font:700 ${r1(S * 0.42)}px sans-serif;fill:#3ecf9a;pointer-events:none">${n + 1}</text>`);
          if ((it.values || []).length) drawVals(it.values, B.x + S * 1.15, B.y + B.h / 2);
        }
        parts.push(`<g data-id="${it.id}" class="hit">${out.join("")}</g>`);
      }
      for (const c of fl.items.filter((i) => i.cover && isCut(i))) parts.push(`<rect x="${c.x - c.w / 2}" y="${c.y - (c.t || 30) / 2 - 7 * px()}" width="${c.w}" height="${5 * px()}" fill="#78909c" transform="${rot(c.x, c.y, c.rot)}" pointer-events="none"/>`);
      for (const c of fl.items.filter((i) => i.entity && (i.type === "window" || i.type === "door" || i.type === "opening"))) {
        parts.push(`<circle cx="${c.x}" cy="${c.y}" r="${4 * px()}" fill="#ffc107" stroke="#000" stroke-width="${1 * px()}" pointer-events="none"/>`);
      }
    }
    const s = selId && item(selId);
    if (s) {
      if (s.type === "wall" || s.type === "line") {
        parts.push(`<line class="h-sel" x1="${s.x1}" y1="${s.y1}" x2="${s.x2}" y2="${s.y2}"/>`);
        parts.push(handle("p1", s.x1, s.y1) + handle("p2", s.x2, s.y2));
        if (gesture && gesture.kind === "handle") {
          const L = Math.round(Math.hypot(s.x2 - s.x1, s.y2 - s.y1)), q = gesture.h === "p1" ? [s.x1, s.y1] : [s.x2, s.y2];
          parts.push(`<text class="h-len" x="${q[0] + 12 * px()}" y="${q[1] - 10 * px()}" style="font-size:${13 * px()}px;stroke-width:${3 * px()}px">${L} cm</text>`);
        }
      } else if ("w" in s && "h" in s) {
        parts.push(`<rect class="h-sel" x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}"/>` + handle("rs", s.x + s.w, s.y + s.h));
      } else if (s.type === "door" || s.type === "window" || s.type === "opening") {
        parts.push(`<rect class="h-sel" x="${s.x - s.w / 2}" y="${s.y - (s.t || 30) / 2}" width="${s.w}" height="${s.t || 30}" transform="${rot(s.x, s.y, s.rot)}"/>`);
      } else {
        const C = s.type === "entity" ? ctr(s) : s;
        if (s.type === "entity") {
          const B = boxOf(s), m = 4 * px();
          parts.push(`<rect class="h-sel" x="${r1(B.x - m)}" y="${r1(B.y - m)}" width="${r1(B.w + 2 * m)}" height="${r1(B.h + 2 * m)}" rx="${3 * px()}"/>`);
        } else parts.push(`<circle class="h-sel" cx="${C.x}" cy="${C.y}" r="10"/>`);
        if (hasCone(s) && s.cone) {
          const d = (s.cone.dir || 0) * Math.PI / 180, r = s.cone.range || 250;
          parts.push(`<line x1="${C.x}" y1="${C.y}" x2="${r1(C.x + r * Math.cos(d))}" y2="${r1(C.y + r * Math.sin(d))}" stroke="#64b5f6" stroke-width="${1.5 * px()}" stroke-dasharray="${4 * px()} ${4 * px()}" pointer-events="none"/>` + handle("cone", r1(C.x + r * Math.cos(d)), r1(C.y + r * Math.sin(d))));
        }
      }
    }
    if (gesture && gesture.kind === "move" && gesture.moved) {
      const a = item(gesture.id);
      if (a && a.type === "entity" && contactOf(a)) {
        const C = gesture.raw || ctr(a), c = cutAt(C.x, C.y);
        if (c) parts.push(`<rect x="${c.x - c.w / 2 - 6}" y="${c.y - (c.t || 30) / 2 - 6}" width="${c.w + 12}" height="${(c.t || 30) + 12}" rx="6" fill="rgba(62,207,154,.25)" stroke="#3ecf9a" stroke-width="${2 * px()}" transform="${rot(c.x, c.y, c.rot)}" pointer-events="none"/><text class="h-len" x="${c.x}" y="${c.y - (c.t || 30) / 2 - 14 * px()}" text-anchor="middle" style="font-size:${13 * px()}px;stroke-width:${3 * px()}px;fill:#3ecf9a">${isCover(contactOf(a)) ? "Rollladen an " + cutName(c) : cutName(c) + " verbinden"}</text>`);
      }
      if (a && a.type === "entity" && !(contactOf(a) && cutAt((gesture.raw || ctr(a)).x, (gesture.raw || ctr(a)).y))) {
        const t = mergeTarget(a);
        if (t) {
          const T = t.mode === "value" ? { x: t.x, y: t.y } : ctr(t);
          parts.push(`<circle cx="${T.x}" cy="${T.y}" r="${26}" fill="rgba(62,207,154,.18)" stroke="#3ecf9a" stroke-width="${2 * px()}" stroke-dasharray="${5 * px()} ${4 * px()}" pointer-events="none"/>`);
        }
      }
    }
    if (gesture && gesture.preview) parts.push(gesture.preview);
    svg.innerHTML = parts.join("");
    updUndo();
  }
  var px = () => view.w / (svg.clientWidth || 800);
  function handle(h, x, y) {
    const k = px();
    return `<circle class="h-pt" data-h="${h}" cx="${x}" cy="${y}" r="${16 * k}"/><circle class="h-ring" cx="${x}" cy="${y}" r="${7 * k}" stroke-width="${2 * k}"/><circle class="h-dot" cx="${x}" cy="${y}" r="${1.8 * k}"/>`;
  }
  function renderTabs() {
    const t = $("tabs");
    t.textContent = "";
    model.floors.forEach((f) => {
      const b = document.createElement("button");
      b.className = "btn";
      b.textContent = f.name;
      b.setAttribute("aria-pressed", f.id === floorId);
      b.onclick = () => {
        floorId = f.id;
        selId = null;
        fit();
        render();
      };
      t.appendChild(b);
    });
  }
  function fit() {
    const b = bbox(floor().items), m = 60;
    const W = b.w + 2 * m, H = b.h + 2 * m;
    const r = svg.getBoundingClientRect(), ar = (r.width || 800) / (r.height || 600);
    let w = W, h = H;
    if (W / H < ar) w = H * ar;
    else h = W / ar;
    view = { x: b.x - m - (w - W) / 2, y: b.y - m - (h - H) / 2, w, h };
  }
  function zoom(f, cx, cy) {
    cx = cx ?? view.x + view.w / 2;
    cy = cy ?? view.y + view.h / 2;
    const nw = Math.min(5e3, Math.max(120, view.w * f)), k = nw / view.w;
    view = { x: cx - (cx - view.x) * k, y: cy - (cy - view.y) * k, w: nw, h: view.h * k };
    render();
  }
  function toPt(ev) {
    const pt = svg.createSVGPoint();
    pt.x = ev.clientX;
    pt.y = ev.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM().inverse());
    return { x: p.x, y: p.y };
  }
  var TYPE_NAMES = { wall: "Wand", door: "T\xFCr", window: "Fenster", opening: "Durchbruch", text: "Text", stairs: "Treppe", area: "Fl\xE4che", block: "Block", line: "Linie", entity: "Ger\xE4t" };
  function field(label, inp) {
    const d = document.createElement("div");
    d.className = "field";
    const l = document.createElement("label");
    l.textContent = label;
    d.append(l, inp);
    return d;
  }
  function numIn(obj, key, step = 1) {
    const i = document.createElement("input");
    i.type = "number";
    i.step = step;
    i.value = obj[key] ?? "";
    i.onchange = () => {
      commit();
      obj[key] = parseFloat(i.value) || 0;
      changed();
    };
    return i;
  }
  function txtIn(obj, key, list) {
    const i = document.createElement("input");
    i.value = obj[key] ?? "";
    if (list) i.setAttribute("list", list);
    i.onchange = () => {
      commit();
      obj[key] = i.value;
      changed();
    };
    return i;
  }
  function entIn(obj, key, placeholder, onPick) {
    const wrap = document.createElement("div");
    wrap.className = "picker";
    const i = document.createElement("input");
    i.value = obj && obj[key] || "";
    i.placeholder = placeholder || "z. B. light.";
    for (const [a, v] of [["autocomplete", "off"], ["autocapitalize", "none"], ["autocorrect", "off"], ["spellcheck", "false"], ["inputmode", "text"]]) i.setAttribute(a, v);
    const list = document.createElement("div");
    list.className = "pick-list";
    list.hidden = true;
    let hits = [], cur = -1;
    const pick = (v) => {
      list.hidden = true;
      i.value = v;
      if (onPick) onPick(v);
      else {
        commit();
        obj[key] = v;
        changed();
      }
    };
    const show = () => {
      const q = i.value.trim().toLowerCase(), terms = q.split(/\s+/).filter(Boolean);
      const all = Object.keys(hass.states);
      hits = all.filter((e) => {
        const n = (hass.states[e].attributes.friendly_name || "").toLowerCase();
        return terms.every((t) => e.includes(t) || n.includes(t));
      }).sort((a, b) => b.startsWith(q) - a.startsWith(q) || a.localeCompare(b)).slice(0, 60);
      cur = -1;
      list.textContent = "";
      if (!all.length) {
        list.innerHTML = '<div class="none">Nicht mit HA verbunden \u2013 Entit\xE4t einfach eintippen.</div>';
      } else if (!hits.length) {
        list.innerHTML = '<div class="none">Keine passende Entit\xE4t</div>';
      }
      hits.forEach((e, k) => {
        const b = document.createElement("button");
        b.type = "button";
        b.innerHTML = `<b>${esc(e)}</b><small>${esc(hass.states[e].attributes.friendly_name || "")} \xB7 ${esc(stateText(e) || "")}</small>`;
        b.onmousedown = (ev) => ev.preventDefault();
        b.onclick = () => pick(e);
        list.appendChild(b);
      });
      list.hidden = false;
    };
    i.addEventListener("input", show);
    i.addEventListener("focus", () => {
      show();
      setTimeout(() => wrap.scrollIntoView({ block: "start", behavior: "smooth" }), 250);
    });
    const close = () => {
      if (list.hidden) return;
      list.hidden = true;
      const v = i.value.trim();
      if (!onPick && obj && v !== (obj[key] || "")) {
        commit();
        obj[key] = v;
        changed();
      }
    };
    const outside = (ev) => {
      if (!wrap.isConnected) {
        document.removeEventListener("pointerdown", outside, true);
        return;
      }
      if (!wrap.contains(ev.target)) close();
    };
    document.addEventListener("pointerdown", outside, true);
    i.addEventListener("keydown", (ev) => {
      if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
        ev.preventDefault();
        cur = Math.max(0, Math.min(hits.length - 1, cur + (ev.key === "ArrowDown" ? 1 : -1)));
        [...list.children].forEach((c, k) => c.classList.toggle("on", k === cur));
        if (list.children[cur]) list.children[cur].scrollIntoView({ block: "nearest" });
      } else if (ev.key === "Enter") {
        ev.preventDefault();
        pick(cur >= 0 ? hits[cur] : hits.length === 1 ? hits[0] : i.value.trim());
      } else if (ev.key === "Escape") {
        close();
      }
    });
    wrap.append(i, list);
    return wrap;
  }
  function selIn(obj, key, opts) {
    const s = document.createElement("select");
    for (const [v, t] of opts) {
      const o = document.createElement("option");
      o.value = v;
      o.textContent = t;
      s.appendChild(o);
    }
    s.value = obj[key] ?? opts[0][0];
    s.onchange = () => {
      commit();
      obj[key] = s.value;
      changed();
    };
    return s;
  }
  function chkIn(obj, key) {
    const i = document.createElement("input");
    i.type = "checkbox";
    i.checked = !!obj[key];
    i.onchange = () => {
      commit();
      obj[key] = i.checked;
      changed();
    };
    return i;
  }
  function btn(t, fn, cls) {
    const b = document.createElement("button");
    b.className = "btn " + (cls || "");
    b.textContent = t;
    b.onclick = fn;
    return b;
  }
  function renderSide() {
    const side = $("side");
    side.textContent = "";
    const s = selId && item(selId);
    const h = document.createElement("h2");
    if (!s) {
      h.textContent = "Stockwerk";
      side.appendChild(h);
      const fl = floor();
      side.append(field("Name", txtIn(fl, "name")), field("Ansicht (path)", txtIn(fl, "view")));
      const pct = (k, def) => {
        const i = document.createElement("input");
        i.type = "number";
        i.step = 0.1;
        i.min = 1;
        i.max = 12;
        i.value = fl[k] || def;
        i.onchange = () => {
          const v = parseFloat(i.value);
          if (!(v > 0)) return;
          commit();
          fl[k] = v;
          unclashAll(fl);
          changed();
        };
        return i;
      };
      side.append(field("Symbole (% Breite)", pct("symPct", 4.4)), field("Schrift (% Breite)", pct("fontPct", 3.3)));
      side.append(field("Fenster-Warnung", entIn(fl, "limitEntity", "sensor. mit Minuten (optional)")));
      const pz = document.createElement("p");
      pz.className = "hint";
      pz.textContent = "Symbole und Schrift wachsen mit dem Grundriss \u2013 auf dem Handy sieht es genauso aus wie hier. Nichts kann sich \xFCberlappen: belegte Pl\xE4tze werden automatisch freiger\xE4umt.";
      side.appendChild(pz);
      const p = document.createElement("p");
      p.className = "hint";
      p.innerHTML = "Werkzeug oben w\xE4hlen und auf den Plan tippen oder ziehen. Mit <b>Auswahl</b> verschiebst du Dinge, an den gelben Punkten \xE4nderst du L\xE4nge und Gr\xF6\xDFe. Leere Fl\xE4che ziehen = Plan verschieben, Mausrad / zwei Finger = Zoom. <b>Entf</b> l\xF6scht, <b>Strg+D</b> dupliziert.";
      side.appendChild(p);
      const h2 = document.createElement("h2");
      h2.textContent = "Ger\xE4te auf diesem Stockwerk";
      side.appendChild(h2);
      const list = document.createElement("div");
      list.className = "list";
      fl.items.filter((i) => i.type === "entity").forEach((it) => {
        const b = document.createElement("button");
        b.innerHTML = `<span>${esc(ents(it).map(friendly).join(" + "))}</span><small>${it.mode === "icon" ? "Symbol" : "Werte"}</small>`;
        b.onclick = () => {
          selId = it.id;
          render();
        };
        list.appendChild(b);
      });
      side.appendChild(list);
      if (model.floors.length > 1) side.appendChild(btn("Stockwerk l\xF6schen", () => {
        const ok = side.querySelector(".confirm");
        if (!ok) {
          const c = btn("Wirklich l\xF6schen? Ja", () => {
            commit();
            model.floors = model.floors.filter((f) => f.id !== floorId);
            fixFloor();
            changed();
          }, "danger confirm");
          side.appendChild(c);
        }
      }, "danger"));
      return;
    }
    h.textContent = TYPE_NAMES[s.type] || s.type;
    side.appendChild(h);
    if (s.type === "wall") {
      side.append(field("Dicke", numIn(s, "t")), field("Enden", selIn(s, "cap", [["square", "verl\xE4ngert (Ecken)"], ["butt", "b\xFCndig"]])));
      const len = document.createElement("input");
      len.type = "number";
      len.value = r1(Math.hypot(s.x2 - s.x1, s.y2 - s.y1));
      len.onchange = () => {
        commit();
        const L = Math.hypot(s.x2 - s.x1, s.y2 - s.y1) || 1, n = parseFloat(len.value) || L;
        s.x2 = r1(s.x1 + (s.x2 - s.x1) / L * n);
        s.y2 = r1(s.y1 + (s.y2 - s.y1) / L * n);
        changed();
      };
      side.append(field("L\xE4nge", len));
      side.append(field("Start X", numIn(s, "x1")), field("Start Y", numIn(s, "y1")), field("Ende X", numIn(s, "x2")), field("Ende Y", numIn(s, "y2")));
    } else if (s.type === "door" || s.type === "window" || s.type === "opening") {
      side.append(field("Breite", numIn(s, "w")), field("Wanddicke", numIn(s, "t")), field("Drehung", selIn(s, "rot", [["0", "0\xB0"], ["90", "90\xB0"], ["180", "180\xB0"], ["270", "270\xB0"]])));
      if (s.type === "door") side.append(field("Anschlag", selIn(s, "swing", [["l", "links"], ["r", "rechts"]])), field("\xD6ffnet", selIn(s, "side", [["i", "nach innen"], ["o", "nach au\xDFen"]])));
      side.append(field("Kontakt", entIn(s, "entity", "binary_sensor. (gelb wenn offen)")));
      if (s.type !== "opening") {
        side.append(field("Rollladen", entIn(s, "cover", "cover. (optional)")));
        if (s.cover) side.append(btn("Rollladen l\xF6sen", () => {
          commit();
          floor().items.push({ id: newId(), type: "entity", x: r1(s.x - 30), y: r1(s.y + 30), entity: s.cover, mode: "icon", icon: "", tap: "more-info", size: 20, hide: true });
          delete s.cover;
          changed();
        }));
      }
      if (s.entity) side.append(btn("Kontakt l\xF6sen (als Symbol daneben)", () => {
        commit();
        floor().items.push({ id: newId(), type: "entity", x: r1(s.x + 30), y: r1(s.y + 30), entity: s.entity, mode: "icon", icon: "", tap: "more-info", size: 20, hide: true });
        delete s.entity;
        changed();
      }));
      else {
        const p = document.createElement("p");
        p.className = "hint";
        p.textContent = "Tipp: Kontakt (binary_sensor) oder Rollladen (cover) einfach auf " + (s.type === "door" ? "die T\xFCr" : "das Fenster") + " ziehen, dann ist er verbunden.";
        side.appendChild(p);
      }
      side.append(field("X", numIn(s, "x")), field("Y", numIn(s, "y")));
    } else if (s.type === "text") {
      side.append(field("Text", txtIn(s, "text")), field("Gr\xF6\xDFe", numIn(s, "size")), field("Blass", chkIn(s, "muted")), field("X", numIn(s, "x")), field("Y", numIn(s, "y")));
    } else if (s.type === "stairs") {
      side.append(field("Stufen", numIn(s, "steps")), field("Richtung", selIn(s, "dir", [["v", "senkrecht"], ["h", "waagerecht"]])), field("Breite", numIn(s, "w")), field("H\xF6he", numIn(s, "h")));
    } else if (s.type === "area") {
      side.append(field("Stil", selIn(s, "style", [["fill", "gef\xFCllt"], ["dashed", "gestrichelt"]])), field("Breite", numIn(s, "w")), field("H\xF6he", numIn(s, "h")));
    } else if (s.type === "block") {
      side.append(field("Breite", numIn(s, "w")), field("H\xF6he", numIn(s, "h")));
    } else if (s.type === "line") {
      side.append(field("Gestrichelt", chkIn(s, "dashed")), field("Dicke", numIn(s, "t")));
    } else if (s.type === "entity" && s.mode === "value") {
      h.textContent = "Werte-Block";
      s.entities = entries(s);
      delete s.entity;
      s.entities.forEach((e, i) => {
        const en = eid(e), ic = typeof e === "string" ? void 0 : e.icon;
        const box = document.createElement("div");
        box.className = "ventry";
        const r = document.createElement("div");
        r.className = "row";
        r.style.alignItems = "center";
        const t = document.createElement("span");
        t.style.flex = "1";
        t.style.minWidth = "0";
        t.style.overflowWrap = "anywhere";
        t.textContent = friendly(en) + (stateText(en) ? " \xB7 " + stateText(en) : "");
        r.append(t, btn("\u2715", () => {
          commit();
          s.entities.splice(i, 1);
          if (!s.entities.length) del();
          else changed();
        }));
        const si = document.createElement("input");
        si.setAttribute("list", "iconList");
        si.placeholder = "Symbol: keins (z. B. thermometer)";
        for (const [a, v] of [["autocomplete", "off"], ["autocapitalize", "none"], ["spellcheck", "false"]]) si.setAttribute(a, v);
        si.value = ic === "" ? "keins" : ic || "";
        si.onchange = () => {
          let v = si.value.trim().toLowerCase();
          commit();
          if (!v) s.entities[i] = en;
          else if (v === "keins" || v === "-" || v === "kein" || v === "none") s.entities[i] = { entity: en, icon: "" };
          else {
            if (!v.includes(":")) v = "mdi:" + v;
            s.entities[i] = { entity: en, icon: v };
          }
          changed();
        };
        const ir = document.createElement("div");
        ir.className = "row";
        ir.style.alignItems = "center";
        ir.style.gap = "6px";
        const lab = document.createElement("small");
        lab.textContent = "Symbol";
        lab.style.opacity = ".7";
        si.style.flex = "1";
        si.style.minWidth = "0";
        ir.append(lab, si, btn("keins", () => {
          commit();
          s.entities[i] = { entity: en, icon: "" };
          changed();
        }));
        box.append(r, ir);
        side.appendChild(box);
      });
      const add = entIn(null, null, "sensor. hinzuf\xFCgen \u2026", (v) => {
        if (!v) return;
        commit();
        s.entities = entries(s).concat(v);
        delete s.entity;
        changed();
      });
      side.append(field("Neu", add), field("Schrift (11 = normal)", numIn(s, "size")));
      side.append(field("L\xFCften-Hinweis", entIn(s, "vent", "binary_sensor.luften_\u2026")));
      {
        const pv = document.createElement("p");
        pv.className = "hint";
        pv.textContent = "Ist der L\xFCften-Sensor an, leuchtet der ganze Raum um diesen Block blau.";
        side.appendChild(pv);
      }
      if (ents(s).length > 1) side.append(field("Untereinander", selIn(s, "stack", [["auto", "ja"], ["off", "nebeneinander"]])));
      side.append(field("Antippen", selIn(s, "tap", [["more-info", "Details"], ["toggle", "schalten"], ["none", "nichts"]])), field("Halten", selIn(s, "hold", [["more-info", "Details"], ["toggle", "schalten"], ["none", "nichts"]])), field("Doppeltippen", selIn(s, "dbl", [["none", "nichts"], ["toggle", "schalten"], ["more-info", "Details"]])));
      if (ents(s).length === 1) {
        const c = document.createElement("input");
        c.type = "color";
        c.value = s.color || "#ffd54f";
        c.onchange = () => {
          commit();
          s.color = c.value;
          changed();
        };
        side.append(field("Farbe", c), btn("Farbe automatisch", () => {
          commit();
          delete s.color;
          changed();
        }));
      }
      if (ents(s).length > 1) side.append(btn("Block auftrennen", () => {
        commit();
        s.entities = entries(s);
        const rest = s.entities.splice(1);
        rest.forEach((en, i) => floor().items.push({ id: newId(), type: "entity", mode: "value", entities: [en], x: s.x, y: s.y + 36 * (i + 1), size: 10, hide: true }));
        changed();
      }));
      const p = document.createElement("p");
      p.className = "hint";
      p.textContent = "Tipp: Einen Werte-Block oder ein Symbol auf einen Werte-Block ziehen, dann werden sie zu einem Block.";
      side.appendChild(p);
      side.append(field("Anzeige", selIn(s, "mode", [["value", "Werte-Block"], ["icon", "Symbol"]])));
    } else if (s.type === "entity" && (isObj(s) || s.mode === "icon" && showPalette)) {
      const o = OBJ[s.obj] || OBJ.other;
      h.textContent = "Objekt";
      if (showPalette || !s.obj) {
        const q = document.createElement("input");
        q.className = "psearch";
        q.placeholder = "Objekt suchen \u2026 (z. B. Lampe, K\xFChl, Bewegung)";
        const box = document.createElement("div");
        const build = () => {
          box.textContent = "";
          const t = q.value.trim().toLowerCase();
          for (const [c, list] of CATALOG) {
            const hits = list.filter(([k, n]) => !t || n.toLowerCase().includes(t) || k.includes(t) || c.toLowerCase().includes(t));
            if (!hits.length) continue;
            const hc = document.createElement("div");
            hc.className = "pcat";
            hc.textContent = c;
            box.appendChild(hc);
            const grid = document.createElement("div");
            grid.className = "palette";
            for (const [k] of hits) {
              const v = OBJ[k], b = document.createElement("button");
              b.type = "button";
              b.className = k === s.obj ? "on" : "";
              b.innerHTML = `${iconSlot(v[1], 22)}<small>${esc(v[0])}</small>`;
              b.onclick = () => {
                commit();
                s.obj = k;
                s.values = s.values || [];
                if (!s.tapSet) {
                  s.tap = POPUP.has(k) ? "popup" : k === "mailbox" ? "confirm" : v[3] ? "toggle" : "more-info";
                  s.hold = v[3] ? "more-info" : "none";
                }
                if (CONE.has(k) && !s.cone) s.cone = { dir: s.stick ? Math.round(Math.atan2(s.stick[1], s.stick[0]) * 180 / Math.PI) : 90, angle: k === "camera" ? 70 : 110, range: 260 };
                if (!CONE.has(k)) delete s.cone;
                place(s, ctr(s), null, INWALL.has(k));
                showPalette = false;
                changed();
                setTimeout(() => {
                  const i = $("side").querySelector(".picker input");
                  if (i) i.focus();
                }, 0);
              };
              grid.appendChild(b);
            }
            box.appendChild(grid);
          }
        };
        q.oninput = build;
        build();
        side.append(q, box);
      } else {
        const r = document.createElement("div");
        r.className = "row";
        r.style.alignItems = "center";
        const t = document.createElement("span");
        t.style.cssText = "flex:1;font-size:16px;display:flex;align-items:center;gap:8px";
        t.innerHTML = iconSlot(s.icon || o[1], 22) + esc(o[0]);
        r.append(t, btn("\xE4ndern", () => {
          showPalette = true;
          renderSide();
        }));
        side.appendChild(r);
      }
      side.append(field(o[3] ? "Schaltet" : "Zustand", entIn(s, "entity", o[3] ? "light. / switch." : "optional, z. B. switch. / binary_sensor.")));
      if (hass.states[s.entity]) {
        const p2 = document.createElement("p");
        p2.className = "hint";
        p2.textContent = friendly(s.entity) + " \xB7 " + stateText(s.entity);
        side.appendChild(p2);
      }
      if (o[3]) {
        (s.group || []).forEach((e, i) => {
          const r = document.createElement("div");
          r.className = "row";
          r.style.alignItems = "center";
          const t = document.createElement("span");
          t.style.cssText = "flex:1;min-width:0;overflow-wrap:anywhere";
          t.textContent = "+ " + friendly(e) + (stateText(e) ? " \xB7 " + stateText(e) : "");
          r.append(t, btn("\u2715", () => {
            commit();
            s.group.splice(i, 1);
            changed();
          }));
          side.appendChild(r);
        });
        side.append(field("+ zusammen", entIn(null, null, "weitere light. / switch.", (v) => {
          if (!v || v === s.entity) return;
          commit();
          s.group = (s.group || []).filter((x) => x !== v).concat(v);
          if (!s.entity) {
            s.entity = s.group.shift();
          }
          changed();
        })));
        const p2 = document.createElement("p");
        p2.className = "hint";
        p2.textContent = (s.group || []).length ? `Schaltet ${s.group.length + 1} Ger\xE4te gemeinsam (an, wenn eins an ist).` : "Tipp: Mehrere Lampen-Objekte aufeinanderziehen, dann werden sie zusammen geschaltet.";
        side.appendChild(p2);
      }
      if (hasCone(s)) {
        if (!s.cone) s.cone = { dir: 90, angle: 110, range: 260 };
        const hc = document.createElement("h2");
        hc.textContent = "Erfassungsbereich";
        side.appendChild(hc);
        side.append(
          field("Richtung (\xB0)", numIn(s.cone, "dir", 5)),
          field("Winkel (\xB0)", numIn(s.cone, "angle", 5)),
          field("Reichweite", numIn(s.cone, "range", 10)),
          field("Anzeigen", selIn(s.cone, "show", [["on", "immer"], ["active", "nur bei Bewegung"], ["off", "nie"]]))
        );
        const p2 = document.createElement("p");
        p2.className = "hint";
        p2.textContent = "Am blauen Punkt ziehen = Richtung und Reichweite. Bei Bewegung leuchtet der Bereich im Dashboard gelb.";
        side.appendChild(p2);
      }
      const h3 = document.createElement("h2");
      h3.textContent = "Werte am Objekt";
      side.appendChild(h3);
      (s.values || []).forEach((e, i) => {
        const en = eid(e);
        const r = document.createElement("div");
        r.className = "row";
        r.style.alignItems = "center";
        const t = document.createElement("span");
        t.style.flex = "1";
        t.style.minWidth = "0";
        t.style.overflowWrap = "anywhere";
        t.textContent = friendly(en) + (stateText(en) ? " \xB7 " + stateText(en) : "");
        r.append(t, btn("\u2715", () => {
          commit();
          s.values.splice(i, 1);
          changed();
        }));
        side.appendChild(r);
      });
      side.append(field("Wert +", entIn(null, null, "z. B. sensor.\u2026_power", (v) => {
        if (!v) return;
        commit();
        s.values = (s.values || []).concat(v);
        changed();
      })));
      if ((s.values || []).length > 1) side.append(field("Untereinander", selIn(s, "stack", [["auto", "ja"], ["off", "nebeneinander"]])));
      side.append(field("L\xFCften-Hinweis", entIn(s, "vent", "binary_sensor.luften_\u2026 (Raum leuchtet)")));
      const h4 = document.createElement("h2");
      h4.textContent = "Bedienung";
      side.appendChild(h4);
      const act = (k) => {
        const x = selIn(s, k, ACTIONS);
        const f = x.onchange;
        x.onchange = () => {
          s.tapSet = true;
          f();
        };
        if (!s[k]) x.value = k === "tap" ? "more-info" : k === "hold" ? "more-info" : "none";
        return x;
      };
      side.append(field("Antippen", act("tap")), field("Halten", act("hold")), field("Doppeltippen", act("dbl")));
      if ([s.tap, s.hold, s.dbl].includes("confirm")) {
        const t1 = txtIn(s, "ctext"), t2 = txtIn(s, "cbtn");
        t1.placeholder = s.obj === "mailbox" ? "Post seit {v} Uhr" : "{v}";
        t2.placeholder = s.obj === "mailbox" ? "Geleert \u2713" : "Erledigt \u2713";
        side.append(field("Pop-up-Text", t1), field("Button", t2));
        const pc = document.createElement("p");
        pc.className = "hint";
        pc.textContent = "Pop-up zeigt den Stand; der Button schaltet die Entit\xE4t aus (z. B. Post geleert). {v} = Werte am Objekt.";
        side.appendChild(pc);
      }
      const h5 = document.createElement("h2");
      h5.textContent = "Darstellung";
      side.appendChild(h5);
      const ic = txtIn(s, "icon", "iconList");
      ic.placeholder = o[1] || "mdi:\u2026";
      side.append(field("Symbol", ic), field("Gr\xF6\xDFe (20 = normal)", numIn(s, "size")), field("Werte-Schrift (10 = normal)", numIn(s, "vsize")));
      side.append(field("Offen gelb", selIn(s, "hl", [["auto", "automatisch"], ["on", "immer"], ["off", "nie"]])), field("Offline ausblenden", chkIn(s, "hide")));
      const p = document.createElement("p");
      p.className = "hint";
      p.textContent = "Tipp: Einen Werte-Block auf das Objekt ziehen, dann h\xE4ngen seine Werte am Objekt.";
      side.appendChild(p);
    } else if (s.type === "entity") {
      side.append(field("Entit\xE4t", entIn(s, "entity", "z. B. light.")));
      if (!s.obj && s.mode === "icon") side.append(btn("Als Objekt einrichten \u2026", () => {
        showPalette = true;
        renderSide();
      }));
      if (hass.states[s.entity]) {
        const p = document.createElement("p");
        p.className = "hint";
        p.textContent = friendly(s.entity) + " \xB7 " + stateText(s.entity);
        side.appendChild(p);
      }
      const modeSel = selIn(s, "mode", [["icon", "Symbol"], ["value", "Werte-Block"]]);
      modeSel.onchange = () => {
        commit();
        s.mode = modeSel.value;
        if (s.mode === "value") {
          s.entities = [s.entity];
          delete s.entity;
          s.size = 11;
        }
        changed();
      };
      side.append(field("Anzeige", modeSel));
      if (s.mode === "icon") {
        const ic = txtIn(s, "icon", "iconList");
        ic.placeholder = "leer = Standard";
        side.append(field("Icon", ic));
        side.append(field("Antippen", selIn(s, "tap", ACTIONS)), field("Halten", selIn(s, "hold", [["more-info", "Details"], ["toggle", "schalten"], ["none", "nichts"]])), field("Doppeltippen", selIn(s, "dbl", [["none", "nichts"], ["toggle", "schalten"], ["more-info", "Details"]])), field("Gr\xF6\xDFe (20 = normal)", numIn(s, "size")));
        side.append(field("Offen gelb", selIn(s, "hl", [["auto", "automatisch"], ["on", "immer"], ["off", "nie"]])));
      }
      side.append(field("Offline ausblenden", chkIn(s, "hide")));
    }
    const row = document.createElement("div");
    row.className = "row";
    row.append(btn("Duplizieren", duplicate), btn("L\xF6schen", del, "danger"), btn("Fertig", () => {
      selId = null;
      render();
    }));
    side.appendChild(row);
  }
  function del() {
    if (!selId) return;
    commit();
    floor().items = floor().items.filter((i) => i.id !== selId);
    selId = null;
    changed();
  }
  function duplicate() {
    const s = selId && item(selId);
    if (!s) return;
    commit();
    const c = clone(s);
    c.id = newId();
    for (const k of ["x", "x1", "x2"]) if (k in c) c[k] += 20;
    for (const k of ["y", "y1", "y2"]) if (k in c) c[k] += 20;
    floor().items.push(c);
    if (c.type === "entity") unclash(c, floor());
    selId = c.id;
    changed();
  }
  var pointers = /* @__PURE__ */ new Map();
  svg.addEventListener("pointerdown", (ev) => {
    svg.setPointerCapture(ev.pointerId);
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (pointers.size === 2) {
      gesture = { kind: "pinch", start: [...pointers.values()], view: { ...view } };
      return;
    }
    const p = toPt(ev), tgt = ev.target, h = tgt.getAttribute && tgt.getAttribute("data-h");
    const hitEl = tgt.closest && tgt.closest("[data-id]"), hitId = hitEl && hitEl.getAttribute("data-id");
    if (tool === "select") {
      if (h && selId) {
        commit();
        gesture = { kind: "handle", h, id: selId };
        return;
      }
      if (hitId) {
        if (hitId !== selId) showPalette = false;
        selId = hitId;
        commit();
        gesture = { kind: "move", id: hitId, last: p, moved: false };
        render();
        return;
      }
      selId = null;
      gesture = { kind: "pan", sx: ev.clientX, sy: ev.clientY, view: { ...view } };
      render();
      return;
    }
    const sp = snapPt(p);
    if (["wall", "line", "stairs", "area", "block"].includes(tool)) {
      gesture = { kind: "draw", a: sp, b: sp };
      return;
    }
    if (tool === "door" || tool === "window" || tool === "opening") {
      commit();
      const nw = nearestWall(p, 50);
      const it = { id: newId(), type: tool, w: tool === "window" ? 100 : 85, t: 30, rot: 0, x: snapV(p.x), y: snapV(p.y) };
      if (tool === "door") {
        it.swing = "l";
        it.side = "i";
      }
      if (nw) {
        const W = nw.wall;
        it.x = r1(nw.q.x);
        it.y = r1(nw.q.y);
        it.t = (W.t || 12) + 4;
        it.rot = Math.abs(W.x2 - W.x1) >= Math.abs(W.y2 - W.y1) ? 0 : 90;
      }
      floor().items.push(it);
      selId = it.id;
      setTool("select");
      changed();
      return;
    }
    if (tool === "text") {
      commit();
      const it = { id: newId(), type: "text", x: snapV(p.x), y: snapV(p.y), text: "RAUM", size: 22, anchor: "start" };
      floor().items.push(it);
      selId = it.id;
      setTool("select");
      changed();
      setTimeout(() => {
        const i = $("side").querySelector("input");
        if (i) {
          i.focus();
          i.select();
        }
      }, 0);
      return;
    }
    if (tool === "entity") {
      commit();
      const it = { id: newId(), type: "entity", x: snapV(p.x), y: snapV(p.y), entity: "", mode: "icon", obj: "", icon: "", values: [], tap: "more-info", size: 20, hide: true };
      floor().items.push(it);
      unclash(it, floor());
      selId = it.id;
      showPalette = true;
      setTool("select");
      changed();
      return;
    }
  });
  svg.addEventListener("pointermove", (ev) => {
    if (pointers.has(ev.pointerId)) pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (!gesture) return;
    if (gesture.kind === "pinch" && pointers.size === 2) {
      const [a, b] = [...pointers.values()], [a0, b0] = gesture.start;
      const d0 = Math.hypot(a0.x - b0.x, a0.y - b0.y), d1 = Math.hypot(a.x - b.x, a.y - b.y) || 1, k = d0 / d1;
      const r = svg.getBoundingClientRect(), v0 = gesture.view, sc = v0.w / r.width;
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, m0x = (a0.x + b0.x) / 2, m0y = (a0.y + b0.y) / 2;
      const cx = v0.x + (m0x - r.left) * sc, cy = v0.y + (m0y - r.top) * sc;
      const nw = Math.min(5e3, Math.max(120, v0.w * k)), kk = nw / v0.w;
      view = { x: cx - (mx - r.left) * sc * kk, y: cy - (my - r.top) * sc * kk, w: nw, h: v0.h * kk };
      render();
      return;
    }
    const p = toPt(ev);
    if (gesture.kind === "pan") {
      const r = svg.getBoundingClientRect(), sc = gesture.view.w / r.width;
      view = { ...gesture.view, x: gesture.view.x - (ev.clientX - gesture.sx) * sc, y: gesture.view.y - (ev.clientY - gesture.sy) * sc };
      render();
      return;
    }
    if (gesture.kind === "move") {
      const it = item(gesture.id);
      if (!it) return;
      if (it.type === "entity") {
        if (!gesture.raw) gesture.raw = ctr(it);
        const dx2 = p.x - gesture.last.x, dy2 = p.y - gesture.last.y;
        if (Math.hypot(dx2, dy2) < 0.5) return;
        gesture.last = p;
        gesture.moved = true;
        gesture.raw = { x: gesture.raw.x + dx2, y: gesture.raw.y + dy2 };
        const raw = { x: snapV(gesture.raw.x), y: snapV(gesture.raw.y) };
        const free = !$("optStick").checked || ev.shiftKey || contactOf(it) && cutAt(gesture.raw.x, gesture.raw.y);
        if (free || !place(it, raw, null, inWall(it))) {
          it.x = raw.x;
          it.y = raw.y;
          delete it.stick;
        }
        render();
        return;
      }
      let dx = p.x - gesture.last.x, dy = p.y - gesture.last.y;
      if ($("optSnap").checked) {
        dx = Math.round(dx / GRID) * GRID;
        dy = Math.round(dy / GRID) * GRID;
        if (!dx && !dy) return;
      }
      gesture.last = { x: gesture.last.x + dx, y: gesture.last.y + dy };
      gesture.moved = true;
      for (const k of ["x", "x1", "x2"]) if (k in it) it[k] = r1(it[k] + dx);
      for (const k of ["y", "y1", "y2"]) if (k in it) it[k] = r1(it[k] + dy);
      if (it.type === "door" || it.type === "window" || it.type === "opening") {
        const nw = nearestWall(p, 25);
        if (nw) {
          it.x = r1(nw.q.x);
          it.y = r1(nw.q.y);
          it.rot = Math.abs(nw.wall.x2 - nw.wall.x1) >= Math.abs(nw.wall.y2 - nw.wall.y1) ? it.rot === 180 ? 180 : 0 : it.rot === 270 ? 270 : 90;
        }
      }
      render();
      return;
    }
    if (gesture.kind === "handle") {
      const it = item(gesture.id);
      if (!it) return;
      let q = snapPt(p, it.id);
      if (gesture.h === "p1" || gesture.h === "p2") {
        const o = gesture.h === "p1" ? { x: it.x2, y: it.y2 } : { x: it.x1, y: it.y1 };
        if (it.type === "wall" && $("optOrtho").checked && !ev.shiftKey) q = Math.abs(q.x - o.x) >= Math.abs(q.y - o.y) ? { x: q.x, y: o.y } : { x: o.x, y: q.y };
        if (gesture.h === "p1") {
          it.x1 = q.x;
          it.y1 = q.y;
        } else {
          it.x2 = q.x;
          it.y2 = q.y;
        }
      } else if (gesture.h === "rs") {
        it.w = Math.max(5, r1(q.x - it.x));
        it.h = Math.max(5, r1(q.y - it.y));
      } else if (gesture.h === "cone" && it.cone) {
        const C = ctr(it);
        it.cone.dir = Math.round(Math.atan2(p.y - C.y, p.x - C.x) * 180 / Math.PI / 5) * 5;
        it.cone.range = Math.max(40, Math.round(Math.hypot(p.x - C.x, p.y - C.y) / 5) * 5);
      }
      render();
      return;
    }
    if (gesture.kind === "draw") {
      let b = snapPt(p);
      const a = gesture.a;
      if ((tool === "wall" || tool === "line") && $("optOrtho").checked && !ev.shiftKey) b = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y) ? { x: b.x, y: a.y } : { x: a.x, y: b.y };
      gesture.b = b;
      gesture.preview = tool === "wall" || tool === "line" ? `<line class="preview" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" style="stroke-width:${tool === "wall" ? 12 : 3}"/><text class="ent-txt" x="${b.x + 10}" y="${b.y - 10}">${Math.round(Math.hypot(b.x - a.x, b.y - a.y))}</text>` : `<rect class="preview" x="${Math.min(a.x, b.x)}" y="${Math.min(a.y, b.y)}" width="${Math.abs(b.x - a.x)}" height="${Math.abs(b.y - a.y)}"/>`;
      render();
    }
  });
  function endPointer(ev) {
    pointers.delete(ev.pointerId);
    if (!gesture) return;
    const g = gesture;
    gesture = null;
    if (g.kind === "pinch") {
      if (pointers.size === 0) render();
      return;
    }
    if (g.kind === "move" && !g.moved) {
      undoStack.pop();
    }
    let linked = false;
    if (g.kind === "move" && g.moved) {
      const a = item(g.id), C = a && (g.raw || ctr(a)), c = a && a.type === "entity" && contactOf(a) && cutAt(C.x, C.y);
      if (c) {
        const en = contactOf(a);
        if (isCover(en)) c.cover = en;
        else c.entity = en;
        linked = true;
        if (a.mode === "icon" && !isObj(a) && !(a.values || []).length || a.mode === "value" && ents(a).length === 1) floor().items = floor().items.filter((i) => i !== a);
        else {
          if (a.mode === "value") {
            a.entities = entries(a).filter((e) => eid(e) !== en);
          } else if (a.entity === en) a.entity = "";
        }
        selId = c.id;
        setStatus((isCover(en) ? "Rollladen " + en + " an " : en + " mit ") + cutName(c) + " verbunden", "ok");
      }
    }
    if (g.kind === "move" && g.moved && !linked) {
      const a = item(g.id);
      if (a && a.type === "entity" && (ents(a).length || isObj(a))) {
        const b = mergeTarget(a);
        if (b) {
          const tgt = isObj(b) ? b : isObj(a) ? a : b.mode === "value" ? b : a, src = tgt === b ? a : b;
          let msg = "zu einem Block zusammengef\xFCgt";
          if (isObj(tgt)) {
            const sw = OBJ[tgt.obj] && OBJ[tgt.obj][3], srcSw = isObj(src) ? [src.entity].concat(src.group || []) : src.mode === "icon" && SWITCHY.test(src.entity || "") ? [src.entity] : [];
            let grouped = false;
            if (sw && srcSw.filter(Boolean).length) {
              const g2 = tgt.group || [];
              for (const e of srcSw) if (e && e !== tgt.entity && !g2.includes(e)) g2.push(e);
              if (!tgt.entity) tgt.entity = g2.shift();
              tgt.group = g2;
              grouped = true;
              msg = "zusammengefasst \u2013 schalten jetzt gemeinsam";
            }
            const add = (src.mode === "value" ? entries(src) : grouped ? [] : [src.entity]).concat(src.values || []).filter(Boolean), cur = tgt.values || [];
            for (const e of add) if (!cur.some((x) => eid(x) === eid(e)) && eid(e) !== tgt.entity) cur.push(e);
            tgt.values = cur;
            if (!grouped) msg = "Werte zum Objekt hinzugef\xFCgt";
          } else mergeInto(tgt, src);
          floor().items = floor().items.filter((i) => i !== src);
          selId = tgt.id;
          setStatus(msg, "ok");
        }
      }
    }
    if (g.kind === "move" && g.moved && !linked) {
      const a = item(g.id);
      if (a && a.type === "entity" && unclash(a, floor())) setStatus("Platz war belegt \u2013 auf den n\xE4chsten freien Platz ger\xFCckt", "ok");
    }
    if (g.kind === "draw") {
      const a = g.a, b = g.b, w = Math.abs(b.x - a.x), h = Math.abs(b.y - a.y);
      if (Math.max(w, h) >= 10) {
        commit();
        let it;
        if (tool === "wall") it = { type: "wall", x1: a.x, y1: a.y, x2: b.x, y2: b.y, t: 12, cap: "square" };
        else if (tool === "line") it = { type: "line", x1: a.x, y1: a.y, x2: b.x, y2: b.y, dashed: true, t: 2 };
        else {
          it = { type: tool, x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.max(w, 10), h: Math.max(h, 10) };
          if (tool === "stairs") {
            it.dir = it.h >= it.w ? "v" : "h";
            it.steps = Math.max(3, Math.round(Math.max(it.w, it.h) / 26));
          }
          if (tool === "area") it.style = "fill";
        }
        it.id = newId();
        floor().items.push(it);
        if (tool !== "wall") selId = it.id;
      }
    }
    changed();
  }
  svg.addEventListener("pointerup", endPointer);
  svg.addEventListener("pointercancel", endPointer);
  svg.addEventListener("wheel", (ev) => {
    ev.preventDefault();
    const p = toPt(ev);
    zoom(ev.deltaY > 0 ? 1.12 : 1 / 1.12, p.x, p.y);
  }, { passive: false });
  function setTool(t) {
    tool = t;
    document.querySelectorAll(".tool").forEach((b) => b.setAttribute("aria-pressed", b.dataset.tool === t));
    svg.style.cursor = t === "select" ? "default" : "crosshair";
  }
  document.querySelectorAll(".tool").forEach((b) => b.onclick = () => setTool(b.dataset.tool));
  document.addEventListener("keydown", (ev) => {
    if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    const k = ev.key.toLowerCase();
    if ((ev.ctrlKey || ev.metaKey) && k === "z") {
      ev.preventDefault();
      ev.shiftKey ? redo() : undo();
      return;
    }
    if ((ev.ctrlKey || ev.metaKey) && k === "y") {
      ev.preventDefault();
      redo();
      return;
    }
    if ((ev.ctrlKey || ev.metaKey) && k === "d") {
      ev.preventDefault();
      duplicate();
      return;
    }
    if (k === "delete" || k === "backspace") {
      del();
      return;
    }
    if (k === "escape") {
      selId = null;
      setTool("select");
      render();
      return;
    }
    const map = { v: "select", w: "wall", t: "door", f: "window", o: "opening", r: "text", g: "entity" };
    if (map[k]) setTool(map[k]);
    const s = selId && item(selId);
    if (s && ["arrowleft", "arrowright", "arrowup", "arrowdown"].includes(k)) {
      ev.preventDefault();
      commit();
      const d = ev.shiftKey ? 20 : GRID;
      const dx = k === "arrowleft" ? -d : k === "arrowright" ? d : 0, dy = k === "arrowup" ? -d : k === "arrowdown" ? d : 0;
      for (const q of ["x", "x1", "x2"]) if (q in s) s[q] += dx;
      for (const q of ["y", "y1", "y2"]) if (q in s) s[q] += dy;
      changed();
    }
  });
  $("undo").onclick = undo;
  $("redo").onclick = redo;
  $("fabUndo").onclick = undo;
  $("fabRedo").onclick = redo;
  $("fabUndo").addEventListener("pointerdown", (e) => e.stopPropagation());
  $("fabRedo").addEventListener("pointerdown", (e) => e.stopPropagation());
  $("zoomIn").onclick = () => zoom(1 / 1.25);
  $("zoomOut").onclick = () => zoom(1.25);
  $("zoomFit").onclick = () => {
    fit();
    render();
  };
  ["optDevices"].forEach((id) => $(id).onchange = render);
  $("addFloor").onclick = () => {
    commit();
    const id = "f" + Date.now().toString(36);
    model.floors.push({ id, name: "Neu", view: "", items: [{ id: newId(), type: "wall", x1: 0, y1: 0, x2: 600, y2: 0, t: 30, cap: "square" }] });
    floorId = id;
    selId = null;
    fit();
    changed();
  };
  async function connect() {
    setStatus("verbinde \u2026");
    try {
      const conn = await openConnection({ manualToken: sessionToken, onClose: () => {
        hass.conn = null;
        updConn();
      } });
      hass.conn = conn;
      const states = await conn.send({ type: "get_states" });
      hass.states = {};
      states.forEach((s) => hass.states[s.entity_id] = s);
      model.floors.forEach((f) => unclashAll(f));
      const dl = $("entList");
      dl.textContent = "";
      states.sort((a, b) => a.entity_id.localeCompare(b.entity_id)).forEach((s) => {
        const o = document.createElement("option");
        o.value = s.entity_id;
        o.label = s.attributes.friendly_name || "";
        dl.appendChild(o);
      });
      setStatus("verbunden \xB7 " + states.length + " Entit\xE4ten", "ok");
      updConn();
      render();
      await syncNewer();
      render();
      for (const k in OBJ) mdiPath(OBJ[k][1]);
    } catch (e) {
      hass.conn = null;
      updConn();
      setStatus(e.message, "err");
    }
  }
  var LS_BACKUP = "grundriss-editor-dash-backups-v2";
  var MAX_BACKUPS = 5;
  var backups = () => load(LS_BACKUP) || [];
  function updConn() {
    $("btnUndoSave").disabled = !hass.conn || !backups().length;
    $("btnSave").disabled = !hass.conn;
    $("btnLoadHA").disabled = !hass.conn;
    $("btnConnect").textContent = hass.conn ? "Neu laden" : "Mit HA verbinden";
  }
  $("btnConnect").onclick = connect;
  function b64(text) {
    const bytes = new TextEncoder().encode(text);
    let bin = "";
    for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return btoa(bin);
  }
  function cardFor(fl) {
    const { svg: s, vb } = exportSVG(fl);
    const pct = (v, a, w) => r1((v - a) / w * 100) + "%";
    const pos = (x, y, st) => {
      const o = { left: pct(x, vb[0], vb[2]), top: pct(y, vb[1], vb[3]) };
      if (st) o.transform = `translate(${st[0] > 0 ? "0" : st[0] < 0 ? "-100%" : "-50%"},${st[1] > 0 ? "0" : st[1] < 0 ? "-100%" : "-50%"})`;
      return o;
    };
    const opens = fl.items.filter((c) => (c.entity || c.cover) && isCut(c)).map((c) => {
      const t = Math.max(8, (c.t || 30) * 0.45), vert = c.rot == 90 || c.rot == 270;
      if (c.type === "door" && c.entity) {
        const T = c.t || 30;
        return {
          type: "custom:grundriss-open",
          entity: c.entity,
          tap_action: { action: "more-info" },
          kind: "door",
          w: c.w,
          t: T,
          rot: +(c.rot || 0),
          swing: c.swing || "l",
          side: c.side || "i",
          style: { ...pos(c.x, c.y), width: r1((vert ? T : c.w) / vb[2] * 100) + "%", height: r1((vert ? c.w : T) / vb[3] * 100) + "%" }
        };
      }
      const el = {
        type: "custom:grundriss-open",
        tap_action: { action: "more-info" },
        style: { ...pos(c.x, c.y), width: r1((vert ? t : c.w) / vb[2] * 100) + "%", height: r1((vert ? c.w : t) / vb[3] * 100) + "%" }
      };
      if (c.entity) el.entity = c.entity;
      if (c.type === "opening") el.kind = "opening";
      if (c.entity && c.type === "window" && fl.limitEntity) el.limit = fl.limitEntity;
      if (c.cover) {
        el.cover = c.cover;
        el.vert = vert;
        el.tap_action = { action: "more-info", entity: c.cover };
        el.hold_action = { action: "more-info", entity: c.entity || c.cover };
        el.vbw = vb[2];
        el.fu = r1(fontU(fl));
      }
      return el;
    });
    const cones = fl.items.filter((i) => hasCone(i) && i.cone && i.entity && i.cone.show !== "off").map((it) => {
      const C = ctr(it), r = it.cone.range || 250;
      return {
        type: "custom:grundriss-cone",
        entity: it.entity,
        dir: it.cone.dir || 0,
        angle: it.cone.angle || 100,
        show: it.cone.show || "on",
        style: { left: pct(C.x, vb[0], vb[2]), top: pct(C.y, vb[1], vb[3]), width: r1(2 * r / vb[2] * 100) + "%", height: r1(2 * r / vb[3] * 100) + "%", "pointer-events": "none" }
      };
    });
    const rooms = fl.items.filter((i) => i.type === "entity" && i.vent).map((it) => {
      const R = roomPath(fl, it, vb);
      return R && {
        type: "custom:grundriss-room",
        entity: it.vent,
        d: R.d,
        vb,
        label: [R.cx, R.cy, r1(fontU(fl))],
        style: { left: "0%", top: "0%", width: "100%", height: "100%", transform: "none", "pointer-events": "none" }
      };
    }).filter(Boolean);
    const elements = rooms.concat(cones).concat(opens).concat(fl.items.filter((i) => i.type === "entity" && ents(i).length && ents(i)[0]).map((it) => {
      const vbw = vb[2], su = r1(symOf(it, fl)), fu = r1(fontOf(it, fl));
      if (it.mode === "icon") {
        const el2 = { type: "custom:grundriss-icon", vbw, su, fu, tap_action: { action: it.tap || "more-info" }, hold_action: { action: it.hold || "more-info" }, size: it.size || 20, hide: it.hide !== false, style: pos(it.x, it.y, it.stick) };
        if (it.entity) el2.entity = it.entity;
        if (it.dbl && it.dbl !== "none") el2.double_tap_action = { action: it.dbl };
        for (const a of [el2.tap_action, el2.hold_action, el2.double_tap_action]) if (a && a.action === "confirm") {
          if (it.ctext) a.text = it.ctext;
          if (it.cbtn) a.confirm = it.cbtn;
        }
        if (it.group && it.group.length) el2.group = it.group;
        if (it.obj && OBJ[it.obj]) el2.title = (it.group && it.group.length ? it.group.length + 1 + " \xD7 " : "") + OBJ[it.obj][0];
        const ic = it.icon || (it.obj && OBJ[it.obj] ? OBJ[it.obj][1] : "");
        if (ic) el2.icon = ic;
        if (it.values && it.values.length) {
          el2.values = it.values;
          if (it.stack === "off") el2.stack = false;
        }
        if (it.hl === "on") el2.highlight = true;
        if (it.hl === "off") el2.highlight = false;
        return el2;
      }
      const list = entries(it).map((e) => entries(it).length === 1 && it.color ? { ...typeof e === "string" ? { entity: e } : e, color: it.color } : e);
      const el = { type: "custom:grundriss-chip", vbw, fu, entities: list, size: it.size || 11, tap_action: { action: it.tap || "more-info" }, hold_action: { action: it.hold || "more-info" }, style: pos(it.x, it.y, it.stick) };
      if (it.dbl && it.dbl !== "none") el.double_tap_action = { action: it.dbl };
      if (it.stack === "off") el.stack = false;
      return el;
    }));
    const image = "data:image/svg+xml;base64," + b64(s);
    return {
      type: "picture-elements",
      image,
      elements,
      grid_options: { columns: "full" },
      card_mod: { style: "ha-card { background: none; border: none; box-shadow: none; }" },
      grundriss_editor: { floor: fl, saved: (/* @__PURE__ */ new Date()).toISOString() }
    };
  }
  function findCard(viewCfg) {
    for (const [si, sec] of (viewCfg.sections || []).entries())
      for (const [ci, c] of (sec.cards || []).entries())
        if (c.type === "picture-elements" && (c.grundriss_editor || String(c.image || "").includes("grundriss"))) return { si, ci };
    for (const [ci, c] of (viewCfg.cards || []).entries())
      if (c.type === "picture-elements" && (c.grundriss_editor || String(c.image || "").includes("grundriss"))) return { si: -1, ci };
    return null;
  }
  async function saveHA() {
    if (!hass.conn) return;
    setStatus("speichere \u2026");
    try {
      const url = dashUrl();
      const cfg = await hass.conn.send({ type: "lovelace/config", url_path: url, force: true });
      if (!save(LS_BACKUP, backups().concat({ url, config: cfg, at: Date.now() }).slice(-MAX_BACKUPS))) setStatus("Hinweis: Sicherung konnte nicht gespeichert werden (Speicher voll)", "err");
      const done = [], missing = [];
      for (const fl of model.floors) {
        const v = (cfg.views || []).find((v2) => v2.path === fl.view);
        if (!v) {
          missing.push(fl.name);
          continue;
        }
        const card = cardFor(fl), pos = findCard(v);
        if (pos) {
          if (pos.si >= 0) v.sections[pos.si].cards[pos.ci] = card;
          else v.cards[pos.ci] = card;
        } else if (v.sections) {
          v.sections.unshift({ column_span: 2, cards: [{ type: "heading", heading: "Grundriss", icon: "mdi:floor-plan" }, card] });
        } else {
          v.cards = v.cards || [];
          v.cards.unshift(card);
        }
        done.push(fl.name);
      }
      await hass.conn.send({ type: "lovelace/config/save", url_path: url, config: cfg });
      model.editedAt = Date.now();
      store();
      updConn();
      setStatus("gespeichert: " + done.join(", ") + (missing.length ? " \xB7 keine Ansicht f\xFCr: " + missing.join(", ") : ""), missing.length ? "err" : "ok");
    } catch (e) {
      setStatus("Speichern fehlgeschlagen: " + e.message, "err");
    }
  }
  async function syncNewer() {
    try {
      const cfg = await hass.conn.send({ type: "lovelace/config", url_path: dashUrl(), force: true });
      const got = [];
      for (const v of cfg.views || []) {
        const pos = findCard(v);
        if (!pos) continue;
        const c = pos.si >= 0 ? v.sections[pos.si].cards[pos.ci] : v.cards[pos.ci], g = c.grundriss_editor;
        if (g && g.floor && Date.parse(g.saved || 0) > (model.editedAt || 0)) {
          const i = model.floors.findIndex((x) => x.id === g.floor.id);
          if (i >= 0) model.floors[i] = g.floor;
          else model.floors.push(g.floor);
          settle(g.floor);
          got.push(g.floor.name);
        }
      }
      if (got.length) {
        model.editedAt = Date.now();
        fixFloor();
        store();
        setStatus("neuerer Stand aus dem Dashboard \xFCbernommen: " + got.join(", "), "ok");
      }
    } catch (e) {
    }
  }
  async function loadHA() {
    if (!hass.conn) return;
    try {
      const cfg = await hass.conn.send({ type: "lovelace/config", url_path: dashUrl(), force: true });
      let n = 0;
      commit();
      for (const v of cfg.views || []) {
        const pos = findCard(v);
        if (!pos) continue;
        const c = pos.si >= 0 ? v.sections[pos.si].cards[pos.ci] : v.cards[pos.ci];
        if (c.grundriss_editor && c.grundriss_editor.floor) {
          const f = c.grundriss_editor.floor;
          const i = model.floors.findIndex((x) => x.id === f.id);
          if (i >= 0) model.floors[i] = f;
          else model.floors.push(f);
          n++;
        }
      }
      model.floors.forEach(settle);
      fixFloor();
      changed();
      setStatus(n ? n + " Stockwerk(e) aus dem Dashboard geladen" : "Im Dashboard ist noch kein Editor-Stand gespeichert", n ? "ok" : "");
    } catch (e) {
      setStatus("Laden fehlgeschlagen: " + e.message, "err");
    }
  }
  async function undoSave() {
    const list = backups(), bk = list[list.length - 1];
    if (!hass.conn || !bk) return;
    try {
      await hass.conn.send({ type: "lovelace/config/save", url_path: bk.url, config: bk.config });
      save(LS_BACKUP, list.slice(0, -1));
      setStatus("Dashboard auf den Stand vom " + new Date(bk.at).toLocaleString() + " zur\xFCckgesetzt (" + (list.length - 1) + " weitere Sicherung(en))", "ok");
      updConn();
      dlg.close();
    } catch (e) {
      setStatus("Zur\xFCcksetzen fehlgeschlagen: " + e.message, "err");
    }
  }
  $("btnUndoSave").onclick = undoSave;
  $("btnSave").onclick = saveHA;
  $("btnLoadHA").onclick = () => {
    $("dlgMore").close();
    loadHA();
  };
  var dlg = $("dlgMore");
  $("btnMore").onclick = () => {
    $("setDash").value = settings.dashboard || "";
    $("setToken").value = sessionToken;
    dlg.showModal();
  };
  $("btnClose").onclick = () => dlg.close();
  $("setDash").onchange = (e) => {
    settings.dashboard = e.target.value.trim();
    store();
  };
  $("setToken").onchange = (e) => {
    sessionToken = e.target.value.trim();
    try {
      sessionStorage.setItem(SS_TOKEN, sessionToken);
    } catch (err) {
    }
  };
  $("btnExport").onclick = () => {
    $("ioText").value = JSON.stringify(model, null, 1);
  };
  $("btnSvg").onclick = () => {
    $("ioText").value = exportSVG(floor()).svg;
  };
  $("btnCard").onclick = () => {
    const c = cardFor(floor());
    delete c.grundriss_editor;
    $("ioText").value = JSON.stringify(c, null, 1);
  };
  $("btnImport").onclick = () => {
    $("ioText").value = "";
    $("ioText").focus();
  };
  $("btnApplyImport").onclick = () => {
    try {
      const m = JSON.parse($("ioText").value);
      if (!m.floors) throw 0;
      commit();
      model = m;
      fixFloor();
      selId = null;
      fit();
      changed();
      dlg.close();
    } catch (e) {
      setStatus("Import: kein g\xFCltiges Projekt", "err");
    }
  };
  $("btnCopy").onclick = async () => {
    const t = $("ioText");
    try {
      await navigator.clipboard.writeText(t.value);
      setStatus("kopiert", "ok");
    } catch (e) {
      t.select();
    }
  };
  $("btnReset").onclick = () => {
    const b = $("btnReset");
    if (b.dataset.armed) {
      commit();
      model = clone(INITIAL);
      fixFloor();
      selId = null;
      fit();
      changed();
      dlg.close();
      delete b.dataset.armed;
      b.textContent = "Auf Startstand zur\xFCcksetzen";
    } else {
      b.dataset.armed = 1;
      b.textContent = "Sicher? Nochmal klicken";
    }
  };
  var lastW = innerWidth;
  window.addEventListener("resize", () => {
    if (innerWidth !== lastW) {
      lastW = innerWidth;
      fit();
    } else if (view.w) {
      const r = svg.getBoundingClientRect();
      if (r.width && r.height) view.h = view.w * r.height / r.width;
    }
    renderPlan();
  });
  requestAnimationFrame(() => {
    model.floors.forEach(settle);
    store();
    fit();
    render();
    connect();
  });
})();
