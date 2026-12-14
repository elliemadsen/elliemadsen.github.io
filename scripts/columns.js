/* Resizable, collapsible columns on the front page (desktop/tablet only —
   on mobile the columns stack and none of this applies).

   A drag handle (.resizer) sits on each border between columns. Dragging it
   moves width between the two columns either side. Drag a column narrower
   than COLLAPSE_AT and it snaps shut into a thin tab showing its name
   (the column's data-label) running vertically; drag the handle back out,
   or click the tab, to reopen it. Double-click a handle to reset the
   layout to the default.

   Until the first drag, no inline styles are set, so the stylesheet's own
   widths (incl. the tablet breakpoint) apply as usual. After that, widths
   are kept as proportions, so they scale with the window. Every page load
   starts from the default layout again. */
(function () {
  const outer = document.querySelector(".outer");
  if (!outer) return;

  const COLLAPSE_AT = 90; // px — narrower than this and a column closes
  const TAB = 34; // px — width of a closed column's tab
  const desktop = window.matchMedia("(min-width: 601px)");

  // Text gets bigger as a text column gets wide: no change up to
  // TEXT_GROW_FROM px, then +10% per 100px wider, up to TEXT_SCALE_MAX.
  const TEXT_GROW_FROM = 420;
  const TEXT_GROW_PER_PX = 0.001;
  const TEXT_SCALE_MAX = 1.6;
  // The big intro line in About grows sooner, faster and further:
  // +25% per 100px past HEADLINE_GROW_FROM, up to HEADLINE_SCALE_MAX.
  const HEADLINE_GROW_FROM = 320;
  const HEADLINE_GROW_PER_PX = 0.0025;
  const HEADLINE_SCALE_MAX = 2.6;

  const cols = Array.from(outer.children).filter(el => el.dataset.label);

  // Closed-tab button inside each column (hidden by CSS unless closed).
  cols.forEach((col, i) => {
    const tab = document.createElement("button");
    tab.type = "button";
    tab.className = "column-tab";
    // "A / B / C" labels become separate words spaced out down the tab.
    const names = col.dataset.label.split("/").map(n => n.trim());
    names.forEach(name => {
      const span = document.createElement("span");
      span.textContent = name;
      tab.appendChild(span);
    });
    tab.classList.toggle("multi", names.length > 1);
    tab.setAttribute("aria-label", `Open ${names.join(", ")}`);
    tab.addEventListener("click", () => reopen(i));
    col.prepend(tab);
  });

  // A handle between each pair of neighboring columns.
  cols.slice(1).forEach((col, i) => {
    const handle = document.createElement("div");
    handle.className = "resizer";
    handle.setAttribute("role", "separator");
    handle.setAttribute("aria-orientation", "vertical");
    outer.insertBefore(handle, col);
    setupDrag(handle, i); // resizes cols[i] and cols[i + 1]
  });

  // [{ w, collapsed }] per column, or null while still on the default layout.
  // w is the column's width in px as of the last drag; when the window
  // changes size, open columns are scaled to fill the space proportionally.
  let state = null;

  // Current on-screen widths, as a fresh state (keeps collapsed flags).
  function measure() {
    return cols.map((col, i) => ({
      w: state && state[i].collapsed ? state[i].w : col.getBoundingClientRect().width,
      collapsed: !!(state && state[i].collapsed),
    }));
  }

  function apply() {
    if (!state || !desktop.matches) {
      cols.forEach(col => {
        col.style.flex = "";
        col.style.width = "";
        col.classList.remove("collapsed");
      });
      return;
    }
    const tabs = state.filter(s => s.collapsed).length * TAB;
    const openTotal = outer.clientWidth - tabs;
    const openSum = state.reduce((sum, s) => sum + (s.collapsed ? 0 : s.w), 0) || 1;
    cols.forEach((col, i) => {
      const s = state[i];
      const px = s.collapsed ? TAB : (s.w / openSum) * openTotal;
      col.classList.toggle("collapsed", s.collapsed);
      col.style.flex = `0 0 ${px}px`;
      col.style.width = `${px}px`;
    });
  }

  function setupDrag(handle, i) {
    let start = null;

    handle.addEventListener("pointerdown", e => {
      if (!desktop.matches || e.button !== 0) return;
      e.preventDefault();
      state = measure();
      const a = cols[i].getBoundingClientRect();
      const b = cols[i + 1].getBoundingClientRect();
      start = {
        left: a.left,
        span: b.right - a.left, // both columns together, tabs included
        grab: e.clientX - a.right, // where on the handle it was grabbed
      };
      handle.setPointerCapture(e.pointerId);
      document.body.classList.add("col-resizing");
    });

    handle.addEventListener("pointermove", e => {
      if (!start) return;
      const { left, span, grab } = start;
      const x = Math.min(Math.max(e.clientX - grab - left, 0), span);
      const A = state[i];
      const B = state[i + 1];

      if (x < COLLAPSE_AT && x <= span - x) {
        // Left one closes; right one takes the rest.
        if (!A.collapsed) A.lastW = A.w;
        A.collapsed = true;
        B.collapsed = false;
        B.w = span - TAB;
      } else if (span - x < COLLAPSE_AT) {
        if (!B.collapsed) B.lastW = B.w;
        B.collapsed = true;
        A.collapsed = false;
        A.w = span - TAB;
      } else {
        A.collapsed = B.collapsed = false;
        A.w = x;
        B.w = span - x;
      }
      // Pin the other open columns at their current px so only these two move.
      cols.forEach((col, j) => {
        if (j !== i && j !== i + 1 && !state[j].collapsed) {
          state[j].w = col.getBoundingClientRect().width;
        }
      });
      apply();
    });

    const end = () => {
      if (!start) return;
      start = null;
      document.body.classList.remove("col-resizing");
    };
    handle.addEventListener("pointerup", end);
    handle.addEventListener("pointercancel", end);

    handle.addEventListener("dblclick", () => {
      state = null;
      apply();
    });
  }

  // Clicking a closed tab reopens it at its old width, borrowed from the
  // widest open column (never shrinking that one below COLLAPSE_AT).
  function reopen(i) {
    if (!state || !state[i].collapsed) return;
    state = measure();
    const want = state[i].lastW || outer.clientWidth * 0.2;
    let donor = -1;
    state.forEach((s, j) => {
      if (!s.collapsed && (donor < 0 || s.w > state[donor].w)) donor = j;
    });
    if (donor < 0) return;
    const give = Math.min(want - TAB, state[donor].w - COLLAPSE_AT);
    if (give <= COLLAPSE_AT - TAB) return; // no room to open it
    state[donor].w -= give;
    state[i].collapsed = false;
    state[i].w = TAB + give;
    apply();
  }

  // Sets --text-scale on each text column (not Projects) from its width;
  // style.css multiplies the columns' font sizes by it.
  const textScaler = new ResizeObserver(entries => {
    entries.forEach(({ target }) => {
      const w = target.getBoundingClientRect().width;
      const grow = (from, perPx, max) =>
        desktop.matches ? Math.min(max, 1 + Math.max(0, w - from) * perPx) : 1;
      const scale = grow(TEXT_GROW_FROM, TEXT_GROW_PER_PX, TEXT_SCALE_MAX);
      const headline = grow(HEADLINE_GROW_FROM, HEADLINE_GROW_PER_PX, HEADLINE_SCALE_MAX);
      target.style.setProperty("--text-scale", scale.toFixed(3));
      target.style.setProperty("--headline-scale", headline.toFixed(3));
    });
  });
  cols.filter(col => col.classList.contains("sidebar")).forEach(col => textScaler.observe(col));

  apply();
  window.addEventListener("resize", apply);
  desktop.addEventListener("change", apply);
})();
