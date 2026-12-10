import type { HomeAssistant } from "./types";

const de = {
  close: "Schließen",
  cancel: "Abbrechen",
  sockets: "Steckdosen",
  devices: "Geräte",
  all_on: "Alle an",
  all_off: "Alle aus",
  unreachable: "nicht erreichbar",
  cover_open: "Offen",
  cover_closed: "Geschlossen",
  cover_percent_open: "{n} % offen",
  cover_up: "Auf",
  cover_stop: "Stopp",
  cover_down: "Zu",
  shade_closed: "zu",
  shade_percent_closed: "{n} % zu",
  mail_since: "Post seit {v} Uhr",
  mail_here: "Post ist da",
  mail_none: "Keine neue Post",
  mail_done: "Geleert ✓",
  is_on: "Ist an",
  nothing_to_do: "Nichts zu tun",
  done: "Erledigt ✓",
  ventilate: "Lüften",
} as const;

export type MessageKey = keyof typeof de;

const en: Record<MessageKey, string> = {
  close: "Close",
  cancel: "Cancel",
  sockets: "Sockets",
  devices: "Devices",
  all_on: "All on",
  all_off: "All off",
  unreachable: "unreachable",
  cover_open: "Open",
  cover_closed: "Closed",
  cover_percent_open: "{n} % open",
  cover_up: "Up",
  cover_stop: "Stop",
  cover_down: "Down",
  shade_closed: "closed",
  shade_percent_closed: "{n} % closed",
  mail_since: "Mail since {v}",
  mail_here: "You have mail",
  mail_none: "No new mail",
  mail_done: "Emptied ✓",
  is_on: "On",
  nothing_to_do: "Nothing to do",
  done: "Done ✓",
  ventilate: "Ventilate",
};

const TABLES: Record<string, Record<MessageKey, string>> = { de, en };

/** Übersetzt nach der Sprache von Home Assistant (de, sonst en). */
export function t(hass: HomeAssistant | undefined, key: MessageKey, vars: Record<string, string | number> = {}): string {
  const lang = (hass?.locale?.language ?? hass?.language ?? "en").slice(0, 2).toLowerCase();
  const table = TABLES[lang] ?? en;
  return table[key].replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? ""));
}
