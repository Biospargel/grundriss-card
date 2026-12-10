/* Kleine Helfer ohne Abhängigkeiten */
export const $ = id => document.getElementById(id);
export const clone = o => JSON.parse(JSON.stringify(o));
export const r1 = v => Math.round(v * 10) / 10;
/** HTML-/Attribut-sicher machen (auch Anführungszeichen). */
export function esc(s){ return String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
export function rot(cx, cy, deg){ return `rotate(${deg||0} ${cx} ${cy})`; }
/** localStorage ohne Ausnahmen (private Fenster, volle Speicher). */
export function load(k){ try{ return JSON.parse(localStorage.getItem(k) || "null"); }catch(e){ return null; } }
export function save(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); return true; }catch(e){ return false; } }
