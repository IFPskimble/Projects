import { projects } from "./data/projects";

export function renderRelated(currentSlug: string, mount: HTMLElement | null): void {
  if (!mount) return;
  const items = projects.filter((project) => project.slug !== currentSlug);
  mount.replaceChildren();
  if (items.length === 0) return;
  const heading = document.createElement("h2");
  heading.id = "related-heading";
  heading.textContent = "Also on this shelf";
  const list = document.createElement("ul");
  list.className = "related";
  const base = import.meta.env.BASE_URL;
  for (const project of items) {
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.href = base + project.href;
    link.textContent = project.title;
    item.append(link);
    list.append(item);
  }
  mount.append(heading, list);
}
