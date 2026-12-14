import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
export const clips = { idle: { duration: 4, loop: true }, beamOn: { duration: 2, loop: false } };
export function create(THREE, params = {}, theme = {}) {
  const root = new THREE.Group(); root.name = "projector";
  const M = (c, r = 0.5, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const white = M(params.bodyColor || "#f2f3f5", 0.45), dark = M("#1b1c20", 0.4), vent = M("#9aa0b4", 0.4, 0.5);
  const W = 1, D = 0.7, H = 0.34, FH = 0.025, cy = FH + H / 2;
  const body = new THREE.Mesh(new RoundedBoxGeometry(W, H, D, 5, 0.06), white); body.name = "body"; body.position.y = cy; root.add(body);
  // top cap seam
  const seam = new THREE.Mesh(new THREE.BoxGeometry(W * 0.9, 0.004, D * 0.9), dark); seam.position.y = FH + H + 0.0005 - 0.0; seam.visible = false; root.add(seam);
  // feet
  for (const [x, z] of [[-0.4, -0.25], [0.4, -0.25], [-0.4, 0.25], [0.4, 0.25]]) {
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, FH, 20), dark); f.name = "foot"; f.position.set(x, FH / 2, z); root.add(f);
  }
  // lens (offset right of centre), axis +Z
  const lx = -0.15, lz = D / 2, ly = cy;
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.135, 0.06, 40), dark); ring.name = "lensRing";
  ring.rotation.x = Math.PI / 2; ring.position.set(lx, ly, lz + 0.01); root.add(ring);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.01, 40), M("#0a0b12", 0.05, 0.3)); glass.name = "lens";
  glass.rotation.x = Math.PI / 2; glass.position.set(lx, ly, lz + 0.042); root.add(glass);
  const refl = new THREE.Mesh(new THREE.CircleGeometry(0.05, 32), new THREE.MeshBasicMaterial({ color: "#2a3050" })); refl.position.set(lx, ly, lz + 0.048); root.add(refl);
  // side vents (+x side) and back vents
  const mkVents = (px, pz, ry) => { for (let i = 0; i < 6; i++) { const v = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.008, 0.006), vent); v.position.set(px, cy - 0.08 + i * 0.03, pz); v.rotation.y = ry; root.add(v); } };
  mkVents(0.3, D / 2 + 0.002, 0); // front right
  mkVents(0, -D / 2 + 0.003, 0); // back
  for (let i = 0; i < 6; i++) { const v = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.008, 0.3), vent); v.position.set(W / 2 - 0.003, cy - 0.08 + i * 0.03, 0); root.add(v); const v2 = v.clone(); v2.position.x = -W / 2 + 0.003; root.add(v2); }
  // back ports
  for (let i = 0; i < 3; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.03, 0.01), dark); p.position.set(-0.3 + i * 0.1, FH + 0.09, -D / 2 + 0.003); root.add(p); }
  // LED
  const ledMat = new THREE.MeshStandardMaterial({ color: "#2dd4a0", emissive: "#2dd4a0", emissiveIntensity: 1 });
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.014, 16, 12), ledMat); led.name = "led"; led.position.set(0.44, cy + 0.11, D / 2 - 0.005); root.add(led);
  // screen-colour accent: small status strip on top
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.06), new THREE.MeshBasicMaterial({ color: params.screenColor || "#4256a2", map: params.screen || null }));
  screen.name = "screen"; screen.rotation.x = -Math.PI / 2; screen.position.set(0.25, FH + H + 0.001, -0.1); root.add(screen);
  // beam
  const L = 1.5;
  const bg = new THREE.ConeGeometry(0.5, L, 40, 1, true); bg.translate(0, -L / 2, 0); bg.rotateX(-Math.PI / 2);
  const bm = new THREE.MeshBasicMaterial({ color: params.beamColor || params.screenColor || "#9fb4ff", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const beam = new THREE.Mesh(bg, bm); beam.name = "beam"; beam.position.set(lx, ly, lz + 0.05); beam.scale.setScalar(0); beam.visible = false; root.add(beam);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  function pose(clip, t) {
    if (clip === "beamOn") {
      const k = clamp(t, 0, 2) / 2, s = k * k * (3 - 2 * k);
      beam.visible = s > 0; beam.scale.setScalar(s); bm.opacity = 0.18 * s;
      ledMat.emissiveIntensity = 1;
    } else {
      beam.visible = false; beam.scale.setScalar(0); bm.opacity = 0;
      ledMat.emissiveIntensity = 0.6 + 0.4 * Math.sin((t / 4) * Math.PI * 2 * 2);
    }
  }
  pose("idle", 0);
  return { root, pose, dispose() { root.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); } };
}
