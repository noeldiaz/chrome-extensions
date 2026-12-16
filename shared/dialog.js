// Minimal promise-based confirm modal (workspace convention: always confirm a
// destructive delete/clear/remove). Text is passed in already-localized; the
// caller awaits a boolean. `title` and `body` are each optional, but pass at
// least one. No inline handlers (MV3 CSP) — listeners attached here.
export function confirmDialog({ title = "", body = "", confirmLabel = "OK", cancelLabel = "Cancel" }) {
  return new Promise((resolve) => {
    const overlay = document.createElement("div");
    overlay.className =
      "fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm";

    const card = document.createElement("div");
    card.className =
      "w-full max-w-xs rounded-xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-700 dark:bg-slate-800";
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-modal", "true");
    card.tabIndex = -1;
    const prevFocus = document.activeElement; // restored when the dialog closes

    // Title and body are both optional; render (and label) only what's given.
    const text = [];
    if (title) {
      const h = document.createElement("div");
      h.id = "cd-title";
      h.className = "text-sm font-semibold text-slate-800 dark:text-slate-100";
      h.textContent = title;
      card.setAttribute("aria-labelledby", "cd-title");
      text.push(h);
    }
    if (body) {
      const p = document.createElement("p");
      p.id = "cd-body";
      p.className = (title ? "mt-1.5 " : "") + "text-xs text-slate-500 dark:text-slate-400";
      p.textContent = body;
      card.setAttribute("aria-describedby", "cd-body");
      text.push(p);
    }

    const row = document.createElement("div");
    row.className = "mt-4 flex justify-end gap-2";

    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className =
      "rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-300 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700";
    cancel.textContent = cancelLabel;

    const ok = document.createElement("button");
    ok.type = "button";
    ok.className =
      "rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-400";
    ok.textContent = confirmLabel;

    function close(result) {
      document.removeEventListener("keydown", onKey);
      overlay.remove();
      if (prevFocus && typeof prevFocus.focus === "function") prevFocus.focus();
      resolve(result);
    }
    function onKey(e) {
      if (e.key === "Escape") return close(false);
      // Leave Enter and Space to the focused button’s native click handler.
      if (e.key === "Tab") {
        // trap focus between the two buttons
        if (!e.shiftKey && document.activeElement === ok) {
          e.preventDefault();
          cancel.focus();
        } else if (e.shiftKey && document.activeElement === cancel) {
          e.preventDefault();
          ok.focus();
        }
      }
    }

    cancel.addEventListener("click", () => close(false));
    ok.addEventListener("click", () => close(true));
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) close(false);
    });
    document.addEventListener("keydown", onKey);

    row.append(cancel, ok);
    card.append(...text, row);
    overlay.append(card);
    document.body.append(overlay);
    cancel.focus();
  });
}
