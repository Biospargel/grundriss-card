import { esc, formatState, findPowerSensor, safeIcon } from "./util";
import { TOGGLE_DOMAINS, isOn } from "./const";
import { t } from "./i18n";
import type { ActionConfig, HassEntity, HomeAssistant } from "./types";

/** Ein offenes Fenster über dem Dashboard; wird bei jeder Änderung von hass neu gezeichnet. */
export interface Overlay {
  update(hass: HomeAssistant): void;
  close(): void;
}

interface OverlayOptions {
  hass: HomeAssistant;
  /** Wird mit dem Shadow-Root gefüllt und bei jedem hass-Update erneut aufgerufen. */
  draw(root: ShadowRoot, hass: HomeAssistant, close: () => void): void;
  onClose(): void;
}

/** Gemeinsames Gerüst: Host-Element, Escape, Fokus – damit Auswahl- und Bestätigungsfenster sich gleich verhalten. */
export function openOverlay(opts: OverlayOptions): Overlay {
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;inset:0;z-index:9999";
  const root = host.attachShadow({ mode: "open" });
  const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  document.body.appendChild(host);
  let closed = false;
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === "Escape") close();
  };
  const close = (): void => {
    if (closed) return;
    closed = true;
    host.remove();
    document.removeEventListener("keydown", onKey);
    opts.onClose();
    previous?.focus?.();
  };
  document.addEventListener("keydown", onKey);
  const update = (hass: HomeAssistant): void => {
    opts.draw(root, hass, close);
    const dialog = root.querySelector<HTMLElement>("[role=dialog]");
    if (dialog && !dialog.contains(root.activeElement)) {
      dialog.tabIndex = -1;
      dialog.focus({ preventScroll: true });
    }
  };
  update(opts.hass);
  return { update, close };
}

const dom = (entityId: string): string => entityId.split(".")[0] ?? "";
const nameOf = (hass: HomeAssistant, entityId: string): string =>
  (hass.states[entityId]?.attributes.friendly_name ?? entityId).replace(/_/g, " ");

function mountIcon(box: HTMLElement, hass: HomeAssistant, entityId: string, forced: string): void {
  const state = hass.states[entityId];
  let el: HTMLElement & { hass?: HomeAssistant; stateObj?: HassEntity; icon?: string };
  if (state && customElements.get("ha-state-icon")) {
    el = document.createElement("ha-state-icon");
    el.hass = hass;
    el.stateObj = state;
    if (forced) el.icon = forced;
  } else {
    el = document.createElement("ha-icon");
    el.icon = forced || safeIcon(state?.attributes.icon) || "mdi:checkbox-blank-circle";
  }
  box.appendChild(el);
}

const BASE_CSS = `
  .bg{position:fixed;inset:0;background:rgba(0,0,0,.5);display:grid;place-items:center;font-family:var(--ha-font-family-body,Roboto,sans-serif)}
  .card{background:var(--card-background-color,#1f2329);color:var(--primary-text-color,#e3e8ee);border-radius:16px;box-shadow:0 12px 40px rgba(0,0,0,.5);outline:none}
  button{font:inherit}
  button:focus-visible{outline:2px solid var(--primary-color,#03a9f4);outline-offset:2px}`;

/* ---------- Auswahl-Fenster: Steckdosen, Lampen, Rollläden einzeln bedienen ---------- */

export interface PopupSource {
  entities: string[];
  /** Öffnet den Detaildialog von Home Assistant; muss vom Element aus gesendet werden, damit das Event HA erreicht. */
  moreInfo: (entityId: string) => void;
  title?: string;
  icon?: string;
}

export function openPopup(hass: HomeAssistant, src: PopupSource, onClose: () => void): Overlay | null {
  const all = src.entities.filter(Boolean);
  if (!all.length) return null;
  const toggles = all.filter((e) => TOGGLE_DOMAINS.has(dom(e)));
  const power = new Map(all.map((e) => [e, findPowerSensor(hass, e)] as const));
  const callService = (d: string, s: string, data: Record<string, unknown>): void => void hass.callService(d, s, data);
  return openOverlay({
    hass,
    onClose,
    draw(root, h, close) {
      let total = 0;
      let anyOn = false;
      const rows = all
        .map((e) => {
          const st = h.states[e];
          const d = dom(e);
          const on = isOn(st?.state);
          const unreachable = !st || st.state === "unavailable";
          const name = esc(nameOf(h, e));
          if (d === "cover") {
            const pos = st?.attributes.current_position;
            const text = unreachable
              ? t(h, "unreachable")
              : typeof pos === "number"
                ? pos >= 100 ? t(h, "cover_open") : pos <= 0 ? t(h, "cover_closed") : t(h, "cover_percent_open", { n: pos })
                : st ? formatState(h, st) : "";
            const btn = (action: string, icon: string, label: string): string =>
              `<button data-e="${esc(e)}" data-a="${action}" aria-label="${esc(label)}"><ha-icon icon="${icon}"></ha-icon></button>`;
            return `<div class="r c ${on ? "on" : ""}"><span class="ic" data-i="${esc(e)}"></span><span class="n">${name}<small>${esc(text)}</small></span>
              <span class="cb">${btn("open_cover", "mdi:arrow-up", t(h, "cover_up"))}${btn("stop_cover", "mdi:stop", t(h, "cover_stop"))}${btn("close_cover", "mdi:arrow-down", t(h, "cover_down"))}</span></div>`;
          }
          if (TOGGLE_DOMAINS.has(d)) {
            const ps = power.get(e);
            const w = ps ? parseFloat(h.states[ps]?.state ?? "") : NaN;
            if (!isNaN(w)) total += w;
            if (on) anyOn = true;
            const watts = ps && h.states[ps] && !isNaN(w) ? esc(formatState(h, h.states[ps] as HassEntity)) : "";
            return `<button class="r t1 ${on ? "on" : ""}" data-e="${esc(e)}" data-a="toggle"><span class="ic" data-i="${esc(e)}"></span><span class="n">${name}${unreachable ? `<small>${esc(t(h, "unreachable"))}</small>` : ""}</span><span class="w">${watts}</span><span class="t"><i></i></span></button>`;
          }
          return `<button class="r ${on ? "on" : ""}" data-e="${esc(e)}" data-a="info"><span class="ic" data-i="${esc(e)}"></span><span class="n">${name}</span><span class="w s">${st ? esc(formatState(h, st)) : ""}</span></button>`;
        })
        .join("");
      const onlySockets = all.every((e) => dom(e) === "switch") && (!src.icon || /socket/.test(src.icon));
      const title = src.title ?? (all.length === 1 ? nameOf(h, all[0] as string) : onlySockets ? t(h, "sockets") : t(h, "devices"));
      root.innerHTML = `<style>${BASE_CSS}
        .card{width:min(420px,calc(100vw - 32px));max-height:80vh;overflow:auto;padding:14px}
        .h{display:flex;align-items:center;gap:8px;margin:2px 4px 10px;font-weight:600;font-size:17px}
        .h .s{flex:1}.h small{font-weight:500;opacity:.7;font-size:14px}
        .x{border:0;background:none;color:inherit;font-size:22px;cursor:pointer;line-height:1;padding:4px 8px}
        .r{display:flex;align-items:center;gap:10px;width:100%;box-sizing:border-box;border:0;border-radius:12px;background:rgba(127,127,127,.12);color:inherit;padding:12px;margin:6px 0;cursor:pointer;text-align:left}
        .r.c{cursor:default}
        .ic{display:grid;place-items:center;width:26px;height:26px;flex:none}
        .ic ha-state-icon,.ic ha-icon{--mdc-icon-size:26px;color:var(--state-icon-color,#44739e)}
        .r.on .ic ha-state-icon,.r.on .ic ha-icon{color:var(--state-active-color,#ffc107)}
        .r .n{flex:1;font-size:15px;display:flex;flex-direction:column}.r .n small{font-size:13px;opacity:.7;margin-top:2px}
        .r .w{font-variant-numeric:tabular-nums;font-weight:600;color:#ffd54f;font-size:15px}.r .w.s{color:inherit;opacity:.85;font-weight:500}
        .t{width:42px;height:24px;border-radius:12px;background:rgba(127,127,127,.4);position:relative;flex:none;transition:background .2s}
        .t i{position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;transition:left .2s}
        .r.on .t{background:#ffc107}.r.on .t i{left:21px}
        .cb{display:flex;gap:6px;flex:none}
        .cb button{width:40px;height:36px;border:0;border-radius:10px;background:rgba(127,127,127,.22);color:inherit;cursor:pointer;display:grid;place-items:center}
        .cb button:active{background:#ffc107;color:#1a1300}
        .cb ha-icon{--mdc-icon-size:22px}
        .all{width:100%;margin-top:6px;border:1px solid rgba(127,127,127,.4);border-radius:10px;background:none;color:inherit;padding:10px;cursor:pointer}
        @media (prefers-reduced-motion:reduce){.t,.t i{transition:none}}
      </style><div class="bg"><div class="card" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="h"><span class="s">${esc(title)}</span><small>${total ? Math.round(total) + " W" : ""}</small><button class="x" aria-label="${esc(t(h, "close"))}">×</button></div>
        ${rows}${toggles.length > 1 ? `<button class="all">${esc(anyOn ? t(h, "all_off") : t(h, "all_on"))}</button>` : ""}</div></div>`;
      root.querySelectorAll<HTMLElement>(".ic").forEach((box) => {
        const e = box.dataset.i ?? "";
        mountIcon(box, h, e, src.icon && dom(e) === "switch" ? safeIcon(src.icon) : "");
      });
      root.querySelector<HTMLElement>(".bg")?.addEventListener("click", (ev) => {
        if ((ev.target as HTMLElement).classList.contains("bg")) close();
      });
      root.querySelector<HTMLElement>(".x")?.addEventListener("click", close);
      root.querySelectorAll<HTMLElement>("[data-a]").forEach((b) =>
        b.addEventListener("click", (ev) => {
          ev.stopPropagation();
          const e = b.dataset.e ?? "";
          const a = b.dataset.a;
          if (a === "toggle") callService("homeassistant", "toggle", { entity_id: e });
          else if (a === "info") {
            close();
            src.moreInfo(e);
          } else if (a) callService("cover", a, { entity_id: e });
        }),
      );
      root.querySelector<HTMLElement>(".all")?.addEventListener("click", () =>
        callService("homeassistant", anyOn ? "turn_off" : "turn_on", { entity_id: toggles }),
      );
    },
  });
}

/* ---------- Bestätigen-Fenster (z. B. „Briefkasten geleert“) ---------- */

export interface ConfirmSource {
  entity: string;
  title?: string;
  icon?: string;
  values: string[];
  action: ActionConfig;
}

export function openConfirm(hass: HomeAssistant, src: ConfirmSource, onClose: () => void): Overlay {
  const { entity, action: a } = src;
  const mail = /mailbox/.test(src.icon ?? "");
  return openOverlay({
    hass,
    onClose,
    draw(root, h, close) {
      const st = h.states[entity];
      const on = isOn(st?.state);
      const v = src.values
        .map((e) => h.states[e])
        .filter((s): s is HassEntity => !!s && s.state !== "unknown" && s.state !== "unavailable")
        .map((s) => formatState(h, s))
        .join(" · ");
      const title = a.title ?? src.title ?? st?.attributes.friendly_name ?? "";
      const text = on
        ? (a.text ?? (mail ? (v ? t(h, "mail_since", { v }) : t(h, "mail_here")) : v || t(h, "is_on"))).replace("{v}", v)
        : (a.empty ?? (mail ? t(h, "mail_none") : t(h, "nothing_to_do")));
      const okLabel = a.confirm ?? (mail ? t(h, "mail_done") : t(h, "done"));
      root.innerHTML = `<style>${BASE_CSS}
        .card{width:min(360px,calc(100vw - 40px));border-radius:20px;padding:22px 18px 16px;text-align:center}
        ha-icon{--mdc-icon-size:46px;color:${on ? "#ffc107" : "var(--secondary-text-color,#93a0ad)"}}
        .t{font-size:18px;font-weight:600;margin:8px 0 2px}.s{font-size:15px;opacity:.8;margin-bottom:18px}
        .row{display:flex;gap:10px}
        button{flex:1;border:0;border-radius:12px;padding:13px;font-size:16px;font-weight:600;cursor:pointer}
        .ok{background:#ffc107;color:#1a1300}.no{background:rgba(127,127,127,.18);color:inherit}
      </style><div class="bg"><div class="card" role="dialog" aria-modal="true" aria-label="${esc(title)}"><ha-icon icon="${esc(safeIcon(src.icon) || "mdi:check-circle-outline")}"></ha-icon><div class="t">${esc(title)}</div><div class="s">${esc(text)}</div>
        <div class="row">${on ? `<button class="no">${esc(t(h, "cancel"))}</button><button class="ok">${esc(okLabel)}</button>` : `<button class="no">${esc(t(h, "close"))}</button>`}</div></div></div>`;
      root.querySelector<HTMLElement>(".bg")?.addEventListener("click", (ev) => {
        if ((ev.target as HTMLElement).classList.contains("bg")) close();
      });
      root.querySelector<HTMLElement>(".no")?.addEventListener("click", close);
      root.querySelector<HTMLElement>(".ok")?.addEventListener("click", () => {
        const [domain, service] = (a.perform_action ?? "homeassistant.turn_off").split(".");
        if (domain && service) void h.callService(domain, service, { entity_id: a.target?.entity_id ?? entity });
        close();
      });
    },
  });
}
