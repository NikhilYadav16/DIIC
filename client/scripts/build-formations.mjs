/**
 * Models every shape the 3D stage can take and samples it into evenly spaced tiles.
 *
 *   npm run formations
 *
 * Output: client/public/formations/<name>.bin
 *   header  Float32  tile size at full count
 *   then N records of 12 bytes: position int16 x3, normal int8 x3, colour uint8 x3
 *
 * Points are written in farthest-point order, so the first K points of any file are
 * themselves an even covering of the shape. Phones read a prefix, desktops read it all.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as THREE from "three";

export const COUNT = 2000;
const CANDIDATES = 26000;
const OUT = resolve(dirname(fileURLToPath(import.meta.url)), "../public/formations");

// Colours come from the DIIC emblem.
const C = {
  blue: "#1b4a92",
  blueLight: "#5e8fd8",
  sky: "#c3d6f2",
  orange: "#f07a1c",
  ember: "#e84c1e",
  red: "#de2323",
  grey: "#a3a6aa",
  greyDark: "#74797f",
  green: "#12803f",
  greenLight: "#3fae62",
  white: "#f6f8fc",
  gold: "#f2a51e",
};

// deterministic random numbers, so rebuilding does not churn the binaries
let seed = 1;
const rnd = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/* ---------------------------------------------------------------- modelling */

const part = (geometry, color, { at = [0, 0, 0], rot = [0, 0, 0], scale = 1, weight = 1 } = {}) => {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  const s = Array.isArray(scale) ? scale : [scale, scale, scale];
  g.applyMatrix4(
    new THREE.Matrix4().compose(
      new THREE.Vector3(...at),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
      new THREE.Vector3(...s),
    ),
  );
  g.computeVertexNormals();
  return { g, color, weight };
};

const box = (w, h, d, color, o) => part(new THREE.BoxGeometry(w, h, d), color, o);
const cyl = (r1, r2, h, color, o, seg = 40) => part(new THREE.CylinderGeometry(r1, r2, h, seg), color, o);
const ball = (r, color, o) => part(new THREE.SphereGeometry(r, 40, 28), color, o);
const ring = (r, t, color, o, arc = Math.PI * 2) => part(new THREE.TorusGeometry(r, t, 14, 72, arc), color, o);
const lathe = (pts, color, o) =>
  part(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 56), color, o);

const slab = (shape, depth, color, o) => {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 28 });
  g.translate(0, 0, -depth / 2);
  return part(g, color, o);
};
const poly = (pts) => {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  return s;
};
const link = (a, b, r, color) => {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const dir = vb.clone().sub(va);
  const g = new THREE.CylinderGeometry(r, r, dir.length(), 8, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
  const m = va.add(vb).multiplyScalar(0.5);
  return { ...part(g, color, { at: m.toArray() }), solid: false };
};

const gearShape = (teeth, rOut, rIn, bore, from = 0, to = Math.PI * 2) => {
  const s = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  const full = to - from > 6.2;
  const n = Math.round((to - from) / step);
  let first = true;
  const pt = (a, r) => {
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    first ? s.moveTo(x, y) : s.lineTo(x, y);
    first = false;
  };
  for (let i = 0; i < n; i++) {
    const a = from + i * step;
    pt(a + step * 0.0, rIn);
    pt(a + step * 0.14, rIn);
    pt(a + step * 0.24, rOut);
    pt(a + step * 0.66, rOut);
    pt(a + step * 0.76, rIn);
    pt(a + step * 1.0, rIn);
  }
  if (full) {
    s.closePath();
    const hole = new THREE.Path();
    hole.absarc(0, 0, bore, 0, Math.PI * 2, true);
    s.holes.push(hole);
  } else {
    for (let i = 0; i <= 40; i++) pt(to + ((from - to) * i) / 40, bore);
    s.closePath();
  }
  return s;
};

const heatmap = (from, mid, to, y0, y1) => (p) => {
  const t = THREE.MathUtils.clamp((p.y - y0) / (y1 - y0), 0, 1);
  const c = new THREE.Color(from);
  return t < 0.5
    ? c.lerp(new THREE.Color(mid), t * 2)
    : new THREE.Color(mid).lerp(new THREE.Color(to), (t - 0.5) * 2);
};

const bulbProfile = [
  [0.27, -0.62], [0.3, -0.5], [0.38, -0.33], [0.52, -0.14], [0.63, 0.05], [0.68, 0.26],
  [0.66, 0.47], [0.57, 0.66], [0.42, 0.8], [0.22, 0.89], [0.001, 0.92],
];

const bulb = (s = 1, at = [0, 0, 0]) => {
  const k = (v) => v * s;
  const y = (v) => at[1] + v * s;
  return [
    part(new THREE.LatheGeometry(bulbProfile.map(([x, py]) => new THREE.Vector2(x, py)), 56),
      heatmap(C.red, C.ember, C.gold, y(-0.6), y(0.95)), { at, scale: s }),
    ring(k(0.27), k(0.065), C.blue, { at: [at[0], y(-0.74), at[2]], rot: [Math.PI / 2, 0.07, 0] }),
    ring(k(0.24), k(0.065), C.blue, { at: [at[0], y(-0.9), at[2]], rot: [Math.PI / 2, 0.07, 0] }),
    ball(k(0.17), C.blue, { at: [at[0], y(-1.03), at[2]], scale: [1, 0.7, 1] }),
  ];
};

const hand = (side) => {
  // palm and two fingers rising around the bulb, as in the emblem
  const curve = (pts, r, color) =>
    part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0] * side, p[1], p[2]))), 40, r, 12), color);
  return [
    curve([[0.3, -1.3, 0.1], [0.42, -1.05, 0.12], [0.72, -0.78, 0.1], [0.92, -0.42, 0.04], [0.98, -0.1, 0]], 0.085, C.green),
    curve([[0.36, -1.3, 0.2], [0.46, -1.0, 0.26], [0.6, -0.78, 0.28], [0.7, -0.5, 0.26]], 0.075, C.greenLight),
    ball(0.088, C.green, { at: [0.98 * side, -0.1, 0] }),
    ball(0.078, C.greenLight, { at: [0.7 * side, -0.5, 0.26] }),
  ];
};

const star = (r, ri, n = 5) =>
  poly(Array.from({ length: n * 2 }, (_, i) => {
    const a = Math.PI / 2 + (i * Math.PI) / n;
    return [Math.cos(a) * (i % 2 ? ri : r), Math.sin(a) * (i % 2 ? ri : r)];
  }));

const fib = (n) =>
  Array.from({ length: n }, (_, i) => {
    const y = 1 - ((i + 0.5) / n) * 2;
    const r = Math.sqrt(1 - y * y);
    const a = i * Math.PI * (3 - Math.sqrt(5));
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  });

const roundRect = (w, h, r) => {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y).lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  return s;
};

const FORMATIONS = {
  // the emblem itself: bulb, gear and the two hands
  emblem: () => [
    ...bulb(1, [0, 0.05, 0.05]),
    slab(gearShape(13, 1.32, 1.1, 0.84, -0.12, Math.PI + 0.12), 0.24, C.grey, { at: [0, 0.16, -0.22] }),
    ...hand(1),
    ...hand(-1),
  ],

  rocket: () => {
    const finShape = poly([[0, 0], [0.44, -0.42], [0.44, -0.72], [0, -0.46]]);
    return [
      lathe([[0.3, -0.75], [0.4, -0.45], [0.46, -0.05], [0.44, 0.35], [0.36, 0.7]], C.white),
      lathe([[0.36, 0.7], [0.25, 0.98], [0.11, 1.2], [0.001, 1.32]], C.ember),
      cyl(0.31, 0.24, 0.16, C.blue, { at: [0, -0.83, 0] }),
      ring(0.455, 0.045, C.blue, { at: [0, -0.1, 0], rot: [Math.PI / 2, 0, 0] }),
      ring(0.17, 0.05, C.blue, { at: [0, 0.36, 0.42] }),
      ball(0.15, C.blueLight, { at: [0, 0.36, 0.4], scale: [1, 1, 0.4] }),
      ...[0, 1, 2, 3].map((i) => {
        const a = Math.PI / 4 + (i * Math.PI) / 2;
        return slab(finShape, 0.09, C.blue, { at: [Math.cos(a) * 0.36, -0.2, -Math.sin(a) * 0.36], rot: [0, a, 0] });
      }),
      lathe([[0.001, -1.55], [0.1, -1.36], [0.19, -1.14], [0.17, -0.95]], C.orange),
    ].map((p) => { p.g.rotateZ(-0.42); return p; });
  },

  steps: () => [
    ...[0, 1, 2, 3].map((i) =>
      box(0.5, 0.42 + i * 0.42, 0.72, [C.gold, C.orange, C.ember, C.blue][i], {
        at: [-0.86 + i * 0.53, -1.0 + (0.42 + i * 0.42) / 2, 0],
      })),
    cyl(0.035, 0.035, 0.75, C.greyDark, { at: [0.73, 1.02, 0] }, 10),
    slab(poly([[0, 0.2], [0.52, 0], [0, -0.2]]), 0.09, C.green, { at: [0.75, 1.18, 0] }),
  ],

  network: () => {
    const nodes = fib(16).map((p) => p.map((v) => v * 1.05));
    const pal = [C.blue, C.ember, C.green, C.blueLight, C.gold, C.blue];
    const parts = nodes.map((p, i) => ball(0.13 + (i % 4 === 0 ? 0.06 : 0), pal[i % pal.length], { at: p }));
    for (let i = 0; i < nodes.length; i++)
      for (let j = i + 1; j < nodes.length; j++)
        if (Math.hypot(...nodes[i].map((v, k) => v - nodes[j][k])) < 1.0)
          parts.push(link(nodes[i], nodes[j], 0.022, C.grey));
    parts.push(ball(0.33, C.ember));
    [0, 3, 6, 9, 12, 15].forEach((i) => parts.push(link([0, 0, 0], nodes[i], 0.022, C.orange)));
    return parts;
  },

  gears: () => [
    slab(gearShape(12, 0.82, 0.64, 0.27), 0.34, C.blue, { at: [-0.42, 0.34, 0] }),
    slab(gearShape(9, 0.62, 0.46, 0.18), 0.34, C.ember, { at: [0.66, -0.56, 0], rot: [0, 0, 0.12] }),
    slab(gearShape(7, 0.4, 0.28, 0.11), 0.34, C.grey, { at: [0.72, 0.62, -0.04], rot: [0, 0, 0.3] }),
  ],

  cap: () => [
    part(new THREE.BoxGeometry(1.75, 0.13, 1.75), C.blue, { at: [0, 0.42, 0], rot: [0, Math.PI / 4, 0] }),
    lathe([[0.62, 0.34], [0.64, -0.02], [0.6, -0.24], [0.5, -0.32]], C.blueLight),
    ball(0.09, C.gold, { at: [0, 0.53, 0] }),
    link([0, 0.53, 0], [0.86, 0.5, 0.5], 0.025, C.gold),
    link([0.86, 0.5, 0.5], [0.88, -0.18, 0.52], 0.025, C.gold),
    cyl(0.055, 0.11, 0.42, C.gold, { at: [0.88, -0.36, 0.52] }, 16),
  ].map((p) => { p.g.rotateX(0.42); return p; }),

  sprout: () => {
    const leaf = new THREE.Shape();
    leaf.moveTo(0, 0);
    leaf.bezierCurveTo(0.12, 0.52, 0.55, 0.78, 1.12, 0.72);
    leaf.bezierCurveTo(1.1, 0.22, 0.66, -0.12, 0, 0);
    const mirrored = new THREE.Shape();
    mirrored.moveTo(0, 0);
    mirrored.bezierCurveTo(-0.1, 0.42, -0.46, 0.64, -0.94, 0.58);
    mirrored.bezierCurveTo(-0.92, 0.18, -0.55, -0.1, 0, 0);
    return [
      slab(leaf, 0.14, C.greenLight, { at: [0.02, 0.32, 0], rot: [0, -0.25, 0] }),
      slab(mirrored, 0.14, C.green, { at: [-0.02, 0.08, 0], rot: [0, 0.25, 0] }),
      part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, -0.72, 0], [0.05, -0.3, 0], [-0.02, 0.05, 0], [0.03, 0.36, 0]].map((p) => new THREE.Vector3(...p))), 30, 0.055, 10), C.green),
      lathe([[0.001, -1.2], [0.4, -1.15], [0.66, -0.98], [0.78, -0.76], [0.7, -0.66], [0.34, -0.58], [0.001, -0.56]],
        (p) => new THREE.Color(p.y > -0.72 ? C.ember : C.blue)),
    ];
  },

  book: () => {
    const page = (side) => {
      const s = new THREE.Shape();
      s.moveTo(0, -0.06);
      s.bezierCurveTo(0.35, 0.26, 0.8, 0.2, 1.18, 0.06);
      s.lineTo(1.18, -0.1);
      s.bezierCurveTo(0.8, 0.04, 0.35, 0.08, 0, -0.24);
      s.closePath();
      return slab(s, 1.5, (p) => new THREE.Color(p.y > -5 ? C.white : C.sky), { scale: [side, 1, 1] });
    };
    const cover = (side) => {
      const s = new THREE.Shape();
      s.moveTo(0, -0.26);
      s.bezierCurveTo(0.35, 0.06, 0.8, 0.02, 1.27, -0.12);
      s.lineTo(1.27, -0.21);
      s.bezierCurveTo(0.8, -0.07, 0.35, -0.03, 0, -0.36);
      s.closePath();
      return slab(s, 1.66, C.blue, { scale: [side, 1, 1] });
    };
    return [page(1), page(-1), cover(1), cover(-1),
      box(0.13, 0.03, 0.9, C.ember, { at: [0.5, 0.16, 0.34] }),
    ].map((p) => { p.g.rotateX(0.95); return p; });
  },

  calendar: () => [
    slab(roundRect(1.9, 1.35, 0.1), 0.3, C.white, { at: [0, -0.32, 0] }),
    slab(roundRect(1.9, 0.44, 0.1), 0.34, C.ember, { at: [0, 0.52, 0] }),
    ...[-0.52, 0.52].map((x) => cyl(0.06, 0.06, 0.38, C.greyDark, { at: [x, 0.78, 0] }, 14)),
    ...[0, 1, 2].flatMap((r) => [0, 1, 2, 3].map((c) =>
      box(0.27, 0.23, 0.08, r === 1 && c === 2 ? C.ember : r === 2 && c > 1 ? C.sky : C.blue, {
        at: [-0.63 + c * 0.42, 0.03 - r * 0.36, 0.19], weight: 1.2,
      }))),
  ],

  envelope: () => [
    box(2.1, 1.36, 0.22, C.white, { at: [0, -0.1, 0] }),
    slab(poly([[-1.05, 0], [1.05, 0], [0, -0.82]]), 0.08, C.blue, { at: [0, 0.58, 0.15] }),
    slab(poly([[-1.05, 0], [-1.05, 0.13], [-0.2, 0.72], [-0.07, 0.62]]), 0.05, C.sky, { at: [0, -0.78, 0.13] }),
    slab(poly([[1.05, 0], [1.05, 0.13], [0.2, 0.72], [0.07, 0.62]]), 0.05, C.sky, { at: [0, -0.78, 0.13] }),
    cyl(0.19, 0.19, 0.1, C.ember, { at: [0, -0.18, 0.2], rot: [Math.PI / 2, 0, 0] }),
  ],

  megaphone: () => [
    lathe([[0.2, -0.5], [0.24, -0.1], [0.38, 0.35], [0.66, 0.75], [0.8, 0.88]], C.white),
    ring(0.8, 0.065, C.ember, { at: [0, 0.88, 0], rot: [Math.PI / 2, 0, 0] }),
    cyl(0.25, 0.25, 0.45, C.blue, { at: [0, -0.7, 0] }),
    ball(0.2, C.ember, { at: [0, 0.42, 0] }),
    box(0.2, 0.66, 0.2, C.blue, { at: [0.42, -0.52, 0], rot: [0, 0, 1.45] }),
  ].map((p) => { p.g.rotateZ(-1.22); p.g.rotateY(-0.35); return p; }),

  camera: () => [
    slab(roundRect(2.05, 1.25, 0.18), 0.5, C.blue, { at: [0, -0.1, 0] }),
    box(0.72, 0.24, 0.42, C.blue, { at: [0, 0.62, 0] }),
    cyl(0.5, 0.5, 0.32, C.grey, { at: [0, -0.1, 0.36], rot: [Math.PI / 2, 0, 0] }),
    ring(0.47, 0.06, C.white, { at: [0, -0.1, 0.53] }),
    ball(0.38, C.blueLight, { at: [0, -0.1, 0.5], scale: [1, 1, 0.4] }),
    cyl(0.11, 0.11, 0.12, C.ember, { at: [0.72, 0.55, 0] }),
    box(0.26, 0.15, 0.06, C.gold, { at: [0.74, 0.3, 0.27] }),
  ],

  trophy: () => [
    lathe([[0.001, -0.22], [0.2, -0.18], [0.42, 0.05], [0.55, 0.4], [0.6, 0.95], [0.53, 0.95], [0.46, 0.42], [0.001, 0.2]], C.gold),
    ring(0.32, 0.055, C.orange, { at: [0.62, 0.5, 0], rot: [0, 0, -Math.PI / 2 - 0.2] }, Math.PI * 1.05),
    ring(0.32, 0.055, C.orange, { at: [-0.62, 0.5, 0], rot: [0, 0, Math.PI / 2 - 0.05] }, Math.PI * 1.05),
    cyl(0.08, 0.15, 0.36, C.orange, { at: [0, -0.4, 0] }),
    cyl(0.36, 0.42, 0.14, C.gold, { at: [0, -0.62, 0] }),
    box(1.05, 0.38, 0.85, C.blue, { at: [0, -0.88, 0] }),
    slab(star(0.21, 0.09), 0.07, C.white, { at: [0, 0.52, 0.6], rot: [-0.12, 0, 0] }),
  ],

  document: () => [
    slab(poly([[-0.75, -1.05], [0.75, -1.05], [0.75, 0.68], [0.38, 1.05], [-0.75, 1.05]]), 0.2, C.white),
    slab(poly([[0.38, 1.05], [0.38, 0.68], [0.75, 0.68]]), 0.1, C.blueLight, { at: [0, 0, 0.13] }),
    box(0.56, 0.13, 0.07, C.ember, { at: [-0.3, 0.66, 0.13] }),
    ...[0.32, 0.08, -0.16].map((y, i) => box([1.12, 1.12, 0.74][i], 0.1, 0.07, C.blue, { at: [[0, 0, -0.19][i], y, 0.13] })),
    cyl(0.24, 0.24, 0.1, C.green, { at: [0.36, -0.66, 0.14], rot: [Math.PI / 2, 0, 0] }),
  ],

  globe: () => {
    // stylised continents: a few overlapping waves, thresholded into land
    const land = (p) => {
      const v = p.clone().normalize();
      return Math.sin(v.x * 3.1 + 1.2) * Math.cos(v.y * 2.7 - 0.4) + Math.sin(v.z * 3.7 + v.x * 2.1) * 0.8 + Math.sin(v.y * 5.2 + v.z * 1.7) * 0.35;
    };
    return [
      ball(1, (p) => new THREE.Color(Math.abs(p.y) > 0.93 ? C.white : land(p) > 0.42 ? C.greenLight : land(p) > 0.3 ? C.green : C.blue), { weight: 1 }),
      ring(1.22, 0.035, C.ember, { rot: [Math.PI / 2 + 0.35, 0.3, 0] }),
      ball(0.1, C.gold, { at: [1.16, 0.36, 0.12] }),
    ];
  },

  star: () => [
    slab(star(1.2, 0.54), 0.36, C.gold),
    slab(star(0.72, 0.32), 0.52, C.ember),
  ],

  target: () => [
    part(new THREE.RingGeometry(0.86, 1.12, 64).toNonIndexed(), C.blue, { at: [0, 0, 0.1] }),
    cyl(1.12, 1.12, 0.2, C.blue, { rot: [Math.PI / 2, 0, 0] }, 64),
    cyl(0.84, 0.84, 0.28, C.white, { rot: [Math.PI / 2, 0, 0] }, 56),
    cyl(0.56, 0.56, 0.36, C.ember, { rot: [Math.PI / 2, 0, 0] }, 48),
    cyl(0.26, 0.26, 0.44, C.white, { rot: [Math.PI / 2, 0, 0] }),
    link([0, 0, 0.2], [0.92, 0.72, 1.0], 0.04, C.greyDark),
    ...[0.6, 1.7, 2.8].map((a) => slab(poly([[0, 0], [0.2, 0.1], [0.2, 0.4], [0, 0.3]]), 0.05, C.green, { at: [0.7, 0.55, 0.78], rot: [0.9, 0.6, a] })),
  ],

  eye: () => {
    const lens = new THREE.Shape();
    lens.moveTo(-1.3, 0);
    lens.quadraticCurveTo(0, 1.35, 1.3, 0);
    lens.quadraticCurveTo(0, -1.35, -1.3, 0);
    return [
      slab(lens, 0.22, C.blue),
      slab(lens, 0.3, C.white, { scale: [0.86, 0.8, 1] }),
      cyl(0.47, 0.47, 0.42, C.blue, { rot: [Math.PI / 2, 0, 0] }, 48),
      ball(0.27, C.ember, { at: [0, 0, 0.18], scale: [1, 1, 0.55] }),
      ball(0.09, C.white, { at: [0.12, 0.14, 0.33] }),
    ];
  },

  shield: () => {
    const s = (k) => {
      const h = new THREE.Shape();
      h.moveTo(0, 1.15 * k);
      h.quadraticCurveTo(0.45 * k, 0.86 * k, 0.95 * k, 0.8 * k);
      h.bezierCurveTo(0.98 * k, -0.1 * k, 0.7 * k, -0.82 * k, 0, -1.2 * k);
      h.bezierCurveTo(-0.7 * k, -0.82 * k, -0.98 * k, -0.1 * k, -0.95 * k, 0.8 * k);
      h.quadraticCurveTo(-0.45 * k, 0.86 * k, 0, 1.15 * k);
      return h;
    };
    return [
      slab(s(1), 0.26, C.blue),
      slab(s(0.76), 0.34, C.sky),
      slab(poly([[-0.42, 0.02], [-0.28, 0.17], [-0.08, -0.05], [0.33, 0.4], [0.48, 0.25], [-0.08, -0.36]]), 0.48, C.ember),
    ];
  },

  clock: () => [
    cyl(0.98, 0.98, 0.26, C.white, { rot: [Math.PI / 2, 0, 0] }, 64),
    ring(1.02, 0.13, C.blue),
    box(0.1, 0.62, 0.08, C.ember, { at: [0, 0.27, 0.18] }),
    box(0.46, 0.1, 0.08, C.ember, { at: [0.2, 0, 0.18] }),
    ball(0.1, C.blue, { at: [0, 0, 0.2] }),
    ...Array.from({ length: 12 }, (_, i) => {
      const a = (i * Math.PI) / 6;
      return box(0.08, i % 3 ? 0.09 : 0.19, 0.07, C.blue, { at: [Math.sin(a) * 0.76, Math.cos(a) * 0.76, 0.16], rot: [0, 0, -a] });
    }),
  ],
};

/* ----------------------------------------------------------------- sampling */

/** Is p inside a closed part? Parity of crossings along a deliberately odd direction. */
const RAY = new THREE.Vector3(0.137, 0.291, 0.947).normalize();
function inside(p, solid) {
  if (!solid.box.containsPoint(p)) return false;
  let hits = 0;
  const { x, y, z } = p;
  const t = solid.tris;
  for (let i = 0; i < t.length; i += 9) {
    const e1x = t[i + 3], e1y = t[i + 4], e1z = t[i + 5], e2x = t[i + 6], e2y = t[i + 7], e2z = t[i + 8];
    const px = RAY.y * e2z - RAY.z * e2y, py = RAY.z * e2x - RAY.x * e2z, pz = RAY.x * e2y - RAY.y * e2x;
    const det = e1x * px + e1y * py + e1z * pz;
    if (Math.abs(det) < 1e-12) continue;
    const sx = x - t[i], sy = y - t[i + 1], sz = z - t[i + 2];
    const u = (sx * px + sy * py + sz * pz) / det;
    if (u < 0 || u > 1) continue;
    const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
    const v = (RAY.x * qx + RAY.y * qy + RAY.z * qz) / det;
    if (v < 0 || u + v > 1) continue;
    if ((e2x * qx + e2y * qy + e2z * qz) / det > 0) hits++;
  }
  return hits % 2 === 1;
}
const asSolid = ({ g }) => {
  g.computeBoundingBox();
  const p = g.attributes.position.array;
  const tris = new Float32Array(p.length);
  for (let i = 0; i < p.length; i += 9)
    for (let k = 0; k < 3; k++) {
      tris[i + k] = p[i + k];
      tris[i + 3 + k] = p[i + 3 + k] - p[i + k];
      tris[i + 6 + k] = p[i + 6 + k] - p[i + k];
    }
  return { box: g.boundingBox, tris };
};

function sample(parts) {
  const tris = [];
  let total = 0;
  let kept = 0;
  const solids = parts.map(asSolid);
  for (const [id, { g, color, weight }] of parts.entries()) {
    const p = g.attributes.position;
    const n = g.attributes.normal;
    for (let i = 0; i < p.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(p, i + k));
      const area = b.clone().sub(a).cross(c.clone().sub(a)).length() / 2;
      if (area < 1e-9) continue;
      const face = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
      const ns = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(n, i + k));
      total += area * weight;
      tris.push({ a, b, c, ns, face, color, id, end: total });
    }
  }
  const pts = [];
  for (let i = 0; i < CANDIDATES; i++) {
    const r = rnd() * total;
    let lo = 0, hi = tris.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; tris[m].end < r ? (lo = m + 1) : (hi = m); }
    const t = tris[lo];
    let u = rnd(), v = rnd();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const w = 1 - u - v;
    const pos = t.a.clone().multiplyScalar(w).addScaledVector(t.b, u).addScaledVector(t.c, v);
    const nor = t.ns[0].clone().multiplyScalar(w).addScaledVector(t.ns[1], u).addScaledVector(t.ns[2], v);
    if (nor.lengthSq() < 0.1) nor.copy(t.face);
    nor.normalize();
    // skip surfaces buried inside another part: nobody would see those tiles
    const probe = pos.clone().addScaledVector(nor, 0.012);
    if (parts[t.id].solid !== false && solids.some((s, k) => k !== t.id && parts[k].solid !== false && inside(probe, s))) continue;
    kept++;
    const col = typeof t.color === "function" ? t.color(pos) : new THREE.Color(t.color);
    pts.push({ pos, nor, col });
  }
  return { pts, total: (total * kept) / CANDIDATES };
}

function farthestPoints(pts, count) {
  const n = pts.length;
  const d = new Float32Array(n).fill(Infinity);
  const out = [];
  let cur = 0;
  for (let k = 0; k < count; k++) {
    out.push(cur);
    const { pos, nor } = pts[cur];
    let best = -1, bi = 0;
    for (let i = 0; i < n; i++) {
      const q = pts[i];
      const dx = q.pos.x - pos.x, dy = q.pos.y - pos.y, dz = q.pos.z - pos.z;
      // opposite faces of a thin slab are neighbours in space but not on the surface
      const facing = 1 - (q.nor.x * nor.x + q.nor.y * nor.y + q.nor.z * nor.z);
      const dd = dx * dx + dy * dy + dz * dz + facing * 0.004;
      if (dd < d[i]) d[i] = dd;
      if (d[i] > best) { best = d[i]; bi = i; }
    }
    cur = bi;
  }
  return out.map((i) => pts[i]);
}

mkdirSync(OUT, { recursive: true });
const only = process.argv.slice(2);
for (const [name, build] of Object.entries(FORMATIONS)) {
  if (only.length && !only.includes(name)) continue;
  seed = 7;
  const { pts, total } = sample(build());

  const bb = new THREE.Box3().setFromPoints(pts.map((p) => p.pos));
  const centre = bb.getCenter(new THREE.Vector3());
  let radius = 0;
  for (const p of pts) { p.pos.sub(centre); radius = Math.max(radius, Math.hypot(p.pos.x, p.pos.y)); }
  for (const p of pts) p.pos.divideScalar(radius);

  const chosen = farthestPoints(pts, COUNT);
  const tile = Math.sqrt(total / (radius * radius) / COUNT) * 1.02;

  const buf = Buffer.alloc(4 + COUNT * 12);
  buf.writeFloatLE(tile, 0);
  chosen.forEach(({ pos, nor, col }, i) => {
    const o = 4 + i * 12;
    [pos.x, pos.y, pos.z].forEach((v, k) => buf.writeInt16LE(Math.round(THREE.MathUtils.clamp(v / 1.5, -1, 1) * 32767), o + k * 2));
    [nor.x, nor.y, nor.z].forEach((v, k) => buf.writeInt8(Math.round(v * 127), o + 6 + k));
    const hex = col.getHex();
    buf[o + 9] = (hex >> 16) & 255; buf[o + 10] = (hex >> 8) & 255; buf[o + 11] = hex & 255;
  });
  writeFileSync(resolve(OUT, `${name}.bin`), buf);
  console.log(name.padEnd(10), "tile", tile.toFixed(4));
}
