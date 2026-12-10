import { existsSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vitest/config";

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

const base = "/Projects/";

function redirectRootToBase(): Plugin {
  const handler = (req: { url?: string }, res: { statusCode: number; setHeader: (name: string, value: string) => void; end: () => void }, next: () => void) => {
    const path = (req.url ?? "/").split("?")[0];
    if (path === "/" || path === "") {
      res.statusCode = 302;
      res.setHeader("Location", base);
      res.end();
      return;
    }
    next();
  };
  return {
    name: "redirect-root-to-base",
    configureServer(server) {
      server.middlewares.use(handler);
    },
    configurePreviewServer(server) {
      server.middlewares.use(handler);
    },
  };
}

export default defineConfig({
  // GitHub project site: https://ifpskimble.github.io/Projects/
  base,
  plugins: [redirectRootToBase()],
  server: {
    host: "127.0.0.1",
    port: 5173,
  },
  preview: {
    host: "127.0.0.1",
    port: 4173,
  },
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
