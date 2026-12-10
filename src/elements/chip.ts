import { GrundrissElement } from "./base";
import { chipCss, plainCss, stackRule, valueParts } from "./values";
import type { ChipConfig } from "./types";

const HOST = ":host{cursor:pointer;display:block;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}";

/** Werte-Block: mehrere Werte (Temperatur, Feuchte, Leistung …) als kompakte Pille. */
export class GrundrissChip extends GrundrissElement<ChipConfig> {
  protected validate(c: ChipConfig): void {
    if (!c.entities?.length && !c.entity) throw new Error("grundriss-chip: 'entities' oder 'entity' fehlt");
  }

  protected _render(): void {
    const c = this._c;
    const hass = this._h;
    if (!c || !hass) return;
    const list = c.entities ?? [c.entity as string];
    const u = this._u();
    const fmt = this._fmt.bind(this);
    if (u && c.fu) {
      // In Pixel begrenzt, damit ein breiter Grundriss die Schrift nicht unleserlich groß werden laesst.
      const F = Math.max(9, Math.min(c.fu * u, 15));
      const parts = valueParts(hass, fmt, list, true);
      this.style.display = parts.length ? "" : "none";
      this.shadowRoot!.innerHTML = `<style>${HOST}
        .w{display:inline-flex;padding:${(F * 0.22).toFixed(1)}px ${(F * 0.4).toFixed(1)}px;border-radius:999px;
          background:rgba(18,22,28,.72);border:1px solid rgba(255,255,255,.12);box-shadow:0 1px 4px rgba(0,0,0,.35)}
        ${plainCss(F, c.stack !== false)}
      </style><div class="w"><div class="vals">${parts.join("")}</div></div>`;
      return;
    }
    const parts = valueParts(hass, fmt, list);
    const fs = Math.min(15, Math.round((c.size ?? 11) * 1.2));
    this.style.display = parts.length ? "" : "none";
    this.shadowRoot!.innerHTML = `<style>${HOST}${chipCss(fs)}${stackRule(parts.length, c.stack)}</style><div class="chip">${parts.join("")}</div>`;
  }
}
