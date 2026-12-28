import { painting, SURFACES, type Pixels, type SurfaceName } from "./paint";

/** Paints the surfaces it is asked for by name, one after another, away from the page (surfaces.ts asks). */
export type Painted = { name: SurfaceName; pixels: Pixels };

const here = self as unknown as { onmessage: (e: MessageEvent<SurfaceName>) => void; postMessage: (m: Painted, transfer: Transferable[]) => void };
here.onmessage = ({ data: name }) => {
  const steps = painting(SURFACES[name]);
  let step = steps.next();
  while (!step.done) step = steps.next();
  const p = step.value;
  here.postMessage({ name, pixels: p }, [p.map.buffer, p.normal.buffer, ...(p.rough ? [p.rough.buffer] : [])]);
};
