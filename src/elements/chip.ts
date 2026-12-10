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
      const parts = valueParts(hass, fmt, list, true);
      this.style.display = parts.length ? "" : "none";
      this.shadowRoot!.innerHTML = `<style>${HOST}${plainCss(c.fu * u, c.stack !== false)}</style><div class="vals">${parts.join("")}</div>`;
      return;
    }
    const parts = valueParts(hass, fmt, list);
    const fs = Math.min(15, Math.round((c.size ?? 11) * 1.2));
    this.style.display = parts.length ? "" : "none";
    this.shadowRoot!.innerHTML = `<style>${HOST}${chipCss(fs)}${stackRule(parts.length, c.stack)}</style><div class="chip">${parts.join("")}</div>`;
  }
}
