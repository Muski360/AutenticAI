import { readdir, rename } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

if (process.platform === "win32" && process.env.CLOUDFLARE_STATIC_EXPORT === "1") {
  const out = fileURLToPath(new URL("../out/", import.meta.url));
  // shortcut: o Next exporta segmentos em pastas no Windows, remover quando corrigir vercel/next.js#85374.
  for (const file of await readdir(out, { recursive: true, withFileTypes: true })) {
    if (!file.isFile() || !file.name.endsWith(".txt")) continue;
    const source = join(file.parentPath, file.name);
    const parts = relative(out, source).split(sep);
    const segment = parts.findIndex(part => part.startsWith("__next."));
    if (segment === -1 || segment === parts.length - 1) continue;
    await rename(source, join(out, ...parts.slice(0, segment), parts.slice(segment).join(".")));
  }
}
