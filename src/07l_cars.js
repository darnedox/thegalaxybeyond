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
  const k = g && g.userData.kartG; if (!k || !k.userData.car) return;
  const c = k.userData.car; k.userData.flame.material.opacity = boosting ? 0.9 : Math.min(0.35, v / 80);
  if (c.trail && v > 14 && P && Math.random() < 0.6) { const w = _v.set(0, 0.5, -1.5).applyQuaternion(g.quaternion).add(g.position); P.parts.burst(w.x, w.y, w.z, c.glow, 2, 1.2); }
}
