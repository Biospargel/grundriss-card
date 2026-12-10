import { r1 } from "./util.js";

/* Reine Geometrie – ohne Zugriff auf Zustand oder DOM, deshalb einzeln getestet */
/** Platz für wachsende Zahlen reservieren (7 W → 0007 W) */
export function padNum(t){ return String(t).replace(/(-?)(\d+(?:[.,]\d+)?)/, (_, sign, m) => { const d = m.replace(/\D/g, "").length; return sign + (d < 4 ? "0".repeat(4 - d) + m : m); }); }

/** Erfassungsbereich als SVG-Pfad (Keil oder Kreis) */
export function wedge(cx, cy, c){ const r = c.range || 250, a = (c.angle || 100) * Math.PI / 180, d = (c.dir || 0) * Math.PI / 180;
  if((c.angle || 100) >= 359) return `M${r1(cx - r)} ${r1(cy)}A${r} ${r} 0 1 1 ${r1(cx + r)} ${r1(cy)}A${r} ${r} 0 1 1 ${r1(cx - r)} ${r1(cy)}Z`;
  const p0 = [cx + r * Math.cos(d - a/2), cy + r * Math.sin(d - a/2)], p1 = [cx + r * Math.cos(d + a/2), cy + r * Math.sin(d + a/2)];
  return `M${r1(cx)} ${r1(cy)}L${r1(p0[0])} ${r1(p0[1])}A${r} ${r} 0 ${a > Math.PI ? 1 : 0} 1 ${r1(p1[0])} ${r1(p1[1])}Z`; }

/** Nächster Punkt auf einer Strecke */
export function projOnSeg(p, a, b){
  const dx = b.x - a.x, dy = b.y - a.y, L = dx*dx + dy*dy || 1;
  let t = ((p.x - a.x)*dx + (p.y - a.y)*dy) / L; t = Math.max(0, Math.min(1, t));
  const q = {x: a.x + t*dx, y: a.y + t*dy}; return {q, d: Math.hypot(p.x - q.x, p.y - q.y), t};
}

/** Umgebendes Rechteck aller Plan-Elemente */
export function bbox(items){
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (x, y, m = 0) => { x0 = Math.min(x0, x - m); y0 = Math.min(y0, y - m); x1 = Math.max(x1, x + m); y1 = Math.max(y1, y + m); };
  for(const it of items){
    if(it.type === "wall" || it.type === "line"){ add(it.x1, it.y1, (it.t||4)/2); add(it.x2, it.y2, (it.t||4)/2); }
    else if("w" in it && "h" in it){ add(it.x, it.y); add(it.x + it.w, it.y + it.h); }
    else if(it.type === "door" || it.type === "window" || it.type === "opening"){ add(it.x, it.y, it.w); }
    else if(it.type === "text"){ add(it.x, it.y - it.size, 0); add(it.x + (it.text||"").length * it.size * 0.62, it.y); }
    else if(it.type === "entity"){ add(it.x, it.y, 30); }
  }
  if(x0 === Infinity) return {x: 0, y: 0, w: 800, h: 800};
  return {x: x0, y: y0, w: x1 - x0, h: y1 - y0};
}


/** Wand als Polygon */
export function wallPoly(it){
  const dx = it.x2 - it.x1, dy = it.y2 - it.y1, L = Math.hypot(dx, dy) || 1, ux = dx/L, uy = dy/L, nx = -uy, ny = ux, h = (it.t||12)/2;
  const e = it.cap === "butt" ? 0 : h;
  const ax = it.x1 - ux*e, ay = it.y1 - uy*e, bx = it.x2 + ux*e, by = it.y2 + uy*e;
  return `${r1(ax+nx*h)},${r1(ay+ny*h)} ${r1(bx+nx*h)},${r1(by+ny*h)} ${r1(bx-nx*h)},${r1(by-ny*h)} ${r1(ax-nx*h)},${r1(ay-ny*h)}`;
}
