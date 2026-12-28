/** Names of the shapes built by scripts/build-formations.mjs */
export type FormationName =
  | "emblem" | "rocket" | "steps" | "network" | "gears" | "cap" | "sprout" | "book"
  | "calendar" | "envelope" | "megaphone" | "camera" | "trophy" | "document"
  | "star" | "target" | "eye" | "shield" | "clock" | "globe";

export interface Formation {
  count: number;
  /** tile edge length when `count` tiles are used */
  tile: number;
  pos: Float32Array;
  quat: Float32Array;
  col: Float32Array;
  /** 0..1 by height, used to assemble a shape from the ground up */
  order: Float32Array;
}

const toLinear = (v: number) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

/** Rotation that lays a tile (facing +Z) on a surface with normal n, keeping rows level. */
function tileQuat(nx: number, ny: number, nz: number, out: Float32Array, o: number) {
  const vertical = Math.abs(ny) > 0.94;
  const ux = 0, uy = vertical ? 0 : 1, uz = vertical ? 1 : 0;
  let xx = uy * nz - uz * ny, xy = uz * nx - ux * nz, xz = ux * ny - uy * nx;
  const l = Math.hypot(xx, xy, xz) || 1;
  xx /= l; xy /= l; xz /= l;
  const yx = ny * xz - nz * xy, yy = nz * xx - nx * xz, yz = nx * xy - ny * xx;
  const tr = xx + yy + nz;
  let x: number, y: number, z: number, w: number;
  if (tr > 0) {
    const s = 0.5 / Math.sqrt(tr + 1);
    w = 0.25 / s; x = (yz - ny) * s; y = (nx - xz) * s; z = (xy - yx) * s;
  } else if (xx > yy && xx > nz) {
    const s = 2 * Math.sqrt(1 + xx - yy - nz);
    w = (yz - ny) / s; x = 0.25 * s; y = (yx + xy) / s; z = (nx + xz) / s;
  } else if (yy > nz) {
    const s = 2 * Math.sqrt(1 + yy - xx - nz);
    w = (nx - xz) / s; x = (yx + xy) / s; y = 0.25 * s; z = (ny + yz) / s;
  } else {
    const s = 2 * Math.sqrt(1 + nz - xx - yy);
    w = (xy - yx) / s; x = (nx + xz) / s; y = (ny + yz) / s; z = 0.25 * s;
  }
  out[o] = x; out[o + 1] = y; out[o + 2] = z; out[o + 3] = w;
}

export function parseFormation(buffer: ArrayBuffer, limit: number): Formation {
  const view = new DataView(buffer);
  const total = (buffer.byteLength - 4) / 12;
  const count = Math.min(limit, total);
  const pos = new Float32Array(count * 3);
  const quat = new Float32Array(count * 4);
  const col = new Float32Array(count * 3);
  const order = new Float32Array(count);
  let min = Infinity, max = -Infinity;
  for (let i = 0; i < count; i++) {
    const o = 4 + i * 12;
    for (let k = 0; k < 3; k++) {
      pos[i * 3 + k] = (view.getInt16(o + k * 2, true) / 32767) * 1.5;
      col[i * 3 + k] = toLinear(view.getUint8(o + 9 + k));
    }
    const nx = view.getInt8(o + 6) / 127, ny = view.getInt8(o + 7) / 127, nz = view.getInt8(o + 8) / 127;
    const l = Math.hypot(nx, ny, nz) || 1;
    tileQuat(nx / l, ny / l, nz / l, quat, i * 4);
    min = Math.min(min, pos[i * 3 + 1]);
    max = Math.max(max, pos[i * 3 + 1]);
  }
  for (let i = 0; i < count; i++) order[i] = (pos[i * 3 + 1] - min) / (max - min || 1);
  // fewer tiles, each a little larger, cover the same surface
  const tile = view.getFloat32(0, true) * Math.sqrt(total / count);
  return { count, tile, pos, quat, col, order };
}

const cache = new Map<string, Promise<Formation>>();

export function loadFormation(name: FormationName, limit: number): Promise<Formation> {
  const key = `${name}:${limit}`;
  let hit = cache.get(key);
  if (!hit) {
    hit = fetch(`/formations/${name}.bin`)
      .then((r) => {
        if (!r.ok) throw new Error(`Formation ${name} failed to load (${r.status})`);
        return r.arrayBuffer();
      })
      .then((b) => parseFormation(b, limit));
    hit.catch(() => cache.delete(key));
    cache.set(key, hit);
  }
  return hit;
}
