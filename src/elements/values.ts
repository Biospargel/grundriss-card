import { VALUE_COLORS, VALUE_ICONS } from "./const";
import { esc, isUnusable, safeColor, safeIcon, valueEntity } from "./util";
import type { HassEntity, HomeAssistant, ValueConfig } from "./types";

/** Eine Zeile je Wert (Temperatur, Leistung …) als HTML-Stücke; nicht verfügbare Werte entfallen. */
export function valueParts(
  hass: HomeAssistant,
  format: (s: HassEntity) => string,
  list: ValueConfig[] | undefined,
  plain = false,
): string[] {
  const parts: string[] = [];
  for (const raw of list ?? []) {
    const cfg = typeof raw === "string" ? { entity: raw } : raw;
    const st = hass.states[cfg.entity];
    if (isUnusable(st)) continue;
    const dc = st.attributes.device_class ?? "";
    const color = safeColor((cfg as { color?: string }).color ?? VALUE_COLORS[dc], "var(--primary-text-color)");
    const configured = (cfg as { icon?: string }).icon;
    const icon = configured === undefined ? (plain ? "" : (VALUE_ICONS[dc] ?? "")) : safeIcon(configured);
    parts.push(
      `<span class="v" style="color:${esc(color)}">${icon ? `<ha-icon icon="${esc(icon)}"></ha-icon>` : ""}${esc(format(st))}</span>`,
    );
  }
  return parts;
}

export const entitiesOf = (list: ValueConfig[] | undefined): string[] => (list ?? []).map(valueEntity);

/** Pillen-Darstellung (Hintergrund + Rahmen), skaliert mit der Fensterbreite. */
export const chipCss = (fs: number): string => `.chip{display:inline-flex;align-items:center;gap:6px;padding:2px 7px 2px 5px;border-radius:999px;white-space:nowrap;
        background:rgba(18,22,28,.72);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);
        border:1px solid rgba(255,255,255,.09);box-shadow:0 1px 4px rgba(0,0,0,.35);
        font:600 clamp(11px, 2.9vw, ${fs}px)/1.25 var(--ha-font-family-body, Roboto, sans-serif);font-variant-numeric:tabular-nums;color:var(--primary-text-color)}
      .v{display:inline-flex;align-items:center;gap:2px}
      .v + .v{padding-left:6px;border-left:1px solid rgba(255,255,255,.14)}
      .chip ha-icon{--mdc-icon-size:clamp(12px, 3.3vw, ${Math.round(fs * 1.15)}px);opacity:.9}`;

const STACK_CSS = `.chip{flex-direction:column;align-items:flex-start;gap:0;padding:3px 7px 3px 5px;border-radius:10px;line-height:1.15}
        .v + .v{padding-left:0;border-left:0;margin-top:2px;padding-top:2px;border-top:1px solid rgba(255,255,255,.12);width:100%}`;

/** Schlichte Darstellung: Text ohne Hintergrund, durch feinen Schatten lesbar. */
export const plainCss = (F: number, stack: boolean): string => `.vals{display:flex;flex-direction:${stack ? "column" : "row"};gap:${stack ? 0 : (F * 0.4).toFixed(1)}px;font:600 ${F.toFixed(1)}px/1.15 var(--ha-font-family-body, Roboto, sans-serif);font-variant-numeric:tabular-nums;color:#e3e8ee;
        text-shadow:0 0 2px #000,0 0 4px rgba(0,0,0,.85);white-space:nowrap}
      .v{display:flex;align-items:center;gap:${(F * 0.1).toFixed(1)}px;height:${(F * 1.15).toFixed(1)}px}
      .v ha-icon{--mdc-icon-size:${F.toFixed(1)}px;filter:drop-shadow(0 0 2px #000)}`;

/** Mehrere Werte untereinander: auf schmalen Bildschirmen automatisch, sonst nach Einstellung. */
export const stackRule = (n: number, stack: boolean | undefined): string =>
  n < 2 || stack === false ? "" : stack === true ? STACK_CSS : `@media (max-width:700px){${STACK_CSS}}`;
