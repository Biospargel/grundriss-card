export const VERSION: string = typeof __VERSION__ === "string" ? __VERSION__ : "dev";

/** Zustände, die als „an / aktiv“ gelten. */
export const ON_STATES: ReadonlySet<string> = new Set([
  "on", "open", "opening", "heat", "playing", "home", "unlocked", "detected",
]);
export const isOn = (state: string | undefined): boolean => !!state && ON_STATES.has(state);

export const VALUE_COLORS: Readonly<Record<string, string>> = {
  temperature: "#ff8a65", humidity: "#64b5f6", power: "#ffd54f", energy: "#ffd54f",
  illuminance: "#ffe082", co2: "#a5d6a7", battery: "#a5d6a7",
};
export const VALUE_ICONS: Readonly<Record<string, string>> = {
  temperature: "mdi:thermometer", humidity: "mdi:water-percent", power: "mdi:flash",
  energy: "mdi:lightning-bolt", illuminance: "mdi:brightness-5", co2: "mdi:molecule-co2", battery: "mdi:battery",
};
export const OPENABLE: ReadonlySet<string> = new Set(["door", "window", "opening", "garage_door", "gate"]);
/** Domains, die ein Auswahl-Fenster direkt schalten kann. */
export const TOGGLE_DOMAINS: ReadonlySet<string> = new Set(["switch", "light", "fan", "input_boolean", "siren", "humidifier"]);

declare const __VERSION__: string | undefined;
