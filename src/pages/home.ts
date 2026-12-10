import { projects } from "../data/projects";

const mount = document.querySelector("#project-list");
if (mount) {
  const list = document.createElement("ul");
  list.className = "project-grid";
  const base = import.meta.env.BASE_URL;
  projects.forEach((project, index) => {
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.className = "project-card";
    link.href = base + project.href;
    const indexLabel = document.createElement("span");
    indexLabel.className = "index";
    indexLabel.textContent = String(index + 1).padStart(2, "0");
    const title = document.createElement("h3");
    title.textContent = project.title;
    const summary = document.createElement("p");
    summary.textContent = project.summary;
    const tags = document.createElement("p");
    tags.className = "tags";
    tags.textContent = project.tags.join(" · ");
    const open = document.createElement("span");
    open.className = "open";
    open.textContent = "Open tool";
    link.append(indexLabel, title, summary, tags, open);
    item.append(link);
    list.append(item);
  });
  mount.replaceChildren(list);
}
