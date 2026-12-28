export interface Quality {
  tiles: number;
  maxDpr: number;
  shadows: boolean;
  /** milliseconds of idle sway before the loop sleeps to save battery */
  idleFor: number;
}

export const prefersReducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function canRender3D(): boolean {
  const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
  if (nav.connection?.saveData) return false;
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
}

/** Starting point only: the engine steps down further if frames run long. */
export function detectQuality(): Quality {
  const nav = navigator as Navigator & { deviceMemory?: number };
  const touch = matchMedia("(pointer: coarse)").matches;
  const lowMemory = (nav.deviceMemory ?? 8) <= 3;
  const fewCores = (nav.hardwareConcurrency ?? 8) <= 4;
  if (touch && lowMemory) return { tiles: 800, maxDpr: 1.5, shadows: false, idleFor: 5000 };
  if (touch) return { tiles: 1300, maxDpr: 2, shadows: true, idleFor: 9000 };
  if (fewCores) return { tiles: 1500, maxDpr: 1.5, shadows: true, idleFor: 20000 };
  return { tiles: 2000, maxDpr: 2, shadows: true, idleFor: 40000 };
}
