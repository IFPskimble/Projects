import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { projects } from "../src/data/projects";
import { SITE } from "../src/data/site";

function walk(dir: string, acc: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === "dist" || name === ".git") continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, acc);
    else if (/\.(html|css|ts|md|svg|yml)$/.test(name)) acc.push(path);
  }
  return acc;
}

describe("project index", () => {
  it("lists exactly the three public tools and points at a real page", () => {
    expect(projects).toHaveLength(3);
    const slugs = projects.map((project) => project.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const project of projects) {
      expect(project.href).toBe(`projects/${project.slug}/`);
      expect(project.summary.length).toBeGreaterThan(40);
      expect(existsSync(project.href + "index.html")).toBe(true);
    }
  });
});

describe("public copy", () => {
  const pages = ["index.html", ...projects.map((project) => `${project.href}index.html`)];

  it("carries the disclaimer and GitHub profile on every page", () => {
    for (const page of pages) {
      const html = readFileSync(page, "utf8");
      expect(html).toContain(SITE.disclaimer);
      expect(html).toContain(SITE.github);
      expect(html).toContain(SITE.owner);
    }
  });

  it("does not mention excluded subjects or personal contact channels", () => {
    const banned = ["iron" + "gate", "space" + "x", "mail" + "to:", "linked" + "in.com"];
    const corpus = walk(".").map((path) => readFileSync(path, "utf8")).join("\n");
    const lowered = corpus.toLowerCase();
    for (const term of banned) {
      expect(lowered).not.toContain(term);
    }
  });
});
