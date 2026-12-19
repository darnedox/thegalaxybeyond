/* ================= 2.1.4: GO-KARTS + THE RACE PLANET =================
   - Buy a go-kart in the Star Bits Shop. Y hops in or out on any planet. W/S drive, A/D steer,
     Space jumps, Shift boosts. Kart colors are bought like hats. Friends see your kart.
   - The Race Planet (pause menu) has race tracks. Drive through the checkered start
     line to start the clock: 3 laps, best time is saved per track. Everyone gets a kart there, even without buying one.
     No digging, building or bombs on the Race Planet, so the track stays perfect.
   2.1.5: the Race Planet button opens a track picker (4 tracks, each its own planet id -20..-23) with tunnels,
   shortcuts, a bridge, jump ramps and glowing jump pads that launch karts. "Hyperspin" by Waterflame plays in races.
   Save fields: kart (owned), kartCols [ids], kartCol (id), raceBests {trackId: seconds}. */
const KART_PRICE = 100;
const KART_COLORS = [
  { id: 'red', name: 'Racing red', hex: '#ff3b5c', price: 0 },
  { id: 'blue', name: 'Turbo blue', hex: '#3a8aff', price: 20 },
  { id: 'green', name: 'Lime green', hex: '#3fd26a', price: 20 },
  { id: 'purple', name: 'Galaxy purple', hex: '#a65aff', price: 20 },
  { id: 'gold', name: 'Gold', hex: '#ffcf3a', price: 50 },
];
const raceLaps = () => (P && P.p.race && RACE_TRACKS[P.p.track].path) ? 1 : save.raceMode === 5 ? 5 : ((P && P.p.race && RACE_TRACKS[P.p.track].laps) || 3); // 2.1.7: laps per track (4+ min races); 2.1.8: 5 lap mode
const raceKey = id => save.raceMode === 5 ? id + '_5' : id; // 5 lap mode keeps its own best times
const KART = { on: false, v: 0, P: null, driftT: 0 };
// Grand Prix (2.1.9, pathways 2.2): race all 4 tracks in a row. Between them you race a one-way pathway road
// that starts where one race ends and finishes on the next race's start line. Every race and pathway time adds up.
const GP = { on: false, idx: 0, times: [], ptimes: [], wait: 0 }; // wait = 1 while on a pathway
const startIdx = T => T.open ? 14 : T.S.length - 12; // where karts line up
const RACE_N = 4; // real tracks; RACE_TRACKS after these are Grand Prix pathways
const gpKey = () => 'gp' + (save.raceMode === 5 ? '_5' : '');
function gpStart() { GP.on = true; GP.idx = 0; GP.times = []; GP.ptimes = []; GP.wait = 0; raceGo(0, true); }
function gpNext() { GP.wait = 0; GP.idx++; raceGo(GP.idx, true); }

function kartInit() {
  carsInit(); garageInit();
  save.kart = !!save.kart; if (!Array.isArray(save.kartCols)) save.kartCols = ['red'];
  if (!KART_COLORS.some(c => c.id === save.kartCol) || !save.kartCols.includes(save.kartCol)) save.kartCol = 'red';
  if (!save.raceBests || typeof save.raceBests !== 'object') save.raceBests = {};
  if (save.raceVer !== 4) { save.raceBests = {}; save.raceVer = 4; } // 2.1.6 and 2.1.7 rebuilt the tracks, so old times don't count
  const hud = document.createElement('div'); hud.id = 'raceHud'; hud.hidden = true; $('planetHud').appendChild(hud);
  $('bRace').addEventListener('click', goRacePlanet);
  if (!SHEETS.includes('raceBox')) SHEETS.push('raceBox');
  $('raceBox').addEventListener('click', e => { const m = e.target.closest('[data-rmode]'); if (m) { save.raceMode = +m.dataset.rmode; writeSave(); GP.on = false; openRacePicker(); if (P && P.p.race && P.race.run) raceStart(); return; } if (e.target.closest('[data-gp]')) { gpStart(); return; } const b = e.target.closest('[data-trk]'); if (b) raceGo(+b.dataset.trk); if (e.target.closest('.close')) { hideSheet('raceBox'); requestLock(); } });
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
function applyKart(g, idx, dc) { // dc = [decal mask, race number] (2.2.1)
  if (!g) return; const u = g.userData; if (!u.head) return;
  const key = idx + '|' + (dc ? dc.join(',') : ''); if (u.kartIdx === key) return; u.kartIdx = key;
  if (u.kartG) { g.remove(u.kartG); u.kartG = null; }
  if (!u.seat) { // wrap the hero's body in a group so it can sit down in the kart
    u.seat = new THREE.Group(); const kids = g.children.filter(o => !o.isSprite); kids.forEach(o => u.seat.add(o)); g.add(u.seat);
  }
  const on = idx >= 0; u.seat.position.y = on ? (idx >= 100 ? -0.02 : 0.05) : 0; u.legL.visible = u.legR.visible = !on;
  if (on) { u.kartG = idx >= 100 && carFromIdx(idx) ? buildCar(carFromIdx(idx).c, carFromIdx(idx).hex) : buildKart(KART_COLORS[idx] ? KART_COLORS[idx].hex : '#ff3b5c'); if (dc) addDecals(u.kartG, idx >= 100, dc[0], dc[1], dc[2], dc[3]); g.add(u.kartG); }
}
function spinKart(g, v, dt) { const k = g && g.userData.kartG; if (k) k.userData.wheels.forEach(w => w.rotation.x += v * dt / 0.22); }

/* ---------- driving (movePlayer calls this) ---------- */
function kartSteer(dt, f, s) {
  if (PL.swimming) { kartOff('Splash! You hopped out of your kart.'); return null; }
  const boost = keys.ShiftLeft || keys.ShiftRight, C = KART.car, max = P && P.p.race ? partyMax(boost ? 22 : 15) : C ? (boost ? C.boost : C.max) : boost ? 22 : 15;
  if (PL.deadT > 0) KART.v = 0;
  else if (f > 0) KART.v = KART.v < max ? Math.min(max, KART.v + (C ? C.acc * (boost ? 1.4 : 1) : boost ? 16 : 10) * dt) : damp(KART.v, max, 3, dt);
  else if (f < 0) KART.v = Math.max(-6, KART.v - 18 * dt);
  else KART.v = damp(KART.v, 0, 1.3, dt);
  // 2.1.9 drift: hold Space while turning fast on a race track. Turn sharper and slide; let go for a drift boost
  const drift = P && (P.p.race || (C && C.drift)) && KART.driftKey && KART.v > 9 && PL.onGround && (s || KART.driftT > 0) && KART.spinT <= 0;
  if (drift) { if (!KART.driftT) KART.driftDir = Math.sign(s || 1); KART.driftT += dt; KART.v = Math.max(9, KART.v - 1.5 * dt); }
  else if (KART.driftT) { if (KART.driftT > 0.7) { KART.boostT = Math.max(KART.boostT, Math.min(1.3, 0.35 + KART.driftT * 0.4)); KART.v = Math.max(KART.v, 22); SFX.rune(); banner('', KART.driftT > 2 ? '🔥 SUPER DRIFT BOOST!' : '💨 Drift boost!', 700); } KART.driftT = 0; }
  const turn = drift ? (s ? s * 1.55 : 0) + KART.driftDir * 0.45 : s;
  if (turn) PL.yaw -= turn * 2.1 * dt * Math.sign(KART.v || 1) * Math.min(1, Math.abs(KART.v) / 3 + 0.25);
  // while drifting the kart slides: it moves in a direction that lags behind where it points
  if (KART.vyaw === undefined || !drift) KART.vyaw = PL.yaw; else { let d = PL.yaw - KART.vyaw; d = Math.atan2(Math.sin(d), Math.cos(d)); KART.vyaw += d * Math.min(1, 4 * dt); }
  if (drift && Math.random() < 0.5) { const c = KART.driftT > 2 ? '#ff8a2a' : KART.driftT > 0.7 ? '#4ab8ff' : '#dddddd'; P.parts.burst(PL.pos.x + Math.sin(PL.yaw) * 0.9, PL.pos.y - 0.7, PL.pos.z + Math.cos(PL.yaw) * 0.9, c, 3, 3); }
  return [-Math.sin(KART.vyaw) * KART.v, -Math.cos(KART.vyaw) * KART.v];
}
// after moving: if the kart hit a wall, lose speed
function kartBump() { const real = Math.hypot(PL.vel.x, PL.vel.z); if (Math.abs(KART.v) > 4 && real < Math.abs(KART.v) * 0.5) { KART.v *= 0.4; SFX.hit(); } }
function kartOn() {
  if (mode !== 'planet' || !P || PL.deadT > 0) return;
  KART.car = curCar();
  if (!save.kart && !KART.car && !P.p.race) { toast('Buy a go-kart in the Star Bits Shop (K) to drive it here. Or try one for free on the Race Planet (pause menu)!', 'bad'); return; }
  if (BUILD.on) buildToggle();
  KART.on = true; KART.v = 0; KART.was3rd = PL.third; PL.third = true; SFX.land(); toast(KART.car ? `${KART.car.icon} ${KART.car.name}! W/S drive, A/D steer, Shift boost${KART.car.drift ? ', hold Space to drift' : ''}. Y to hop out.` : P.p.race ? 'Vroom! W/S drive, A/D steer, Shift boost, hold Space to drift, G uses a power-up.' : 'Vroom! W/S drive, A/D steer, Shift boost, Space jump. Y to hop out.');
}
function kartOff(msg) { KART.on = false; KART.v = 0; if (KART.was3rd === false) PL.third = false; KART.was3rd = undefined; if (msg) toast(msg); }

/* ---------- the Race Planet (2.1.5: several tracks) ----------
   Each track is a closed loop of control points [x, z, height, tunnel?] smoothed into a road.
   Heights lift the road onto hills and bridges; "tunnel" segments dig through a mountain.
   cuts = dirt shortcuts, ramps/pads = control point numbers where a jump ramp or jump pad sits. */
const RACE_TRACKS = [
  { id: 'canyon', laps: 6, name: 'Canyon Twister', icon: '🏜️', desc: 'A long zig-zag through the canyon, a tunnel through the mesa, then a sky road high above with midair gaps.',
    theme: { top: '#e3a25a', soil: '#b5643a', rock: '#c0704a', road: '#5e5550', skyTop: '#3f8fe8', skyBot: '#ffd9a8' },
    pts: [[34,112,0],[53,116,0],[71,108,0],[90,116,0],[104,112,0],[114,104,0],[104,96,0],[85,100,3],[67,92,0],[48,100,3],[34,96,0],[24,88,0],[34,80,0],[53,84,0],[71,76,0],[90,84,0],[104,80,0],[114,72,0],[104,64,0],[85,68,3],[67,60,0],[48,68,3],[34,64,0],[24,56,0],[34,48,0],[53,52,0],[71,44,0],[90,52,0],[104,48,0],[114,40,0],[104,32,0],[85,36,3],[67,28,0],[48,36,3],[34,32,0],[18,24,0],[30,13,1],[50,12,3,1],[70,14,7,1],[90,12,11],[108,14,13],[118,24,14],[114,36,14,0,1],[116,56,14,0,1],[112,76,14,0,1],[116,96,14,0,1],[114,114,14,0,1],[105,122,14,0,1],[96,114,14,0,1],[98,94,14,0,1],[94,74,14,0,1],[98,54,14,0,1],[96,36,14,0,1],[87,28,14,0,1],[78,36,14,0,1],[80,56,14,0,1],[76,76,14,0,1],[80,96,14,0,1],[78,114,14,0,1],[69,122,14,0,1],[60,114,14,0,1],[62,94,14,0,1],[58,74,14,0,1],[62,54,14,0,1],[60,36,14,0,1],[51,28,14,0,1],[42,36,14,0,1],[44,56,14,0,1],[40,76,14,0,1],[44,96,14,0,1],[42,114,14,0,1],[33,122,14,0,1],[24,114,14,0,1],[26,94,14,0,1],[22,74,14,0,1],[26,54,14,0,1],[24,36,14,0,1],[16,22,14],[8,32,13],[10,50,10],[8,68,6.5],[10,86,3],[10,104,1],[18,116,0]],
    cuts: [[[67,60,0],[67,52,0],[71,44,0]]], ramps: [15, 32], gaps: [8, 25, 50, 67] },
  { id: 'neon', laps: 10, name: 'Neon Knot', icon: '🌃', desc: 'A glowing knot of roads that loops over and under itself on bridges. Every crossing is a bridge!',
    theme: { top: '#5a4aa8', soil: '#3a3070', rock: '#4a4580', road: '#26263a', skyTop: '#1a1450', skyBot: '#6a4ab0', stars: true }, glow: true,
    pts: [[64,64,0],[73,50.5,0],[81.8,38,0.1],[90,27.2,0.2],[97.4,19,0.4],[103.8,13.8,0.7],[109,12,0.9],[112.9,13.8,1.3],[115.2,19,1.6],[116,27.2,2.1],[115.2,38,2.5],[112.9,50.5,3],[109,64,3.5],[103.8,77.5,4],[97.4,90,4.6],[90,100.8,5.2],[81.8,109,5.8],[73,114.2,6.4],[64,116,7],[55,114.2,7.6,0,1],[46.2,109,8.2,0,1],[38,100.8,8.8,0,1],[30.6,90,9.4,0,1],[24.2,77.5,10,0,1],[19,64,10.5,0,1],[15.1,50.5,11,0,1],[12.8,38,11.5,0,1],[12,27.2,11.9,0,1],[12.8,19,12.4,0,1],[15.1,13.8,12.7,0,1],[19,12,13.1,0,1],[24.2,13.8,13.3,0,1],[30.6,19,13.6,0,1],[38,27.2,13.8,0,1],[46.2,38,13.9,0,1],[55,50.5,14,0,1],[64,64,14,0,1],[73,77.5,14,0,1],[81.8,90,13.9,0,1],[90,100.8,13.8,0,1],[97.4,109,13.6,0,1],[103.8,114.2,13.3,0,1],[109,116,13.1,0,1],[112.9,114.2,12.7,0,1],[115.2,109,12.4,0,1],[116,100.8,11.9,0,1],[115.2,90,11.5,0,1],[112.9,77.5,11,0,1],[109,64,10.5,0,1],[103.8,50.5,10,0,1],[97.4,38,9.4,0,1],[90,27.2,8.8,0,1],[81.8,19,8.2,0,1],[73,13.8,7.6,0,1],[64,12,7],[55,13.8,6.4],[46.2,19,5.8],[38,27.2,5.2],[30.6,38,4.6],[24.2,50.5,4],[19,64,3.5],[15.1,77.5,3],[12.8,90,2.5],[12,100.8,2.1],[12.8,109,1.6],[15.1,114.2,1.3],[19,116,0.9],[24.2,114.2,0.7],[30.6,109,0.4],[38,100.8,0.2],[46.2,90,0.1],[55,77.5,0]],
    cuts: [], ramps: [1], gaps: [45, 62, 9, 29] },
  { id: 'frost', laps: 9, name: 'Frosty Peaks', icon: '🏔️', desc: 'Climb a giant mountain on switchbacks, blast through the summit tunnel, then race down sky roads with midair gaps.',
    theme: { top: '#eef6ff', soil: '#b8c8dc', rock: '#8a98ac', road: '#4a5266', skyTop: '#5aa0f0', skyBot: '#e8f4ff' },
    pts: [[26,108,0],[45,106.5,1.5],[64,108,3],[83,106.5,4.5],[102,108,6],[110,101,6],[102,94,6],[83,95.5,7.5],[64,94,9],[45,95.5,10.5],[26,94,12],[18,87,12],[26,80,12],[45,78.5,13.5],[64,80,15],[83,78.5,16.5],[102,80,18],[110,73,18],[102,66,18],[83,67.5,19.5],[64,66,21],[45,67.5,22.5],[26,66,24],[18,59,24],[30,52,24],[48,52,24,1],[70,52,24,1],[90,52,24],[108,47,23],[102,36,23,0,1],[83,40,21.5,0,1],[64,36,20,0,1],[45,40,18.5,0,1],[26,36,17,0,1],[18,31,16.5,0,1],[26,22,16,0,1],[45,26,14.5,0,1],[64,22,13,0,1],[83,26,11.5,0,1],[102,22,10,0,1],[110,17,9.5,0,1],[102,8,9,0,1],[83,12,7.8,0,1],[64,8,6.5,0,1],[45,12,5.2,0,1],[26,8,4,0,1],[12,14,3],[7,34,2.5],[6,58,2],[7,82,1],[8,104,0.5],[14,116,0]],
    cuts: [], ramps: [8], gaps: [31, 37, 43, 49] },
  { id: 'classic', laps: 12, name: 'Sunny Grand Prix', icon: '☀️', desc: 'A sunny Grand Prix: S-bends, a hairpin, a tunnel and two sneaky shortcuts.',
    theme: { road: '#5a5e68' }, pts: [[24,112,0],[44,104,0],[62,112,0],[80,104,0],[100,110,0],[114,98,0],[106,82,0],[116,64,0,1],[106,46,0],[114,28,0],[100,14,0],[80,22,0],[60,14,0],[40,22,0],[18,16,0],[12,32,0],[28,40,0],[50,36,0],[74,38,0],[88,48,0],[76,56,0],[54,50,0],[32,54,0],[26,70,0],[46,70,0],[70,68,0],[86,76,0],[74,90,0],[52,88,0],[30,92,0],[16,82,0],[12,98,0]],
    cuts: [[[80,104,0],[90,92,0],[106,82,0]],[[40,22,0],[28,26,0],[12,32,0]]], ramps: [10, 28], gaps: [2, 12, 24] },
  // 2.1.9 Grand Prix pathways: the road you drive between races (not in the track picker)
  { id: 'path1', path: true, open: true, laps: 1, name: 'Sunset Trail', icon: '🌅', desc: 'The road from the canyon to the neon city.',
    theme: { top: '#c98a5a', soil: '#8a5a4a', rock: '#9a6a5a', road: '#4a4048', skyTop: '#3a3a90', skyBot: '#ff9a6a' },
    pts: [[123.0,64.0,3.2],[114.3,93.0,4.6],[92.5,113.4,5.0],[64.0,120.1,1.3],[36.4,111.8,0.8],[17.1,91.1,1.0],[10.8,64.0,0.1],[18.7,37.9,0.3],[38.3,19.5,1.6],[64.0,13.6,3.3],[88.7,21.2,4.6],[106.0,39.8,5.0],[111.5,64.0,4.2],[104.3,87.3,2.6],[86.8,103.5,0.9],[64.0,108.6,0.0],[42.2,101.8,0.1],[27.0,85.4,1.6],[22.2,64.0,3.3],[28.7,43.6,4.6],[44.1,29.5,5.0],[64.0,25.1,4.1],[83.0,31.2,2.5],[96.0,45.5,0.9],[100.0,64.0,0.0],[94.3,81.5,0.3],[81.0,93.5,1.6],[64.0,97.1,3.4],[47.9,91.9,4.7],[37.0,79.6,5.0],[33.8,64.0,4.1],[38.6,49.4,2.5],[49.8,39.5,0.9],[64.0,36.6,0.0],[77.2,41.1,0.4],[86.0,51.3,1.7],[88.5,64.0,3.4],[84.4,75.8,4.7],[75.3,83.6,5.0],[64.0,85.6,4.1],[53.7,81.9,2.4],[46.9,73.9,0.8],[45.2,64.0,0.0],[48.6,55.1,0.4],[55.6,49.4,1.7],[64.0,48.1,3.4],[71.5,51.1,4.7],[76.1,57.0,4.9],[77.0,64.0,4.0]], cuts: [], ramps: [], gaps: [3, 15] },
  { id: 'path2', path: true, open: true, laps: 1, name: 'Starlight Pass', icon: '✨', desc: 'The road from the neon city up to the snowy peaks.',
    theme: { top: '#b8b8e8', soil: '#7a7aa8', rock: '#8a8ab0', road: '#3a3a55', skyTop: '#20206a', skyBot: '#8a8ad8', stars: true },
    pts: [[57.4,75.2,0.5],[63.9,78.0,1.9],[71.4,77.0,3.6],[77.7,72.0,4.8],[80.8,64.1,4.9],[79.5,55.2,3.9],[73.5,47.8,2.2],[64.1,44.3,0.7],[53.8,46.0,0.0],[45.3,53.1,0.5],[41.4,63.9,1.9],[43.5,75.7,3.6],[51.6,85.1,4.8],[63.9,89.5,4.9],[77.1,87.0,3.8],[87.6,77.8,2.2],[92.3,64.2,0.7],[89.4,49.5,0.0],[79.3,37.9,0.5],[64.2,32.8,2.0],[48.1,36.1,3.7],[35.4,47.3,4.8],[29.9,63.8,4.9],[33.6,81.4,3.8],[45.8,95.1,2.1],[63.8,101.0,0.6],[82.8,96.9,0.0],[97.6,83.6,0.6],[103.8,64.2,2.0],[99.4,43.8,3.7],[85.1,28.0,4.8],[64.2,21.3,4.9],[42.4,26.1,1.1],[25.5,41.5,0.6],[18.4,63.7,0.6],[23.6,87.0,0.0],[40.0,105.0,0.6],[63.7,112.5,2.1],[88.5,106.9,3.8],[107.5,89.4,4.9],[115.3,64.3,4.8],[109.4,38.1,3.7],[90.9,18.0,2.0],[64.3,9.8,0.6],[36.7,16.1,0.0],[15.6,35.7,0.2],[6.9,63.7,2.1],[13.6,92.7,3.8],[34.2,114.9,4.9]], cuts: [], ramps: [], gaps: [32, 44] },
  { id: 'path3', path: true, open: true, laps: 1, name: 'Meadow Road', icon: '🌼', desc: 'The road down from the snow to the sunny Grand Prix.',
    theme: { top: '#7ad86a', soil: '#8a6a4a', rock: '#9aa0a8', road: '#55585f', skyTop: '#4aa0f0', skyBot: '#e8f6ff' },
    pts: [[35.1,12.6,2.1],[64.7,6.0,0.8],[93.1,14.9,0.0],[112.9,36.5,0.1],[119.2,64.6,0.4],[110.6,91.6,2.6],[90.1,110.4,3.7],[63.4,116.3,4.0],[37.8,108.2,3.3],[20.1,88.7,2.0],[14.6,63.4,0.7],[22.3,39.3,0.0],[40.7,22.6,0.2],[64.5,17.5,1.3],[87.2,24.8,2.7],[102.9,42.1,1.1],[107.7,64.5,1.2],[100.7,85.8,3.3],[84.5,100.4,2.0],[63.5,104.8,0.7],[43.7,98.3,0.0],[30.1,83.1,0.3],[26.1,63.6,1.3],[32.2,45.2,2.7],[46.4,32.6,3.7],[64.4,29.0,4.0],[81.4,34.7,3.3],[92.9,47.8,2.0],[96.2,64.4,0.7],[90.9,79.9,0.0],[78.8,90.4,0.3],[63.7,93.3,1.3],[49.6,88.4,2.7],[40.1,77.4,3.8],[37.6,63.7,4.0],[42.1,51.0,3.2],[52.0,42.6,1.9],[64.3,40.5,0.7],[75.5,44.6,0.0],[82.8,53.4,0.3],[84.7,64.2,1.4],[81.0,74.0,2.7],[73.2,80.3,3.8],[63.8,81.8,4.0],[55.4,78.5,3.2],[50.2,71.8,1.9],[49.1,63.8,0.6],[52.0,56.9,0.0],[57.6,52.7,0.3]], cuts: [], ramps: [], gaps: [3, 15] },
];
const RACE_PLANETS = RACE_TRACKS.map((t, i) => ({ id: -20 - i, race: true, track: i, name: t.name, tier: 1, boss: false, seed: 4242 + i, radius: 300, pos: new V3(), minerals: [0, 1, 2, 3],
  theme: Object.assign({}, EARTH.theme, { key: 'race', label: 'Race Planet', top: '#4fc85a', skyTop: '#2f7ae8', skyBot: '#ffe2b8' }, t.theme) }));
const RACE_G = 10, TRACK_W = 3.6;
let RACE_TRACK_PICK = 0;

// smooth the control points into road samples every half block
function trackSamples(pts, closed) {
  const n = pts.length, out = [], g = k => closed ? pts[(k + n) % n] : pts[Math.max(0, Math.min(n - 1, k))];
  const cr = (a, b, c, d, t, i) => 0.5 * (2 * b[i] + (-a[i] + c[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t + (-a[i] + 3 * b[i] - 3 * c[i] + d[i]) * t * t * t);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2), m = Math.max(2, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 0.5));
    for (let j = 0; j < m; j++) { const t = j / m; out.push({ x: cr(p0, p1, p2, p3, t, 0), z: cr(p0, p1, p2, p3, t, 1), y: cr(p0, p1, p2, p3, t, 2), tun: !!p1[3], sky: !!p1[4], pt: i, t }); }
  }
  if (!closed) { const l = pts[n - 1]; out.push({ x: l[0], z: l[1], y: l[2], tun: false, sky: false, pt: n - 1, t: 0 }); }
  let c = 0; out.forEach((s, i) => { if (i) c += Math.hypot(s.x - out[i - 1].x, s.z - out[i - 1].z); s.c = c; });
  return out;
}
function buildTrack(i) {
  const T = RACE_TRACKS[i]; if (T.S) return T;
  T.S = trackSamples(T.pts, !T.open); const last = T.S[T.S.length - 1], first = T.S[0];
  T.len = T.open ? last.c : last.c + Math.hypot(first.x - last.x, first.z - last.z); // open = a one-way pathway road
  T.S.forEach((s, k) => { const nx = T.S[(k + 1) % T.S.length]; const dx = nx.x - s.x, dz = nx.z - s.z, l = Math.hypot(dx, dz) || 1; s.dx = dx / l; s.dz = dz / l; });
  T.C = T.cuts.map(c => trackSamples(c, false));
  // gaps: a row of jump pads, then a 10 block pit you have to fly over
  T.G = T.gaps.map(g => { const k = T.S.findIndex(q => q.pt === g && q.t >= 0.4); const s = T.S[Math.max(0, k)]; return { k, c: s.c, c1: s.c + 3, c2: s.c + 13, sky: s.sky }; });
  return T;
}
function curTrack() { return P && P.p.race ? buildTrack(P.p.track) : null; }

function goRacePlanet() {
  if (mode !== 'space' && mode !== 'planet') return;
  hideSheet('pauseBox'); openRacePicker();
}
function openRacePicker() {
  const box = $('raceBox'); if (!box) return;
  const five = save.raceMode === 5;
  box.querySelectorAll('[data-rmode]').forEach(b => b.classList.toggle('on', +b.dataset.rmode === (five ? 5 : 0)));
  box.querySelector('.list').innerHTML = RACE_TRACKS.slice(0, RACE_N).map((t, i) => {
    const best = save.raceBests[raceKey(t.id)], here = P && P.p.race && P.p.track === i;
    return `<div class="rec"><span style="font-size:26px">${t.icon}</span><div class="info"><div class="nm">${t.name}${here ? ' <span class="good">you are here</span>' : ''}</div><div class="ds">${t.desc}</div><div class="cost">${five ? 5 : t.laps} laps · ${best ? '🏆 Best ' + fmtRace(best) : 'No best time yet'}</div></div><button class="btn" type="button" data-trk="${i}">${here ? 'Restart' : 'Race!'}</button></div>`;
  }).join('') + (() => {
    const gb = save.raceBests[gpKey()], here = GP.on && P && P.p.race;
    return `<div class="rec" style="border:1px solid #ffcf3a55"><span style="font-size:26px">🏆</span><div class="info"><div class="nm">Grand Prix${here ? ' <span class="good">racing now</span>' : ''}</div><div class="ds">Race all 4 tracks in a row, with a 3 minute break between each one. Your total time is your score!</div><div class="cost">${five ? '5 laps each' : 'Full races'} · ${gb ? '🏆 Best ' + fmtRace(gb) : 'No best time yet'}</div></div><button class="btn" type="button" data-gp="1">${here ? 'Restart' : 'Start!'}</button></div>`;
  })();
  showSheet('raceBox');
}
function raceGo(i, gp) {
  hideSheet('raceBox'); RACE_TRACK_PICK = i; if (!gp) GP.on = false; // picking one track ends a Grand Prix
  if (P && P.p.race && P.p.track === i) { raceStart(); requestLock(); return; }
  fadeTo(() => { enterPlanet(RACE_PLANETS[i], new V3(0, 1, 0)); setHelp(); requestLock(); });
}
// genWorld calls this instead of making a normal planet.
// 2.1.7: two levels. Ground roads (with hills, banks, tunnels and pits) and "sky" roads: thin decks on pillars
// high above, with rails, that cross over the ground roads. Gaps in a sky deck are midair gaps.
function genRaceWorld() {
  const T = buildTrack(P.p.track), world = new Uint8Array(W * H * D), hm = new Int16Array(W * D); P.hm = hm;
  const N = W * D, F = v => new Float32Array(N).fill(v);
  const mDist = F(99), mC = F(0), sDist = F(99), sC = F(0), dist = F(99), dY = F(0), tDist = F(99), tY = F(0), lo = F(1e9), hi = F(-1e9), sY = F(-1e9);
  const cut = new Uint8Array(N).fill(1), tunCol = new Uint8Array(N), ramp = new Uint8Array(N), pil = new Uint8Array(N);
  const rampAt = new Set(T.ramps), w = TRACK_W, R = w + 12;
  const stamp = (s, isCut, si) => {
    const x0 = Math.max(0, Math.floor(s.x - R)), x1 = Math.min(W - 1, Math.ceil(s.x + R)), z0 = Math.max(0, Math.floor(s.z - R)), z1 = Math.min(D - 1, Math.ceil(s.z + R)), ww = isCut ? w - 0.9 : w;
    if (s.sky && si % 22 === 0) for (const [ox, oz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const px = Math.floor(s.x) + ox - 1, pz = Math.floor(s.z) + oz - 1; if (px >= 0 && pz >= 0 && px < W && pz < D) pil[px + pz * W] = 1; }
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const k = x + z * W, d = Math.hypot(x + 0.5 - s.x, z + 0.5 - s.z);
      if (s.sky) {
        if (d < sDist[k]) { sDist[k] = d; sC[k] = s.c; }
        if (d <= ww) sY[k] = Math.max(sY[k], Math.round(s.y));
        continue;
      }
      if (d < dist[k]) { dist[k] = d; dY[k] = s.y; }
      if (!isCut && d < mDist[k]) { mDist[k] = d; mC[k] = s.c; }
      if (s.tun && d < tDist[k]) { tDist[k] = d; tY[k] = s.y; }
      if (d <= ww) {
        const y = Math.round(s.y); if (y < lo[k]) { lo[k] = y; tunCol[k] = s.tun ? 1 : 0; } if (y > hi[k]) hi[k] = y;
        if (!isCut) { cut[k] = 0;
          if (rampAt.has(s.pt) && s.t < 0.25) { const along = (x + 0.5 - s.x) * s.dx + (z + 0.5 - s.z) * s.dz; if (along > -0.5 && along < 4) ramp[k] = Math.max(ramp[k], Math.min(3, 1 + Math.floor(along + 0.5))); } }
      }
    }
  };
  T.S.forEach((s, i) => stamp(s, false, i)); T.C.forEach(c => c.forEach((s, i) => stamp(s, true, i)));
  const rnd = mulberry32(P.p.seed), ph = [rnd() * 6, rnd() * 6, rnd() * 6], put = (x, y, z, t) => { if (y > 0 && y < H) world[idx(x, y, z)] = t; };
  const inGap = (c, sky) => T.G.some(G => !!G.sky === sky && c >= G.c1 && c <= G.c2);
  const curbCol = (x, z) => (Math.floor(x / 2) + Math.floor(z / 2)) % 2 ? (T.glow ? B.GLOW : B.PLANKS) : B.BRICKS;
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const k = x + z * W, d = dist[k], skyOn = sY[k] > -1e8, deck = RACE_G + sY[k];
    const hills = Math.max(0, d - w - 6) * 0.1 * (1.3 + Math.sin(x * 0.11 + ph[0]) + Math.cos(z * 0.09 + ph[1]) * 0.8);
    let g = RACE_G + Math.min(9, hills);
    if (d < 99) g = Math.max(g, RACE_G + dY[k] - Math.max(0, d - w) * 0.85);              // banks beside raised roads
    if (tDist[k] < w + 9) g = Math.max(g, RACE_G + tY[k] + 9 - Math.max(0, tDist[k] - w - 2) * 0.9); // mountain over a tunnel
    g = Math.min(H - 3, Math.round(g)); if (skyOn) g = Math.min(g, deck - 4);
    let top = g;
    if (lo[k] > 1e8) { // plain ground
      for (let y = 0; y <= g; y++) world[idx(x, y, z)] = y === 0 ? B.CORE : y < g - 3 ? B.ROCK : y < g ? B.SOIL : B.TOP;
      if (tDist[k] <= w + 1.2 && (x + z) % 5 === 0) { const ly = RACE_G + Math.round(tY[k]) + 3; if (ly < g) world[idx(x, ly, z)] = B.GLOW; } // tunnel lights
    } else { // a ground road
      const L = RACE_G + lo[k], Hh = RACE_G + hi[k], bridge = Hh - L >= 5, tun = !!tunCol[k] && g > L + 5;
      if (!bridge && !cut[k] && inGap(mC[k], false)) { world[idx(x, 0, z)] = B.CORE; put(x, 1, z, (x * 3 + z) % 4 ? B.ROCK : B.GLOW); top = 1; } // a pit
      else {
        top = bridge ? Hh : tun ? g : L;
        for (let y = 0; y <= top; y++) world[idx(x, y, z)] = y === 0 ? B.CORE : B.ROCK;
        const start = !cut[k] && (T.open ? mC[k] > 6 && mC[k] < 7.2 || mC[k] > T.len - 2.4 : mC[k] < 1.2), curb = !cut[k] && mDist[k] > w - 0.85;
        world[idx(x, L, z)] = cut[k] ? B.SOIL : start ? ((x + z) % 2 ? B.GLOW : B.PLANKS) : curb ? curbCol(x, z) : B.BRICKS;
        if (bridge || tun) for (let y = L + 1; y <= L + 5; y++) world[idx(x, y, z)] = B.AIR; // room to drive under / through
        if (bridge) world[idx(x, Hh, z)] = B.BRICKS;
        if (T.open && !cut[k] && !bridge && mDist[k] > w - 0.6) { put(x, L + 1, z, T.glow ? B.GLOW : B.PLANKS); put(x, L + 2, z, B.PLANKS); } // pathways have walls: no cutting across
        if (ramp[k] && !bridge && !tun) for (let y = L + 1; y <= L + ramp[k]; y++) world[idx(x, y, z)] = B.PLANKS;
      }
    }
    if (skyOn && deck < H - 3) { // the sky road
      for (let y = deck + 1; y < H; y++) world[idx(x, y, z)] = B.AIR;
      if (pil[k] && lo[k] > 1e8) for (let y = top + 1; y < deck - 1; y++) world[idx(x, y, z)] = B.ROCK; // pillar
      if (!inGap(sC[k], true)) {
        world[idx(x, deck - 1, z)] = B.ROCK; world[idx(x, deck, z)] = sDist[k] > w - 0.85 ? curbCol(x, z) : B.BRICKS;
        if (sDist[k] > w - 0.6 && (lo[k] > 1e8 || Math.abs(RACE_G + lo[k] - deck) > 3)) { put(x, deck + 1, z, T.glow ? B.GLOW : B.PLANKS); put(x, deck + 2, z, B.PLANKS); } // rails so you don't fall off
      }
      top = Math.max(top, deck);
    }
    hm[k] = top;
  }
  const s0 = T.open ? T.S[4] : T.S[(T.S.length - 14) % T.S.length];
  P.world = world; P.spawn = { x: s0.x, y: RACE_G + Math.round(s0.y) + 1, z: s0.z }; P.vc = { x: -999, y: 0, z: -999 }; P.liq = null;
  P.padsFixed = []; T.G.forEach(G => { const s = T.S[G.k]; for (const o of [-2.3, 0, 2.3]) P.padsFixed.push([s.x - s.dz * o, s.z + s.dx * o, Math.atan2(s.dx, s.dz), RACE_G + Math.round(s.y) + 1]); });
}
function raceStart() { // put you in a kart just behind the start line, facing the right way
  const T = curTrack(), s = T.S[startIdx(T)];
  PL.pos.set(s.x, RACE_G + Math.round(s.y) + 1.05, s.z); PL.vel.set(0, 0, 0); PL.yaw = Math.atan2(-s.dx, -s.dz); PL.pitch = -0.15;
  P.race = { lap: 0, t: 0, run: false, sec: 7, cps: new Set(), wrongT: 0, i: startIdx(T), maxC: 0 };
  KART.on = true; KART.v = 0; PL.third = true; padsBuild();
  const best = save.raceBests[raceKey(RACE_TRACKS[P.p.track].id)];
  const onPath = RACE_TRACKS[P.p.track].path;
  if (GP.on && P.p.track !== (GP.wait > 0 ? RACE_N + GP.idx : GP.idx)) GP.on = false; // left the Grand Prix
  if (onPath) { if (!GP.on) { raceGo(0); return; } if (!PARTY.race || PARTY.race.cd <= 0) setTimeout(() => P && P.p.track === RACE_N + GP.idx && partyBegin(1 + Math.floor(Math.random() * 1e9), NET.id || 'me', true), 0); return; }
  if (GP.on) { banner(`🏆 Grand Prix · Race ${GP.idx + 1} of 4: ${RACE_TRACKS[P.p.track].name}`, `Drive through the checkered line to start. ${raceLaps()} laps!`, 4200); return; }
  banner(`🏁 ${RACE_TRACKS[P.p.track].name}`, `Drive through the checkered line to start the clock. ${raceLaps()} laps! Hit the jump pads to fly over the gaps. Hold Space to drift, G uses power-ups. ${best ? 'Your best: ' + fmtRace(best) : ''}`, 4200);
}
function gpFinishRace(t) {
  GP.times[GP.idx] = t; const tot = GP.times.reduce((a, b) => a + b, 0);
  if (GP.idx < RACE_N - 1) {
    GP.wait = 1; const at = GP.idx;
    setTimeout(() => { if (GP.on && GP.idx === at && GP.wait > 0) raceGo(RACE_N + at, true); }, 4500); // now race the pathway to the next track
  } else {
    const tot2 = tot + GP.ptimes.reduce((a, b) => a + (b || 0), 0), k = gpKey(), old = save.raceBests[k], best = !old || tot2 < old; if (best) { save.raceBests[k] = tot2; writeSave(); }
    GP.on = false;
    setTimeout(() => { SFX.win(); banner(best ? '🏆 GRAND PRIX CHAMPION! NEW BEST!' : '🏆 Grand Prix complete!', `Total time ${fmtRace(tot2)}${best ? '' : ' · best ' + fmtRace(old)}. ` + GP.times.map((x, j) => RACE_TRACKS[j].name + ' ' + fmtRace(x) + (GP.ptimes[j] ? ' · 🛣️ ' + fmtRace(GP.ptimes[j]) : '')).join(' · '), 9000); }, 5200);
  }
}
function gpHud() {
  const R = P.race, tot = [...GP.times, ...GP.ptimes].reduce((a, b) => a + (b || 0), 0) + (R && R.run ? R.t : 0);
  $('raceHud').innerHTML = GP.wait > 0
    ? (RACE_TRACKS[P.p.track].path ? `🛣️ ${RACE_TRACKS[P.p.track].name} → ${RACE_TRACKS[GP.idx + 1].name} · ` + (R && R.run ? `<b>${fmtRace(R.t)}</b> · ${Math.min(99, Math.floor(R.maxC / curTrack().len * 100))}%` : 'get ready') : '🏁 Finished! Heading to the pathway…') + ` · total <b>${fmtRace(tot)}</b>` + (PARTY.race ? partyHud() : '')
    : `🏆 GP race ${GP.idx + 1}/4 · ` + (R && R.run ? `Lap <b>${R.lap}/${raceLaps()}</b> · <b>${fmtRace(R.t)}</b>` : 'Drive through the checkered line to start') + ` · total <b>${fmtRace(tot)}</b>`;
  if (PARTY.item && !(GP.wait > 0 && PARTY.race)) $('raceHud').innerHTML += ` · ${PARTY.item.icon} <b>${PARTY.item.name}</b> (G to use)`;
}
const fmtRace = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
// which road sample are you nearest? (looks near the last one first, so bridges and crossings don't confuse it)
function trackNearest(T, R) {
  const S = T.S, n = S.length, py = PL.pos.y - RACE_G - 1; let bi = -1, bd = 1e9;
  const test = i => { const s = S[(i + n) % n], d = Math.hypot(PL.pos.x - s.x, PL.pos.z - s.z) + Math.abs(py - s.y) * 2; if (d < bd) { bd = d; bi = (i + n) % n; } };
  for (let i = R.i - 50; i <= R.i + 50; i++) test(i);
  if (bd > TRACK_W + 2) { for (let i = 0; i < n; i++) test(i); }
  return bd <= TRACK_W + 2 ? bi : -1;
}
const RACE_SECS = 8;
function raceTick(dt) {
  const R = P.race; if (!R) return; const T = curTrack();
  if (R.run) R.t += dt;
  const i = trackNearest(T, R);
  if (PL.pos.y < RACE_G + T.S[R.i].y - 2.5) { // fell into a gap
    const n = T.S.length, j = T.open ? Math.max(0, R.i - 30) : (R.i - 30 + n) % n, s = T.S[j];
    PL.pos.set(s.x, RACE_G + Math.round(s.y) + 1.05, s.z); PL.vel.set(0, 0, 0); PL.yaw = Math.atan2(-s.dx, -s.dz); KART.v = 0; R.i = j; R.sec = Math.floor(s.c / T.len * RACE_SECS);
    SFX.hit(); toast('Whoops! Hit the jump pads to fly over the gap!', 'bad'); return;
  }
  if (i >= 0 && T.open) { // one-way pathway: finish when you reach the line at the end
    const c = T.S[i].c; R.i = i;
    if (R.run) {
      if (c > R.maxC && c - R.maxC < 40) R.maxC = c;
      else if (c < R.maxC - 30 && nowT - R.wrongT > 3) { R.wrongT = nowT; toast('Wrong way! Turn around!', 'bad'); }
      else if (c > R.maxC + 40 && nowT - R.wrongT > 3) { R.wrongT = nowT; toast('No skipping! Go back and follow the whole path.', 'bad'); }
      if (c > T.len - 2.5 && R.maxC > T.len * 0.85) {
        const t = R.t; R.run = false; partyFinished(t); SFX.win();
        if (GP.on && GP.wait > 0) { GP.ptimes[GP.idx] = t; banner(`🏁 ${RACE_TRACKS[P.p.track].name}: ${fmtRace(t)}`, `Here comes ${RACE_TRACKS[GP.idx + 1].name}!`, 1800); const at = GP.idx; setTimeout(() => { if (GP.on && GP.idx === at) gpNext(); }, 1500); }
      }
    }
  } else if (i >= 0) {
    R.i = i; const sec = Math.floor(T.S[i].c / T.len * RACE_SECS);
    if (sec !== R.sec) {
      const ahead = (sec - R.sec + RACE_SECS) % RACE_SECS;
      if (ahead >= 1 && ahead <= 3) { // forward (shortcuts can skip a sector or two)
        if (sec === 0 || (R.sec > sec)) { // crossed the start line
          if (!R.run && GP.on && !RACE_TRACKS[P.p.track].path && (GP.times.length > GP.idx || P.p.track !== GP.idx)) { /* this Grand Prix race is done */ }
          else if (!R.run) { PARTY.race = null; R.run = true; R.t = 0; R.lap = 1; R.cps.clear(); SFX.rune(); if (RACE_TRACKS[P.p.track].path) toast('Cruise to the checkered gate!'); else { banner('GO!', `Lap 1 of ${raceLaps()}`, 1200); } raceMusicStart(); }
          else if (R.cps.size >= RACE_SECS - 4) {
            if (RACE_TRACKS[P.p.track].path) { R.run = false; if (GP.on && GP.wait > 0) { SFX.win(); banner('🏁 Next race!', RACE_TRACKS[GP.idx + 1].name, 1500); gpNext(); } }
            else if (R.lap >= raceLaps()) {
              const id = raceKey(RACE_TRACKS[P.p.track].id), t = R.t, old = save.raceBests[id], best = !old || t < old; if (best) { save.raceBests[id] = t; writeSave(); }
              SFX.win(); banner(best ? '🏆 NEW BEST TIME!' : '🏁 Finish!', `${fmtRace(t)}${best ? '' : ' · best ' + fmtRace(old)}. Drive through the line again to race again!`, 5000);
              R.run = false; R.lap = 0;
              if (GP.on) gpFinishRace(t); partyFinished(t);
            } else { R.lap++; SFX.orb(); banner(R.lap === raceLaps() ? 'Final lap!' : `Lap ${R.lap} of ${raceLaps()}`, fmtRace(R.t), 1300); }
          }
          R.cps.clear(); if (sec !== 0) R.cps.add(sec);
        } else R.cps.add(sec);
      } else if (ahead >= RACE_SECS - 2 && R.run && nowT - R.wrongT > 3) { R.wrongT = nowT; toast('Wrong way! Turn around!', 'bad'); }
      R.sec = sec;
    }
  }
  if (GP.on) return gpHud();
  const best = save.raceBests[raceKey(RACE_TRACKS[P.p.track].id)];
  $('raceHud').innerHTML = (R.run ? `🏁 Lap <b>${R.lap}/${raceLaps()}</b> · <b>${fmtRace(R.t)}</b>` : PARTY.race ? '🏁' : `🏁 Drive through the checkered line to start`) + (best ? ` · best ${fmtRace(best)}` : '') + partyHud();
}

/* ---------- jump pads: built into the tracks, launch karts only ---------- */
function padMesh() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 2.2), stdMat('#1d2a44', { metalness: 0.5, roughness: 0.4 })); base.position.y = 0.07; g.add(base);
  const glow = stdMat('#3ee8ff', { emissive: '#3ee8ff', emissiveIntensity: 1.6 });
  for (let i = 0; i < 2; i++) { // two arrows
    const s = new THREE.Shape(); s.moveTo(-0.7, -0.15); s.lineTo(0, 0.45); s.lineTo(0.7, -0.15); s.lineTo(0.7, -0.45); s.lineTo(0, 0.15); s.lineTo(-0.7, -0.45); s.closePath();
    const a = new THREE.Mesh(new THREE.ShapeGeometry(s), glow); a.rotation.x = -Math.PI / 2; a.position.set(0, 0.15, -0.35 + i * 0.7); g.add(a);
  }
  const ring = glowSprite('#3ee8ff', 3.2, 0.35); ring.position.y = 0.4; g.add(ring);
  return g;
}
function padYold(x, z) { x = Math.floor(x); z = Math.floor(z); const k = x + z * W; if (x < 0 || z < 0 || x >= W || z >= D) return -1; return P.trackCol && P.trackCol[k] >= 0 ? P.trackCol[k] + 1 : -1; }
function padsAll() { // [x, z, ownerKey]
  const out = []; if (!P || !P.p.race) return out;
  (P.padsFixed || []).forEach(p => out.push(p));
  return out;
}
function padsBuild() {
  if (!P) return; if (!P.padG) { P.padG = new THREE.Group(); P.scene.add(P.padG); P.padKey = ''; }
  const list = padsAll(), key = list.map(p => p.map(v => v.toFixed(1)).join(',')).join('|');
  if (key === P.padKey) return; P.padKey = key; P.pads = list;
  while (P.padG.children.length) P.padG.remove(P.padG.children[0]);
  for (const p of list) { const m = padMesh(); m.position.set(p[0], p[3], p[1]); m.rotation.y = p[2]; P.padG.add(m); }
}
function padsTick() {
  if (!P || !P.p.race) return; padsBuild(); if (!P.pads) return;
  if (P.padG) P.padG.children.forEach((m, i) => { const r = m.children[3]; if (r) r.material.opacity = 0.25 + 0.15 * Math.sin(nowT * 6 + i); });
  if (!KART.on || nowT - (KART.padT || 0) < 0.6) return;
  for (const p of P.pads) {
    const y = p[3];
    if (Math.hypot(PL.pos.x - p[0], PL.pos.z - p[1]) < 1.6 && PL.pos.y - y < 1.3 && PL.pos.y - y > -0.6) {
      KART.padT = nowT; PL.vel.y = 10.5; PL.onGround = false; KART.v = Math.min(26, Math.max(KART.v, 18) + 5); SFX.jump ? SFX.jump() : SFX.rune(); banner('', '🚀 BOING!', 600); break;
    }
  }
}

/* ---------- every frame ---------- */
function kartTick(dt) {
  if (mode !== 'planet' || !P) { KART.on = false; KART.P = null; return; }
  if (KART.P !== P) { KART.P = P; KART.on = false; KART.v = 0; if (P.p.race) raceStart(); }
  $('raceHud').hidden = !P.p.race; if (P.p.race) { raceTick(dt); padsTick(); partyTick(dt); }
  if (PL.model) { applyKart(PL.model, KART.on ? rideModelIdx() : -1, decalState()); spinKart(PL.model, KART.v, dt); carFx(PL.model, KART.v, dt, KART.on && (keys.ShiftLeft || keys.ShiftRight) && KART.v > 20); }
  toolModel.g.visible = !KART.on;
  for (const [, r] of P.remote) { const kt = r.st.kt | 0; applyKart(r.g, kt >= 100 ? kt : kt - 1, r.st.dc); spinKart(r.g, r.st.mv || 0, dt); carFx(r.g, (r.st.mv || 0) * 3, dt, false); }
}
function kartState() { return !KART.on ? 0 : KART.car ? rideModelIdx() : kartColIdx() + 1; }
const NO_RACE_EDIT = 'This is the Race Planet: no digging, building or bombs here. Just drive!';
addEventListener('keydown', e => {
  if (e.repeat || (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA'))) return;
  if (mode !== 'planet' || !P || uiOpen() || CHAT.open) return;
  if (e.code === 'KeyY') { e.stopImmediatePropagation(); // 2.2.1: Y = garage (Race Planet: hop in/out of the race kart)
    if (P.p.race) { if (KART.on) kartOff('You hopped out of your kart.'); else kartOn(); return; }
    if (KART.on) { const ride = KART.car ? KART.car.id : 'kart', yaw = PL.yaw, x = PL.pos.x, y = PL.pos.y - 0.05, z = PL.pos.z; kartOff(`You parked your ${rideName(ride)}. Press E next to it to drive again, Y for the garage.`); PL.pos.x += Math.cos(yaw) * 1.8; PL.pos.z -= Math.sin(yaw) * 1.8; parkAt(ride, x, y, z, yaw); }
    else openGarage(); return; }
  if (!P.p.race && e.code === 'KeyE' && !KART.on && getInParked()) { e.stopImmediatePropagation(); return; }
  if ((P.p.race || (KART.on && KART.car && KART.car.drift)) && e.code === 'Space') { e.stopImmediatePropagation(); KART.driftKey = true; return; } // on race tracks Space = drift (only jump pads make you fly)
  if (P.p.race && e.code === 'KeyG') { e.stopImmediatePropagation(); partyUse(); return; } // G = use power-up
  if (P.p.race && e.code === 'KeyF') { e.stopImmediatePropagation(); partyTryStart(); return; }
  if (P.p.race && e.code === 'KeyE') { e.stopImmediatePropagation(); partyUse(); return; }
  if (P.p.race && ['KeyB', 'KeyG', 'KeyH'].includes(e.code)) { e.stopImmediatePropagation(); toast(NO_RACE_EDIT); }
  if (KART.on && ['KeyB', 'KeyG', 'KeyH', 'KeyR'].includes(e.code) && !P.p.race) { e.stopImmediatePropagation(); toast('Hop out of your kart first (Y).'); }
}, true);
addEventListener('keyup', e => { if (e.code === 'Space') KART.driftKey = false; }, true);
addEventListener('blur', () => { KART.driftKey = false; });
// no mining, building or fighting while driving, and never on the Race Planet
addEventListener('mousedown', e => {
  if (mode !== 'planet' || !P || uiOpen() || !locked && !lockFailed) return;
  if (KART.on || P.p.race) { e.stopImmediatePropagation(); mouse.L = mouse.R = false; if (P.p.race && e.button === 0) partyUse(); }
}, true);
