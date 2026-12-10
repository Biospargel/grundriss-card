import { isOn } from "./const";
import { openConfirm, openPopup, type Overlay } from "./overlay";
import { formatState, valueEntity } from "./util";
import type { ActionConfig, BaseConfig, HomeAssistant } from "./types";

const HOLD_MS = 500;
const DOUBLE_TAP_MS = 280;
const MOVE_TOLERANCE_PX = 10;

/**
 * Gemeinsame Basis aller Grundriss-Elemente: Konfiguration, hass-Updates, Skalierung mit dem Plan,
 * Antippen / Halten / Doppeltippen, Tastaturbedienung und die Aktionen (schalten, Details, Auswahl, Bestätigen).
 */
export abstract class GrundrissElement<C extends BaseConfig = BaseConfig> extends HTMLElement {
  protected _c: C | undefined;
  protected _h: HomeAssistant | undefined;
  protected _overlay: Overlay | null = null;
  private _observer: ResizeObserver | null = null;
  private _parentWidth = 0;

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._setupGestures();
  }

  /** Schaltet das Element bedienbar (Fokus, Rolle). Rein dekorative Elemente (Erfassungsbereich, Raum) überschreiben das. */
  protected interactive(): boolean {
    return true;
  }

  /** Prüft die Konfiguration und wirft bei Fehlern – Home Assistant zeigt dann eine verständliche Fehlerkarte. */
  protected abstract validate(config: C): void;
  protected abstract _render(): void;

  setConfig(config: C): void {
    if (!config || typeof config !== "object") throw new Error("Konfiguration fehlt / config is missing");
    this.validate(config);
    this._c = config;
    if (this.interactive()) {
      this.setAttribute("role", "button");
      this.tabIndex = 0;
    }
    this._render();
  }

  set hass(hass: HomeAssistant) {
    const old = this._h;
    this._h = hass;
    this._overlay?.update(hass);
    if (!old || this._ents().some((e) => old.states[e] !== hass.states[e])) this._render();
  }
  get hass(): HomeAssistant | undefined {
    return this._h;
  }

  connectedCallback(): void {
    const parent = this.parentElement;
    if (!parent || this._observer || typeof ResizeObserver === "undefined") return;
    this._observer = new ResizeObserver(() => {
      const w = parent.clientWidth;
      if (w && w !== this._parentWidth) {
        this._parentWidth = w;
        this._render();
      }
    });
    this._observer.observe(parent);
  }

  disconnectedCallback(): void {
    this._observer?.disconnect();
    this._observer = null;
    this._overlay?.close();
  }

  /** Pixel pro Plan-Einheit = Breite der Karte / Breite des Plans – alles wächst mit dem Grundriss. */
  protected _u(): number {
    const width = this.parentElement?.clientWidth ?? 0;
    const vbw = (this._c as { vbw?: number } | undefined)?.vbw;
    return vbw && width ? width / vbw : 0;
  }

  /** Größenfaktor aller Anzeigen, per Theme-Variable --grundriss-scale änderbar (Standard 1.35). */
  protected _scale(): number {
    let v = NaN;
    try {
      v = parseFloat(getComputedStyle(this).getPropertyValue("--grundriss-scale"));
    } catch {
      /* ohne Layout-Engine: Standard */
    }
    return v > 0 ? v : 1.35;
  }

  /** Alle Entitäten, deren Änderung ein Neuzeichnen auslöst. */
  protected _ents(): string[] {
    const c = this._c;
    if (!c) return [];
    const list = c.entities ? c.entities.map(valueEntity) : c.entity ? [c.entity] : [];
    return list.concat(c.group ?? [], (c.values ?? []).map(valueEntity), c.cover ? [c.cover] : []);
  }

  protected _fmt(state: Parameters<typeof formatState>[1]): string {
    return this._h ? formatState(this._h, state) : state.state;
  }

  /* ---------- Gesten ---------- */

  private _setupGestures(): void {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let held = false;
    let last = 0;
    let single: ReturnType<typeof setTimeout> | undefined;
    let sx = 0;
    let sy = 0;
    this.addEventListener("pointerdown", (e) => {
      held = false;
      sx = e.clientX;
      sy = e.clientY;
      clearTimeout(timer);
      timer = setTimeout(() => {
        held = true;
        this._act("hold_action");
        navigator.vibrate?.(30);
      }, HOLD_MS);
    });
    this.addEventListener("pointermove", (e) => {
      if (Math.hypot(e.clientX - sx, e.clientY - sy) > MOVE_TOLERANCE_PX) clearTimeout(timer);
    });
    for (const type of ["pointerup", "pointercancel", "pointerleave"]) this.addEventListener(type, () => clearTimeout(timer));
    this.addEventListener("contextmenu", (e) => e.preventDefault());
    this.addEventListener("click", (e) => {
      e.stopPropagation();
      if (held) {
        held = false;
        return;
      }
      const dbl = this._c?.double_tap_action;
      if (!dbl || dbl.action === "none" || !dbl.action) {
        this._act("tap_action");
        return;
      }
      const now = Date.now();
      if (now - last < DOUBLE_TAP_MS) {
        clearTimeout(single);
        last = 0;
        this._act("double_tap_action");
        return;
      }
      last = now;
      single = setTimeout(() => this._act("tap_action"), DOUBLE_TAP_MS);
    });
    this.addEventListener("keydown", (e) => {
      if (!this.interactive()) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        this._act("tap_action");
      }
    });
  }

  /* ---------- Aktionen ---------- */

  protected _act(kind: "tap_action" | "hold_action" | "double_tap_action"): void {
    const c = this._c;
    const hass = this._h;
    if (!c || !hass) return;
    const fallback: ActionConfig = kind === "tap_action" ? { action: "more-info" } : { action: kind === "hold_action" ? "more-info" : "none" };
    const a = c[kind] ?? fallback;
    const action = a.action ?? "none";
    const entity = a.entity ?? c.entity ?? this._ents()[0];
    if (action === "none") return;
    if (action === "popup") return this._popup();
    if (action === "confirm") return this._confirm(a);
    if (action === "navigate") {
      if (a.navigation_path) {
        history.pushState(null, "", a.navigation_path);
        window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
      }
      return;
    }
    if (!entity) return;
    if (action === "toggle" && c.group?.length && !a.entity) {
      // Gruppe gemeinsam: ist eines an → alle aus, sonst alle an
      const all = [c.entity, ...c.group].filter((e): e is string => !!e);
      const anyOn = all.some((e) => isOn(hass.states[e]?.state));
      void hass.callService("homeassistant", anyOn ? "turn_off" : "turn_on", { entity_id: all });
      return;
    }
    if (action === "toggle") void hass.callService("homeassistant", "toggle", { entity_id: entity });
    else this._moreInfo(entity);
  }

  protected _moreInfo(entityId: string): void {
    this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true }));
  }

  private _popup(): void {
    const c = this._c;
    const hass = this._h;
    if (!c || !hass || this._overlay) return;
    this._overlay = openPopup(
      hass,
      { entities: [c.entity, ...(c.group ?? [])].filter((e): e is string => !!e), title: c.title, icon: c.icon, moreInfo: (e) => this._moreInfo(e) },
      () => (this._overlay = null),
    );
  }

  private _confirm(action: ActionConfig): void {
    const c = this._c;
    const hass = this._h;
    if (!c?.entity || !hass || this._overlay) return;
    this._overlay = openConfirm(
      hass,
      { entity: c.entity, title: c.title, icon: c.icon, values: (c.values ?? []).map(valueEntity), action },
      () => (this._overlay = null),
    );
  }
}
