import type { HassEntity, HomeAssistant, ValueConfig } from "./types";

/** HTML-/Attribut-sicher machen. Jeder Wert, der aus der Konfiguration oder aus HA stammt, läuft hierdurch. */
export function esc(value: unknown): string {
  return String(value).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/** Nur harmlose CSS-Farben zulassen (#hex, rgb(), hsl(), var(), Namen). Alles andere → Rückfall. */
export function safeColor(value: unknown, fallback: string): string {
  return typeof value === "string" && /^[#\w(),.%\s/-]+$/.test(value) && !/url\s*\(|expression/i.test(value)
    ? value
    : fallback;
}

/** mdi:name bzw. prefix:name – alles andere wird verworfen. */
export function safeIcon(value: unknown): string {
  return typeof value === "string" && /^[\w-]+:[\w-]+$/.test(value) ? value : "";
}

export const valueEntity = (v: ValueConfig): string => (typeof v === "string" ? v : v.entity);

export function isUnusable(state: HassEntity | undefined): state is undefined {
  return !state || state.state === "unavailable" || state.state === "unknown";
}

/** Zustand lesbar formatieren, bevorzugt mit der Formatierung von Home Assistant. */
export function formatState(hass: HomeAssistant, state: HassEntity): string {
  try {
    if (hass.formatEntityState) return hass.formatEntityState(state);
  } catch {
    /* ältere Frontends: Rückfall */
  }
  const unit = state.attributes.unit_of_measurement;
  return state.state + (unit ? ` ${unit}` : "");
}

/** Stromsensor (device_class power) zu einem Gerät finden: erst über das Gerät, dann über den Namen. */
export function findPowerSensor(hass: HomeAssistant, entityId: string): string | undefined {
  const registry = hass.entities ?? {};
  const isPower = (id: string): boolean => hass.states[id]?.attributes.device_class === "power";
  const device = registry[entityId]?.device_id;
  if (device) {
    const hit = Object.keys(registry).find(
      (id) => id.startsWith("sensor.") && registry[id]?.device_id === device && isPower(id),
    );
    if (hit) return hit;
  }
  const base = entityId.split(".")[1] ?? "";
  return Object.keys(hass.states).find((id) => id.startsWith(`sensor.${base}`) && isPower(id));
}
