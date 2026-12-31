import type { Metadata } from "next";
import Link from "next/link";
import Sky from "@/components/Sky";

export const metadata: Metadata = { title: "niteveil.net" };

export default function StudioLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Sky />
      <header className="topbar">
        <Link href="/explore" aria-label="niteveil.net home" style={{ display: "contents" }}>
          <img className="logo-icon" draggable={false} src="/logo-icon.png" alt="" />
          <img className="logo-word" draggable={false} src="/logo-word.png" alt="niteveil.net" />
        </Link>
      </header>
      {children}
    </>
  );
}
