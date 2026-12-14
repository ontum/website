// The one allowed first-party script (P4): loads the 3D scene on interaction.
// Bails (leaving the still and the poster) on reduced motion, Save-Data, low memory or cores, or no WebGL2.
const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
if (!matchMedia("(prefers-reduced-motion: reduce)").matches && !n.connection?.saveData && (n.deviceMemory ?? 8) >= 2 && (n.hardwareConcurrency ?? 4) >= 2
  && document.createElement("canvas").getContext("webgl2")) {
  for (const el of document.querySelectorAll<HTMLElement>("[data-fx]")) {
    const b = el.querySelector<HTMLButtonElement>("[data-fx-go]");
    if (!b) continue;
    b.hidden = false;
    b.onclick = () => { b.disabled = true; b.textContent = "Loading"; import("./scene.js").then((m) => m.default(el)).then(() => b.remove(), () => { b.textContent = "3D not available"; }); };
  }
}
