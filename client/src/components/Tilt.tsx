import { useRef, type PointerEvent, type ReactNode } from "react";
import { Link } from "react-router";

/** A photo tile with real depth: it leans toward the pointer and its label floats above the picture. */
export function PhotoTile({ to, image, label, className = "", width, height, children }: {
  to: string; image: string; label: string; className?: string; width: number; height: number; children?: ReactNode;
}) {
  const ref = useRef<HTMLAnchorElement>(null);
  const move = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    const r = ref.current!.getBoundingClientRect();
    const s = ref.current!.style;
    s.setProperty("--ry", `${((e.clientX - r.left) / r.width - 0.5) * 11}deg`);
    s.setProperty("--rx", `${(0.5 - (e.clientY - r.top) / r.height) * 11}deg`);
  };
  const leave = () => { ref.current!.style.removeProperty("--ry"); ref.current!.style.removeProperty("--rx"); };
  return (
    <Link ref={ref} to={to} className={`tile ${className}`} onPointerMove={move} onPointerLeave={leave}>
      <span className="tile-body">
        <img src={image} alt="" width={width} height={height} loading="lazy" decoding="async" />
        <h3>{label}</h3>
        {children}
      </span>
    </Link>
  );
}
