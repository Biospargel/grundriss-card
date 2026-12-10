/* Neutrales Beispielhaus: erscheint, solange noch kein eigener Grundriss existiert.
   Entitäten sind frei gewählt – im Editor einfach durch eigene ersetzen. */
export default {
  version: 2,
  dashboard: "",
  floors: [{
    id: "eg", name: "Erdgeschoss", view: "", items: [
      {id: "w1", type: "wall", x1: 8.5, y1: 0, x2: 8.5, y2: 600, t: 17, cap: "butt"},
      {id: "w2", type: "wall", x1: 591.5, y1: 0, x2: 591.5, y2: 600, t: 17, cap: "butt"},
      {id: "w3", type: "wall", x1: 17, y1: 15, x2: 200, y2: 15, t: 30, cap: "butt"},
      {id: "w4", type: "wall", x1: 330, y1: 15, x2: 583, y2: 15, t: 30, cap: "butt"},
      {id: "w5", type: "wall", x1: 17, y1: 585, x2: 583, y2: 585, t: 30, cap: "butt"},
      {id: "w6", type: "wall", x1: 300, y1: 30, x2: 300, y2: 280, t: 12, cap: "butt"},
      {id: "w7", type: "wall", x1: 300, y1: 380, x2: 300, y2: 570, t: 12, cap: "butt"},
      {id: "w8", type: "wall", x1: 17, y1: 330, x2: 294, y2: 330, t: 12, cap: "butt"},
      {id: "win1", type: "window", x: 265, y: 15, w: 130, t: 30, rot: 0, entity: ""},
      {id: "door1", type: "door", x: 300, y: 330, w: 100, t: 12, rot: 90, swing: "l", side: "i"},
      {id: "t1", type: "text", x: 40, y: 80, text: "WOHNEN", size: 22, anchor: "start", muted: false},
      {id: "t2", type: "text", x: 330, y: 80, text: "KÜCHE", size: 22, anchor: "start", muted: false},
      {id: "t3", type: "text", x: 40, y: 380, text: "SCHLAFEN", size: 22, anchor: "start", muted: false},
      {id: "e1", type: "entity", x: 150, y: 200, entity: "light.wohnzimmer", mode: "icon", hide: true, icon: "", tap: "toggle", size: 20},
      {id: "e2", type: "entity", x: 450, y: 200, entities: ["sensor.kueche_temperatur"], mode: "value", hide: true, size: 11},
    ],
  }],
};
