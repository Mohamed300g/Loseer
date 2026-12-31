"use client";
import { useEffect, useRef } from "react";
import { drawNight } from "@/lib/story";

export default function Sky() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!, x = canvas.getContext("2d")!;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let timer = 0;
    const paint = (t: number) => drawNight(x, canvas.width, canvas.height, t, 2);
    const resize = () => { canvas.width = Math.ceil(innerWidth / 4); canvas.height = Math.ceil(innerHeight / 4); paint(0); };
    resize(); addEventListener("resize", resize);
    if (!still) timer = window.setInterval(() => { if (!document.hidden) paint(performance.now()); }, 250);
    return () => { clearInterval(timer); removeEventListener("resize", resize); };
  }, []);
  return <canvas ref={ref} className="sky" aria-hidden="true" />;
}
