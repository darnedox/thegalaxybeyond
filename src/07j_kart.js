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
const RACE_LAPS = 3;
const KART = { on: false, v: 0, P: null };

function kartInit() {
  save.kart = !!save.kart; if (!Array.isArray(save.kartCols)) save.kartCols = ['red'];
  if (!KART_COLORS.some(c => c.id === save.kartCol) || !save.kartCols.includes(save.kartCol)) save.kartCol = 'red';
  if (!save.raceBests || typeof save.raceBests !== 'object') save.raceBests = {};
  if (save.raceVer !== 2) { save.raceBests = {}; save.raceVer = 2; } // 2.1.6 made every track longer, so old times don't count
  const hud = document.createElement('div'); hud.id = 'raceHud'; hud.hidden = true; $('planetHud').appendChild(hud);
  $('bRace').addEventListener('click', goRacePlanet);
  if (!SHEETS.includes('raceBox')) SHEETS.push('raceBox');
  $('raceBox').addEventListener('click', e => { const b = e.target.closest('[data-trk]'); if (b) raceGo(+b.dataset.trk); if (e.target.closest('.close')) { hideSheet('raceBox'); requestLock(); } });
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
  else if (f > 0) KART.v = KART.v < max ? Math.min(max, KART.v + (boost ? 16 : 10) * dt) : damp(KART.v, max, 3, dt);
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

/* ---------- the Race Planet (2.1.5: several tracks) ----------
   Each track is a closed loop of control points [x, z, height, tunnel?] smoothed into a road.
   Heights lift the road onto hills and bridges; "tunnel" segments dig through a mountain.
   cuts = dirt shortcuts, ramps/pads = control point numbers where a jump ramp or jump pad sits. */
const RACE_TRACKS = [
  { id: 'canyon', name: 'Canyon Twister', icon: '🏜️', desc: 'A long twisty canyon: zig-zag rows, a tunnel through the mesa and three gaps to jump.',
    theme: { top: '#e3a25a', soil: '#b5643a', rock: '#c0704a', road: '#5e5550', skyTop: '#3f8fe8', skyBot: '#ffd9a8' },
    pts: [[24,114,0],[44,108,0],[64,114,0],[84,108,0],[104,113,0],[117,100,0],[112,82,0],[118,64,0],[112,46,0],[117,26,0],[104,10,0],[82,14,0,1],[60,10,0,1],[38,14,0],[18,12,0],[10,26,0],[22,34,0],[42,30,0],[62,36,0],[82,30,0],[98,36,0],[100,48,0],[86,52,0],[66,48,0],[46,54,0],[30,50,0],[22,60,0],[32,68,0],[52,66,0],[72,72,0],[94,68,0],[98,80,0],[90,88,0],[70,86,0],[50,92,0],[28,86,0],[14,94,0],[14,106,0]],
    cuts: [[[22,60,0],[16,70,0],[14,80,0],[14,94,0]]], ramps: [8, 33], gaps: [1, 18, 29] },
  { id: 'neon', name: 'Neon Night', icon: '🌃', desc: 'Glowing curbs, S-bends everywhere, a tunnel, two sneaky shortcuts and three gaps to jump.',
    theme: { top: '#5a4aa8', soil: '#3a3070', rock: '#4a4580', road: '#26263a', skyTop: '#1a1450', skyBot: '#6a4ab0', stars: true }, glow: true,
    pts: [[24,112,0],[44,104,0],[62,112,0],[80,104,0],[100,110,0],[114,98,0],[106,82,0],[116,64,0,1],[106,46,0],[114,28,0],[100,14,0],[80,22,0],[60,14,0],[40,22,0],[18,16,0],[12,32,0],[28,40,0],[50,36,0],[74,38,0],[88,48,0],[76,56,0],[54,50,0],[32,54,0],[26,70,0],[46,70,0],[70,68,0],[86,76,0],[74,90,0],[52,88,0],[30,92,0],[16,82,0],[12,98,0]],
    cuts: [[[80,104,0],[90,92,0],[106,82,0]],[[40,22,0],[28,26,0],[12,32,0]]], ramps: [10, 28], gaps: [2, 12, 24] },
  { id: 'frost', name: 'Frosty Peaks', icon: '🏔️', desc: 'Climb the mountain on switchbacks, blast through the peak tunnel, then race all the way down.',
    theme: { top: '#eef6ff', soil: '#b8c8dc', rock: '#8a98ac', road: '#4a5266', skyTop: '#5aa0f0', skyBot: '#e8f4ff' },
    pts: [[28,116,0],[52,110,0],[76,116,0],[100,112,0],[116,98,1],[110,82,3],[92,84,4],[72,88,5],[50,86,6],[32,80,7],[34,68,8],[54,68,9],[76,70,10],[96,66,11],[104,54,12],[90,46,13],[68,50,13],[46,48,14],[30,40,14],[38,28,14],[60,30,14,1],[82,28,14,1],[104,30,13],[116,18,12],[100,8,10],[76,10,8],[52,8,6],[28,10,4],[12,24,2],[14,46,1],[12,70,0],[16,92,0],[14,108,0]],
    cuts: [[[110,82,3],[106,72,7],[104,54,12]]], ramps: [9, 31], gaps: [2, 26, 29] },
  { id: 'classic', name: 'Sunny Speedway', icon: '☀️', desc: 'Fast and sunny: a figure-8 with a big bridge where the track crosses itself.',
    theme: { road: '#5a5e68' }, pts: [[30,114,0],[60,112,0],[90,114,0],[110,104,0],[114,86,0],[100,76,3],[82,68,7],[64,60,7],[46,52,4],[28,46,0],[14,34,0],[18,18,0],[38,12,0],[60,16,0],[80,12,0],[102,14,0],[116,28,0],[108,42,0],[88,46,0],[72,56,0],[56,72,0],[38,82,0],[24,76,0],[16,90,0],[14,104,0]],
    cuts: [], ramps: [11, 22], gaps: [1, 13] },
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
    for (let j = 0; j < m; j++) { const t = j / m; out.push({ x: cr(p0, p1, p2, p3, t, 0), z: cr(p0, p1, p2, p3, t, 1), y: cr(p0, p1, p2, p3, t, 2), tun: !!p1[3], pt: i, t }); }
  }
  if (!closed) { const l = pts[n - 1]; out.push({ x: l[0], z: l[1], y: l[2], tun: false, pt: n - 1, t: 0 }); }
  let c = 0; out.forEach((s, i) => { if (i) c += Math.hypot(s.x - out[i - 1].x, s.z - out[i - 1].z); s.c = c; });
  return out;
}
function buildTrack(i) {
  const T = RACE_TRACKS[i]; if (T.S) return T;
  T.S = trackSamples(T.pts, true); const last = T.S[T.S.length - 1], first = T.S[0];
  T.len = last.c + Math.hypot(first.x - last.x, first.z - last.z);
  T.S.forEach((s, k) => { const nx = T.S[(k + 1) % T.S.length]; const dx = nx.x - s.x, dz = nx.z - s.z, l = Math.hypot(dx, dz) || 1; s.dx = dx / l; s.dz = dz / l; });
  T.C = T.cuts.map(c => trackSamples(c, false));
  // gaps: a row of jump pads, then a 10 block pit you have to fly over
  T.G = T.gaps.map(g => { const k = T.S.findIndex(q => q.pt === g && q.t >= 0.4); const s = T.S[Math.max(0, k)]; return { k, c: s.c, c1: s.c + 3, c2: s.c + 13 }; });
  return T;
}
function curTrack() { return P && P.p.race ? buildTrack(P.p.track) : null; }

function goRacePlanet() {
  if (mode !== 'space' && mode !== 'planet') return;
  hideSheet('pauseBox'); openRacePicker();
}
function openRacePicker() {
  const box = $('raceBox'); if (!box) return;
  box.querySelector('.list').innerHTML = RACE_TRACKS.map((t, i) => {
    const best = save.raceBests[t.id], here = P && P.p.race && P.p.track === i;
    return `<div class="rec"><span style="font-size:26px">${t.icon}</span><div class="info"><div class="nm">${t.name}${here ? ' <span class="good">you are here</span>' : ''}</div><div class="ds">${t.desc}</div><div class="cost">${best ? '🏆 Best ' + fmtRace(best) : 'No best time yet'}</div></div><button class="btn" type="button" data-trk="${i}">${here ? 'Restart' : 'Race!'}</button></div>`;
  }).join('');
  showSheet('raceBox');
}
function raceGo(i) {
  hideSheet('raceBox'); RACE_TRACK_PICK = i;
  if (P && P.p.race && P.p.track === i) { raceStart(); requestLock(); return; }
  fadeTo(() => { enterPlanet(RACE_PLANETS[i], new V3(0, 1, 0)); setHelp(); requestLock(); });
}
// genWorld calls this instead of making a normal planet
function genRaceWorld() {
  const T = buildTrack(P.p.track), world = new Uint8Array(W * H * D), hm = new Int16Array(W * D); P.hm = hm;
  const N = W * D, mDist = new Float32Array(N).fill(99), mC = new Float32Array(N), dist = new Float32Array(N).fill(99), dY = new Float32Array(N), tDist = new Float32Array(N).fill(99), tY = new Float32Array(N);
  const lo = new Float32Array(N).fill(1e9), hi = new Float32Array(N).fill(-1e9), cut = new Uint8Array(N).fill(1), tunCol = new Uint8Array(N), ramp = new Uint8Array(N);
  const rampAt = new Set(T.ramps), w = TRACK_W, R = w + 12;
  const stamp = (s, isCut) => {
    const x0 = Math.max(0, Math.floor(s.x - R)), x1 = Math.min(W - 1, Math.ceil(s.x + R)), z0 = Math.max(0, Math.floor(s.z - R)), z1 = Math.min(D - 1, Math.ceil(s.z + R)), ww = isCut ? w - 0.9 : w;
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const k = x + z * W, d = Math.hypot(x + 0.5 - s.x, z + 0.5 - s.z);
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
  T.S.forEach(s => stamp(s, false)); T.C.forEach(c => c.forEach(s => stamp(s, true)));
  const rnd = mulberry32(P.p.seed), ph = [rnd() * 6, rnd() * 6, rnd() * 6];
  P.trackCol = new Int16Array(N).fill(-1);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const k = x + z * W, d = dist[k];
    const hills = Math.max(0, d - w - 6) * 0.1 * (1.3 + Math.sin(x * 0.11 + ph[0]) + Math.cos(z * 0.09 + ph[1]) * 0.8);
    let g = RACE_G + Math.min(9, hills);
    g = Math.max(g, RACE_G + dY[k] - Math.max(0, d - w) * 0.85);                       // banks under raised road
    if (tDist[k] < w + 9) g = Math.max(g, RACE_G + tY[k] + 9 - Math.max(0, tDist[k] - w - 2) * 0.9); // mountain over a tunnel
    g = Math.min(H - 3, Math.round(g));
    const on = lo[k] < 1e8;
    if (!on) {
      for (let y = 0; y <= g; y++) world[idx(x, y, z)] = y === 0 ? B.CORE : y < g - 3 ? B.ROCK : y < g ? B.SOIL : B.TOP;
      if (tDist[k] <= w + 1.2 && (x + z) % 5 === 0) { const ly = RACE_G + Math.round(tY[k]) + 3; if (ly < g) world[idx(x, ly, z)] = B.GLOW; } // tunnel lights
      hm[k] = g; continue;
    }
    const L = RACE_G + lo[k], Hh = RACE_G + hi[k], bridge = Hh - L >= 5, tun = !!tunCol[k] && g > L + 5;
    if (!bridge && !cut[k] && T.G.some(G => mC[k] >= G.c1 && mC[k] <= G.c2)) { // the pit
      world[idx(x, 0, z)] = B.CORE; world[idx(x, 1, z)] = (x * 3 + z) % 4 ? B.ROCK : B.GLOW; hm[k] = 1; continue;
    }
    const top = bridge ? Hh : tun ? g : L;
    for (let y = 0; y <= top; y++) world[idx(x, y, z)] = y === 0 ? B.CORE : B.ROCK;
    const start = !cut[k] && mC[k] < 1.2, curb = !cut[k] && mDist[k] > w - 0.85;
    const road = cut[k] ? B.SOIL : start ? ((x + z) % 2 ? B.GLOW : B.PLANKS) : curb ? ((Math.floor(x / 2) + Math.floor(z / 2)) % 2 ? (T.glow ? B.GLOW : B.PLANKS) : B.BRICKS) : B.BRICKS;
    world[idx(x, L, z)] = road;
    if (bridge || tun) for (let y = L + 1; y <= L + 5; y++) world[idx(x, y, z)] = B.AIR; // room to drive under / through
    if (bridge) world[idx(x, Hh, z)] = B.BRICKS;
    if (ramp[k] && !bridge && !tun) for (let y = L + 1; y <= L + ramp[k]; y++) world[idx(x, y, z)] = B.PLANKS;
    P.trackCol[k] = L; hm[k] = top;
  }
  const s0 = T.S[(T.S.length - 14) % T.S.length];
  P.world = world; P.spawn = { x: s0.x, y: RACE_G + Math.round(s0.y) + 1, z: s0.z }; P.vc = { x: -999, y: 0, z: -999 }; P.liq = null;
  P.padsFixed = []; T.G.forEach(G => { const s = T.S[G.k]; for (const o of [-2.3, 0, 2.3]) P.padsFixed.push([s.x - s.dz * o, s.z + s.dx * o, Math.atan2(s.dx, s.dz)]); });
}
function raceStart() { // put you in a kart just behind the start line, facing the right way
  const T = curTrack(), s = T.S[T.S.length - 12];
  PL.pos.set(s.x, RACE_G + Math.round(s.y) + 1.05, s.z); PL.vel.set(0, 0, 0); PL.yaw = Math.atan2(-s.dx, -s.dz); PL.pitch = -0.15;
  P.race = { lap: 0, t: 0, run: false, sec: 7, cps: new Set(), wrongT: 0, i: T.S.length - 12 };
  KART.on = true; KART.v = 0; PL.third = true; padsBuild();
  const best = save.raceBests[RACE_TRACKS[P.p.track].id];
  banner(`🏁 ${RACE_TRACKS[P.p.track].name}`, `Drive through the checkered line to start the clock. ${RACE_LAPS} laps! Hit the jump pads to fly over the gaps. ${best ? 'Your best: ' + fmtRace(best) : ''}`, 4200);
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
    const n = T.S.length, j = (R.i - 30 + n) % n, s = T.S[j];
    PL.pos.set(s.x, RACE_G + Math.round(s.y) + 1.05, s.z); PL.vel.set(0, 0, 0); PL.yaw = Math.atan2(-s.dx, -s.dz); KART.v = 0; R.i = j; R.sec = Math.floor(s.c / T.len * RACE_SECS);
    SFX.hit(); toast('Whoops! Hit the jump pads to fly over the gap!', 'bad'); return;
  }
  if (i >= 0) {
    R.i = i; const sec = Math.floor(T.S[i].c / T.len * RACE_SECS);
    if (sec !== R.sec) {
      const ahead = (sec - R.sec + RACE_SECS) % RACE_SECS;
      if (ahead >= 1 && ahead <= 3) { // forward (shortcuts can skip a sector or two)
        if (sec === 0 || (R.sec > sec)) { // crossed the start line
          if (!R.run) { R.run = true; R.t = 0; R.lap = 1; R.cps.clear(); SFX.rune(); banner('GO!', `Lap 1 of ${RACE_LAPS}`, 1200); raceMusicStart(); }
          else if (R.cps.size >= RACE_SECS - 4) {
            if (R.lap >= RACE_LAPS) {
              const id = RACE_TRACKS[P.p.track].id, t = R.t, old = save.raceBests[id], best = !old || t < old; if (best) { save.raceBests[id] = t; writeSave(); }
              SFX.win(); banner(best ? '🏆 NEW BEST TIME!' : '🏁 Finish!', `${fmtRace(t)}${best ? '' : ' · best ' + fmtRace(old)}. Drive through the line again to race again!`, 5000);
              R.run = false; R.lap = 0;
            } else { R.lap++; SFX.orb(); banner(R.lap === RACE_LAPS ? 'Final lap!' : `Lap ${R.lap} of ${RACE_LAPS}`, fmtRace(R.t), 1300); }
          }
          R.cps.clear(); if (sec !== 0) R.cps.add(sec);
        } else R.cps.add(sec);
      } else if (ahead >= RACE_SECS - 2 && R.run && nowT - R.wrongT > 3) { R.wrongT = nowT; toast('Wrong way! Turn around!', 'bad'); }
      R.sec = sec;
    }
  }
  const best = save.raceBests[RACE_TRACKS[P.p.track].id];
  $('raceHud').innerHTML = (R.run ? `🏁 Lap <b>${R.lap}/${RACE_LAPS}</b> · <b>${fmtRace(R.t)}</b>` : `🏁 Drive through the checkered line to start`) + (best ? ` · best ${fmtRace(best)}` : '');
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
function padY(x, z) { x = Math.floor(x); z = Math.floor(z); const k = x + z * W; if (x < 0 || z < 0 || x >= W || z >= D) return -1; return P.trackCol && P.trackCol[k] >= 0 ? P.trackCol[k] + 1 : -1; }
function padsAll() { // [x, z, ownerKey]
  const out = []; if (!P || !P.p.race) return out;
  (P.padsFixed || []).forEach(p => out.push(p));
  return out;
}
function padsBuild() {
  if (!P) return; if (!P.padG) { P.padG = new THREE.Group(); P.scene.add(P.padG); P.padKey = ''; }
  const list = padsAll().filter(p => padY(p[0], p[1]) >= 0), key = list.map(p => p.map(v => v.toFixed(1)).join(',')).join('|');
  if (key === P.padKey) return; P.padKey = key; P.pads = list;
  while (P.padG.children.length) P.padG.remove(P.padG.children[0]);
  for (const p of list) { const m = padMesh(); m.position.set(p[0], padY(p[0], p[1]), p[1]); m.rotation.y = p[2]; P.padG.add(m); }
}
function padsTick() {
  if (!P || !P.p.race) return; padsBuild(); if (!P.pads) return;
  if (P.padG) P.padG.children.forEach((m, i) => { const r = m.children[3]; if (r) r.material.opacity = 0.25 + 0.15 * Math.sin(nowT * 6 + i); });
  if (!KART.on || nowT - (KART.padT || 0) < 0.6) return;
  for (const p of P.pads) {
    const y = padY(p[0], p[1]);
    if (Math.hypot(PL.pos.x - p[0], PL.pos.z - p[1]) < 1.6 && PL.pos.y - y < 1.3 && PL.pos.y - y > -0.6) {
      KART.padT = nowT; PL.vel.y = 10.5; PL.onGround = false; KART.v = Math.min(26, Math.max(KART.v, 18) + 5); SFX.jump ? SFX.jump() : SFX.rune(); banner('', '🚀 BOING!', 600); break;
    }
  }
}

/* ---------- every frame ---------- */
function kartTick(dt) {
  if (mode !== 'planet' || !P) { KART.on = false; KART.P = null; return; }
  if (KART.P !== P) { KART.P = P; KART.on = false; KART.v = 0; if (P.p.race) raceStart(); }
  $('raceHud').hidden = !P.p.race; if (P.p.race) { raceTick(dt); padsTick(); }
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
  if (P.p.race && e.code === 'Space') { e.stopImmediatePropagation(); return; } // on race tracks only jump pads make you fly
  if (P.p.race && ['KeyB', 'KeyG', 'KeyH'].includes(e.code)) { e.stopImmediatePropagation(); toast(NO_RACE_EDIT); }
  if (KART.on && ['KeyB', 'KeyG', 'KeyH', 'KeyR'].includes(e.code) && !P.p.race) { e.stopImmediatePropagation(); toast('Hop out of your kart first (Y).'); }
}, true);
// no mining, building or fighting while driving, and never on the Race Planet
addEventListener('mousedown', e => {
  if (mode !== 'planet' || !P || uiOpen() || !locked && !lockFailed) return;
  if (KART.on || P.p.race) { e.stopImmediatePropagation(); mouse.L = mouse.R = false; }
}, true);
