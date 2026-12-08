import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, type Plugin } from "vite";

function serviceWorker(): Plugin {
  return {
    name: "gymigo-pwa",
    apply: "build",
    async closeBundle() {
      const output = resolve("dist");
      const assets = (await readdir(resolve(output, "assets"))).sort().map(asset => "/assets/" + asset);
      const workerPath = resolve(output, "sw.js");
      const worker = await readFile(workerPath, "utf8");
      const index = await readFile(resolve(output, "index.html"), "utf8");
      const version = createHash("sha256").update(worker + index + assets.join("\n")).digest("hex").slice(0, 12);
      await writeFile(workerPath, worker.replace('"gymigo-build"', JSON.stringify("gymigo-" + version))
        .replace("const ASSETS = [];", "const ASSETS = " + JSON.stringify(assets) + ";"));
    },
  };
}

export default defineConfig({
  plugins: [tailwindcss(), serviceWorker()],
  server: {
    port: 5173,
    proxy: { "/api": process.env.GYMIGO_API_TARGET || "http://127.0.0.1:8009" },
  },
});
