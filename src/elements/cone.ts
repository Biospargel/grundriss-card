import { GrundrissElement } from "./base";
import { isOn } from "./const";
import type { ConeConfig } from "./types";

/** Erfassungsbereich (Bewegungsmelder, Präsenz, Kamera): blass blau, bei Bewegung gelb. */
export class GrundrissCone extends GrundrissElement<ConeConfig> {
  private _key: string | null = null;

  protected override interactive(): boolean {
    return false;
  }

  protected validate(c: ConeConfig): void {
    if (!c.entity) throw new Error("grundriss-cone: 'entity' fehlt");
    if (c.angle !== undefined && !(c.angle > 0 && c.angle <= 360)) throw new Error("grundriss-cone: 'angle' muss zwischen 1 und 360 liegen");
  }

  protected _render(): void {
    const c = this._c;
    const hass = this._h;
    if (!c || !hass) return;
    const on = isOn(c.entity ? hass.states[c.entity]?.state : undefined);
    const key = [c.dir, c.angle].join();
    if (this._key !== key) {
      this._key = key;
      const angle = c.angle ?? 100;
      const a = (angle * Math.PI) / 180;
      const d = ((c.dir ?? 0) * Math.PI) / 180;
      const r = 50;
      const p0 = [r * Math.cos(d - a / 2), r * Math.sin(d - a / 2)] as const;
      const p1 = [r * Math.cos(d + a / 2), r * Math.sin(d + a / 2)] as const;
      const path = angle >= 359
        ? "M-50 0A50 50 0 1 1 50 0A50 50 0 1 1 -50 0Z"
        : `M0 0L${p0[0].toFixed(2)} ${p0[1].toFixed(2)}A50 50 0 ${a > Math.PI ? 1 : 0} 1 ${p1[0].toFixed(2)} ${p1[1].toFixed(2)}Z`;
      this.shadowRoot!.innerHTML = `<style>
        :host{display:block;width:100%;height:100%;pointer-events:none}
        svg{width:100%;height:100%;overflow:visible;display:block}
        path{fill:url(#g);stroke:rgba(100,181,246,.35);stroke-width:.6;transition:opacity .4s}
        .on path{fill:url(#y);stroke:rgba(255,193,7,.7)}
      </style><svg viewBox="-50 -50 100 100" preserveAspectRatio="none" aria-hidden="true"><defs>
        <radialGradient id="g" cx="0" cy="0" r="50" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="rgba(100,181,246,.28)"/><stop offset="1" stop-color="rgba(100,181,246,.04)"/></radialGradient>
        <radialGradient id="y" cx="0" cy="0" r="50" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="rgba(255,193,7,.55)"/><stop offset="1" stop-color="rgba(255,193,7,.08)"/></radialGradient>
      </defs><g><path d="${path}"/></g></svg>`;
    }
    this.style.display = c.show === "active" && !on ? "none" : "";
    this.shadowRoot!.querySelector("g")?.classList.toggle("on", on);
  }
}
