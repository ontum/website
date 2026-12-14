// Props that appear in more than one story: the Kul box and a TV.
import { THREE } from "../three.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
const prog = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const smooth = (x) => x * x * (3 - 2 * x);
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };

// The Kul box, centred on its own base (group y = 0 sits on the surface below it).
export function kulBox({ P, U, uiTexture, wordmark }) {
  const group = new THREE.Group();
  const shell = new THREE.Mesh(new RoundedBoxGeometry(1.7, 0.36, 1.7, 6, 0.12),
    new THREE.MeshStandardMaterial({ color: P.box, roughness: 0.35, metalness: 0.6 }));
  shell.position.y = 0.18;
  shell.castShadow = true;
  const plate = new THREE.Mesh(new RoundedBoxGeometry(1.4, 0.02, 1.4, 4, 0.01),
    new THREE.MeshStandardMaterial({ color: P.plate, roughness: 0.2, metalness: 0.8 }));
  plate.position.y = 0.36;
  const ledMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: P.led, emissiveIntensity: 0 });
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.035, 0.02), ledMat);
  led.position.set(0, 0.18, 0.855);
  const tex = uiTexture(512, 256, (g) => wordmark(g, 192, 80, 192, U.lid)); // 512px so it stays crisp in close-ups
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.3), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
  logo.rotation.x = -Math.PI / 2;
  logo.position.y = 0.375;
  const glow = new THREE.PointLight(P.led, 0, 6, 1.6); // warm pool in front of the box once it powers on
  glow.position.set(0, 0.42, 0.9);
  group.add(shell, plate, led, logo, glow);
  // power: 0..1
  const setPower = (power, t) => { ledMat.emissiveIntensity = power * (3 + Math.sin(t * 3) * 0.6); glow.intensity = power * 3; };
  return { group, setPower };
}

// A TV, centred on its screen. stand: true = desk stand below, false = wall-mounted.
export function tvSet({ P }, { w = 5.0, h = 2.9, stand = true, tex = null } = {}) {
  const group = new THREE.Group();
  const bezel = new THREE.Mesh(new RoundedBoxGeometry(w, h, 0.14, 4, 0.05),
    new THREE.MeshStandardMaterial({ color: P.bezel, roughness: 0.4, metalness: 0.5 }));
  bezel.castShadow = true;
  const screenMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0, roughness: 0.7 });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.2, h - 0.2), screenMat);
  screen.position.z = 0.075;
  group.add(bezel, screen);
  if (stand) {
    const standMat = new THREE.MeshStandardMaterial({ color: P.stand, metalness: 0.7, roughness: 0.3 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.9, 16), standMat);
    pole.position.y = -h / 2 - 0.4;
    const foot = new THREE.Mesh(new RoundedBoxGeometry(1.6, 0.06, 0.7, 3, 0.03), standMat);
    foot.position.y = -h / 2 - 0.85; foot.castShadow = true;
    group.add(pole, foot);
  }
  // screen.set(map): a texture that wins over the story's own until set(null); with the screen's aspect ratio this is
  // a surface lib/layers.js can play a Lottie on (stories register it as ctx.surfaces.tvScreen)
  let base = tex, over = null;
  const apply = () => { const m = over ?? base; if (screenMat.emissiveMap !== m) { screenMat.emissiveMap = m; screenMat.needsUpdate = true; } };
  const override = (map) => { over = map; apply(); };
  // swap what's on screen with a short dip, like a slide change
  const show = (map, brightness, t, switchedAt) => {
    base = map; apply();
    screenMat.emissiveIntensity = brightness * (1 - 0.6 * (1 - smooth(prog(t, switchedAt, switchedAt + 0.25))));
  };
  return { group, screenMat, show, screen: { set: override, aspect: (w - 0.2) / (h - 0.2) } };
}

// The real Kul box (a square Android TV box, modelled from assets/Kul_images): matte top with a sunken round well,
// a glossy ring channel, a centre disc carrying the wordmark and two small "ear" dips toward the back; glossy sides,
// ports on the back (DC, optical, HDMI, Ethernet, AV) and on the right (card, 2x USB); a small power LED on the front.
// Same footprint and interface as kulBox(): 1.7 square, base at group y = 0, setPower(power, t).
export function kulBoxModel({ P, F, uiTexture, wordmark }) {
  const S = 1.7, R = 0.12, H = 0.29, LIP = 0.035, BEV = 0.012; // size, corner radius, body height, top plate
  const WELL = 0.64, DISC = 0.5, EAR = 0.14, EARS = [[-0.56, 0.58], [0.56, 0.58]]; // in plan; +y = back

  const square = (s, r) => {
    const h = s / 2, sh = new THREE.Shape();
    sh.moveTo(-h + r, -h); sh.lineTo(h - r, -h); sh.quadraticCurveTo(h, -h, h, -h + r);
    sh.lineTo(h, h - r); sh.quadraticCurveTo(h, h, h - r, h); sh.lineTo(-h + r, h);
    sh.quadraticCurveTo(-h, h, -h, h - r); sh.lineTo(-h, -h + r); sh.quadraticCurveTo(-h, -h, -h + r, -h);
    return sh;
  };
  const hole = (x, y, r) => { const p = new THREE.Path(); p.absarc(x, y, r, 0, Math.PI * 2, true); return p; };
  const flat = (geo, y) => { geo.rotateX(-Math.PI / 2); geo.translate(0, y, 0); return geo; }; // shape xy -> ground xz (+y back = -z)

  const gloss = new THREE.MeshStandardMaterial({ color: 0x060607, roughness: 0.12, metalness: 0.05, envMapIntensity: 0.6 });
  const matte = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.78, metalness: 0.05 });
  const group = new THREE.Group();
  const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; group.add(m); return m; };

  // glossy body; its top cap is the floor of the well and the ears
  add(flat(new THREE.ExtrudeGeometry(square(S, R), { depth: H, bevelEnabled: false, curveSegments: 12 }), 0), gloss);
  // matte top plate with the well and ears cut out, soft rounded top edge
  const top = square(S - 2 * BEV, R - BEV);
  top.holes.push(hole(0, 0, WELL), ...EARS.map(([x, y]) => hole(x, y, EAR)));
  add(flat(new THREE.ExtrudeGeometry(top, { depth: LIP, bevelEnabled: true, bevelThickness: BEV, bevelSize: BEV, bevelSegments: 4, curveSegments: 48 }), H), matte);
  for (const [x, y] of EARS) add(flat(new THREE.CircleGeometry(EAR, 40), H + 0.001), matte);
  // centre disc sits in the well, a little below the rim; the glossy floor around it reads as the ring channel
  const disc = add(new THREE.CylinderGeometry(DISC, DISC, 0.03, 64), matte);
  disc.position.y = H + 0.015;
  const logoTex = uiTexture(512, 512, (g) => { g.textAlign = "left"; wordmark(g, 150, 118, 300, "#ffffff"); });
  const logo = new THREE.Mesh(new THREE.CircleGeometry(DISC * 0.92, 64), new THREE.MeshBasicMaterial({ map: logoTex, transparent: true, color: 0xb8b8b8 })); // dimmed so the print stays under the bloom threshold
  logo.rotation.x = -Math.PI / 2;
  logo.position.y = H + 0.031;
  group.add(logo);

  // ports: one canvas per face, drawn port-by-port at real proportions (face is (S - 2R) wide x H tall)
  const FW = S - 2 * R, PX = 1024 / FW; // pixels per unit
  const face = (draw) => uiTexture(1024, Math.round(H * PX), (g, w, h) => { g.clearRect(0, 0, w, h); draw(g, w, h); });
  const label = (g, text, x, y) => { g.fillStyle = "#6b6b70"; g.font = F(600, 22); g.textAlign = "center"; g.fillText(text, x, y); };
  const slot = (g, x, y, w, h, r, inner) => {
    g.fillStyle = "#020203"; rr(g, x - w / 2, y - h / 2, w, h, r);
    if (inner) { g.fillStyle = inner; rr(g, x - w * 0.36, y - h * 0.12, w * 0.72, h * 0.24, 2); }
  };
  const back = face((g, w, h) => {
    const y = h * 0.42;
    g.fillStyle = "#020203"; g.beginPath(); g.arc(110, y, 30, 0, 7); g.fill();
    g.fillStyle = "#3a3a3e"; g.beginPath(); g.arc(110, y, 9, 0, 7); g.fill();
    label(g, "DC", 110, h - 22);
    slot(g, 290, y, 92, 84, 6); g.fillStyle = "#2a2a2e"; rr(g, 268, y - 24, 44, 48, 4); label(g, "OPTICAL", 290, h - 22);
    label(g, "HDMI", 485, h - 22); // the port itself is 3D, see hero ports below
    slot(g, 700, y, 128, 96, 6, "#8d8f94"); label(g, "ETHERNET", 700, h - 22);
    g.fillStyle = "#020203"; g.beginPath(); g.arc(905, y, 20, 0, 7); g.fill(); label(g, "AV", 905, h - 22);
  });
  const side = face((g, w, h) => {
    const y = h * 0.42;
    slot(g, 250, y, 140, 26, 13); label(g, "CARD", 250, h - 22);
    for (const x of [540, 820]) label(g, "USB", x, h - 22); // ports are 3D, see hero ports below
  });
  // a face = the printed canvas plus its 3D ports; local x/y match the canvas (x in px, y from the top as a fraction of H)
  const facePlane = (tex, x, z, rotY) => {
    const f = new THREE.Group();
    f.position.set(x, H / 2, z); f.rotation.y = rotY; group.add(f);
    f.add(new THREE.Mesh(new THREE.PlaneGeometry(FW, H), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.5 })));
    return f;
  };
  // hero ports, built in 3D and drawn a little larger than life so they read on camera:
  // a bright metal frame proud of the case, a dark recess, and the white contact tongue
  const metal = new THREE.MeshStandardMaterial({ color: 0xd4d7dc, metalness: 1, roughness: 0.28 });
  const cavity = new THREE.MeshStandardMaterial({ color: 0x030304, roughness: 0.9 });
  const tongue = new THREE.MeshStandardMaterial({ color: 0xf2f2f0, roughness: 0.45 });
  const port = (f, px, w, h, { hdmi = false, tongueY = 0 } = {}) => {
    const outline = (w, h, c) => { // rectangle, or HDMI's trapezoid (bottom corners cut by c)
      const sh = new THREE.Shape(), x = w / 2, y = h / 2;
      sh.moveTo(-x, y); sh.lineTo(x, y); sh.lineTo(x, -y + c); sh.lineTo(x - c, -y); sh.lineTo(-x + c, -y); sh.lineTo(-x, -y + c);
      return sh;
    };
    const T = 0.012, cut = hdmi ? h * 0.32 : 0;
    const frame = outline(w, h, cut);
    frame.holes.push(outline(w - 2 * T, h - 2 * T, Math.max(0, cut - T * 0.6)));
    const p = new THREE.Group();
    p.position.set((px / 1024 - 0.5) * FW, H * (0.5 - 0.42), 0);
    p.add(new THREE.Mesh(new THREE.ExtrudeGeometry(frame, { depth: 0.01, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2 }), metal));
    const back = new THREE.Mesh(new THREE.ShapeGeometry(outline(w - 2 * T, h - 2 * T, cut)), cavity);
    back.position.z = -0.002;
    const tg = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, h * 0.24, 0.008), tongue);
    tg.position.set(0, tongueY * h, 0.002);
    p.add(back, tg);
    f.add(p);
  };
  port(facePlane(back, 0, -S / 2 - 0.002, Math.PI), 485, 0.27, 0.095, { hdmi: true });
  const right = facePlane(side, S / 2 + 0.002, 0, Math.PI / 2);
  for (const px of [540, 820]) port(right, px, 0.23, 0.095, { tongueY: 0.14 });

  // front: a small power LED behind a dark window, plus the light it throws
  const ledMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: P.led, emissiveIntensity: 0 });
  const led = new THREE.Mesh(new THREE.CircleGeometry(0.022, 24), ledMat);
  led.position.set(0, H * 0.55, S / 2 + 0.003);
  group.add(led);
  const glow = new THREE.PointLight(P.led, 0, 4, 1.8);
  glow.position.set(0, H * 0.6, S / 2 + 0.4);
  group.add(glow);
  const setPower = (power, t) => { ledMat.emissiveIntensity = power * (4 + Math.sin(t * 3) * 0.8); glow.intensity = power * 0.5; };
  return { group, setPower };
}
