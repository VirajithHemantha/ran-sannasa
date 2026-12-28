/**
 * The first time a kind of lettering, glow or mask is drawn, the browser stops for a moment to build the graphics
 * program for it, and a chapter arriving mid-scroll would stutter. So while the opening screen stands still, each
 * chapter is drawn once, too faintly to be seen, and taken away again.
 */
export function warm(root: HTMLElement): () => void {
  const todo = [...root.querySelectorAll<HTMLElement>("[data-chapter]")];
  let id = 0, box: HTMLElement | null = null;
  const next = () => {
    box?.remove(); box = null;
    const s = todo.shift(); if (!s) return;
    box = document.createElement("div");
    box.className = "warm"; box.inert = true; box.setAttribute("aria-hidden", "true");
    const c = s.cloneNode(true) as HTMLElement;
    c.removeAttribute("data-chapter");
    c.querySelectorAll("[id]").forEach((e) => { if (!e.closest("svg")) e.removeAttribute("id"); });
    // radio buttons that share a name would steal the guest's choice
    c.querySelectorAll("[name]").forEach((e) => e.removeAttribute("name"));
    box.append(c); root.append(box);
    id = window.setTimeout(next, 180);
  };
  id = window.setTimeout(next, 250);
  return () => { clearTimeout(id); box?.remove(); box = null; todo.length = 0; };
}
