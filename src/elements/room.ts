import { GrundrissElement } from "./base";
import { t } from "./i18n";
import { esc } from "./util";
import type { RoomConfig } from "./types";

/** Der Raum leuchtet blau, wenn gelüftet werden sollte. */
export class GrundrissRoom extends GrundrissElement<RoomConfig> {
  private _key: string | null = null;

  protected override interactive(): boolean {
    return false;
  }

  protected validate(c: RoomConfig): void {
    if (!c.entity) throw new Error("grundriss-room: 'entity' fehlt");
    if (typeof c.d !== "string" || !/^[MmLlHhVvZzAaCcSsQqTt0-9eE.,\s+-]+$/.test(c.d)) throw new Error("grundriss-room: 'd' ist kein gültiger Pfad");
    if (!Array.isArray(c.vb) || c.vb.length !== 4 || c.vb.some((n) => typeof n !== "number")) throw new Error("grundriss-room: 'vb' muss vier Zahlen enthalten");
  }

  protected override _ents(): string[] {
    return this._c?.entity ? [this._c.entity] : [];
  }

  protected _render(): void {
    const c = this._c;
    const hass = this._h;
    if (!c || !hass) return;
    const on = hass.states[c.entity ?? ""]?.state === "on";
    this.style.display = on ? "" : "none";
    if (!on) return;
    const key = `${c.d}|${hass.language ?? ""}`;
    if (this._key === key) return;
    this._key = key;
    const [x, y, w, h] = c.vb;
    const label = c.label ?? [];
    const fs = label[2] ?? 24;
    this.shadowRoot!.innerHTML = `<style>
      :host{display:block;width:100%;height:100%;pointer-events:none}
      svg{width:100%;height:100%;display:block;overflow:visible}
      .r{fill:rgba(100,181,246,.24);animation:p 2.6s ease-in-out infinite}
      text{font:700 ${fs}px var(--ha-font-family-body, Roboto, sans-serif);fill:#90caf9;paint-order:stroke;stroke:rgba(0,0,0,.75);stroke-width:${(fs * 0.16).toFixed(1)}px;animation:p 2.6s ease-in-out infinite}
      @keyframes p{50%{opacity:.4}}
      @media (prefers-reduced-motion:reduce){.r,text{animation:none}}
    </style><svg viewBox="${x} ${y} ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><path class="r" shape-rendering="crispEdges" d="${esc(c.d)}"/>${label.length >= 2 ? `<text x="${Number(label[0])}" y="${Number(label[1])}" text-anchor="middle" dominant-baseline="middle">${esc(t(hass, "ventilate"))}</text>` : ""}</svg>`;
  }
}
