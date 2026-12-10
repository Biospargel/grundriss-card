// @ts-nocheck – testet reine JS-Module des Editors
import { describe, expect, it } from "vitest";
import { bbox, padNum, projOnSeg, wallPoly, wedge } from "../src/editor/geometry.js";
import { esc, r1 } from "../src/editor/util.js";
import { CATALOG, OBJ, POPUP, INWALL, CONE } from "../src/editor/catalog.js";
import DEMO from "../src/editor/demo.js";

describe("util", () => {
  it("rundet auf eine Nachkommastelle", () => expect(r1(1.26)).toBe(1.3));
  it("escaped alle HTML-Sonderzeichen inkl. Anführungszeichen", () =>
    expect(esc(`<a href="x" onclick='y'>&`)).toBe("&lt;a href=&quot;x&quot; onclick=&#39;y&#39;&gt;&amp;"));
});

describe("geometry", () => {
  it("padNum reserviert Platz für wachsende Zahlen", () => {
    expect(padNum("7 W")).toBe("0007 W");
    expect(padNum("1234 W")).toBe("1234 W");
    expect(padNum("-5,5 °C")).toBe("-005,5 °C");
  });

  it("projOnSeg liefert den nächsten Punkt und klemmt an den Enden", () => {
    const a = { x: 0, y: 0 }, b = { x: 10, y: 0 };
    expect(projOnSeg({ x: 5, y: 3 }, a, b)).toMatchObject({ q: { x: 5, y: 0 }, d: 3, t: 0.5 });
    expect(projOnSeg({ x: -4, y: 0 }, a, b).q).toEqual({ x: 0, y: 0 });
    expect(projOnSeg({ x: 99, y: 0 }, a, b).t).toBe(1);
  });

  it("projOnSeg übersteht eine Strecke der Länge 0", () => {
    const r = projOnSeg({ x: 1, y: 1 }, { x: 0, y: 0 }, { x: 0, y: 0 });
    expect(Number.isFinite(r.d)).toBe(true);
  });

  it("bbox umschließt Wände, Texte und Geräte; leerer Plan hat ein Standardmaß", () => {
    expect(bbox([])).toEqual({ x: 0, y: 0, w: 800, h: 800 });
    const b = bbox([{ type: "wall", x1: 0, y1: 0, x2: 100, y2: 0, t: 10 }, { type: "area", x: 20, y: 20, w: 50, h: 80 }]);
    // Wände ragen um die halbe Dicke über ihre Endpunkte hinaus
    expect(b).toEqual({ x: -5, y: -5, w: 110, h: 105 });
  });

  it("wallPoly: bündiges Ende endet exakt, quadratisches ragt um die halbe Dicke hinaus", () => {
    expect(wallPoly({ x1: 0, y1: 0, x2: 100, y2: 0, t: 10, cap: "butt" })).toBe("0,5 100,5 100,-5 0,-5");
    expect(wallPoly({ x1: 0, y1: 0, x2: 100, y2: 0, t: 10 }).startsWith("-5,")).toBe(true);
  });

  it("wedge: Vollkreis ab 359°, sonst Keil mit großem/kleinem Bogen", () => {
    expect(wedge(0, 0, { angle: 360, range: 10 })).toContain("A10 10 0 1 1");
    expect(wedge(0, 0, { angle: 90, dir: 0, range: 10 })).toMatch(/A10 10 0 0 1/);
    expect(wedge(0, 0, { angle: 270, dir: 0, range: 10 })).toMatch(/A10 10 0 1 1/);
  });
});

describe("Katalog", () => {
  it("hat eindeutige Schlüssel und für jeden einen Namen und ein mdi-Symbol", () => {
    const keys = CATALOG.flatMap(([, l]: [string, string[][]]) => l.map((e) => e[0]));
    expect(new Set(keys).size).toBe(keys.length);
    for (const k of keys) expect(OBJ[k][1]).toMatch(/^mdi:[\w-]+$/);
  });
  it("verweist nur auf vorhandene Objekte", () => {
    for (const k of [...POPUP, ...INWALL, ...CONE]) expect(OBJ[k], k).toBeTruthy();
  });
});

describe("Demo-Haus", () => {
  it("hat eindeutige IDs und keine privaten Entitäten", () => {
    const items = DEMO.floors.flatMap((f: { items: { id: string }[] }) => f.items);
    expect(new Set(items.map((i: { id: string }) => i.id)).size).toBe(items.length);
    expect(JSON.stringify(DEMO)).not.toMatch(/sn_\d|harheim|biospargel/i);
  });
});
