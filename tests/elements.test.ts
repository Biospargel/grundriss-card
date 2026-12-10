import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fixtures from "./fixtures-elements.json";
import { click, entity, html, makeHass, mount, overlayRoot } from "./helpers";
import type { HassEntity } from "../src/elements/types";

type Cfg = Record<string, unknown> & { type: string };

/** Alle Entitäten, die in einer Konfiguration vorkommen, mit einem Zustand anlegen. */
function statesFor(cfg: Cfg, state: string): HassEntity[] {
  const ids = new Set<string>();
  const walk = (o: unknown, key?: string): void => {
    if (typeof o === "string" && ["entity", "cover", "limit"].includes(key ?? "")) ids.add(o);
    else if (Array.isArray(o)) o.forEach((x) => (typeof x === "string" && key === "group" ? ids.add(x) : walk(x, key)));
    else if (o && typeof o === "object") Object.entries(o).forEach(([k, v]) => walk(v, k));
  };
  walk(cfg);
  return [...ids].map((id) => {
    const domain = id.split(".")[0];
    if (id.startsWith("sensor.")) return entity(id, "12", { unit_of_measurement: "W", device_class: "power" });
    return entity(id, domain === "cover" ? "open" : state, domain === "cover" ? { current_position: 40 } : {});
  });
}

beforeEach(() => {
  document.body.innerHTML = "";
});
afterEach(() => vi.useRealTimers());

describe("echte Konfigurationen aus dem Dashboard", () => {
  const configs = fixtures as Cfg[];
  it("enthält alle fünf Element-Arten", () => {
    expect(new Set(configs.map((c) => c.type)).size).toBe(5);
  });
  for (const state of ["on", "off", "unavailable"]) {
    it(`werden alle ohne Fehler eingerichtet und gezeichnet (Zustand ${state})`, () => {
      for (const cfg of configs) {
        const tag = cfg.type.replace("custom:", "");
        const hass = makeHass(statesFor(cfg, state));
        for (const width of [0, 390]) {
          const el = mount(tag, cfg, hass, width);
          expect(el.shadowRoot, `${tag} ohne Shadow-Root`).toBeTruthy();
        }
      }
    });
  }
});

describe("Konfiguration prüfen", () => {
  it.each([
    ["grundriss-chip", {}],
    ["grundriss-icon", {}],
    ["grundriss-open", { kind: "door", w: -3, entity: "binary_sensor.x" }],
    ["grundriss-open", {}],
    ["grundriss-cone", {}],
    ["grundriss-cone", { entity: "binary_sensor.x", angle: 900 }],
    ["grundriss-room", { entity: "binary_sensor.x", d: "<script>", vb: [0, 0, 1, 1] }],
    ["grundriss-room", { entity: "binary_sensor.x", d: "M0 0h1z", vb: [0, 0, 1] }],
  ])("%s wirft bei ungültiger Konfiguration %j", (tag, cfg) => {
    const el = document.createElement(tag) as HTMLElement & { setConfig(c: unknown): void };
    expect(() => el.setConfig(cfg)).toThrow();
  });

  it("wirft ohne Konfiguration", () => {
    const el = document.createElement("grundriss-icon") as HTMLElement & { setConfig(c: unknown): void };
    expect(() => el.setConfig(undefined)).toThrow();
  });
});

describe("Sicherheit: nichts aus Konfiguration oder HA wird als HTML ausgeführt", () => {
  it("escaped Namen, Farben und Symbole", () => {
    const hass = makeHass([
      entity("sensor.t", "21", { device_class: "temperature", unit_of_measurement: "<img src=x onerror=alert(1)>" }),
    ]);
    const chip = mount("grundriss-chip", { entities: [{ entity: "sensor.t", color: "red;background:url(javascript:alert(1))", icon: 'x" onload="alert(1)' }] }, hass);
    expect(html(chip)).not.toContain("<img");
    expect(html(chip)).not.toContain("javascript:");
    expect(html(chip)).not.toContain("onload=");
  });

  it("escaped den Titel im Auswahl-Fenster", () => {
    const hass = makeHass([entity("switch.a", "on", { friendly_name: '"><script>alert(1)</script>' })]);
    const el = mount("grundriss-icon", { entity: "switch.a", tap_action: { action: "popup" } }, hass);
    click(el);
    expect(overlayRoot()?.innerHTML).not.toContain("<script>");
  });
});

describe("Bedienung", () => {
  it("Antippen öffnet die Details (more-info)", () => {
    const hass = makeHass([entity("light.a", "off")]);
    const el = mount("grundriss-icon", { entity: "light.a" }, hass);
    const seen = vi.fn();
    el.addEventListener("hass-more-info", (e) => seen((e as CustomEvent).detail));
    click(el);
    expect(seen).toHaveBeenCalledWith({ entityId: "light.a" });
  });

  it("Antippen schaltet bei toggle", () => {
    const hass = makeHass([entity("light.a", "off")]);
    click(mount("grundriss-icon", { entity: "light.a", tap_action: { action: "toggle" } }, hass));
    expect(hass.callService).toHaveBeenCalledWith("homeassistant", "toggle", { entity_id: "light.a" });
  });

  it("Gruppe: ist eines an, gehen alle aus – sonst alle an", () => {
    const cfg = { entity: "light.a", group: ["light.b", "light.c"], tap_action: { action: "toggle" } };
    const on = makeHass([entity("light.a", "off"), entity("light.b", "on"), entity("light.c", "off")]);
    click(mount("grundriss-icon", cfg, on));
    expect(on.callService).toHaveBeenCalledWith("homeassistant", "turn_off", { entity_id: ["light.a", "light.b", "light.c"] });
    const off = makeHass([entity("light.a", "off"), entity("light.b", "off"), entity("light.c", "off")]);
    click(mount("grundriss-icon", cfg, off));
    expect(off.callService).toHaveBeenCalledWith("homeassistant", "turn_on", { entity_id: ["light.a", "light.b", "light.c"] });
  });

  it("Halten löst hold_action aus und das folgende click wird verschluckt", () => {
    vi.useFakeTimers();
    const hass = makeHass([entity("light.a", "off")]);
    const el = mount("grundriss-icon", { entity: "light.a", tap_action: { action: "toggle" }, hold_action: { action: "more-info" } }, hass);
    const info = vi.fn();
    el.addEventListener("hass-more-info", info);
    el.dispatchEvent(new Event("pointerdown"));
    vi.advanceTimersByTime(600);
    click(el);
    expect(info).toHaveBeenCalledTimes(1);
    expect(hass.callService).not.toHaveBeenCalled();
  });

  it("Doppeltippen löst nur die Doppel-Aktion aus, Einzeltippen erst nach der Wartezeit", () => {
    vi.useFakeTimers();
    const hass = makeHass([entity("light.a", "off")]);
    const el = mount("grundriss-icon", { entity: "light.a", tap_action: { action: "toggle" }, double_tap_action: { action: "more-info" } }, hass);
    const info = vi.fn();
    el.addEventListener("hass-more-info", info);
    click(el);
    click(el);
    vi.advanceTimersByTime(400);
    expect(info).toHaveBeenCalledTimes(1);
    expect(hass.callService).not.toHaveBeenCalled();
    click(el);
    vi.advanceTimersByTime(400);
    expect(hass.callService).toHaveBeenCalledTimes(1);
  });

  it("ist per Tastatur bedienbar (Fokus, Rolle, Enter/Leertaste)", () => {
    const hass = makeHass([entity("light.a", "off", { friendly_name: "Lampe" })]);
    const el = mount("grundriss-icon", { entity: "light.a", tap_action: { action: "toggle" } }, hass);
    expect(el.getAttribute("role")).toBe("button");
    expect(el.tabIndex).toBe(0);
    expect(el.getAttribute("aria-label")).toBe("Lampe");
    el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    el.dispatchEvent(new KeyboardEvent("keydown", { key: " " }));
    expect(hass.callService).toHaveBeenCalledTimes(2);
  });

  it("Erfassungsbereich und Lüften-Raum sind nicht fokussierbar", () => {
    const hass = makeHass([entity("binary_sensor.m", "on")]);
    const cone = mount("grundriss-cone", { entity: "binary_sensor.m" }, hass);
    expect(cone.hasAttribute("tabindex")).toBe(false);
    expect(cone.hasAttribute("role")).toBe(false);
  });

  it("zeichnet nur neu, wenn sich eine betroffene Entität ändert", () => {
    const a = entity("light.a", "off");
    const hass = makeHass([a, entity("light.other", "off")]);
    const el = mount("grundriss-icon", { entity: "light.a" }, hass);
    const before = el.shadowRoot!.querySelector(".i");
    el.hass = { ...hass, states: { ...hass.states, "light.other": entity("light.other", "on") } };
    expect(el.shadowRoot!.querySelector(".i")).toBe(before);
    el.hass = { ...hass, states: { ...hass.states, "light.a": entity("light.a", "on") } };
    expect(el.shadowRoot!.querySelector(".i")).not.toBe(before);
  });
});

describe("Auswahl-Fenster", () => {
  const hass = () =>
    makeHass([
      entity("switch.s1", "on", { friendly_name: "Steckdose 1" }),
      entity("switch.s2", "off", { friendly_name: "Steckdose 2" }),
      entity("sensor.s1_power", "40", { device_class: "power", unit_of_measurement: "W" }),
      entity("cover.r", "open", { friendly_name: "Rollladen", current_position: 30 }),
    ]);

  it("zeigt Summe, schaltet einzeln und alle zusammen", () => {
    const h = hass();
    const el = mount("grundriss-icon", { entity: "switch.s1", group: ["switch.s2"], icon: "mdi:power-socket-de", tap_action: { action: "popup" } }, h);
    click(el);
    const root = overlayRoot()!;
    expect(root.querySelector("[role=dialog]")).toBeTruthy();
    expect(root.querySelector(".h")?.textContent).toContain("Steckdosen");
    root.querySelector<HTMLElement>("[data-e='switch.s2']")!.click();
    expect(h.callService).toHaveBeenCalledWith("homeassistant", "toggle", { entity_id: "switch.s2" });
    root.querySelector<HTMLElement>(".all")!.click();
    expect(h.callService).toHaveBeenCalledWith("homeassistant", "turn_off", { entity_id: ["switch.s1", "switch.s2"] });
  });

  it("bedient Rollläden mit Auf / Stopp / Zu", () => {
    const h = hass();
    click(mount("grundriss-icon", { entity: "cover.r", tap_action: { action: "popup" } }, h));
    const root = overlayRoot()!;
    expect(root.textContent).toContain("30 % offen");
    root.querySelector<HTMLElement>("[data-a=close_cover]")!.click();
    expect(h.callService).toHaveBeenCalledWith("cover", "close_cover", { entity_id: "cover.r" });
  });

  it("spricht Englisch, wenn HA Englisch ist", () => {
    const h = makeHass([entity("switch.s1", "on")], { language: "en" });
    click(mount("grundriss-icon", { entity: "switch.s1", group: ["switch.s1"], tap_action: { action: "popup" } }, h));
    expect(overlayRoot()!.textContent).toContain("Sockets");
  });

  it("schließt mit Escape und öffnet nicht doppelt", () => {
    const h = hass();
    const el = mount("grundriss-icon", { entity: "switch.s1", tap_action: { action: "popup" } }, h);
    click(el);
    click(el);
    expect([...document.body.children].filter((c) => (c as HTMLElement).style?.zIndex === "9999")).toHaveLength(1);
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect([...document.body.children].filter((c) => (c as HTMLElement).style?.zIndex === "9999")).toHaveLength(0);
  });

  it("aktualisiert sich live und wird mit dem Element entfernt", () => {
    const h = hass();
    const el = mount("grundriss-icon", { entity: "switch.s1", tap_action: { action: "popup" } }, h);
    click(el);
    el.hass = { ...h, states: { ...h.states, "switch.s1": entity("switch.s1", "off", { friendly_name: "Steckdose 1" }) } };
    expect(overlayRoot()!.querySelector(".r")?.classList.contains("on")).toBe(false);
    el.remove();
    expect(overlayRoot()).toBeNull();
  });
});

describe("Bestätigen-Fenster", () => {
  it("löst nach „Geleert“ die konfigurierte Aktion aus", () => {
    const h = makeHass([entity("binary_sensor.post", "on", { friendly_name: "Briefkasten" })]);
    const el = mount("grundriss-icon", { entity: "binary_sensor.post", icon: "mdi:mailbox", tap_action: { action: "confirm" } }, h);
    click(el);
    const root = overlayRoot()!;
    expect(root.textContent).toContain("Post ist da");
    root.querySelector<HTMLElement>(".ok")!.click();
    expect(h.callService).toHaveBeenCalledWith("homeassistant", "turn_off", { entity_id: "binary_sensor.post" });
    expect(overlayRoot()).toBeNull();
  });

  it("zeigt bei „aus“ nur Schließen", () => {
    const h = makeHass([entity("binary_sensor.post", "off")]);
    click(mount("grundriss-icon", { entity: "binary_sensor.post", icon: "mdi:mailbox", tap_action: { action: "confirm" } }, h));
    expect(overlayRoot()!.querySelector(".ok")).toBeNull();
    expect(overlayRoot()!.textContent).toContain("Keine neue Post");
  });
});

describe("Offen-Anzeige", () => {
  it("Tür: Blatt schwingt auf, wenn der Kontakt offen ist", () => {
    const h = makeHass([entity("binary_sensor.t", "off")]);
    const el = mount("grundriss-open", { entity: "binary_sensor.t", kind: "door", w: 90, t: 30, rot: 0, swing: "l", side: "i" }, h);
    expect(el.shadowRoot!.querySelector(".d")!.classList.contains("open")).toBe(false);
    el.hass = makeHass([entity("binary_sensor.t", "on")]);
    expect(el.shadowRoot!.querySelector(".d")!.classList.contains("open")).toBe(true);
  });

  it("Fenster: unsichtbar wenn zu, gelb wenn offen", () => {
    const el = mount("grundriss-open", { entity: "binary_sensor.f" }, makeHass([entity("binary_sensor.f", "off")]));
    expect(el.style.display).toBe("none");
    el.hass = makeHass([entity("binary_sensor.f", "on")]);
    expect(el.style.display).toBe("");
  });

  it("blinkt erst nach der erlaubten Dauer – und nur mit konfigurierter Grenze", () => {
    const longAgo = new Date(Date.now() - 30 * 60000).toISOString();
    const states = [entity("binary_sensor.f", "on", {}, longAgo), entity("sensor.max", "20")];
    const withLimit = mount("grundriss-open", { entity: "binary_sensor.f", limit: "sensor.max" }, makeHass(states));
    expect(html(withLimit)).toContain('class="b long"');
    const without = mount("grundriss-open", { entity: "binary_sensor.f" }, makeHass(states));
    expect(html(without)).not.toContain("long\"");
    const young = mount("grundriss-open", { entity: "binary_sensor.f", limit: "sensor.max" }, makeHass([entity("binary_sensor.f", "on"), entity("sensor.max", "20")]));
    expect(html(young)).not.toContain('class="b long"');
  });

  it("beendet seinen Timer beim Entfernen", () => {
    vi.useFakeTimers();
    const el = mount("grundriss-open", { entity: "binary_sensor.f", limit: "sensor.max" }, makeHass([entity("binary_sensor.f", "on"), entity("sensor.max", "20")]));
    expect(vi.getTimerCount()).toBeGreaterThan(0);
    el.remove();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("Rollladen: Lamellen zeigen die Position", () => {
    const el = mount(
      "grundriss-open",
      { entity: "binary_sensor.f", cover: "cover.r", vert: true },
      makeHass([entity("binary_sensor.f", "off"), entity("cover.r", "open", { current_position: 25 })]),
    );
    expect(el.shadowRoot!.querySelector<HTMLElement>(".s")!.style.height).toBe("75%");
    expect(el.shadowRoot!.querySelector(".p")!.textContent).toBe("75 % zu");
  });
});

describe("Erfassungsbereich und Raum", () => {
  it("Cone: nur bei Aktivität sichtbar mit show=active", () => {
    const el = mount("grundriss-cone", { entity: "binary_sensor.m", show: "active", dir: 90, angle: 120 }, makeHass([entity("binary_sensor.m", "off")]));
    expect(el.style.display).toBe("none");
    el.hass = makeHass([entity("binary_sensor.m", "on")]);
    expect(el.style.display).toBe("");
  });

  it("Raum: leuchtet nur, wenn gelüftet werden soll, und beschriftet auf Deutsch / Englisch", () => {
    const cfg = { entity: "binary_sensor.lueften", d: "M0 0h10v10z", vb: [0, 0, 10, 10], label: [5, 5, 12] };
    const off = mount("grundriss-room", cfg, makeHass([entity("binary_sensor.lueften", "off")]));
    expect(off.style.display).toBe("none");
    const de = mount("grundriss-room", cfg, makeHass([entity("binary_sensor.lueften", "on")]));
    expect(html(de)).toContain("Lüften");
    const en = mount("grundriss-room", cfg, makeHass([entity("binary_sensor.lueften", "on")], { language: "en" }));
    expect(html(en)).toContain("Ventilate");
  });
});

describe("Werte", () => {
  it("blendet nicht verfügbare Werte aus und versteckt leere Blöcke", () => {
    const h = makeHass([entity("sensor.a", "unavailable"), entity("sensor.b", "5", { unit_of_measurement: "°C", device_class: "temperature" })]);
    const chip = mount("grundriss-chip", { entities: ["sensor.a", "sensor.b"] }, h);
    expect(html(chip)).toContain("5 °C");
    expect(html(chip).match(/class="v"/g)).toHaveLength(1);
    const empty = mount("grundriss-chip", { entities: ["sensor.a"] }, h);
    expect(empty.style.display).toBe("none");
  });

  it("nutzt die Formatierung von Home Assistant, wenn vorhanden", () => {
    const h = makeHass([entity("sensor.b", "5.123")], { formatEntityState: (s) => `~${Number(s.state).toFixed(1)}` });
    expect(html(mount("grundriss-chip", { entities: ["sensor.b"] }, h))).toContain("~5.1");
  });

  it("skaliert mit der Kartenbreite (Plan-Einheiten), innerhalb lesbarer Grenzen", () => {
    const h = makeHass([entity("sensor.b", "5")]);
    const mid1 = html(mount("grundriss-chip", { vbw: 800, fu: 18, entities: ["sensor.b"] }, h, 500));
    const mid2 = html(mount("grundriss-chip", { vbw: 800, fu: 18, entities: ["sensor.b"] }, h, 600));
    expect(mid1).toContain("font:600 11.3px");
    expect(mid2).toContain("font:600 13.5px");
    // sehr schmale/breite Karten werden auf eine lesbare Pixelgröße begrenzt (9–15px)
    const small = html(mount("grundriss-chip", { vbw: 800, fu: 30, entities: ["sensor.b"] }, h, 100));
    const big = html(mount("grundriss-chip", { vbw: 800, fu: 30, entities: ["sensor.b"] }, h, 800));
    expect(small).toContain("font:600 9.0px");
    expect(big).toContain("font:600 15.0px");
  });
});
