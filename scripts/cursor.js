/* Custom color-inverting cursor (mouse devices only). Included on every page. */
if (window.matchMedia("(pointer: fine)").matches) {
  const cursor = document.createElement("div");
  cursor.id = "custom-cursor";
  cursor.innerHTML =
    '<svg class="cursor-arrow" width="36" height="36" viewBox="0 0 24 24"><path d="M0 0L0 17.5L4.5 13.7L7.5 20L10.3 18.7L7.4 12.5L13.5 12.3Z" fill="white"/></svg>' +
    /* Left/right resize symbol, shown over the column drag handles (see
       columns.js). Centered on the pointer rather than hanging off it. */
    '<svg class="cursor-resize" width="36" height="36" viewBox="0 0 24 24"><path d="M2 12l5-4.5v3h3v3H7v3z M22 12l-5 4.5v-3h-3v-3h3v-3z" fill="white"/></svg>';
  document.body.appendChild(cursor);

  /* pointermove, not mousemove: dragging a column handle (columns.js) calls
     preventDefault on pointerdown, which suppresses mouse events for the
     rest of the drag and would leave this cursor frozen in place. */
  document.addEventListener("pointermove", e => {
    cursor.style.left = `${e.clientX}px`;
    cursor.style.top = `${e.clientY}px`;
    cursor.style.opacity = "1";
    const resizing =
      document.body.classList.contains("col-resizing") ||
      (e.target.closest && e.target.closest(".resizer"));
    cursor.classList.toggle("resize", !!resizing);
  });

  document.addEventListener("mouseleave", () => {
    cursor.style.opacity = "0";
  });

  /* The Fullscreen API promotes the fullscreen element to the browser's top
     layer, which paints above everything else in the document — including
     this cursor if it's still parented to <body>. Move it inside whichever
     element is fullscreen so it stays visible, and back to <body> on exit. */
  document.addEventListener("fullscreenchange", () => {
    (document.fullscreenElement || document.body).appendChild(cursor);
  });
}
