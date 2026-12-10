export const VERSION: string = typeof __VERSION__ === "string" ? __VERSION__ : "dev";

/** Zustände, die als „an / aktiv“ gelten. */
export const ON_STATES: ReadonlySet<string> = new Set([
  "on", "open", "opening", "heat", "playing", "home", "unlocked", "detected",
]);
export const isOn = (state: string | undefined): boolean => !!state && ON_STATES.has(state);

export const VALUE_COLORS: Readonly<Record<string, string>> = {
  temperature: "#ff8a65", humidity: "#64b5f6", power: "#ffd54f", energy: "#ffd54f",
  illuminance: "#ffe082", co2: "#a5d6a7", carbon_dioxide: "#a5d6a7", battery: "#a5d6a7",
  pressure: "#b39ddb", atmospheric_pressure: "#b39ddb", pm25: "#ef9a9a", pm10: "#ef9a9a",
  volatile_organic_compounds: "#ef9a9a", gas: "#ef9a9a", voltage: "#ffd54f", current: "#ffd54f",
  precipitation: "#64b5f6", precipitation_intensity: "#64b5f6", wind_speed: "#80cbc4",
  moisture: "#64b5f6", signal_strength: "#90a4ae", distance: "#90a4ae",
};
export const VALUE_ICONS: Readonly<Record<string, string>> = {
  temperature: "mdi:thermometer", humidity: "mdi:water-percent", power: "mdi:flash",
  energy: "mdi:lightning-bolt", illuminance: "mdi:brightness-5", co2: "mdi:molecule-co2",
  carbon_dioxide: "mdi:molecule-co2", battery: "mdi:battery", pressure: "mdi:gauge",
  atmospheric_pressure: "mdi:gauge", pm25: "mdi:blur", pm10: "mdi:blur",
  volatile_organic_compounds: "mdi:chemical-weapon", gas: "mdi:fire", voltage: "mdi:sine-wave",
  current: "mdi:current-ac", precipitation: "mdi:weather-rainy", precipitation_intensity: "mdi:weather-rainy",
  wind_speed: "mdi:weather-windy", moisture: "mdi:water-alert", signal_strength: "mdi:wifi",
  distance: "mdi:ruler",
};
export const OPENABLE: ReadonlySet<string> = new Set(["door", "window", "opening", "garage_door", "gate"]);
/** Domains, die ein Auswahl-Fenster direkt schalten kann. */
export const TOGGLE_DOMAINS: ReadonlySet<string> = new Set(["switch", "light", "fan", "input_boolean", "siren", "humidifier"]);

/** Sinnvoller Standard-Icon je Domain, falls weder ein eigenes Icon noch eines aus der Entity-Registry vorliegt. */
export const DOMAIN_ICONS: Readonly<Record<string, string>> = {
  light: "mdi:lightbulb", switch: "mdi:toggle-switch", fan: "mdi:fan", lock: "mdi:lock",
  cover: "mdi:window-shutter", climate: "mdi:thermostat", media_player: "mdi:cast",
  sensor: "mdi:gauge", binary_sensor: "mdi:checkbox-blank-circle-outline", camera: "mdi:cctv",
  vacuum: "mdi:robot-vacuum", humidifier: "mdi:air-humidifier", siren: "mdi:bullhorn-outline",
  input_boolean: "mdi:toggle-switch-outline", person: "mdi:account", device_tracker: "mdi:crosshairs-gps",
  water_heater: "mdi:water-boiler",
};

/** Bestes verfügbares Icon für eine Entität: Domain-Standard, sonst ein neutraler Platzhalter. */
export function domainIcon(entityId: string | undefined): string {
  const domain = entityId?.split(".")[0] ?? "";
  return DOMAIN_ICONS[domain] ?? "mdi:help-circle-outline";
}

declare const __VERSION__: string | undefined;
