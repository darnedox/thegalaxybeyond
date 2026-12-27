/* ================= OMD MODE (2.2.6): Old Model Device mode =================
   For old phones, tablets and laptops. A setting on this device only (title screen button), stronger than the
   lag reducer and it includes everything the lag reducer does. It is read once when the page loads, because it
   changes how every model is built, so the button saves it and reloads the page.
   Looks only: worlds, monsters, rewards and lobbies are exactly the same. */
const OMD = { KEY: 'galaxy-beyond-omd', on: false, FOG: 50, CULL: 62, scale: 1, t: 0, frames: 0, slow: 0 };
try { OMD.on = localStorage.getItem(OMD.KEY) === '1'; } catch (e) { }

if (OMD.on) {
  document.body.classList.add('omd');
  // Rounded shapes use about half as many slices
  const lo = (n, min) => n === undefined || n <= min ? n : Math.max(min, Math.round(n * 0.45));
  const S = THREE.SphereGeometry, C = THREE.CylinderGeometry, K = THREE.ConeGeometry, T = THREE.TorusGeometry, U = THREE.TubeGeometry;
  THREE.SphereGeometry = class extends S { constructor(r, w, h, ...o) { super(r, lo(w, 8), lo(h, 6), ...o); } };
  THREE.CylinderGeometry = class extends C { constructor(a, b, h, s, ...o) { super(a, b, h, lo(s, 8), ...o); } };
  THREE.ConeGeometry = class extends K { constructor(r, h, s, ...o) { super(r, h, lo(s, 8), ...o); } };
  THREE.TorusGeometry = class extends T { constructor(r, t, a, b, ...o) { super(r, t, lo(a, 5), lo(b, 14), ...o); } };
  THREE.TubeGeometry = class extends U { constructor(p, a, r, b, ...o) { super(p, lo(a, 10), r, lo(b, 5), ...o); } };
  for (const n of ['IcosahedronGeometry', 'DodecahedronGeometry', 'OctahedronGeometry']) {
    const G = THREE[n]; THREE[n] = class extends G { constructor(r, d) { super(r, Math.min(d || 0, 1)); } };
  }
  // Simple cartoon lighting (worked out per corner) instead of realistic lighting (worked out per pixel)
  const L = THREE.MeshLambertMaterial, SKIP = ['roughness', 'metalness', 'flatShading', 'envMap', 'envMapIntensity', 'roughnessMap', 'metalnessMap', 'bumpMap', 'bumpScale', 'normalMap', 'normalScale'];
  THREE.MeshStandardMaterial = class extends L { constructor(p) { const q = Object.assign({}, p); for (const k of SKIP) delete q[k]; super(q); } };
}

// Screen sharpness. Small phone screens keep more of it so text on signs stays readable.
function omdPR() { return Math.min(devicePixelRatio || 1, 1) * clamp(400 / Math.min(innerWidth, innerHeight), 0.65, 1) * OMD.scale; }
// Still under 25 frames a second? Lower the sharpness a step (at most twice).
function omdTune() {
  const now = performance.now(); if (!OMD.t || document.hidden || now - OMD.last > 1000) { OMD.t = now; OMD.frames = 0; }
  OMD.last = now; OMD.frames++;
  if (now - OMD.t < 2000) return;
  const fps = OMD.frames * 1000 / (now - OMD.t); OMD.t = now; OMD.frames = 0;
  OMD.slow = fps < 25 ? OMD.slow + 1 : 0;
  if (OMD.slow >= 2 && OMD.scale > 0.7) { OMD.slow = 0; OMD.scale -= 0.17; renderer.setPixelRatio(omdPR()); }
}
// Draw a planet without the people, animals and monsters that are fully hidden by the fog. They are only skipped
// for the drawing and switched straight back on, so the game code never notices.
const _omdHid = [];
function omdRender(scene, cam) {
  if (P && scene === P.scene) {
    const c = cam.position, far = (scene.fog.far + 14) ** 2;
    for (const o of scene.children) {
      if (!o.isGroup || !o.visible || (o.position.x === 0 && o.position.z === 0)) continue;
      if (o.position.distanceToSquared(c) > far) { o.visible = false; _omdHid.push(o); }
    }
  }
  try { renderer.render(scene, cam); } finally { for (const o of _omdHid) o.visible = true; _omdHid.length = 0; }
}
// Asteroids: only the ones near the camera are moved and drawn (there are thousands across the galaxy).
function omdRocks(mesh, list) {
  const cols = list.map((a, i) => { const c = new THREE.Color(); mesh.getColorAt(i, c); return c; });
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(); let near = [], t = 0;
  return dt => {
    t -= dt;
    if (t <= 0) {
      t = 0.3; near = []; const c = spaceCam.position;
      for (let i = 0; i < list.length; i++) if (list[i].pos.distanceToSquared(c) < 2400 * 2400) { mesh.setColorAt(near.length, cols[i]); near.push(list[i]); }
      mesh.count = near.length; mesh.visible = near.length > 0; mesh.instanceColor.needsUpdate = true;
    }
    if (!near.length) return;
    for (let i = 0; i < near.length; i++) {
      const a = near[i]; a.rot.x += a.spin.x * dt; a.rot.y += a.spin.y * dt; q.setFromEuler(a.rot); s.setScalar(a.alive ? a.size : 0.0001);
      m.compose(a.pos, q, s); mesh.setMatrixAt(i, m);
    }
    mesh.instanceMatrix.updateRange.count = near.length * 16; mesh.instanceMatrix.needsUpdate = true;
  };
}
// Ore crystals: a planet has over ten thousand, so only the ones near you are drawn.
function omdCrystals(im, fresh) {
  const u = im.userData, p = PL.pos;
  if (fresh) { u.m = im.instanceMatrix.array.slice(); u.c = im.instanceColor.array.slice(); }
  else if (Math.hypot(p.x - u.x, p.y - u.y, p.z - u.z) < 3) return;
  u.x = p.x; u.y = p.y; u.z = p.z;
  const M = im.instanceMatrix.array, C = im.instanceColor.array; let k = 0;
  for (let i = 0, j = 0; i < u.m.length; i += 16, j += 3) {
    const dx = u.m[i + 12] - p.x, dy = u.m[i + 13] - p.y, dz = u.m[i + 14] - p.z; if (dx * dx + dy * dy + dz * dz > 32 * 32) continue;
    for (let q = 0; q < 16; q++) M[k * 16 + q] = u.m[i + q];
    C[k * 3] = u.c[j]; C[k * 3 + 1] = u.c[j + 1]; C[k * 3 + 2] = u.c[j + 2]; k++;
  }
  im.count = k; im.visible = k > 0; im.instanceMatrix.needsUpdate = im.instanceColor.needsUpdate = true;
}
function omdToggle() {
  if (NET.mode) { toast('Leave the lobby first, then switch OMD mode.'); return; }
  try {
    const n = cleanName($('uname').value); if (n) save.name = n; writeSave();
    localStorage.setItem(OMD.KEY, OMD.on ? '0' : '1');
  } catch (e) { toast('This browser is not letting the game save settings, so OMD mode cannot be switched.', 'bad'); return; }
  try { sessionStorage.setItem('galaxy-beyond-omd-toast', '1'); } catch (e) { }
  location.reload();
}
function omdInit() {
  const b = $('bOmd'); b.textContent = `OMD mode: ${OMD.on ? 'ON' : 'off'}`; b.classList.toggle('ghost', !OMD.on); b.setAttribute('aria-pressed', OMD.on);
  b.addEventListener('click', omdToggle);
  if (OMD.on) { const l = $('bLite'); l.disabled = true; l.textContent = 'Lag reducer: in OMD'; }
  try {
    if (sessionStorage.getItem('galaxy-beyond-omd-toast')) { sessionStorage.removeItem('galaxy-beyond-omd-toast'); toast(OMD.on ? 'OMD mode ON (Old Model Device): simple graphics, way less lag.' : 'OMD mode off: full graphics are back.', 'good'); }
  } catch (e) { }
}
