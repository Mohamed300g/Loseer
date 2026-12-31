import { readdirSync } from "node:fs";
import path from "node:path";
import Studio from "@/components/Studio";

// read on the server, so the browser gets the list with the page
export default function Home() {
  let videos: string[] = [];
  try { videos = readdirSync(path.join(process.cwd(), "public", "backgrounds")).filter((f) => /\.(mp4|webm)$/i.test(f)).sort(); } catch {}
  return <Studio videos={videos} />;
}
