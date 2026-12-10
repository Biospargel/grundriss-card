import { VERSION } from "./const";
import { GrundrissChip } from "./chip";
import { GrundrissCone } from "./cone";
import { GrundrissIcon } from "./icon";
import { GrundrissOpen } from "./open";
import { GrundrissRoom } from "./room";

const ELEMENTS: ReadonlyArray<readonly [string, CustomElementConstructor]> = [
  ["grundriss-chip", GrundrissChip],
  ["grundriss-icon", GrundrissIcon],
  ["grundriss-open", GrundrissOpen],
  ["grundriss-cone", GrundrissCone],
  ["grundriss-room", GrundrissRoom],
];

for (const [name, ctor] of ELEMENTS) if (!customElements.get(name)) customElements.define(name, ctor);

console.info(`%c GRUNDRISS-CARD %c ${VERSION} `, "color:#04150e;background:#3ecf9a;font-weight:700", "color:#e3e8ee;background:#1b2027");

export { GrundrissChip, GrundrissCone, GrundrissIcon, GrundrissOpen, GrundrissRoom };
