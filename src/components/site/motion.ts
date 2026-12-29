import type { PointerEvent } from "react";

/** Pointer place inside the element, from -0.5 to 0.5. */
export const pointer = (e: PointerEvent<HTMLElement>) => {
  const r = e.currentTarget.getBoundingClientRect();
  return [(e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5];
};
/** True when the reader or the theme asked for less movement. */
export const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.effects !== "full";
const reset = (e: PointerEvent<HTMLElement>) => { e.currentTarget.style.setProperty("--ry", "0deg"); e.currentTarget.style.setProperty("--rx", "0deg"); };
const lean = (e: PointerEvent<HTMLElement>) => {
  if (e.pointerType === "touch" || still()) return;
  const [x, y] = pointer(e), s = e.currentTarget.style;
  s.setProperty("--ry", `${(x * 11).toFixed(2)}deg`);
  s.setProperty("--rx", `${(y * -9).toFixed(2)}deg`);
  s.setProperty("--gx", `${((x + 0.5) * 100).toFixed(0)}%`);
  s.setProperty("--gy", `${((y + 0.5) * 100).toFixed(0)}%`);
};
export const tilt = { onPointerMove: lean, onPointerLeave: reset };
