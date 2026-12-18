/* ================= 2.1.4: GO-KARTS + THE RACE PLANET =================
   - Buy a go-kart in the Star Bits Shop. Y hops in or out on any planet. W/S drive, A/D steer,
     Space jumps, Shift boosts. Kart colors are bought like hats. Friends see your kart.
   - The Race Planet (pause menu) has a big loop track with ramps. Drive through the checkered start
     line to start the clock: 3 laps, best time is saved. Everyone gets a kart there, even without buying one.
     No digging, building or bombs on the Race Planet, so the track stays perfect.
   Save fields: kart (owned), kartCols [ids], kartCol (id), raceBest (seconds). */
const KART_PRICE = 100;
const KART_COLORS = [
  { id: 'red', name: 'Racing red', hex: '#ff3b5c', price: 0 },
  { id: 'blue', name: 'Turbo blue', hex: '#3a8aff', price: 20 },
  { id: 'green', name: 'Lime green', hex: '#3fd26a', price: 20 },
  { id: 'purple', name: 'Galaxy purple', hex: '#a65aff', price: 20 },
  { id: 'gold', name: 'Gold', hex: '#ffcf3a', price: 50 },
];
const RACE_LAPS = 3;
const KART = { on: false, v: 0, P: null };
const RACE = { id: -2, race: true, name: 'Race Planet', tier: 1, boss: false, seed: 4242, radius: 300, pos: new V3(), minerals: [0, 1, 2, 3],
  theme: Object.assign({}, EARTH.theme, { key: 'race', label: 'Speedway', top: '#4fc85a', skyTop: '#2f7ae8', skyBot: '#ffe2b8' }) };
const RACE_C = 64, RACE_G = 10;
const raceR = a => 44 + 6 * Math.sin(2 * a) + 4 * Math.sin(3 * a + 1);

function kartInit() {
  save.kart = !!save.kart; if (!Array.isArray(save.kartCols)) save.kartCols = ['red'];
  if (!KART_COLORS.some(c => c.id === save.kartCol) || !save.kartCols.includes(save.kartCol)) save.kartCol = 'red';
  save.raceBest = +save.raceBest || 0;
  const hud = document.createElement('div'); hud.id = 'raceHud'; hud.hidden = true; $('planetHud').appendChild(hud);
  $('bRace').addEventListener('click', goRacePlanet);
}
function kartColIdx() { return Math.max(0, KART_COLORS.findIndex(c => c.id === save.kartCol)); }

/* ---------- shop section ---------- */
function kartShopHtml() {
  if (!save.kart) return `<h4>Go-kart</h4><div class="rec"><span style="font-size:22px">🏎️</span><div class="info"><div class="nm">Go-kart</div><div class="ds">Drive it on any planet: press Y to hop in. Shift boosts, Space jumps!</div><div class="cost">✦ ${KART_PRICE}</div></div>${btn('buykart', 'Buy', save.bits >= KART_PRICE)}</div>`;
  return `<h4>Go-kart colors</h4><div class="sub">Press <kbd>Y</kbd> on a planet to drive. Race it on the Race Planet (pause menu)!</div>` + KART_COLORS.map(c => {
    const own = save.kartCols.includes(c.id), on = save.kartCol === c.id;
    return `<div class="rec"><span class="dot" style="width:18px;height:18px;border-radius:50%;background:${c.hex}"></span><div class="info"><div class="nm">${c.name}${on ? ' <span class="good">driving</span>' : ''}</div>${own ? '' : `<div class="cost">✦ ${c.price}</div>`}</div>${own ? (on ? '' : btn(`kartcol:${c.id}`, 'Use', true)) : btn(`buykartcol:${c.id}`, 'Buy', save.bits >= c.price)}</div>`;
  }).join('');
}
function kartShopAction(a, b) {
  if (a === 'buykart') { if (save.kart || save.bits < KART_PRICE) return false; save.bits -= KART_PRICE; save.kart = true; SFX.win(); toast('🏎️ You got a go-kart! Press Y on a planet to drive it.', 'gold'); return true; }
  const c = KART_COLORS.find(x => x.id === b); if (!c) return false;
  if (a === 'buykartcol') { if (save.kartCols.includes(c.id) || save.bits < c.price) return false; save.bits -= c.price; save.kartCols.push(c.id); save.kartCol = c.id; SFX.win(); return true; }
  if (a === 'kartcol') { if (!save.kartCols.includes(c.id)) return false; save.kartCol = c.id; SFX.place(); return true; }
  return false;
}

/* ---------- the kart model (front is +z, like the hero) ---------- */
function buildKart(hex) {
  const g = new THREE.Group(), body = stdMat(hex, { metalness: 0.4, roughness: 0.3 }), dark = stdMat('#22232c', { roughness: 0.6 }), chrome = stdMat('#dfe6f0', { metalness: 0.9, roughness: 0.2 });
  const box = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; g.add(b); return b; };
  box(1.0, 0.18, 1.7, body, 0, 0.3, 0);                 // floor
  box(0.9, 0.22, 0.5, body, 0, 0.48, 0.62).rotation.x = -0.25; // nose
  for (const sd of [-1, 1]) box(0.12, 0.26, 1.1, body, sd * 0.5, 0.46, -0.05); // side pods
  box(0.6, 0.12, 0.5, dark, 0, 0.44, -0.2);             // seat
  box(0.6, 0.45, 0.1, dark, 0, 0.62, -0.45).rotation.x = -0.2; // seat back
  box(1.1, 0.06, 0.28, body, 0, 0.92, -0.78);           // spoiler
  for (const sd of [-1, 1]) box(0.06, 0.4, 0.06, dark, sd * 0.4, 0.72, -0.78);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.4, 8), dark); col.position.set(0, 0.62, 0.32); col.rotation.x = 0.7; g.add(col);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.025, 8, 20), dark); wheel.position.set(0, 0.76, 0.22); wheel.rotation.x = -0.9; g.add(wheel);
  const wheels = [];
  for (const [x, z, r] of [[-0.58, 0.58, 0.2], [0.58, 0.58, 0.2], [-0.6, -0.58, 0.26], [0.6, -0.58, 0.26]]) {
    const w = new THREE.Group(); w.position.set(x, r, z); g.add(w);
    const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.22, 18), dark); t.rotation.z = Math.PI / 2; t.castShadow = true; w.add(t);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.5, r * 0.5, 0.235, 10), chrome); hub.rotation.z = Math.PI / 2; w.add(hub);
    wheels.push(w);
  }
  for (const sd of [-1, 1]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), stdMat('#fff6c0', { emissive: '#fff2a0', emissiveIntensity: 1 })); l.position.set(sd * 0.3, 0.5, 0.88); g.add(l); }
  g.userData.wheels = wheels;
  addRim(g, 0.3);
  return g;
}
// put a hero in (or out of) a kart. idx = kart color number, or -1 for walking
function applyKart(g, idx) {
  if (!g) return; const u = g.userData; if (!u.head) return;
  if (u.kartIdx === idx) return; u.kartIdx = idx;
  if (u.kartG) { g.remove(u.kartG); u.kartG = null; }
  if (!u.seat) { // wrap the hero's body in a group so it can sit down in the kart
    u.seat = new THREE.Group(); const kids = g.children.filter(o => !o.isSprite); kids.forEach(o => u.seat.add(o)); g.add(u.seat);
  }
  const on = idx >= 0; u.seat.position.y = on ? 0.05 : 0; u.legL.visible = u.legR.visible = !on;
  if (on) { u.kartG = buildKart(KART_COLORS[idx] ? KART_COLORS[idx].hex : '#ff3b5c'); g.add(u.kartG); }
}
function spinKart(g, v, dt) { const k = g && g.userData.kartG; if (k) k.userData.wheels.forEach(w => w.rotation.x += v * dt / 0.22); }

/* ---------- driving (movePlayer calls this) ---------- */
function kartSteer(dt, f, s) {
  if (PL.swimming) { kartOff('Splash! You hopped out of your kart.'); return null; }
  const boost = keys.ShiftLeft || keys.ShiftRight, max = boost ? 22 : 15;
  if (PL.deadT > 0) KART.v = 0;
  else if (f > 0) KART.v = KART.v < max ? Math.min(max, KART.v + (boost ? 16 : 10) * dt) : damp(KART.v, max, 2, dt);
  else if (f < 0) KART.v = Math.max(-6, KART.v - 18 * dt);
  else KART.v = damp(KART.v, 0, 1.3, dt);
  if (s) PL.yaw -= s * 2.1 * dt * Math.sign(KART.v || 1) * Math.min(1, Math.abs(KART.v) / 3 + 0.25);
  return [-Math.sin(PL.yaw) * KART.v, -Math.cos(PL.yaw) * KART.v];
}
// after moving: if the kart hit a wall, lose speed
function kartBump() { const real = Math.hypot(PL.vel.x, PL.vel.z); if (Math.abs(KART.v) > 4 && real < Math.abs(KART.v) * 0.5) { KART.v *= 0.4; SFX.hit(); } }
function kartOn() {
  if (mode !== 'planet' || !P || PL.deadT > 0) return;
  if (!save.kart && !P.p.race) { toast('Buy a go-kart in the Star Bits Shop (K) to drive it here. Or try one for free on the Race Planet (pause menu)!', 'bad'); return; }
  if (BUILD.on) buildToggle();
  KART.on = true; KART.v = 0; KART.was3rd = PL.third; PL.third = true; SFX.land(); toast('Vroom! W/S drive, A/D steer, Shift boost, Space jump. Y to hop out.');
}
function kartOff(msg) { KART.on = false; KART.v = 0; if (KART.was3rd === false) PL.third = false; KART.was3rd = undefined; if (msg) toast(msg); }

/* ---------- the Race Planet ---------- */
function goRacePlanet() {
  if (mode !== 'space' && mode !== 'planet') return;
  if (P && P.p.race) { hideSheet('pauseBox'); requestLock(); return; }
  hideSheet('pauseBox');
  fadeTo(() => { enterPlanet(RACE, new V3(0, 1, 0)); setHelp(); requestLock(); });
}
// genWorld calls this instead of making a normal planet
function genRaceWorld() {
  const world = new Uint8Array(W * H * D), hm = new Int16Array(W * D); P.hm = hm;
  const put = (x, y, z, t) => { if (x >= 0 && z >= 0 && x < W && z < D && y > 0 && y < H) world[idx(x, y, z)] = t; };
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const dx = x + 0.5 - RACE_C, dz = z + 0.5 - RACE_C, d = Math.hypot(dx, dz), a = Math.atan2(dz, dx), r = raceR(a);
    const h = RACE_G + Math.round(Math.max(0, d - r - 12) * 0.12 * (1 + Math.sin(a * 5))); hm[x + z * W] = h; // gentle hills outside the track
    for (let y = 0; y <= h; y++) world[idx(x, y, z)] = y === 0 ? B.CORE : y < h - 3 ? B.ROCK : y < h ? B.SOIL : B.TOP;
    if (Math.abs(d - r) <= 3.6) {
      world[idx(x, h, z)] = B.BRICKS; // the track
      if (dx > 0 && Math.abs(dz) < 1.2) world[idx(x, h, z)] = (x + z) % 2 ? B.GLOW : B.PLANKS; // checkered start line
      // two jump ramps on the inside half of the track
      for (const ra of [Math.PI / 2, -Math.PI / 2 + 0.3]) { const k = a - ra; if (d < r && k >= 0 && k < 0.13) for (let s = 1; s <= 1 + Math.floor(k / 0.13 * 3); s++) put(x, h + s, z, B.PLANKS); }
    }
  }
  // glowing lamp posts around the outside of the track
  for (let a = 0; a < Math.PI * 2; a += 0.28) { const r = raceR(a) + 5.5, x = Math.floor(RACE_C + Math.cos(a) * r), z = Math.floor(RACE_C + Math.sin(a) * r); if (x < 1 || z < 1 || x >= W - 1 || z >= D - 1) continue; const h = hm[x + z * W]; for (let y = h + 1; y <= h + 3; y++) put(x, y, z, B.PLANKS); put(x, h + 4, z, B.GLOW); }
  // landing pad in the middle
  for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) put(RACE_C + dx, RACE_G, RACE_C + dz, B.BRICKS);
  P.world = world; P.spawn = { x: RACE_C + 0.5, y: RACE_G + 1, z: RACE_C + 0.5 }; P.vc = { x: -999, y: 0, z: -999 }; P.liq = null;
}
function raceStart() { // put you in a kart just behind the start line, facing the right way
  const a = -0.09, r = raceR(a), x = RACE_C + Math.cos(a) * r, z = RACE_C + Math.sin(a) * r;
  PL.pos.set(x, RACE_G + 1.05, z); PL.vel.set(0, 0, 0); PL.yaw = Math.PI; PL.pitch = -0.15;
  P.race = { lap: 0, t: 0, run: false, sec: 0, cps: new Set(), wrongT: 0 };
  KART.on = true; KART.v = 0; PL.third = true;
  banner('🏁 Race Planet', `Drive through the checkered line to start the clock. ${RACE_LAPS} laps! ${save.raceBest ? 'Your best: ' + fmtRace(save.raceBest) : ''}`, 4200);
}
const fmtRace = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
function raceTick(dt) {
  const R = P.race; if (!R) return;
  const dx = PL.pos.x - RACE_C, dz = PL.pos.z - RACE_C, a = Math.atan2(dz, dx), onTrack = Math.abs(Math.hypot(dx, dz) - raceR(a)) < 7;
  const sec = Math.floor(((a + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 2)); // 4 quarters, 0 starts at the start line
  if (R.run) R.t += dt;
  if (onTrack && sec !== R.sec) {
    const fwd = sec === (R.sec + 1) % 4;
    if (fwd && sec === 0) { // crossed the start line
      if (!R.run) { R.run = true; R.t = 0; R.lap = 1; R.cps.clear(); SFX.rune(); banner('GO!', `Lap 1 of ${RACE_LAPS}`, 1200); }
      else if (R.cps.size >= 3) {
        if (R.lap >= RACE_LAPS) {
          const t = R.t, best = !save.raceBest || t < save.raceBest; if (best) { save.raceBest = t; writeSave(); }
          SFX.win(); banner(best ? '🏆 NEW BEST TIME!' : '🏁 Finish!', `${fmtRace(t)}${best ? '' : ' · best ' + fmtRace(save.raceBest)}. Drive through the line again to race again!`, 5000);
          R.run = false; R.lap = 0;
        } else { R.lap++; SFX.orb(); banner(R.lap === RACE_LAPS ? 'Final lap!' : `Lap ${R.lap} of ${RACE_LAPS}`, fmtRace(R.t), 1300); }
      }
      R.cps.clear();
    } else if (fwd) R.cps.add(sec);
    else if (nowT - R.wrongT > 3 && R.run) { R.wrongT = nowT; toast('Wrong way! Turn around!', 'bad'); }
    R.sec = sec;
  }
  const hud = $('raceHud');
  hud.innerHTML = R.run ? `🏁 Lap <b>${R.lap}/${RACE_LAPS}</b> · <b>${fmtRace(R.t)}</b>${save.raceBest ? ` · best ${fmtRace(save.raceBest)}` : ''}` : `🏁 Drive through the checkered line to start${save.raceBest ? ` · best ${fmtRace(save.raceBest)}` : ''}`;
}

/* ---------- every frame ---------- */
function kartTick(dt) {
  if (mode !== 'planet' || !P) { KART.on = false; KART.P = null; return; }
  if (KART.P !== P) { KART.P = P; KART.on = false; KART.v = 0; if (P.p.race) raceStart(); }
  $('raceHud').hidden = !P.p.race; if (P.p.race) raceTick(dt);
  if (PL.model) { applyKart(PL.model, KART.on ? kartColIdx() : -1); spinKart(PL.model, KART.v, dt); }
  toolModel.g.visible = !KART.on;
  for (const [, r] of P.remote) { const kt = r.st.kt | 0; applyKart(r.g, kt - 1); spinKart(r.g, r.st.mv || 0, dt); }
}
function kartState() { return KART.on ? kartColIdx() + 1 : 0; }
const NO_RACE_EDIT = 'This is the Race Planet: no digging, building or bombs here. Just drive!';
addEventListener('keydown', e => {
  if (e.repeat || (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA'))) return;
  if (mode !== 'planet' || !P || uiOpen() || CHAT.open) return;
  if (e.code === 'KeyY') { e.stopImmediatePropagation(); if (KART.on) kartOff('You hopped out of your kart.'); else kartOn(); }
  if (P.p.race && ['KeyB', 'KeyG', 'KeyH'].includes(e.code)) { e.stopImmediatePropagation(); toast(NO_RACE_EDIT); }
  if (KART.on && ['KeyB', 'KeyG', 'KeyH', 'KeyR'].includes(e.code) && !P.p.race) { e.stopImmediatePropagation(); toast('Hop out of your kart first (Y).'); }
}, true);
// no mining, building or fighting while driving, and never on the Race Planet
addEventListener('mousedown', e => {
  if (mode !== 'planet' || !P || uiOpen() || !locked && !lockFailed) return;
  if (KART.on || P.p.race) { e.stopImmediatePropagation(); mouse.L = mouse.R = false; }
}, true);
