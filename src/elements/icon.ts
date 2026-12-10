import { GrundrissElement } from "./base";
import { OPENABLE, domainIcon, isOn } from "./const";
import { chipCss, plainCss, stackRule, valueParts } from "./values";
import { esc, safeIcon, valueEntity } from "./util";
import type { HassEntity, IconConfig } from "./types";

const HOST = ":host{cursor:pointer;display:block;position:relative;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}";

/** Symbol eines Geräts: Farbe nach Zustand, Türen/Fenster offen = gelb hinterlegt, Leistung über Schwelle = aktiv, Werte daneben. */
export class GrundrissIcon extends GrundrissElement<IconConfig> {
  protected validate(c: IconConfig): void {
    if (!c.entity && !c.icon && !c.values?.length) throw new Error("grundriss-icon: 'entity', 'icon' oder 'values' fehlt");
  }

  protected _render(): void {
    const c = this._c;
    const hass = this._h;
    if (!c || !hass) return;
    const st = c.entity ? hass.states[c.entity] : undefined;
    const fmt = this._fmt.bind(this);
    const vals = valueParts(hass, fmt, c.values);
    if (c.entity && (!st || (c.hide !== false && st.state === "unavailable")) && !vals.length) return void (this.style.display = "none");
    if (!c.entity && !c.icon && !vals.length) return void (this.style.display = "none");
    this.style.display = "";

    const dc = st?.attributes.device_class;
    const num = st ? parseFloat(st.state) : NaN;
    const threshold = c.active_above ?? 5;
    let on = !!st && (isOn(st.state) || (dc === "power" && num > threshold));
    const groupOn = (c.group ?? []).filter((e) => isOn(hass.states[e]?.state)).length;
    if (groupOn) on = true;
    if (!st && c.values) {
      const power = c.values.map((v) => hass.states[valueEntity(v)]).find((s) => s?.attributes.device_class === "power");
      if (power && parseFloat(power.state) > threshold) on = true;
    }
    const size = Math.round((c.size ?? 20) * this._scale());
    const fs = Math.min(14, Math.round((c.vsize ?? 10) * 1.25));
    const alert = c.highlight !== undefined ? c.highlight : !!st && st.entity_id.startsWith("binary_sensor.") && (OPENABLE.has(dc ?? "") || dc === "moisture");
    const hot = alert && on;
    const u = this._u();
    const badge = c.group?.length ? `<div class="n">${(isOn(st?.state) ? 1 : 0) + groupOn}/${c.group.length + 1}</div>` : "";
    const label = c.title ?? st?.attributes.friendly_name;
    if (label) this.setAttribute("aria-label", label);

    if (u && c.su) {
      // S/F in Pixel begrenzt, damit ein breiter Grundriss Symbole/Schrift nicht unleserlich groß werden laesst.
      const S = Math.max(14, Math.min(c.su * u, 34));
      const F = Math.max(9, Math.min((c.fu ?? c.su * 0.75) * u, 15));
      const plain = valueParts(hass, fmt, c.values, true);
      const unavailable = !st || st.state === "unavailable";
      const color = !c.entity ? "#93a0ad" : on ? "var(--state-active-color,#ffc107)" : unavailable ? "#7a828c" : "#5b9bd5";
      const hasText = plain.length > 0;
      const pad = (S * 0.2).toFixed(1);
      const padText = (S * 0.36).toFixed(1);
      const active = hot || on;
      this.shadowRoot!.innerHTML = `<style>
        ${HOST}
        .w{display:inline-flex;align-items:center;justify-content:center;gap:${(S * 0.18).toFixed(1)}px;
          padding:${hasText ? `${pad}px ${padText}px ${pad}px ${pad}px` : `${pad}px`};
          border-radius:999px;background:rgba(30,34,41,.92);border:1px solid rgba(255,255,255,.14);box-shadow:0 1px 3px rgba(0,0,0,.4);
          transition:background .2s,border-color .2s}
        .w.on{background:var(--state-active-color,#ffc107);border-color:var(--state-active-color,#ffc107)}
        .w.hot{background:#ffc107;border-color:#ffc107}
        .i{width:${S.toFixed(1)}px;height:${S.toFixed(1)}px;flex:none;display:grid;place-items:center}
        .i ha-state-icon,.i ha-icon{--mdc-icon-size:${S.toFixed(1)}px;color:${active ? "#1a1300" : color};opacity:${unavailable && c.entity ? 0.6 : 1}}
        .n{position:absolute;left:${(S * 0.78).toFixed(1)}px;top:${(-S * 0.2).toFixed(1)}px;font:700 ${(S * 0.42).toFixed(1)}px/1 var(--ha-font-family-body, Roboto, sans-serif);color:#3ecf9a;text-shadow:0 0 2px #000}
        ${plainCss(F, c.stack !== false)}
        .w.on .vals,.w.hot .vals{color:#1a1300;text-shadow:none}
      </style><div class="w ${esc(hot ? "hot" : on ? "on" : "")}"><div class="i"></div>${plain.length ? `<div class="vals">${plain.join("")}</div>` : ""}</div>${badge}`;
    } else {
      const hasText = vals.length > 0;
      this.shadowRoot!.innerHTML = `<style>
      ${HOST}
      .w{--s:clamp(16px, 4.8vw, ${size}px);display:inline-flex;align-items:center;justify-content:center;gap:3px;
        padding:${hasText ? "3px 7px 3px 3px" : "3px"};border-radius:999px;white-space:nowrap;
        background:rgba(30,34,41,.92);border:1px solid rgba(255,255,255,.14);box-shadow:0 1px 3px rgba(0,0,0,.4);transition:background .2s,border-color .2s}
      .w.on{background:var(--state-active-color,#ffc107);border-color:var(--state-active-color,#ffc107)}
      .w.hot{background:#ffc107;border-color:#ffc107}
      .i{display:grid;place-items:center;width:var(--s);height:var(--s);flex:none}
      .i ha-state-icon,.i ha-icon{--mdc-icon-size:var(--s);color:${hot || on ? "#1a1300" : "#cfd8dc"}}
      ${chipCss(fs)}
      .w .chip{background:none;border:0;box-shadow:none;backdrop-filter:none;-webkit-backdrop-filter:none;padding:0;border-radius:0}
      .w.on .chip,.w.hot .chip{color:#1a1300}
      ${stackRule(vals.length, c.stack)}
      .n{position:absolute;top:-6px;right:-6px;z-index:1;min-width:14px;height:14px;padding:0 3px;border-radius:7px;background:#3ecf9a;color:#04150e;font:700 10px/14px var(--ha-font-family-body, Roboto, sans-serif);text-align:center}
      @media (prefers-reduced-motion:reduce){.w{transition:none}}
    </style><div class="w ${esc(hot ? "hot" : on ? "on" : "")}"><div class="i"></div>${vals.length ? `<div class="chip">${vals.join("")}</div>` : ""}</div>${badge}`;
    }
    this._mountIcon(st);
  }

  private _mountIcon(st: HassEntity | undefined): void {
    const c = this._c;
    const box = this.shadowRoot!.querySelector(".i");
    if (!c || !box) return;
    type IconEl = HTMLElement & { hass?: unknown; stateObj?: HassEntity; icon?: string };
    let el: IconEl;
    if (st && !c.group?.length && customElements.get("ha-state-icon")) {
      el = document.createElement("ha-state-icon") as IconEl;
      el.hass = this._h;
      el.stateObj = st;
      const forced = safeIcon(c.icon);
      if (forced) el.icon = forced;
    } else {
      el = document.createElement("ha-icon") as IconEl;
      el.icon = safeIcon(c.icon) || safeIcon(st?.attributes.icon) || domainIcon(c.entity);
    }
    box.appendChild(el);
  }
}
