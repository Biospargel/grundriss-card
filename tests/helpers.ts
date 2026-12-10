import { vi } from "vitest";
import "../src/elements/index";
import type { HassEntity, HomeAssistant } from "../src/elements/types";

export function entity(id: string, state: string, attributes: HassEntity["attributes"] = {}, last_changed = new Date().toISOString()): HassEntity {
  return { entity_id: id, state, last_changed, attributes };
}

export function makeHass(states: HassEntity[], extra: Partial<HomeAssistant> = {}): HomeAssistant & { callService: ReturnType<typeof vi.fn> } {
  return {
    states: Object.fromEntries(states.map((s) => [s.entity_id, s])),
    language: "de",
    callService: vi.fn(),
    ...extra,
  } as HomeAssistant & { callService: ReturnType<typeof vi.fn> };
}

export type El = HTMLElement & { setConfig(c: unknown): void; hass: HomeAssistant };

/** Element wie picture-elements es erzeugt: in einem Elternknoten mit fester Breite. */
export function mount(tag: string, config: unknown, hass: HomeAssistant, parentWidth = 0): El {
  const parent = document.createElement("div");
  if (parentWidth) Object.defineProperty(parent, "clientWidth", { value: parentWidth });
  document.body.appendChild(parent);
  const el = document.createElement(tag) as El;
  parent.appendChild(el);
  el.setConfig(config);
  el.hass = hass;
  return el;
}

export const html = (el: HTMLElement): string => el.shadowRoot?.innerHTML ?? "";
export const overlayRoot = (): ShadowRoot | null => {
  const hosts = [...document.body.querySelectorAll<HTMLElement>("div")].filter((d) => d.style.zIndex === "9999");
  return hosts.at(-1)?.shadowRoot ?? null;
};

export function click(el: Element): void {
  el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
}
