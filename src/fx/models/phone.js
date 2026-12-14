import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export const clips = {
  idle: { duration: 4, loop: true },
  tilt: { duration: 4, loop: true },
};

export function create(THREE, params = {}, theme = {}) {
  const p = { bodyColor: "#1c1d20", screenColor: "#4256a2", screen: null, ...params };
  const H = 1, W = 0.47, D = 0.05, TAU = Math.PI * 2;
  const root = new THREE.Group(); root.name = "phone";
  const pivot = new THREE.Group(); pivot.name = "pivot"; pivot.position.y = H / 2; root.add(pivot);
  const add = (g, m, x, y, z, name, parent = pivot) => {
    const o = new THREE.Mesh(g, m); o.position.set(x, y, z); if (name) o.name = name; parent.add(o); return o;
  };
  const body = new THREE.MeshStandardMaterial({ color: p.bodyColor, roughness: 0.35, metalness: 0.6 });
  const dark = new THREE.MeshStandardMaterial({ color: "#050506", roughness: 0.4, metalness: 0.2 });
  const glass = new THREE.MeshStandardMaterial({ color: "#0b0c0e", roughness: 0.15, metalness: 0.3 });

  add(new RoundedBoxGeometry(W, H, D, 4, 0.035), body, 0, 0, 0, "body");
  // back glass panel + camera bump + logo
  add(new THREE.PlaneGeometry(W - 0.03, H - 0.03), glass, 0, 0, -D / 2 - 0.0005, "back").rotation.y = Math.PI;
  const bump = add(new RoundedBoxGeometry(0.17, 0.17, 0.014, 3, 0.03), body, -W / 2 + 0.1, H / 2 - 0.1, -D / 2 - 0.006, "cameraBump");
  [[-0.04, 0.04], [0.04, 0.04], [0, -0.04]].forEach(([x, y], i) => {
    const l = add(new THREE.CylinderGeometry(0.026, 0.026, 0.01, 20), dark, x, y, 0, "lens" + i, bump);
    l.rotation.x = Math.PI / 2; l.position.z = -0.008;
  });
  add(new THREE.CircleGeometry(0.04, 24), new THREE.MeshStandardMaterial({ color: "#3a3c42", metalness: 0.8, roughness: 0.3 }), 0, 0.02, -D / 2 - 0.001, "logo").rotation.y = Math.PI;
  // screen
  const sw = W - 0.03, sh = H - 0.04;
  const smat = new THREE.MeshStandardMaterial({ color: "#000000", emissive: new THREE.Color(p.screenColor), emissiveIntensity: 1, roughness: 0.2 });
  if (p.screen) {
    smat.emissive.set("#ffffff"); smat.emissiveMap = p.screen;
    const im = p.screen.image, a = im && im.width && im.height ? im.width / im.height : sw / sh, t = sw / sh;
    p.screen.repeat.set(a > t ? t / a : 1, a > t ? 1 : a / t); p.screen.offset.set((1 - p.screen.repeat.x) / 2, (1 - p.screen.repeat.y) / 2);
  }
  add(new THREE.PlaneGeometry(sw, sh), smat, 0, 0, D / 2 + 0.0005, "screen");
  add(new THREE.PlaneGeometry(0.12, 0.018), dark, 0, H / 2 - 0.045, D / 2 + 0.001, "notch");
  // side buttons + underside
  add(new RoundedBoxGeometry(0.012, 0.08, 0.02, 2, 0.005), body, -W / 2 - 0.004, 0.18, 0, "volUp");
  add(new RoundedBoxGeometry(0.012, 0.08, 0.02, 2, 0.005), body, -W / 2 - 0.004, 0.06, 0, "volDown");
  add(new RoundedBoxGeometry(0.012, 0.12, 0.02, 2, 0.005), body, W / 2 + 0.004, 0.2, 0, "power");
  add(new RoundedBoxGeometry(0.05, 0.004, 0.012, 2, 0.003), dark, 0, -H / 2 - 0.0005, 0, "usbPort");
  for (let i = 0; i < 6; i++) {
    add(new THREE.CircleGeometry(0.004, 8), dark, 0.08 + i * 0.016, -H / 2 - 0.0006, 0, "grille" + i).rotation.x = Math.PI / 2;
  }
  const box = new THREE.Box3().setFromObject(root), s = new THREE.Vector3(); box.getSize(s);
  const k = 1 / Math.max(s.x, s.y, s.z); pivot.scale.setScalar(k); pivot.position.y = H / 2 * k;
  // recentre x/z, base at y=0
  const b2 = new THREE.Box3().setFromObject(root); root.position.set(-(b2.min.x + b2.max.x) / 2, -b2.min.y, -(b2.min.z + b2.max.z) / 2);
  const wrap = new THREE.Group(); wrap.name = "phoneRoot"; wrap.add(root);
  const R = 0.0174533;
  return {
    root: wrap,
    pose(clip, t) {
      const d = clips[clip] ? clips[clip].duration : 4;
      t = ((t % d) + d) % d; const ph = (t / d) * TAU;
      smat.emissiveIntensity = 0.9 + 0.1 * Math.sin(ph);
      if (clip === "tilt") { pivot.rotation.y = 12 * R * Math.sin(ph); pivot.rotation.x = 6 * R * Math.sin(2 * ph); }
      else { pivot.rotation.set(0, 0, 0); }
    },
    dispose() { wrap.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); },
  };
}
