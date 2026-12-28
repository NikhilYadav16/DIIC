import {
  createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState,
  type PointerEvent, type ReactNode,
} from "react";
import type { StageEngine } from "./engine";
import type { FormationName } from "./formations";
import { canRender3D, detectQuality, prefersReducedMotion } from "./quality";

interface Slot { el: HTMLElement; shape: FormationName; build: number; ratio: number }

interface StageApi {
  add(slot: Slot): () => void;
  changed(slot: Slot): void;
  engine(): StageEngine | null;
  supported: boolean;
}

const StageContext = createContext<StageApi | null>(null);

/**
 * Holds the page's single 3D object. Sections declare `<StageSlot shape="rocket" />` where
 * they want it; whichever slot is most in view gets the object, reshaped to match.
 */
export function StageProvider({ children }: { children: ReactNode }) {
  const [supported] = useState(canRender3D);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const engine = useRef<StageEngine | null>(null);
  const slots = useRef(new Set<Slot>());
  const active = useRef<Slot | null>(null);
  const observer = useRef<IntersectionObserver | null>(null);

  const measure = useCallback((slot: Slot) => {
    const l = layerRef.current!.getBoundingClientRect();
    const r = slot.el.getBoundingClientRect();
    return { x: r.left - l.left + r.width / 2, y: r.top - l.top + r.height / 2, size: Math.min(r.width, r.height) };
  }, []);

  const layout = useCallback(() => {
    const e = engine.current;
    if (!e || !slots.current.size) return;
    let max = 0;
    for (const s of slots.current) max = Math.max(max, Math.min(s.el.clientWidth, s.el.clientHeight));
    if (max) e.resize(max);
    if (active.current) e.moveTo(measure(active.current), false);
  }, [measure]);

  const choose = useCallback(() => {
    const e = engine.current;
    let best: Slot | null = null;
    for (const s of slots.current) if (s.ratio > 0.25 && s.ratio > (best?.ratio ?? 0) + 0.02) best = s;
    const cur = active.current && slots.current.has(active.current) ? active.current : null;
    if (cur && best && cur !== best && cur.ratio > 0.5 && best.ratio < cur.ratio + 0.2) best = cur;
    const next = best ?? cur ?? slots.current.values().next().value ?? null;
    if (!e) return;
    e.setVisible(!!next && next.ratio > 0);
    if (!next || next === active.current) return;
    if (active.current) delete active.current.el.dataset.live;
    active.current = next;
    const place = measure(next);
    // on a long flight the still keeps its place until the object is nearly there
    const wait = e.distanceTo(place) > place.size ? 650 : 0;
    e.moveTo(place, true);
    const top = -layerRef.current!.getBoundingClientRect().top;
    e.clampFlight(top, top + innerHeight);
    e.build(next.build);
    // the still image in the slot steps aside only once the live object is really there
    e.show(next.shape).then(() => setTimeout(() => { if (active.current === next) next.el.dataset.live = "true"; }, wait), () => {});
  }, [measure]);

  const api = useMemo<StageApi>(() => ({
    supported,
    engine: () => engine.current,
    add(slot) {
      slots.current.add(slot);
      observer.current?.observe(slot.el);
      const raf = requestAnimationFrame(() => { layout(); choose(); });
      return () => {
        cancelAnimationFrame(raf);
        observer.current?.unobserve(slot.el);
        slots.current.delete(slot);
        if (!slots.current.size) engine.current?.setVisible(false);
      };
    },
    changed(slot) {
      const e = engine.current;
      if (!e || active.current !== slot) return;
      e.build(slot.build);
      void e.show(slot.shape).catch(() => {});
    },
  }), [supported, layout, choose]);

  useLayoutEffect(() => {
    const io = new IntersectionObserver((entries) => {
      for (const en of entries)
        for (const s of slots.current) if (s.el === en.target) s.ratio = en.intersectionRatio;
      choose();
    }, { threshold: [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1] });
    observer.current = io;
    for (const s of slots.current) io.observe(s.el);
    return () => io.disconnect();
  }, [choose]);

  useEffect(() => {
    if (!supported) return;
    let gone = false;
    // text first: Three.js is fetched only once the page is readable
    const start = async () => {
      try {
        const { StageEngine } = await import("./engine");
        if (gone || !canvasRef.current) return;
        engine.current = new StageEngine(canvasRef.current, detectQuality(), prefersReducedMotion());
        layout();
        choose();
        canvasRef.current.dataset.ready = "true";
      } catch (err) {
        console.error("3D stage unavailable", err);
      }
    };
    // Safari has no requestIdleCallback
    const hasIdle = typeof window.requestIdleCallback === "function";
    const idle = hasIdle
      ? requestIdleCallback(() => void start(), { timeout: 900 })
      : window.setTimeout(() => void start(), 200);
    const ro = new ResizeObserver(layout);
    ro.observe(layerRef.current!);
    void document.fonts?.ready.then(layout);
    return () => {
      gone = true;
      if (hasIdle) cancelIdleCallback(idle);
      else clearTimeout(idle);
      ro.disconnect();
      engine.current?.dispose();
      engine.current = null;
      active.current = null;
    };
  }, [supported, layout, choose]);

  return (
    <StageContext value={api}>
      <div className="site">
        {children}
        <div className="stage-layer" ref={layerRef} aria-hidden="true">
          {supported && <canvas ref={canvasRef} />}
        </div>
      </div>
    </StageContext>
  );
}

export function StageSlot({ shape, build = 1, className = "", eager = false }: {
  shape: FormationName;
  /** 0..1, for shapes that assemble as the visitor makes progress */
  build?: number;
  className?: string;
  /** set on the slot at the top of the page */
  eager?: boolean;
}) {
  const stage = useContext(StageContext);
  const ref = useRef<HTMLDivElement>(null);
  const slot = useRef<Slot | null>(null);
  const lastX = useRef<number | null>(null);

  useEffect(() => {
    if (!stage || !ref.current) return;
    slot.current = { el: ref.current, shape, build, ratio: 0 };
    return stage.add(slot.current);
    // shape and build changes are handled below without re-registering
  }, [stage]);

  useEffect(() => {
    if (!slot.current || !stage) return;
    slot.current.shape = shape;
    slot.current.build = build;
    stage.changed(slot.current);
  }, [stage, shape, build]);

  const move = (e: PointerEvent<HTMLDivElement>) => {
    const engine = stage?.engine();
    if (!engine) return;
    const r = e.currentTarget.getBoundingClientRect();
    const half = Math.min(r.width, r.height) / 2;
    engine.point(
      (e.clientX - r.left - r.width / 2) / half,
      (e.clientY - r.top - r.height / 2) / half,
      true,
    );
    if (lastX.current !== null) engine.drag(e.clientX - lastX.current);
    if (lastX.current !== null) lastX.current = e.clientX;
  };
  const leave = () => {
    lastX.current = null;
    stage?.engine()?.point(0, 0, false);
  };

  return (
    <div
      ref={ref}
      className={`stage-slot ${className}`}
      aria-hidden="true"
      onPointerDown={(e) => { lastX.current = e.clientX; move(e); }}
      onPointerMove={move}
      onPointerUp={(e) => { lastX.current = null; if (e.pointerType !== "mouse") leave(); }}
      onPointerCancel={leave}
      onPointerLeave={leave}
    >
      {(build === 1 || !stage?.supported) && (
        <img src={`/posters/${shape}.webp`} alt="" width={800} height={800} draggable={false} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} />
      )}
    </div>
  );
}
