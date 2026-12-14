export const clips = {
  lidOpen: { duration: 2, loop: false },
  idle: { duration: 4, loop: true },
};
const OPEN = (110 * Math.PI) / 180;
export function create(THREE, params = {}, theme = {}) {
  const p = {
    body: "#bfc2c7", key: "#3a3c40", bezel: "#0d0e10", screenColor: "#4256a2", screen: null, ...params,
  };
  const root = new THREE.Group(); root.name = "laptop";
  const inner = new THREE.Group(); root.add(inner);
  const alu = new THREE.MeshStandardMaterial({ color: p.body, metalness: 0.7, roughness: 0.35 });
  const dark = new THREE.MeshStandardMaterial({ color: p.key, roughness: 0.6 });
  const bez = new THREE.MeshStandardMaterial({ color: p.bezel, roughness: 0.4 });
  const rubber = new THREE.MeshStandardMaterial({ color: "#222", roughness: 0.9 });
  const mk = (g, m, x, y, z, par = inner) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); par.add(o); return o; };
  const W = 1, D = 0.7, T = 0.04, H = -D / 2;

  // base
  mk(new THREE.BoxGeometry(W, T, D), alu, 0, T / 2, 0).name = "base";
  mk(new THREE.BoxGeometry(W - 0.04, 0.004, D - 0.04), rubber, 0, 0.002, 0).name = "underside";
  for (const [x, z] of [[-.42, -.28], [.42, -.28], [-.42, .28], [.42, .28]])
    mk(new THREE.CylinderGeometry(0.025, 0.025, 0.006, 16), rubber, x, 0.003, z);
  for (let i = 0; i < 6; i++) mk(new THREE.BoxGeometry(0.3, 0.002, 0.008), dark, 0, 0.0045, -0.1 + i * 0.03); // vents
  // keyboard well + keys
  mk(new THREE.BoxGeometry(0.86, 0.002, 0.28), dark, 0, T + 0.0005, -0.14);
  const kg = new THREE.BoxGeometry(0.052, 0.008, 0.05);
  const keys = new THREE.InstancedMesh(kg, dark, 14 * 5); keys.name = "keys";
  const m4 = new THREE.Matrix4(); let n = 0;
  for (let r = 0; r < 5; r++) for (let c = 0; c < 14; c++) {
    m4.makeTranslation(-0.4 + c * 0.0615, T + 0.004, -0.255 + r * 0.058); keys.setMatrixAt(n++, m4);
  }
  inner.add(keys);
  mk(new THREE.BoxGeometry(0.3, 0.002, 0.18), new THREE.MeshStandardMaterial({ color: "#a2a6ac", metalness: 0.5, roughness: 0.4 }), 0, T + 0.0005, 0.22).name = "trackpad";

  // lid
  const hinge = new THREE.Group(); hinge.name = "lidHinge"; hinge.position.set(0, T, H); inner.add(hinge);
  const LL = D - 0.02, LT = 0.022;
  mk(new THREE.BoxGeometry(W, LT, LL), alu, 0, LT / 2 + 0.002, LL / 2 + 0.005, hinge).name = "lid";
  mk(new THREE.CylinderGeometry(0.012, 0.012, W * 0.9, 16).rotateZ(Math.PI / 2), alu, 0, 0.012, 0, hinge).name = "hingeBarrel";
  const logo = mk(new THREE.CircleGeometry(0.04, 32), new THREE.MeshStandardMaterial({ color: "#e8eaee", metalness: 0.9, roughness: 0.2 }), 0, LT + 0.0035, LL / 2, hinge);
  logo.rotation.x = -Math.PI / 2; logo.name = "logo";
  // inner face (faces -y when closed)
  const bz = mk(new THREE.PlaneGeometry(W - 0.03, LL - 0.03), bez, 0, 0.0005, LL / 2 + 0.005, hinge);
  bz.rotation.x = Math.PI / 2; bz.name = "bezel";
  const sw = 0.92, sh = 0.575;
  const smat = new THREE.MeshStandardMaterial({ color: "#000", emissive: new THREE.Color(p.screenColor), emissiveIntensity: 1, roughness: 0.3 });
  if (p.screen) {
    const tx = p.screen; tx.colorSpace = THREE.SRGBColorSpace;
    smat.emissive.set("#fff"); smat.emissiveMap = tx; smat.color.set("#000");
    const im = tx.image; if (im && im.width && im.height) { // cover-fit
      const ta = im.width / im.height, sa = sw / sh;
      tx.repeat.set(ta > sa ? sa / ta : 1, ta > sa ? 1 : ta / sa); tx.offset.set((1 - tx.repeat.x) / 2, (1 - tx.repeat.y) / 2);
    }
  }
  const scr = mk(new THREE.PlaneGeometry(sw, sh), smat, 0, 0.0002, LL / 2 + 0.005 + 0.008, hinge);
  scr.rotation.x = Math.PI / 2; scr.name = "screen";
  const cam = mk(new THREE.CircleGeometry(0.006, 16), new THREE.MeshBasicMaterial({ color: "#111" }), 0, 0.0002, LL - 0.012, hinge);
  cam.rotation.x = Math.PI / 2; cam.name = "webcam";

  // centre rest pose
  hinge.rotation.x = -OPEN; root.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(root), c = b.getCenter(new THREE.Vector3());
  inner.position.set(-c.x, -b.min.y, -c.z);
  const s = 1 / Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z);
  root.scale.setScalar(s);

  function pose(clip, t) {
    let a = OPEN, g = 1;
    if (clip === "lidOpen") {
      const u = Math.min(Math.max(t, 0), 2) / 2; a = OPEN * (u * u * (3 - 2 * u)); g = 0.9 + 0.1 * u;
    } else g = 1 + 0.06 * Math.sin((t / 4) * Math.PI * 2);
    hinge.rotation.x = -a; smat.emissiveIntensity = g;
  }
  pose("idle", 0);
  return { root, pose, dispose() { root.traverse(o => { o.geometry && o.geometry.dispose(); }); [alu, dark, bez, rubber, smat].forEach(m => m.dispose()); } };
}
