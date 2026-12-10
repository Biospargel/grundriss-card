/** Minimale Typen der Home-Assistant-Frontend-Schnittstelle, soweit die Elemente sie nutzen. */

export interface HassEntity {
  entity_id: string;
  state: string;
  last_changed: string;
  attributes: {
    friendly_name?: string;
    icon?: string;
    device_class?: string;
    unit_of_measurement?: string;
    current_position?: number | null;
    [key: string]: unknown;
  };
}

export interface HassEntityRegistryEntry {
  device_id?: string | null;
}

export interface HomeAssistant {
  states: Record<string, HassEntity | undefined>;
  entities?: Record<string, HassEntityRegistryEntry | undefined>;
  language?: string;
  locale?: { language?: string };
  formatEntityState?: (state: HassEntity) => string;
  callService(domain: string, service: string, data?: Record<string, unknown>): Promise<unknown> | void;
}

export type ActionName = "more-info" | "toggle" | "popup" | "confirm" | "navigate" | "none";

export interface ActionConfig {
  action?: ActionName;
  entity?: string;
  navigation_path?: string;
  /** confirm: Überschriften und Texte überschreiben */
  title?: string;
  text?: string;
  empty?: string;
  confirm?: string;
  perform_action?: string;
  target?: { entity_id?: string };
}

/** Wert-Eintrag: nur Entität oder Entität mit Farbe/Symbol. */
export type ValueConfig = string | { entity: string; color?: string; icon?: string };

export interface BaseConfig {
  type?: string;
  entity?: string;
  group?: string[];
  cover?: string;
  values?: ValueConfig[];
  entities?: ValueConfig[];
  icon?: string;
  title?: string;
  tap_action?: ActionConfig;
  hold_action?: ActionConfig;
  double_tap_action?: ActionConfig;
}

export interface IconConfig extends BaseConfig {
  /** Breite des Plans in Plan-Einheiten; mit su/fu skaliert alles mit dem Grundriss */
  vbw?: number;
  su?: number;
  fu?: number;
  size?: number;
  vsize?: number;
  hide?: boolean;
  highlight?: boolean;
  active_above?: number;
  stack?: boolean;
}

export interface ChipConfig extends BaseConfig {
  vbw?: number;
  fu?: number;
  size?: number;
  stack?: boolean;
}

export interface OpenConfig extends BaseConfig {
  kind?: "door" | "opening";
  w?: number;
  t?: number;
  rot?: number;
  swing?: "l" | "r";
  side?: "i" | "o";
  vert?: boolean;
  /** Entität mit der maximalen Offen-Dauer in Minuten; ab dann blinkt das Fenster */
  limit?: string;
  /** Breite des Plans in Plan-Einheiten; zusammen mit fu skaliert die Rollladen-Beschriftung mit dem Grundriss */
  vbw?: number;
  /** Schriftgröße der Rollladen-Beschriftung in Plan-Einheiten (überschreibt den Automatik-Wert) */
  fu?: number;
}

export interface ConeConfig extends BaseConfig {
  dir?: number;
  angle?: number;
  show?: "on" | "active";
}

export interface RoomConfig extends BaseConfig {
  d: string;
  vb: [number, number, number, number];
  label?: [number, number, number];
}
