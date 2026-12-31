"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { drawNight } from "@/lib/story";

export default function PanelHero({ icon, title, hint }: { icon: ReactNode; title: string; hint: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { drawNight(ref.current!.getContext("2d")!, 160, 56, 1400, 2); }, []);
  return (
    <div className="hero">
      <canvas ref={ref} width={160} height={56} aria-hidden="true" />
      <span className="hero-icon">{icon}</span>
      <div><h2>{title}</h2><p>{hint}</p></div>
    </div>
  );
}
