// Live connectivity scene (P4): the Kul box with a TV, projector, laptop, tablet and phone, linked by arcs with yellow pulses.
// Ported from tools/render/scene.html (the offline render). Loaded only on interaction by loader.ts; drag to orbit.
import { THREE } from "./three.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { kulBoxModel, tvSet } from "./models/props.js";
import { THEMES } from "./models/themes.js";
import { create as mkProjector } from "./models/projector.js";
import { create as mkLaptop } from "./models/laptop.js";
import { create as mkPhone } from "./models/phone.js";

const T = 7, TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const prog = (t, a, b) => clamp((t - a) / (b - a));
const smooth = (x) => x * x * (3 - 2 * x);
const outCubic = (x) => 1 - Math.pow(1 - x, 3);
const outBack = (x) => { const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const fract = (x) => x - Math.floor(x);

export default async function mount(host) {
  const theme = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  const P = THEMES[theme], U = P.ui;
  await Promise.all(["500", "600", "700"].map((w) => document.fonts.load(`${w} 40px "IBM Plex Sans"`)));
  const tall = matchMedia("(max-width: 899px)").matches, layout = tall ? "tall" : "wide";
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const cv = renderer.domElement; cv.setAttribute("aria-hidden", "true"); cv.className = "fx-canvas";
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.8;
  const key = new THREE.DirectionalLight(0xfff4e6, 1.8);
  key.position.set(4, 8, 5); key.castShadow = true; key.shadow.mapSize.setScalar(2048);
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 25 });
  key.shadow.radius = 6; key.shadow.bias = -0.0002; key.shadow.normalBias = 0.02;
  const fill = new THREE.DirectionalLight(0xdfe6ff, 0.7); fill.position.set(-6, 3, 3);
  const rim = new THREE.DirectionalLight(0xffffff, 1.4); rim.position.set(-3, 4, -6);
  scene.add(key, fill, rim, new THREE.HemisphereLight(0xffffff, 0x8a90b0, 0.5));
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: theme === "dark" ? 0.5 : 0.22 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.004; ground.receiveShadow = true; scene.add(ground);
  const blob = (r, op, parent, y = 0.002) => {
    const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d");
    const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, `rgba(10,12,30,${op})`); gr.addColorStop(1, "rgba(10,12,30,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
    m.renderOrder = 1; m.rotation.x = -Math.PI / 2; m.position.y = y; parent.add(m); return m;
  };
  const uiTexture = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const box = kulBoxModel({ P, F: (w, px) => `${w} ${px}px "IBM Plex Sans"`, uiTexture, wordmark: (g, px, x, y) => { g.font = `700 ${px}px "IBM Plex Sans"`; g.fillStyle = "#ffda3f"; g.fillText("kul", x, y); g.fillStyle = "#95bbde"; g.fillText(".", x + g.measureText("kul").width, y); } });
  scene.add(box.group); box.setPower(1, 0.5);
  blob(1.5, 0.6, scene);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
// ---- Kul UI screens (same look as stories/box-promo.js)
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
const F = (w, px) => `${w} ${px}px "IBM Plex Sans"`;
const mark = (g, px, x, y) => { g.font = F(700, px); g.fillStyle = U.text; g.fillText("kul", x, y); g.fillStyle = U.dot; g.fillText(".", x + g.measureText("kul").width, y); };
const subj = U.subjects;
const landscape = (name, col, w = 800, h = 520) => uiTexture(w, h, (g) => {
  g.fillStyle = U.bg; g.fillRect(0, 0, w, h); g.fillStyle = U.bar; g.fillRect(0, 0, w, 78); mark(g, 52, 32, 56);
  g.fillStyle = col; rr(g, 28, 104, 460, 290, 20);
  g.fillStyle = "rgba(26,29,58,.55)"; g.beginPath(); g.moveTo(232, 190); g.lineTo(232, 300); g.lineTo(322, 245); g.fill();
  g.fillStyle = U.text; g.font = F(700, 34); g.fillText(name, 516, 142);
  g.fillStyle = U.sub; g.font = F(500, 22); g.fillText("Lesson 3 · Quiz", 516, 178);
  for (let i = 0; i < 4; i++) { g.fillStyle = U.card; rr(g, 516, 208 + i * 50, 256, 38, 10); }
  g.fillStyle = col; rr(g, 516, 208, 256 * 0.6, 38, 10);
  g.fillStyle = U.track; rr(g, 28, 432, w - 56, 14, 7); g.fillStyle = col; rr(g, 28, 432, (w - 56) * 0.45, 14, 7);
});
const portrait = (name, col) => uiTexture(360, 760, (g, w, h) => {
  g.fillStyle = U.bg; g.fillRect(0, 0, w, h); g.fillStyle = U.bar; g.fillRect(0, 0, w, 120); mark(g, 52, 28, 82);
  g.fillStyle = col; rr(g, 24, 150, w - 48, 250, 22);
  g.fillStyle = U.text; g.font = F(700, 36); g.fillText(name, 28, 470);
  g.fillStyle = U.sub; g.font = F(500, 24); g.fillText("Lesson 3 · Quiz", 28, 510);
  for (let i = 0; i < 3; i++) { g.fillStyle = U.card; rr(g, 24, 550 + i * 62, w - 48, 48, 12); }
  g.fillStyle = col; rr(g, 24, 550, (w - 48) * 0.6, 48, 12);
});
const tabRoot = new THREE.Group(); // tablet: same slab as handheld() in stories/box-promo.js, standing on its edge
{ const body = new THREE.Mesh(new RoundedBoxGeometry(1.4, 1.0, 0.06, 4, 0.05), new THREE.MeshStandardMaterial({ color: "#1c1d20", roughness: 0.35, metalness: 0.6 }));
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.9), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: landscape("English", subj[2], 800, 554), emissiveIntensity: theme === "dark" ? 0.9 : 0.88, roughness: 0.2 }));
  body.position.y = scr.position.y = 0.5; scr.position.z = 0.031; tabRoot.add(body, scr);
  tabRoot.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); }
const tvTex = uiTexture(1600, 900, (g, w, h) => { // same home screen as stories/box-promo.js
  g.fillStyle = U.bg; g.fillRect(0, 0, w, h); g.fillStyle = U.bar; g.fillRect(0, 0, w, 110); mark(g, 78, 64, 80);
  g.font = F(600, 30); g.fillStyle = U.sub; g.fillText("Class 6  ·  Offline", 1240, 70);
  g.font = F(700, 54); g.fillStyle = U.text; g.fillText("Continue learning", 60, 210);
  ["Science", "Maths", "English", "Hindi", "Art", "Coding"].forEach((name, i) => { const x = 60 + (i % 3) * 500, y = 260 + Math.floor(i / 3) * 310, col = subj[i];
    g.fillStyle = U.card; rr(g, x, y, 460, 280, 26); g.fillStyle = col; rr(g, x + 24, y + 24, 412, 140, 18);
    g.fillStyle = U.text; g.font = F(700, 40); g.fillText(name, x + 28, y + 216); g.fillStyle = U.track; rr(g, x + 28, y + 238, 404, 12, 6); g.fillStyle = col; rr(g, x + 28, y + 238, 404 * (0.25 + (i * 0.13) % 0.7), 12, 6); });
});
const tv = tvSet({ P }, { tex: tvTex }); tv.group.position.y = 2.33; // base of the stand at y = 0
tv.group.traverse(o => { if (o.isMesh) o.castShadow = false; }); // contact blob only: a TV-sized cast shadow reads as a grey slab
// brand pastels in the screens are the product UI; the scene's own accents stay indigo + yellow
const proj = mkProjector(THREE, { screenColor: "#ffda3f" });
const lap = mkLaptop(THREE, { screen: landscape("Maths", subj[1]) }); lap.pose("lidOpen", 2);
const ph = mkPhone(THREE, { screen: portrait("Science", subj[0]) });
lap.pose("lidOpen", 2); ph.pose("idle", 0);
for (const m of [proj, lap, ph]) m.root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (o.material.emissiveMap) o.material.emissiveIntensity = theme === "dark" ? 0.9 : 0.88; } });

const L = layout === "tall"
  ? { cam: [0.2, 7.2, 12.6], look: [0, 0.5, -0.4], fov: 31,
      tv: [0, 0, -3.5, 0, 0.58], proj: [-2.2, 0, -1.5, 0.45, 1.2], lap: [2.2, 0, -1.2, -0.4, 1.4], ph: [-1.3, 0, 2.2, 0.2, 1.0], tab: [1.4, 0, 2.3, -0.25, 0.85] }
  : { cam: [0, 5.0, 10.8], look: [0, 0.7, -0.6], fov: 29,
      tv: [0, 0, -3.1, 0, 0.66], proj: [-3.7, 0, -0.9, 0.6, 1.4], lap: [3.7, 0, -1.0, -0.55, 1.65], ph: [-1.7, 0, 2.2, 0.3, 1.1], tab: [1.7, 0, 2.4, -0.3, 0.95] };
camera.fov = L.fov; camera.updateProjectionMatrix();
const devs = [["tv", { root: tv.group }], ["proj", proj], ["lap", lap], ["ph", ph], ["tab", { root: tabRoot }]].map(([k, m], i) => {
  const [x, y, z, ry, s] = L[k]; const g = new THREE.Group(); g.add(m.root); g.scale.setScalar(s); scene.add(g);
  g.position.set(x, y, z); g.rotation.y = ry; if (k === 'ph' || k === 'tab') m.root.rotation.x = -0.16;
  const sh = k === "ph" || k === "tab" ? blob(0.5 * s, 0.22, scene) : blob(0.75 * s, 0.3, scene); sh.position.set(x, 0.002, z);
  const top = k === "tv" ? 0.95 * s : k === "proj" ? 0.42 * s : k === "lap" ? 0.78 * s : k === "tab" ? 0.95 * s : 1.0 * s;
  const anchor = new THREE.Vector3(x, y + top, z + (k === "tv" ? 0.3 : 0));
  return { k, g, m, i, base: g.position.clone(), anchor, s, sh };
});
const LINK = P === THEMES.dark ? 0x96a6e8 : 0x4256a2, LINK_C = theme === "dark" ? 0x9aa8ee : 0x4256a2, YEL = 0xffda3f;
const BOXPT = new THREE.Vector3(0, 0.42, 0);
const basic = (c, o = 0) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, toneMapped: false, depthWrite: false });
const SEG = 64, RAD = 6;
const links = devs.map((d) => {
  const mid = d.anchor.clone().lerp(BOXPT, 0.5); mid.y += d.k === "tv" ? 0.6 : 1.3;
  const curve = new THREE.QuadraticBezierCurve3(BOXPT.clone(), mid, d.anchor.clone());
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, SEG, 0.016, RAD), basic(LINK_C));
  scene.add(mesh); return { curve, mesh };
});
const pg = new THREE.SphereGeometry(0.075, 20, 14), halo = new THREE.SphereGeometry(0.115, 20, 14);
const pk = [];
links.forEach((l, i) => { for (let k = 0; k < 2; k++) {
  const m = new THREE.Mesh(pg, basic(YEL)), h = new THREE.Mesh(halo, basic(YEL)); scene.add(m, h);
  pk.push({ m, h, curve: l.curve, ph: k / 2 + i * 0.17 }); } });
const ringGeo = new THREE.RingGeometry(0.994, 1.006, 160); // unit ring, scaled per frame (no geometry churn)
const rings = [0, 1, 2].map(() => { const m = new THREE.Mesh(ringGeo, basic(LINK_C)); m.rotation.x = -Math.PI / 2; m.position.y = 0.01; scene.add(m); return m; });

const place = (t) => {
  const a = 0.1 * Math.sin(TAU * t / T), R = Math.hypot(L.cam[0], L.cam[2]);
  const a0 = Math.atan2(L.cam[0], L.cam[2]) + a;
  camera.position.set(Math.sin(a0) * R, L.cam[1], Math.cos(a0) * R); camera.lookAt(...L.look);
  const on = prog(t, 3.2, 3.7) * (1 - prog(t, 5.4, 6.0));
  devs.forEach((d, i) => {
    const t0 = 0.3 + i * 0.35, k = outBack(prog(t, t0, t0 + 0.9)) * (1 - smooth(prog(t, 5.8 + i * 0.08, 6.5 + i * 0.08)));
    if (d.k === "tv") tv.screenMat.emissiveIntensity = smooth(prog(t, t0 + 0.6, t0 + 1.5)) * (theme === "dark" ? 0.95 : 0.85) * (1 - smooth(prog(t, 5.9, 6.4)));
    d.g.visible = d.sh.visible = k > 0.002; d.sh.scale.setScalar(Math.max(0.001, k)); d.g.scale.setScalar(Math.max(0.001, k) * d.s);
    d.g.position.copy(d.base); 
    const lt = t0 + 0.7, grow = outCubic(prog(t, lt, lt + 0.9)) * (1 - prog(t, 5.4, 6.0));
    const l = links[i]; l.mesh.geometry.setDrawRange(0, Math.floor(grow * SEG) * RAD * 6); l.mesh.material.opacity = 0.9 * (grow > 0 ? 1 : 0);
  });
  pk.forEach((p) => { const f = fract(t / 1.75 + p.ph); const pos = p.curve.getPointAt(f), o = on * Math.sin(f * Math.PI);
    p.m.position.copy(pos); p.h.position.copy(pos); p.m.material.opacity = o; p.h.material.opacity = o * 0.22; p.m.scale.setScalar(0.6 + 0.4 * o); });
  rings.forEach((r, i) => { const f = fract(t / 1.75 + i / 3); const rad = 1.2 + f * 2.6; r.scale.setScalar(rad); r.material.opacity = on * (1 - f) * 0.7; });
  box.setPower(1, t * TAU * 2 / 21); // LED breathing loops with the clip
};
  // ---- mount, size, loop (paused offscreen and on a hidden tab), drag to orbit
  const box0 = host.querySelector(".ot-media__box") || host;
  box0.append(cv);
  const size = () => { const w = box0.clientWidth, h = box0.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  size(); const ro = new ResizeObserver(size); ro.observe(box0);
  let drag = 0, last = null, visible = true, t0 = performance.now();
  cv.addEventListener("pointerdown", (e) => { last = e.clientX; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener("pointermove", (e) => { if (last !== null) { drag -= (e.clientX - last) * 0.006; last = e.clientX; } });
  cv.addEventListener("pointerup", () => { last = null; });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(box0);
  let id = 0;
  let prev = 0;
  const frame = (now) => {
    id = requestAnimationFrame(frame);
    if (!visible || document.hidden || now - prev < 33) return; // 30 fps cap
    prev = now;
    place(((now - t0) / 1000) % T); camera.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), drag); camera.lookAt(...L.look);
    renderer.render(scene, camera);
  };
  id = requestAnimationFrame(frame);
  host.querySelector("video")?.pause();
  host.dataset.fxLive = "";
  return () => { cancelAnimationFrame(id); ro.disconnect(); renderer.dispose(); cv.remove(); };
}
