import {
  ACESFilmicToneMapping, CanvasTexture, Color, DirectionalLight, DynamicDrawUsage, Group,
  HemisphereLight, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicMaterial,
  MeshDepthMaterial, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, PlaneGeometry,
  PMREMGenerator, RGBADepthPacking, Scene, SRGBColorSpace, Vector3, WebGLRenderer,
  type BufferGeometry, type Material,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { loadFormation, type Formation, type FormationName } from "./formations";
import type { Quality } from "./quality";

/** Canvas edge relative to the slot it fills, leaving room for tiles in flight. */
export const OVERSCAN = 1.5;
const FOV = 26;
const STAGGER = 0.7;
const MORPH_MS = 1500;
const FLIGHT_MS = 1100;
const REST_YAW = -0.3;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

const VERTEX_HEAD = /* glsl */ `
attribute vec3 aPosA; attribute vec4 aQuatA; attribute vec3 aColA;
attribute vec3 aPosB; attribute vec4 aQuatB; attribute vec3 aColB;
attribute float aSeed; attribute float aOrder;
uniform float uT, uSizeA, uSizeB, uBuild, uPointerOn;
uniform vec3 uPointer;
varying vec3 vTile;
vec3 qrot(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
float tileTime() {
  float t = clamp(uT * ${(1 + STAGGER).toFixed(2)} - aSeed * ${STAGGER.toFixed(2)}, 0.0, 1.0);
  return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) * 0.5;
}
vec4 tileQuatAt(float e) {
  return normalize(mix(aQuatA, dot(aQuatA, aQuatB) < 0.0 ? -aQuatB : aQuatB, e));
}`;

const VERTEX_BODY = /* glsl */ `
float e = tileTime();
float air = sin(3.14159265 * e);
vec4 q = tileQuatAt(e);
vec3 up = qrot(q, vec3(0.0, 0.0, 1.0));
float built = smoothstep(aOrder * 0.94, aOrder * 0.94 + 0.06, uBuild);
vec3 centre = mix(aPosA, aPosB, e);
centre += normalize(centre + 0.001) * air * (0.1 + 0.3 * aSeed);
vec3 toPointer = centre - uPointer;
centre += up * uPointerOn * 0.15 * exp(-dot(toPointer, toPointer) * 9.0);
float size = mix(uSizeA, uSizeB, e) * (1.0 - 0.3 * air) * mix(0.3, 1.0, built);
vec3 transformed = centre + qrot(q, position * size);
vTile = mix(mix(aColA, aColB, e), vec3(0.42, 0.56, 0.78), (1.0 - built) * 0.85);`;

const uniforms = () => ({
  uT: { value: 0 }, uSizeA: { value: 0 }, uSizeB: { value: 0 }, uBuild: { value: 1 },
  uPointerOn: { value: 0 }, uPointer: { value: new Vector3(0, 0, 9) },
});
type Uniforms = ReturnType<typeof uniforms>;

function patch(material: Material, shared: Uniforms, lit: boolean) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${VERTEX_HEAD}`)
      .replace("#include <begin_vertex>", VERTEX_BODY);
    if (lit) {
      shader.vertexShader = shader.vertexShader.replace(
        "#include <beginnormal_vertex>",
        "vec3 objectNormal = qrot(tileQuatAt(tileTime()), normal);",
      );
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vTile;")
        .replace("#include <color_fragment>", "diffuseColor.rgb *= vTile;");
    }
  };
}

function groundTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(12,36,80,.42)");
  r.addColorStop(0.45, "rgba(12,36,80,.14)");
  r.addColorStop(1, "rgba(12,36,80,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** Where the object should sit: centre and edge length in the layer's own pixels. */
export interface Place { x: number; y: number; size: number }

/**
 * One draw call, one canvas. Every tile is an instance that knows where it sits in the
 * current shape (A) and the next (B); the vertex shader moves it between the two, so the
 * CPU does nothing per tile while a morph runs. The canvas element itself is placed in the
 * page with a CSS transform and scrolls with the document, so it never lags the content.
 */
export class StageEngine {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(FOV, 1, 0.1, 30);
  private group = new Group();
  private geometry = new InstancedBufferGeometry();
  private u = uniforms();
  private key: DirectionalLight;

  private a: Omit<Formation, "order" | "tile">;
  private b: Formation | null = null;
  private seeds: Float32Array;
  private attrs: Record<"aPosA" | "aQuatA" | "aColA" | "aPosB" | "aQuatB" | "aColB" | "aOrder", InstancedBufferAttribute>;

  private morphing = false;
  private buildTarget = 1;
  private wanted: FormationName | null = null;

  private base = 0;
  private edge = 0;
  private place: Place | null = null;
  private from: Place | null = null;
  private flight = 1;

  private spin = 0;
  private spinVelocity = 0;
  private pointer = { x: 0, y: 0, on: 0, target: 0 };
  private yaw = REST_YAW;
  private pitch = 0;

  private raf = 0;
  private last = 0;
  private clock = 0;
  private lastActive = 0;
  private sway = 1;
  private visible = false;
  private disposed = false;

  private dpr: number;
  private slowFrames = 0;
  private frames = 0;

  constructor(
    private canvas: HTMLCanvasElement,
    private quality: Quality,
    private reduced: boolean,
  ) {
    const n = quality.tiles;
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "default" });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.98;
    this.renderer.setClearAlpha(0);
    this.dpr = Math.min(devicePixelRatio || 1, quality.maxDpr);

    const pmrem = new PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    this.scene.environment = pmrem.fromScene(room, 0.04).texture;
    this.scene.environmentIntensity = 0.42;
    pmrem.dispose();

    const extent = OVERSCAN / 0.94;
    const dist = extent / Math.tan((FOV * Math.PI) / 360);
    this.camera.position.set(0, dist * 0.2, dist * 0.98);
    this.camera.lookAt(0, 0, 0);

    this.key = new DirectionalLight(new Color("#fff4e6"), 2.35);
    this.key.position.set(-2.6, 4.2, 4.4);
    this.scene.add(this.key, new HemisphereLight("#ffffff", "#8fa9d6", 0.55));

    const tile = new RoundedBoxGeometry(1, 1, 0.62, 1, 0.17);
    this.geometry.index = tile.index;
    this.geometry.setAttribute("position", tile.getAttribute("position"));
    this.geometry.setAttribute("normal", tile.getAttribute("normal"));
    this.geometry.instanceCount = n;

    this.seeds = Float32Array.from({ length: n }, () => Math.random());
    this.a = { count: n, pos: new Float32Array(n * 3), quat: new Float32Array(n * 4), col: new Float32Array(n * 3) };
    const attr = (name: string, array: Float32Array, size: number) => {
      const at = new InstancedBufferAttribute(array, size).setUsage(DynamicDrawUsage);
      this.geometry.setAttribute(name, at);
      return at;
    };
    this.attrs = {
      aPosA: attr("aPosA", this.a.pos, 3), aQuatA: attr("aQuatA", this.a.quat, 4), aColA: attr("aColA", this.a.col, 3),
      aPosB: attr("aPosB", this.a.pos.slice(), 3), aQuatB: attr("aQuatB", this.a.quat.slice(), 4), aColB: attr("aColB", this.a.col.slice(), 3),
      aOrder: attr("aOrder", new Float32Array(n), 1),
    };
    attr("aSeed", this.seeds, 1);

    const material = new MeshStandardMaterial({ roughness: 0.42, metalness: 0.08 });
    patch(material, this.u, true);
    const mesh = new Mesh(this.geometry as BufferGeometry, material);
    mesh.frustumCulled = false;
    this.group.add(mesh);

    if (quality.shadows) {
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = PCFShadowMap;
      const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
      patch(depth, this.u, false);
      mesh.customDepthMaterial = depth;
      mesh.castShadow = mesh.receiveShadow = true;
      this.key.castShadow = true;
      this.key.shadow.mapSize.set(1024, 1024);
      this.key.shadow.radius = 3;
      this.key.shadow.bias = -0.002;
      this.key.shadow.normalBias = 0.02;
      const c = this.key.shadow.camera;
      c.left = c.bottom = -1.5; c.right = c.top = 1.5; c.near = 2; c.far = 11;
    }
    this.scene.add(this.group);

    const ground = new Mesh(
      new PlaneGeometry(1.9, 1.15),
      new MeshBasicMaterial({ map: groundTexture(), transparent: true, depthWrite: false, toneMapped: false }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -1.1;
    this.scene.add(ground);

    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.sleep(); });
    canvas.addEventListener("webglcontextrestored", () => this.wake());
    document.addEventListener("visibilitychange", this.onVisibility);
  }

  /* ------------------------------------------------------------- commands */

  async show(name: FormationName) {
    if (this.wanted === name) return;
    this.wanted = name;
    const next = await loadFormation(name, this.quality.tiles);
    if (this.disposed || this.wanted !== name) return;

    const first = !this.b;
    if (this.b) this.freeze();
    this.b = next;
    if (first) {
      // take over from the still image in the slot without any visible change
      this.a.pos.set(next.pos); this.a.quat.set(next.quat); this.a.col.set(next.col);
      this.u.uSizeA.value = next.tile;
    }
    (this.attrs.aPosB.array as Float32Array).set(next.pos);
    (this.attrs.aQuatB.array as Float32Array).set(next.quat);
    (this.attrs.aColB.array as Float32Array).set(next.col);
    (this.attrs.aOrder.array as Float32Array).set(next.order);
    for (const at of Object.values(this.attrs)) at.needsUpdate = true;
    this.u.uSizeB.value = next.tile;
    this.morphing = !this.reduced && !first;
    this.u.uT.value = this.morphing ? 0 : 1;
    this.wake();
  }

  /** Bake wherever the tiles are right now into A, so a morph can be interrupted mid-air. */
  private freeze() {
    const b = this.b!, a = this.a, T = this.u.uT.value;
    if (T >= 1) {
      a.pos.set(b.pos); a.quat.set(b.quat); a.col.set(b.col);
      this.u.uSizeA.value = this.u.uSizeB.value;
      return;
    }
    for (let i = 0; i < a.count; i++) {
      const e = ease(clamp(T * (1 + STAGGER) - this.seeds[i] * STAGGER));
      for (let k = 0; k < 3; k++) {
        a.pos[i * 3 + k] += (b.pos[i * 3 + k] - a.pos[i * 3 + k]) * e;
        a.col[i * 3 + k] += (b.col[i * 3 + k] - a.col[i * 3 + k]) * e;
      }
      const o = i * 4;
      let dot = 0;
      for (let k = 0; k < 4; k++) dot += a.quat[o + k] * b.quat[o + k];
      let len = 0;
      for (let k = 0; k < 4; k++) {
        a.quat[o + k] += ((dot < 0 ? -b.quat[o + k] : b.quat[o + k]) - a.quat[o + k]) * e;
        len += a.quat[o + k] ** 2;
      }
      len = Math.sqrt(len) || 1;
      for (let k = 0; k < 4; k++) a.quat[o + k] /= len;
    }
    this.u.uSizeA.value += (this.u.uSizeB.value - this.u.uSizeA.value) * ease(T);
  }

  /** Render one shape at rest. Used by tools/shapes.html to make the still images. */
  async still(name: FormationName, size: number) {
    await this.show(name);
    this.sleep();
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(size, size);
    this.group.rotation.set(0, REST_YAW, 0);
    this.group.position.y = 0;
    this.renderer.render(this.scene, this.camera);
    return this.canvas.toDataURL("image/webp", 0.82);
  }

  /** 0..1, how much of the shape has been assembled. */
  build(fraction: number) {
    this.buildTarget = clamp(fraction);
    if (this.reduced || !this.b) this.u.uBuild.value = this.buildTarget;
    this.wake();
  }

  /** Reallocate the drawing buffer. Call once per layout, not per move. */
  resize(maxSlot: number) {
    const base = Math.round(clamp(maxSlot * OVERSCAN, 120, 1100));
    if (base === this.base) return;
    this.base = base;
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(base, base, false);
    this.applyPlace();
    this.wake();
  }

  /** Move to a slot. `animate` flies there; otherwise it is a layout correction. */
  moveTo(next: Place, animate: boolean) {
    if (animate && this.place && !this.reduced) {
      this.from = this.current();
      this.flight = 0;
      this.canvas.style.willChange = "transform";
    }
    this.place = next;
    this.applyPlace();
    this.wake();
  }

  private current(): Place {
    if (!this.from || this.flight >= 1) return this.place!;
    const e = ease(this.flight), a = this.from, b = this.place!;
    return { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e, size: a.size + (b.size - a.size) * e };
  }

  distanceTo(next: Place) {
    if (!this.place || this.reduced) return 0;
    const p = this.current();
    return Math.hypot(next.x - p.x, next.y - p.y);
  }

  /** Start the next flight from just outside the viewport rather than from far up the page. */
  clampFlight(top: number, bottom: number) {
    if (!this.from) return;
    this.from = { ...this.from, y: clamp(this.from.y, top - this.from.size, bottom + this.from.size) };
    this.applyPlace();
  }

  private applyPlace() {
    if (!this.place || !this.base) return;
    const p = this.current();
    const edge = Math.round(p.size * OVERSCAN);
    const style = this.canvas.style;
    if (edge !== this.edge) {
      this.edge = edge;
      style.width = style.height = `${edge}px`;
    }
    style.transform = `translate3d(${(p.x - edge / 2).toFixed(1)}px,${(p.y - edge / 2).toFixed(1)}px,0)`;
  }

  setVisible(v: boolean) {
    this.visible = v;
    if (v) this.wake();
  }

  /** Pointer position within the slot, -1..1 on both axes. */
  point(x: number, y: number, on: boolean) {
    this.pointer.x = x; this.pointer.y = y; this.pointer.target = on ? 1 : 0;
    this.wake();
  }

  drag(dx: number) {
    this.spinVelocity = dx * 0.012;
    this.spin += this.spinVelocity;
    this.wake();
  }

  /* ----------------------------------------------------------------- loop */

  private onVisibility = () => (document.hidden ? this.sleep() : this.wake());

  private wake() {
    this.lastActive = performance.now();
    if (this.raf || this.disposed || document.hidden) return;
    this.last = this.lastActive;
    this.raf = requestAnimationFrame(this.tick);
  }

  private sleep() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  private tick = (now: number) => {
    this.raf = 0;
    const raw = now - this.last;
    const dt = Math.min(raw, 50) / 1000;
    this.last = now;
    const u = this.u;
    let busy = false;

    if (this.morphing) {
      u.uT.value = Math.min(1, u.uT.value + (dt * 1000) / MORPH_MS);
      this.morphing = u.uT.value < 1;
      busy = true;
    }
    if (this.flight < 1) {
      this.flight = Math.min(1, this.flight + (dt * 1000) / FLIGHT_MS);
      if (this.flight >= 1) this.canvas.style.willChange = "";
      this.applyPlace();
      busy = true;
    }
    const buildGap = this.buildTarget - u.uBuild.value;
    if (Math.abs(buildGap) > 0.001) {
      u.uBuild.value += Math.sign(buildGap) * Math.min(Math.abs(buildGap), dt * 0.45);
      busy = true;
    }

    const p = this.pointer;
    p.on += (p.target - p.on) * Math.min(1, dt * 7);
    if (Math.abs(p.target - p.on) > 0.005) busy = true;
    this.spinVelocity *= Math.exp(-dt * 3.2);
    if (Math.abs(this.spinVelocity) > 0.0004) { this.spin += this.spinVelocity; busy = true; }
    else if (p.target === 0) {
      // drift back to the angle each shape is modelled to be seen from
      const home = Math.round(this.spin / 6.2832) * 6.2832;
      this.spin += (home - this.spin) * Math.min(1, dt * 1.4);
      if (Math.abs(home - this.spin) > 0.004) busy = true;
    }

    const idle = now - this.lastActive;
    const swaying = !this.reduced && this.visible && idle < this.quality.idleFor;
    this.sway += ((swaying ? 1 : 0) - this.sway) * Math.min(1, dt * 1.2);
    this.clock += dt * this.sway;

    const yaw = REST_YAW + Math.sin(this.clock * 0.42) * 0.32 + p.x * 0.4 * p.on;
    const pitch = Math.sin(this.clock * 0.31) * 0.05 + p.y * 0.18 * p.on;
    this.yaw += (yaw - this.yaw) * Math.min(1, dt * 6);
    this.pitch += (pitch - this.pitch) * Math.min(1, dt * 6);
    this.group.rotation.set(this.pitch, this.yaw + this.spin, 0);
    this.group.position.y = Math.sin(this.clock * 0.8) * 0.025;

    u.uPointerOn.value = p.on;
    this.group.updateMatrixWorld();
    u.uPointer.value.set(p.x, -p.y, 0.55);
    this.group.worldToLocal(u.uPointer.value);

    if (this.visible || busy) this.renderer.render(this.scene, this.camera);
    if (busy) this.watchFrameTime(raw);

    if (busy || (this.visible && !this.reduced && this.sway > 0.01)) {
      if (busy) this.lastActive = now;
      this.raf = requestAnimationFrame(this.tick);
    }
  };

  /** If frames keep running long, trade sharpness first, then shadows, then tiles. */
  private watchFrameTime(ms: number) {
    this.frames++;
    if (this.frames < 12) return;
    this.slowFrames = ms > 26 ? this.slowFrames + 1 : Math.max(0, this.slowFrames - 0.5);
    if (this.slowFrames < 24) return;
    this.slowFrames = 0;
    this.frames = 0;
    if (this.dpr > 1) {
      this.dpr = Math.max(1, this.dpr - 0.5);
      const b = this.base;
      this.base = 0;
      this.resize(b / OVERSCAN);
    } else if (this.key.castShadow) {
      this.key.castShadow = false;
    }
  }

  dispose() {
    this.disposed = true;
    this.sleep();
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.geometry.dispose();
    this.renderer.dispose();
  }
}
