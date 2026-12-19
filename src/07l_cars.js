/* ================= 2.2: SUPERCARS =================
   High-tech cars bought in the Star Bits Shop (K) for getting around planets fast. Original designs, no real brands.
   You pick your ride in the shop (go-kart or a supercar you own); Y hops in. Friends see your car.
   Save: cars [ids], ride ('kart' or a car id). Net: kt = 100 + car index while driving a supercar. */
const SUPERCARS = [
  { id: 'comet', name: 'Comet', icon: '☄️', price: 700, desc: 'Very fast! A sleek orange rocket on wheels.', body: '#ff7a1a', trim: '#fff4e6', glow: '#ffb040', max: 30, boost: 40, acc: 16 },
  { id: 'nebula', name: 'Nebula', icon: '🌌', price: 775, desc: 'Fast, grippy, and drifts like a dream (hold Space while turning).', body: '#7a3aff', trim: '#30f0d8', glow: '#30f0d8', max: 28, boost: 37, acc: 18, drift: true },
  { id: 'quasar', name: 'Quasar', icon: '✨', price: 850, desc: 'The fastest! Glowing light trails and a huge nitro boost (Shift).', body: '#16161e', trim: '#ffcf3a', glow: '#ffe27a', max: 34, boost: 48, acc: 20, trail: true },
];
const carOf = id => SUPERCARS.find(c => c.id === id);
// paint jobs for supercars (bought once, work on every supercar you own). 'stock' = each car's own color
const CAR_COLORS = [
  { id: 'stock', name: 'Factory color', hex: '', price: 0 },
  { id: 'red', name: 'Racing red', hex: '#e0202a', price: 40 },
  { id: 'blue', name: 'Ocean blue', hex: '#1a6aff', price: 40 },
  { id: 'lime', name: 'Lime green', hex: '#3fd26a', price: 40 },
  { id: 'pink', name: 'Hot pink', hex: '#ff4aa8', price: 40 },
  { id: 'white', name: 'Snow white', hex: '#f2f4f8', price: 40 },
  { id: 'black', name: 'Midnight black', hex: '#101014', price: 40 },
  { id: 'chrome', name: 'Mirror chrome', hex: '#c8d2de', price: 100 },
  { id: 'gold', name: 'Solid gold', hex: '#ffcf3a', price: 100 },
];
const carColIdx = () => Math.max(0, CAR_COLORS.findIndex(c => c.id === save.carCol));
function carsInit() {
  if (!Array.isArray(save.cars)) save.cars = [];
  save.cars = save.cars.filter(id => carOf(id));
  for (const [k, list, cur] of [['glowsOwned', GLOWS, 'glow'], ['wheelsOwned', WHEELS, 'wheel']]) { if (!Array.isArray(save[k])) save[k] = [list[0].id]; if (!save[k].includes(save[cur])) save[cur] = list[0].id; }
  if (!Array.isArray(save.decals)) save.decals = []; if (!Array.isArray(save.decalOn)) save.decalOn = []; save.decalOn = save.decalOn.filter(id => save.decals.includes(id)); save.raceNum = clamp((save.raceNum | 0), 0, 99) || 7;
  if (!Array.isArray(save.carCols)) save.carCols = ['stock']; if (!save.carCols.includes(save.carCol)) save.carCol = 'stock';
  if (save.ride !== 'kart' && !save.cars.includes(save.ride)) save.ride = 'kart';
}
// the ride Y gives you right now (supercars are for getting around: races stay go-karts)
function curCar() { return (!P || !P.p.race) && save.ride !== 'kart' && save.cars.includes(save.ride) ? carOf(save.ride) : null; }
// model number: karts 0.., supercars 100 + car * 32 + paint
function rideModelIdx() { const c = KART.car; return c ? 100 + SUPERCARS.indexOf(c) * 32 + carColIdx() : kartColIdx(); }
function carFromIdx(idx) { const c = SUPERCARS[Math.floor((idx - 100) / 32)]; if (!c) return null; const p = CAR_COLORS[(idx - 100) % 32]; return { c, hex: p && p.hex ? p.hex : c.body }; }

/* ---------- shop ---------- */
function carShopHtml() {
  const rideRow = (id, icon, name, extra) => {
    const on = save.ride === id;
    return `<div class="rec"><span style="font-size:22px">${icon}</span><div class="info"><div class="nm">${name}${on ? ' <span class="good">your ride</span>' : ''}</div>${extra}</div>${on ? '' : btn(`ride:${id}`, 'Drive this', true)}</div>`;
  };
  let h = `<h4>Supercars</h4><div class="sub">Super fast, super high-tech. Pick your ride, then press <kbd>Y</kbd> on any planet to hop in. Races stay go-karts so they're fair.</div>`;
  if (save.kart || save.cars.length) h += rideRow('kart', '🏎️', 'Go-kart', '<div class="ds">The trusty kart.</div>');
  for (const c of SUPERCARS) {
    if (save.cars.includes(c.id)) h += rideRow(c.id, c.icon, c.name, `<div class="ds">${c.desc}</div>`);
    else h += `<div class="rec"><span style="font-size:22px">${c.icon}</span><div class="info"><div class="nm">${c.name}</div><div class="ds">${c.desc}</div><div class="cost">✦ ${c.price}</div></div>${btn(`buycar:${c.id}`, 'Buy', save.bits >= c.price)}</div>`;
  }
  if (save.cars.length) {
    h += `<h4>Supercar paint</h4><div class="sub">Buy a paint once and use it on every supercar you own.</div>` + CAR_COLORS.map(p => {
      const own = save.carCols.includes(p.id), on = save.carCol === p.id;
      const dot = p.hex ? `<span class="dot" style="width:18px;height:18px;border-radius:50%;background:${p.hex}"></span>` : '<span style="font-size:18px">🏁</span>';
      return `<div class="rec">${dot}<div class="info"><div class="nm">${p.name}${on ? ' <span class="good">on</span>' : ''}</div>${own ? '' : `<div class="cost">✦ ${p.price}</div>`}</div>${own ? (on ? '' : btn(`carcol:${p.id}`, 'Use', true)) : btn(`buycarcol:${p.id}`, 'Buy', save.bits >= p.price)}</div>`;
    }).join('');
  }
  return h;
}
function carShopAction(a, b) {
  if (a === 'buycar') { const c = carOf(b); if (!c || save.cars.includes(c.id) || save.bits < c.price) return false; save.bits -= c.price; save.cars.push(c.id); save.ride = c.id; if (KART.on && !P.p.race) KART.car = c; SFX.win(); toast(`${c.icon} You got the ${c.name}! Press Y on a planet to drive it.`, 'gold'); return true; }
  if (a === 'ride') { if (b !== 'kart' && !save.cars.includes(b)) return false; save.ride = b; if (KART.on) KART.car = curCar(); SFX.place(); return true; }
  const p = CAR_COLORS.find(x => x.id === b);
  if (a === 'buycarcol') { if (!p || save.carCols.includes(p.id) || save.bits < p.price) return false; save.bits -= p.price; save.carCols.push(p.id); save.carCol = p.id; SFX.win(); return true; }
  if (a === 'carcol') { if (!p || !save.carCols.includes(p.id)) return false; save.carCol = p.id; SFX.place(); return true; }
  return false;
}

/* ---------- the supercar model (front is +z) ---------- */
function buildCar(c, hex) {
  const g = new THREE.Group(), body = stdMat(hex || c.body, { metalness: 0.7, roughness: 0.18 }), trim = stdMat(c.trim, { metalness: 0.6, roughness: 0.25 }),
    dark = stdMat('#15161c', { roughness: 0.55 }), chrome = stdMat('#e8eef6', { metalness: 0.95, roughness: 0.15 }),
    glow = stdMat(c.glow, { emissive: c.glow, emissiveIntensity: 1.8 }), glass = new THREE.MeshStandardMaterial({ color: '#7ad0ff', metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.35 });
  const box = (w, h, d, m, x, y, z, rx = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.rotation.x = rx; b.castShadow = true; g.add(b); return b; };
  box(1.5, 0.26, 2.9, body, 0, 0.38, 0);                     // main body
  box(1.36, 0.2, 0.9, body, 0, 0.42, 1.55, 0.22);            // long low nose
  box(1.5, 0.16, 0.5, trim, 0, 0.3, 1.9);                    // front splitter
  for (const sd of [-1, 1]) { box(0.2, 0.34, 2.2, body, sd * 0.72, 0.48, -0.1); box(0.04, 0.06, 2.4, glow, sd * 0.78, 0.36, 0); } // side skirts + light strips
  box(1.1, 0.14, 1.0, body, 0, 0.58, -0.75);                  // rear deck
  const can = new THREE.Mesh(new THREE.SphereGeometry(0.62, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), glass); can.scale.set(1, 0.85, 1.6); can.position.set(0, 0.52, 0.2); g.add(can); // bubble canopy
  box(1.7, 0.06, 0.42, trim, 0, 1.0, -1.3);                   // rear wing
  for (const sd of [-1, 1]) box(0.06, 0.4, 0.2, dark, sd * 0.5, 0.78, -1.3);
  box(1.3, 0.08, 0.06, glow, 0, 0.5, -1.46);                  // tail light bar
  for (const sd of [-1, 1]) box(0.36, 0.06, 0.06, glow, sd * 0.42, 0.46, 2.0); // headlight strips
  const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.3, 14), chrome); jet.rotation.x = Math.PI / 2; jet.position.set(0, 0.42, -1.55); g.add(jet);
  const flame = glowSprite(c.glow, 1.2, 0.0); flame.position.set(0, 0.42, -1.85); g.add(flame); // nitro flame
  const under = glowSprite(c.glow, 3.6, 0.35); under.position.set(0, 0.08, 0); under.scale.set(2.2, 3.6, 1); g.add(under); // underglow
  const wheels = [];
  for (const [x, z] of [[-0.78, 1.05], [0.78, 1.05], [-0.8, -0.95], [0.8, -0.95]]) {
    const w = new THREE.Group(), r = z > 0 ? 0.3 : 0.34; w.position.set(x, r, z); g.add(w);
    const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.28, 20), dark); t.rotation.z = Math.PI / 2; t.castShadow = true; w.add(t);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.62, r * 0.62, 0.3, 6), trim); rim.rotation.z = Math.PI / 2; w.add(rim);
    wheels.push(w);
  }
  g.userData.wheels = wheels; g.userData.flame = flame; g.userData.car = c;
  addRim(g, 0.3);
  return g;
}
// every frame: nitro flame + Quasar light trails
function carFx(g, v, dt, boosting) {
  const k = g && g.userData.kartG; if (!k) return;
  if (k.userData.rainbow) k.userData.under.material.color.setHSL((nowT * 0.25) % 1, 1, 0.55);
  if (!k.userData.car) return;
  const c = k.userData.car; k.userData.flame.material.opacity = boosting ? 0.9 : Math.min(0.35, v / 80);
  if (c.trail && v > 14 && P && Math.random() < 0.6) { const w = _v.set(0, 0.5, -1.5).applyQuaternion(g.quaternion).add(g.position); P.parts.burst(w.x, w.y, w.z, c.glow, 2, 1.2); }
}

/* ================= 2.2.1: THE GARAGE (Y) =================
   Y on a planet opens your garage: spawn your go-kart or a supercar next to you, walk up and press E to get in.
   Y while driving hops out and leaves the car parked there. Race Planet: Y still hops in and out of your race kart. */
const GARAGE = { parked: null }; // { ride, g, x, y, z, yaw, P }
function rideName(id) { const c = carOf(id); return c ? `${c.icon} ${c.name}` : '🏎️ Go-kart'; }
function rideModel(id) {
  const c = carOf(id); if (c) { const p = CAR_COLORS[carColIdx()]; return buildCar(c, p && p.hex ? p.hex : c.body); }
  return buildKart(KART_COLORS[kartColIdx()].hex);
}
function rideModelDecals(id) { const g = rideModel(id); const d = decalState(); addDecals(g, !!carOf(id), d[0], d[1], d[2], d[3]); return g; }
function openGarage() {
  const box = $('garageBox'); if (!box) return;
  const rides = [...(save.kart ? ['kart'] : []), ...save.cars];
  const here = GARAGE.parked && GARAGE.parked.P === P ? GARAGE.parked.ride : null;
  box.querySelector('.list').innerHTML = (rides.length ? rides.map(id => {
    const c = carOf(id), desc = c ? c.desc : 'The trusty kart. Shift boosts, Space jumps.';
    return `<div class="rec"><span style="font-size:26px">${c ? c.icon : '🏎️'}</span><div class="info"><div class="nm">${c ? c.name : 'Go-kart'}${here === id ? ' <span class="good">parked nearby</span>' : ''}</div><div class="ds">${desc}</div></div><button class="btn" type="button" data-spawn="${id}">${here === id ? 'Bring it here' : 'Spawn'}</button></div>`;
  }).join('') : `<div class="sub">Your garage is empty! Buy a go-kart or a supercar in the Star Bits Shop (<kbd>K</kbd>).</div>`)
    + garageCustomHtml()
    + (here ? `<div class="rec"><span style="font-size:26px">🅿️</span><div class="info"><div class="nm">Put it away</div><div class="ds">Send your parked ${rideName(here)} back to the garage.</div></div><button class="btn ghost" type="button" data-putaway="1">Put away</button></div>` : '');
  showSheet('garageBox');
}
function parkRemove() { const pk = GARAGE.parked; if (pk && pk.g.parent) pk.g.parent.remove(pk.g); GARAGE.parked = null; }
function parkAt(ride, x, y, z, yaw) {
  parkRemove(); const g = rideModelDecals(ride); g.position.set(x, y, z); g.rotation.y = yaw; P.scene.add(g);
  GARAGE.parked = { ride, g, x, y, z, yaw, P };
}
function spawnRide(id) {
  hideSheet('garageBox'); requestLock();
  if (!P || mode !== 'planet') return;
  if (KART.on) kartOff();
  // a spot beside you (right side, then left, then in front) with open ground
  const rx = Math.cos(PL.yaw), rz = -Math.sin(PL.yaw), fx = -Math.sin(PL.yaw), fz = -Math.cos(PL.yaw);
  for (const [ox, oz] of [[rx * 3, rz * 3], [-rx * 3, -rz * 3], [fx * 3.5, fz * 3.5], [0, 0]]) {
    const x = PL.pos.x + ox, z = PL.pos.z + oz, y = floorUnder(x, PL.pos.y + 1.5, z);
    if (y === null || Math.abs(y - PL.pos.y) > 2.5 || getB(Math.floor(x), Math.floor(y + 0.5), Math.floor(z))) continue;
    parkAt(id, x, y, z, PL.yaw); SFX.place(); P.parts.burst(x, y + 0.6, z, '#9ae8ff', 24, 5);
    toast(`${rideName(id)} is here! Walk up and press E to get in.`, 'good'); return;
  }
  toast('No room to park here. Try a flatter, open spot.', 'bad');
}
function nearParked() { const pk = GARAGE.parked; return pk && pk.P === P && !KART.on && Math.hypot(PL.pos.x - pk.x, PL.pos.z - pk.z) < 3.2 && Math.abs(PL.pos.y - pk.y) < 2.5 ? pk : null; }
function garagePrompt() { const pk = nearParked(); return pk ? `Press <kbd>E</kbd> to get in your ${escapeHtml(rideName(pk.ride))}` : ''; }
function getInParked() {
  const pk = nearParked(); if (!pk) return false;
  if (pk.ride !== 'kart' && !save.cars.includes(pk.ride)) { parkRemove(); return false; }
  save.ride = pk.ride; PL.pos.set(pk.x, pk.y + 0.05, pk.z); PL.vel.set(0, 0, 0); PL.yaw = pk.yaw; parkRemove(); kartOn(); return true;
}
function garageInit() {
  if (!SHEETS.includes('garageBox')) SHEETS.push('garageBox');
  $('garageBox').addEventListener('click', e => {
    if (garageCustomClick(e)) return;
    const s = e.target.closest('[data-spawn]'); if (s) { spawnRide(s.dataset.spawn); return; }
    if (e.target.closest('[data-putaway]')) { parkRemove(); SFX.place(); toast('Put away in your garage.'); openGarage(); return; }
    if (e.target.closest('.close')) { hideSheet('garageBox'); requestLock(); }
  });
}

/* ---------- decals (2.2.1): bought once, switch each one on or off, shown on hood and sides ---------- */
const DECALS = [
  { id: 'flames', name: 'Flames', icon: '🔥', price: 50 },
  { id: 'stripes', name: 'Racing stripes', icon: '〰️', price: 30 },
  { id: 'bolts', name: 'Lightning bolts', icon: '⚡', price: 40 },
  { id: 'stars', name: 'Stars', icon: '⭐', price: 25 },
  { id: 'checks', name: 'Checkers', icon: '🏁', price: 35 },
  { id: 'swirl', name: 'Galaxy swirl', icon: '🌌', price: 60 },
  { id: 'number', name: 'Race number', icon: '#️⃣', price: 25 },
];
// underglow + wheels (2.2.1). index 0 = none / standard
const GLOWS = [
  { id: 'none', name: 'No underglow', hex: '', price: 0 },
  { id: 'cyan', name: 'Cyan glow', hex: '#30e8ff', price: 30 },
  { id: 'pink', name: 'Pink glow', hex: '#ff4ad8', price: 30 },
  { id: 'lime', name: 'Lime glow', hex: '#7aff3a', price: 30 },
  { id: 'purple', name: 'Purple glow', hex: '#9a5aff', price: 30 },
  { id: 'orange', name: 'Orange glow', hex: '#ff8a2a', price: 30 },
  { id: 'rainbow', name: 'Rainbow glow', hex: 'rainbow', price: 60 },
];
const WHEELS = [
  { id: 'std', name: 'Standard wheels', icon: '⚫', price: 0 },
  { id: 'chrome', name: 'Chrome spinners', icon: '💿', price: 40, rim: '#e8eef6', metal: true },
  { id: 'gold', name: 'Gold rims', icon: '🟡', price: 60, rim: '#ffcf3a', metal: true },
  { id: 'neon', name: 'Neon rims', icon: '🟢', price: 50, rim: '#3affb0', glow: true },
  { id: 'monster', name: 'Monster tires', icon: '🛞', price: 80, big: 1.35 },
];
const idxOf = (list, id) => Math.max(0, list.findIndex(x => x.id === id));
function decalMask() { let m = 0; DECALS.forEach((d, i) => { if (save.decalOn.includes(d.id)) m |= 1 << i; }); return m; }
const DECAL_TEX = new Map();
// one canvas texture per decal combo. Top half = hood, bottom half = sides
function decalTexture(mask, num) {
  const key = mask + ':' + num; if (DECAL_TEX.has(key)) return DECAL_TEX.get(key);
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const x = cv.getContext('2d');
  const on = id => mask & (1 << DECALS.findIndex(d => d.id === id));
  const star = (cx, cy, r, col) => { x.fillStyle = col; x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } x.fill(); };
  const bolt = (cx, cy, s, col) => { x.fillStyle = col; x.beginPath(); [[0, -1], [0.45, -1], [0.1, -0.1], [0.5, -0.1], [-0.3, 1], [-0.05, 0.15], [-0.45, 0.15]].forEach(([a, b]) => x.lineTo(cx + a * s, cy + b * s)); x.fill(); };
  const flame = (y0, h, dir) => { const g = x.createLinearGradient(0, y0, 0, y0 + h * dir); g.addColorStop(0, '#ffe23a'); g.addColorStop(0.5, '#ff7a1a'); g.addColorStop(1, '#e0202a'); x.fillStyle = g; x.beginPath(); x.moveTo(0, y0); for (let i = 0; i <= 8; i++) x.lineTo(i * 32, y0 + dir * h * (i % 2 ? 1 : 0.45) * (1 - i / 12)); x.lineTo(256, y0); x.fill(); };
  for (const half of [0, 128]) {
    x.save(); x.beginPath(); x.rect(0, half, 256, 128); x.clip();
    if (on('swirl')) { const g = x.createRadialGradient(128, half + 64, 4, 128, half + 64, 120); g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.25, 'rgba(160,90,255,0.75)'); g.addColorStop(0.6, 'rgba(40,60,200,0.55)'); g.addColorStop(1, 'rgba(10,10,40,0)'); x.fillStyle = g; x.fillRect(0, half, 256, 128); for (let i = 0; i < 18; i++) { x.fillStyle = '#fff'; x.fillRect((i * 97) % 256, half + (i * 53) % 128, 2, 2); } }
    if (on('checks')) for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { x.fillStyle = (i + j) % 2 ? '#111' : '#fff'; x.fillRect(i * 16, half + (half ? 96 : 0) + j * 16, 16, 16); }
    if (on('stripes')) { x.fillStyle = '#ffffff'; if (!half) { x.fillRect(98, 0, 22, 128); x.fillRect(136, 0, 22, 128); } else { x.fillRect(0, half + 50, 256, 10); x.fillRect(0, half + 66, 256, 10); } }
    if (on('flames')) flame(half ? half + 128 : half, half ? 70 : 80, half ? -1 : 1);
    if (on('bolts')) { bolt(60, half + 64, 46, '#fff36a'); bolt(196, half + 64, 46, '#fff36a'); }
    if (on('stars')) { star(40, half + 30, 16, '#fff6a0'); star(214, half + 36, 13, '#fff6a0'); star(128, half + 100, 11, '#fff6a0'); star(84, half + 84, 8, '#ffffff'); star(170, half + 18, 8, '#ffffff'); }
    if (on('number') && half) { x.fillStyle = '#fff'; x.beginPath(); x.arc(128, half + 64, 40, 0, Math.PI * 2); x.fill(); x.fillStyle = '#111'; x.font = 'bold 50px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(num), 128, half + 66); }
    x.restore();
  }
  const t = new THREE.CanvasTexture(cv); t.anisotropy = 4; DECAL_TEX.set(key, t); return t;
}
// stick the decals onto a kart or car model (hood on top, one panel on each side)
function addDecals(g, isCar, mask, num, glow, wheel) {
  const GL = GLOWS[glow | 0], WH = WHEELS[wheel | 0];
  if (GL && GL.hex) { // underglow: a soft light pool under the car (replaces the supercar's own glow)
    g.children.filter(o => o.isSprite && o.position.y < 0.2).forEach(o => g.remove(o));
    const m = new THREE.Mesh(new THREE.PlaneGeometry(isCar ? 2.6 : 1.8, isCar ? 4 : 2.4), new THREE.MeshBasicMaterial({ map: GLOW, color: GL.hex === 'rainbow' ? '#ff4ad8' : GL.hex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.9 }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.04; g.add(m); g.userData.under = m; g.userData.rainbow = GL.hex === 'rainbow';
  }
  if (WH && WH.id !== 'std') for (const w of g.userData.wheels || []) {
    if (WH.big) { w.scale.setScalar(WH.big); w.position.y *= WH.big; }
    if (WH.rim) w.children.slice(1).forEach(r => { r.material = stdMat(WH.rim, WH.glow ? { emissive: WH.rim, emissiveIntensity: 1.6 } : { metalness: 0.95, roughness: 0.12 }); });
  }
  if (mask) {
  const tex = decalTexture(mask, num), mk = (v0, v1) => { const geo = new THREE.PlaneGeometry(1, 1), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, v0 + uv.getY(i) * (v1 - v0)); return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.3, metalness: 0.2, polygonOffset: true, polygonOffsetFactor: -2 })); };
  const hood = mk(0.5, 1); hood.rotation.x = -Math.PI / 2; hood.rotation.z = Math.PI / 2;
  if (isCar) { hood.scale.set(1.3, 1.2, 1); hood.position.set(0, 0.522, 0.95); hood.rotation.x = -Math.PI / 2 + 0.05; } else { hood.scale.set(0.85, 0.48, 1); hood.position.set(0, 0.6, 0.63); hood.rotation.x = -Math.PI / 2 - 0.25; }
  g.add(hood);
  for (const sd of [-1, 1]) {
    const p = mk(0, 0.5); p.rotation.y = sd * Math.PI / 2;
    if (isCar) { p.scale.set(2.1, 0.32, 1); p.position.set(sd * 0.825, 0.5, -0.1); } else { p.scale.set(1.05, 0.25, 1); p.position.set(sd * 0.565, 0.46, -0.05); }
    g.add(p);
  }
  }
  if (WH && WH.big) g.children.forEach(o => { if (!(g.userData.wheels || []).includes(o) && o !== g.userData.under) o.position.y += 0.12; }); // body sits up on big tires
}

function decalState() { return [decalMask(), save.raceNum, idxOf(GLOWS, save.glow), idxOf(WHEELS, save.wheel)]; }
function garageCustomHtml() {
  if (!save.kart && !save.cars.length) return '';
  let h = `<h4>Decals</h4><div class="sub">Buy a decal once, then switch it on or off. Wear as many as you like! They go on the hood and sides, and friends see them.</div>`;
  h += DECALS.map(d => {
    const own = save.decals.includes(d.id), on = save.decalOn.includes(d.id);
    const extra = d.id === 'number' && own ? `<div class="ds">Your number: <b>${save.raceNum}</b> <button class="btn ghost small" type="button" data-num="-1">−</button> <button class="btn ghost small" type="button" data-num="1">+</button></div>` : '';
    return `<div class="rec"><span style="font-size:22px">${d.icon}</span><div class="info"><div class="nm">${d.name}${on ? ' <span class="good">on</span>' : ''}</div>${own ? extra : `<div class="cost">✦ ${d.price}</div>`}</div>${own ? `<button class="btn${on ? ' ghost' : ''}" type="button" data-decal="${d.id}">${on ? 'Take off' : 'Put on'}</button>` : `<button class="btn" type="button" data-buydecal="${d.id}" ${save.bits >= d.price ? '' : 'disabled'}>Buy</button>`}</div>`;
  }).join('');
  const pick = (title, sub, list, owned, cur, dot) => `<h4>${title}</h4><div class="sub">${sub}</div>` + list.slice(1).concat(list[0]).map(o => {
    const own = save[owned].includes(o.id), on = save[cur] === o.id;
    return `<div class="rec">${dot(o)}<div class="info"><div class="nm">${o.name}${on ? ' <span class="good">on</span>' : ''}</div>${own ? '' : `<div class="cost">✦ ${o.price}</div>`}</div>${own ? (on ? '' : `<button class="btn" type="button" data-use="${cur}:${o.id}">Use</button>`) : `<button class="btn" type="button" data-buyopt="${cur}:${o.id}" ${save.bits >= o.price ? '' : 'disabled'}>Buy</button>`}</div>`;
  }).join('');
  h += pick('Underglow', 'A glowing light under your ride. Works on karts and supercars.', GLOWS, 'glowsOwned', 'glow', o => o.hex ? `<span class="dot" style="width:18px;height:18px;border-radius:50%;background:${o.hex === 'rainbow' ? 'linear-gradient(90deg,#f44,#fd4,#4f8,#4af,#c4f)' : o.hex};box-shadow:0 0 8px ${o.hex === 'rainbow' ? '#fff' : o.hex}"></span>` : '<span style="font-size:18px">⚪</span>');
  h += pick('Wheels', 'Fancy wheels for every ride you own.', WHEELS, 'wheelsOwned', 'wheel', o => `<span style="font-size:20px">${o.icon}</span>`);
  if (save.cars.length) h += `<h4>Supercar paint</h4>` + CAR_COLORS.map(p => {
    const own = save.carCols.includes(p.id), on = save.carCol === p.id;
    const dot = p.hex ? `<span class="dot" style="width:18px;height:18px;border-radius:50%;background:${p.hex}"></span>` : '<span style="font-size:18px">🏁</span>';
    return `<div class="rec">${dot}<div class="info"><div class="nm">${p.name}${on ? ' <span class="good">on</span>' : ''}</div>${own ? '' : `<div class="cost">✦ ${p.price}</div>`}</div>${own ? (on ? '' : `<button class="btn" type="button" data-paint="${p.id}">Use</button>`) : `<button class="btn" type="button" data-buypaint="${p.id}" ${save.bits >= p.price ? '' : 'disabled'}>Buy</button>`}</div>`;
  }).join('');
  return h + `<div class="sub" style="margin-top:6px">✦ You have <b>${save.bits}</b> Star Bits.</div>`;
}
function garageCustomClick(e) {
  const t = e.target.closest('[data-buydecal],[data-decal],[data-num],[data-paint],[data-buypaint],[data-use],[data-buyopt]'); if (!t) return false;
  const ds = t.dataset;
  if (ds.buydecal) { const d = DECALS.find(x => x.id === ds.buydecal); if (!d || save.decals.includes(d.id) || save.bits < d.price) return true; save.bits -= d.price; save.decals.push(d.id); save.decalOn.push(d.id); SFX.win(); toast(`${d.icon} ${d.name} decal on!`, 'gold'); }
  else if (ds.decal) { const i = save.decalOn.indexOf(ds.decal); if (i >= 0) save.decalOn.splice(i, 1); else if (save.decals.includes(ds.decal)) save.decalOn.push(ds.decal); SFX.place(); }
  else if (ds.num) save.raceNum = (save.raceNum + (+ds.num) + 100) % 100;
  else if (ds.buypaint) { if (!carShopAction('buycarcol', ds.buypaint)) return true; }
  else if (ds.paint) carShopAction('carcol', ds.paint);
  else if (ds.buyopt || ds.use) {
    const [cur, id] = (ds.buyopt || ds.use).split(':'), list = cur === 'glow' ? GLOWS : WHEELS, owned = cur === 'glow' ? 'glowsOwned' : 'wheelsOwned', o = list.find(x => x.id === id); if (!o) return true;
    if (ds.buyopt) { if (save[owned].includes(id) || save.bits < o.price) return true; save.bits -= o.price; save[owned].push(id); SFX.win(); toast(`${o.name} on!`, 'gold'); }
    else if (!save[owned].includes(id)) return true; else SFX.place();
    save[cur] = id;
  }
  if (GARAGE.parked && GARAGE.parked.P === P) { const pk = GARAGE.parked; parkAt(pk.ride, pk.x, pk.y, pk.z, pk.yaw); } // repaint the parked car too
  queueSave(); if (typeof renderShopBits === 'function') renderShopBits(); NET.sendT = 0; openGarage(); return true;
}
