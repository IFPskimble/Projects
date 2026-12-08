import { existsSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const root = fileURLToPath(new URL(".", import.meta.url));

function pages(): Record<string, string> {
  const input: Record<string, string> = {
    main: resolve(root, "index.html"),
  };
  const projectsDir = resolve(root, "projects");
  if (!existsSync(projectsDir)) return input;
  for (const name of readdirSync(projectsDir)) {
    const html = resolve(projectsDir, name, "index.html");
    if (existsSync(html)) input[name] = html;
  }
  return input;
}

export default defineConfig({
  // GitHub project site: https://ifpskimble.github.io/Projects/
  base: "/Projects/",
  build: {
    outDir: "dist",
    rollupOptions: {
      input: pages(),
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
});
