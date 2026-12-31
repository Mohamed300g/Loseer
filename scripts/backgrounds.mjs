// Usage: npm run backgrounds            (fetches the six listed videos)
//        npm run backgrounds -- a.mp4 https://youtu.be/…   (your own files or links)
// Needs yt-dlp and ffmpeg installed. Each creator's description says free to use: read it before posting.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, readdirSync } from "node:fs";

const SIX = ["W5bU_JdrUOc", "N1yg1MS9jPo", "iFiPxTrcoWw", "s600FYgI5-s", "7BZ5ja3oS3Q", "Geuaf2Nj_zE"].map((id) => `https://www.youtube.com/watch?v=${id}`);
const sources = process.argv.length > 2 ? process.argv.slice(2) : SIX;
const out = "public/backgrounds", temp = ".cache/bg";
mkdirSync(out, { recursive: true }); mkdirSync(temp, { recursive: true });
let n = readdirSync(out).filter((f) => f.endsWith(".mp4")).length;
const failed = [];
for (const source of sources) {
  try {
    let input = source;
    if (/^https?:/.test(source)) {
      input = `${temp}/source.mp4`;
      rmSync(input, { force: true });
      execFileSync("yt-dlp", ["-f", "bv*[height<=1920]", "--download-sections", "*0:20-1:50", "--merge-output-format", "mp4", "-o", input, source], { stdio: "inherit" });
    }
    if (!existsSync(input)) throw new Error("no file");
    // centre crop to 9:16, then 1080×1920, 30 fps, no sound
    execFileSync("ffmpeg", ["-y", "-i", input, "-t", "90", "-vf", "crop='min(iw,ih*9/16)':'min(ih,iw*16/9)',scale=1080:1920,fps=30", "-an", "-c:v", "libx264", "-crf", "22", "-pix_fmt", "yuv420p", "-movflags", "+faststart", `${out}/gameplay-${++n}.mp4`], { stdio: "inherit" });
  } catch (error) {
    failed.push(`${source} (${error.code === "ENOENT" ? "yt-dlp or ffmpeg is not installed" : "failed"})`);
  }
}
rmSync(temp, { recursive: true, force: true });
console.log(failed.length ? `Could not add:\n${failed.join("\n")}` : "All videos added.", "\nRestart the app to see them.");
