// Fills each .shot box with the live demo's player, cropped and scaled to fit.
// data-part picks the element: player-frame (with the bar) or player.
for (const box of document.querySelectorAll(".shot")) {
  const frame = document.createElement("iframe");
  frame.src = "/docs/index.html";
  frame.width = 1280;
  frame.height = 900;
  Object.assign(frame.style, { position: "absolute", left: 0, top: 0, border: 0, transformOrigin: "0 0" });
  box.append(frame);
  frame.addEventListener("load", () => {
    const doc = frame.contentDocument;
    const style = doc.createElement("style");
    style.textContent = `.chat-pointer,.play-prompt{display:none!important} html{scrollbar-width:none} ${box.dataset.hide ?? ""}{display:none!important}`;
    doc.head.append(style);
    const place = () => {
      // Scroll only the demo page; scrollIntoView would scroll this page too.
      const row = doc.querySelector(".stage-row").getBoundingClientRect();
      frame.contentWindow.scrollBy(0, row.top - 120);
      const part = doc.querySelector("." + (box.dataset.part || "player-frame"));
      const r = part.getBoundingClientRect();
      const crop = JSON.parse(box.dataset.crop || "[0,0,1,1]"); // fractions x, y, w, h of the part
      const w = box.clientWidth, h = box.clientHeight;
      const scale = w / (r.width * crop[2]);
      const x = r.left + r.width * crop[0], y = r.top + r.height * crop[1];
      if ("autoHeight" in box.dataset) {
        box.style.height = `${r.height * crop[3] * scale}px`;
        const bezel = box.previousElementSibling;
        if (bezel?.classList.contains("bezel")) bezel.style.height = `${r.height * crop[3] * scale + 18}px`;
      }
      frame.style.transform = `scale(${scale}) translate(${-x}px, ${-y}px)`;
    };
    place();
    setInterval(place, 500);
  });
}
