import { GrundrissElement } from "./base";
import { isOn } from "./const";
import { t } from "./i18n";
import type { OpenConfig } from "./types";

const HOST = ":host{cursor:pointer;display:block;width:100%;height:100%;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}";
const TICK_MS = 30_000;

/**
 * Offen-Anzeige: Türen schwingen auf (animiert), Fenster/Durchbrüche leuchten gelb,
 * Fenster mit Rollladen zeigen die Lamellen. Ist `limit` gesetzt (Entität mit Minuten),
 * blinken zu lange offene Fenster orange.
 */
export class GrundrissOpen extends GrundrissElement<OpenConfig> {
  private _key: string | null = null;
  private _tick: ReturnType<typeof setInterval> | null = null;

  protected validate(c: OpenConfig): void {
    if (c.kind === "door" && c.w !== undefined && !(Number(c.w) > 0)) throw new Error("grundriss-open: 'w' muss > 0 sein");
    if (!c.entity && !c.cover) throw new Error("grundriss-open: 'entity' oder 'cover' fehlt");
  }

  protected override _ents(): string[] {
    const c = this._c;
    const base = super._ents();
    return c && c.kind !== "door" && c.limit ? base.concat(c.limit) : base;
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this._stopTimer();
  }

  /** Zu lange offen? Nur für Fenster mit konfigurierter Grenze. */
  private _tooLong(): boolean {
    const c = this._c;
    const hass = this._h;
    if (!c || !hass || !c.limit || c.kind === "door" || c.kind === "opening") return false;
    const st = c.entity ? hass.states[c.entity] : undefined;
    if (!st || !isOn(st.state)) return false;
    const limit = parseFloat(hass.states[c.limit]?.state ?? "");
    return limit > 0 && (Date.now() - new Date(st.last_changed).getTime()) / 60000 >= limit;
  }

  private _syncTimer(on: boolean): void {
    if (on && this._c?.kind !== "door" && this._c?.limit) {
      this._tick ??= setInterval(() => this._render(), TICK_MS);
    } else this._stopTimer();
  }

  private _stopTimer(): void {
    if (this._tick) clearInterval(this._tick);
    this._tick = null;
  }

  protected _render(): void {
    const c = this._c;
    const hass = this._h;
    if (!c || !hass) return;
    const st = c.entity ? hass.states[c.entity] : undefined;
    const on = isOn(st?.state);
    const label = c.title ?? st?.attributes.friendly_name ?? (c.cover ? hass.states[c.cover]?.attributes.friendly_name : undefined);
    if (label) this.setAttribute("aria-label", label);

    if (c.kind === "door" && c.w) {
      const key = [c.w, c.t, c.rot, c.swing, c.side].join();
      if (this._key !== key) {
        this._key = key;
        this._drawDoor();
      }
      this.style.display = st ? "" : "none";
      this.shadowRoot!.querySelector(".d")?.classList.toggle("open", on);
      return;
    }
    const long = this._tooLong();
    this._syncTimer(on);
    if (c.cover) return this._drawShade(on, long);
    this._key = null;
    this.style.display = on ? "" : "none";
    this.shadowRoot!.innerHTML = `<style>
      ${HOST}
      .b{width:100%;height:100%;border-radius:3px;background:rgba(255,193,7,.9)}
      .b.long{background:#ff7043;box-shadow:0 0 8px 2px rgba(255,112,67,.8);animation:bl 1.1s ease-in-out infinite}
      @keyframes bl{50%{opacity:.15}}
      @media (prefers-reduced-motion:reduce){.b.long{animation:none}}
    </style><div class="b ${long ? "long" : ""}"></div>`;
  }

  /** Fenster mit Rollladen: Kasten immer sichtbar, Lamellen zeigen, wie weit er zu ist, gelbes Leuchten bei offenem Kontakt. */
  private _drawShade(on: boolean, long: boolean): void {
    const c = this._c as OpenConfig;
    const hass = this._h!;
    const cover = c.cover ? hass.states[c.cover] : undefined;
    const vert = !!c.vert;
    const key = `shade2${vert}`;
    if (this._key !== key) {
      this._key = key;
      this.shadowRoot!.innerHTML = `<style>
      ${HOST}
      .w{position:relative;width:100%;height:100%;box-sizing:border-box;border:1.5px dashed #90a4ae;border-radius:3px;background:rgba(144,164,174,.16)}
      .g{position:absolute;inset:0;border-radius:2px;background:rgba(255,193,7,.9);box-shadow:0 0 10px 2px rgba(255,193,7,.55);opacity:0;transition:opacity .3s}
      .w.on .g{opacity:1}
      .s{position:absolute;left:0;top:0;${vert ? "width:100%;height:0" : "height:100%;width:0"};border-radius:2px;transition:${vert ? "height" : "width"} 1.2s ease-in-out;
        background:repeating-linear-gradient(${vert ? "0deg" : "90deg"},#b0bec5 0 3px,#546e7a 3px 5px);box-shadow:0 0 0 1px rgba(0,0,0,.35)}
      .w.on .s{opacity:.85}
      .w.long .g{background:#ff7043;box-shadow:0 0 8px 2px rgba(255,112,67,.8);animation:bl 1.1s ease-in-out infinite}
      .m{position:absolute;${vert ? "top:50%;left:calc(100% + 3px);transform:translateY(-50%)" : "left:50%;top:calc(100% + 3px);transform:translateX(-50%)"};display:flex;align-items:center;gap:2px;
        font:600 clamp(9px, var(--m-fs, 11px), 16px)/1 var(--ha-font-family-body, Roboto, sans-serif);color:#cfd8dc;text-shadow:0 0 2px #000;white-space:nowrap;pointer-events:none}
      .m ha-icon{--mdc-icon-size:clamp(12px, var(--m-is, 15px), 22px);color:#90a4ae;filter:drop-shadow(0 0 2px #000)}
      .w.cl .m ha-icon{color:#ffc107}
      @keyframes bl{50%{opacity:.15}}
      @media (prefers-reduced-motion:reduce){.s,.g{transition:none}.w.long .g{animation:none}}
    </style><div class="w"><div class="g"></div><div class="s"></div><div class="m"><ha-icon icon="mdi:roller-shade"></ha-icon><span class="p"></span></div></div>`;
    }
    // Beschriftung wächst mit dem Grundriss (wie bei grundriss-icon), bleibt aber per `fu` änderbar;
    // ohne vbw/fu Rückfall auf die bisherige feste Größe – damit hängt sie nicht mehr in Tür oder Wand.
    const u = this._u();
    const fs = u && c.fu ? c.fu * u : 11;
    this.style.setProperty("--m-fs", `${fs.toFixed(1)}px`);
    this.style.setProperty("--m-is", `${(fs * 1.36).toFixed(1)}px`);
    let closed = 0;
    if (cover) {
      const p = cover.attributes.current_position;
      closed = typeof p === "number" ? 100 - p : cover.state === "closed" ? 100 : cover.state === "open" ? 0 : 50;
    }
    this.style.display = cover || on ? "" : "none";
    const box = this.shadowRoot!.querySelector<HTMLElement>(".w");
    box?.classList.toggle("on", on);
    box?.classList.toggle("long", long);
    box?.classList.toggle("cl", closed > 0);
    const slats = this.shadowRoot!.querySelector<HTMLElement>(".s");
    if (slats) slats.style[vert ? "height" : "width"] = `${closed}%`;
    this.shadowRoot!.querySelector(".m ha-icon")?.setAttribute("icon", closed >= 100 ? "mdi:roller-shade-closed" : "mdi:roller-shade");
    const text = this.shadowRoot!.querySelector(".p");
    if (text) {
      text.textContent = !cover || cover.state === "unavailable" || closed <= 0 ? "" : closed >= 100 ? t(hass, "shade_closed") : t(hass, "shade_percent_closed", { n: closed });
    }
  }

  private _drawDoor(): void {
    const c = this._c as OpenConfig;
    const w = +(c.w ?? 0);
    const th = +(c.t ?? 30);
    const rot = +(c.rot ?? 0);
    const vert = rot === 90 || rot === 270;
    const flip = c.swing === "r";
    const side = c.side === "o" ? -1 : 1;
    const hx = flip ? w / 2 : -w / 2;
    const hy = (side * th) / 2;
    const ex = flip ? -w / 2 : w / 2;
    const ly = hy + side * w;
    const ang = (flip ? -1 : 1) * side * 90;
    const sweep = (flip ? 1 : 0) ^ (side < 0 ? 1 : 0);
    const lw = Math.max(3, th * 0.22);
    const vb = vert ? `${-th / 2} ${-w / 2} ${th} ${w}` : `${-w / 2} ${-th / 2} ${w} ${th}`;
    this.shadowRoot!.innerHTML = `<style>
      ${HOST}
      svg{width:100%;height:100%;overflow:visible;display:block}
      .leaf{transform-box:view-box;transform-origin:${hx}px ${hy}px;transition:transform .3s ease,stroke .3s;stroke:var(--grundriss-door-color,#b0bac5)}
      .fan{opacity:0;transition:opacity .3s}
      .d.open .leaf{transform:rotate(${ang}deg);stroke:#ffc107}
      .d.open .fan{opacity:1}
      @media (prefers-reduced-motion:reduce){.leaf,.fan{transition:none}}
    </style><svg viewBox="${vb}" preserveAspectRatio="none"><g class="d" transform="rotate(${rot})">
      <path class="fan" d="M${hx} ${hy}L${ex} ${hy}A${w} ${w} 0 0 ${sweep} ${hx} ${ly}Z" fill="rgba(255,193,7,.22)" stroke="rgba(255,193,7,.55)" stroke-width="${lw * 0.5}"/>
      <line class="leaf" x1="${hx}" y1="${hy}" x2="${ex}" y2="${hy}" stroke-width="${lw}" stroke-linecap="round"/>
      <circle cx="${hx}" cy="${hy}" r="${lw * 0.8}" fill="#8f9aa6"/>
    </g></svg>`;
  }
}
