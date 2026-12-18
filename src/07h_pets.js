/* ================= 2.1: SHOP PETS (Dog, Cat, Bunny, Snake) + HOLIDAY OUTFITS =================
   - Buy pets in the Star Bits Shop. They follow you on every planet (they don't fight; your wolves do that).
   - In space, the snake wraps itself around your rocket; the other pets ride in a bubble dome on top.
   - Holiday outfits (Halloween, Christmas, Easter) can only be bought during that holiday's month.
     Once you own one you keep it forever and can wear it any time.
   - Friends in a lobby see your pets and their outfits. */
const PET_KINDS = [
  { k: 'dog', name: 'Dog', icon: '🐶', price: 125 },
  { k: 'cat', name: 'Cat', icon: '🐱', price: 125 },
  { k: 'bunny', name: 'Bunny', icon: '🐰', price: 150 },
  { k: 'snake', name: 'Snake', icon: '🐍', price: 200 },
];
const OUTFITS = [
  { k: 'halloween', name: 'Halloween', icon: '🎃', month: () => 9, monthName: () => 'October' },
  { k: 'christmas', name: 'Christmas', icon: '🎄', month: () => 11, monthName: () => 'December' },
  { k: 'easter', name: 'Easter', icon: '🥚', month: y => easterMonth(y), monthName: () => { const n = new Date(), y = n.getFullYear(), m = easterMonth(y) < n.getMonth() ? easterMonth(y + 1) : easterMonth(y); return m === 2 ? 'March' : 'April'; } },
];
const OUTFIT_PRICE = 60;
// month (0-11) that Easter Sunday falls in (the usual calendar formula)
function easterMonth(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  return Math.floor((h + l - 7 * m + 114) / 31) - 1;
}
function outfitOnSale(o) { const now = new Date(); return now.getMonth() === o.month(now.getFullYear()); }
function petRec(k) { return save.pets[k]; }
function petsOut() { return PET_KINDS.filter(p => petRec(p.k) && petRec(p.k).on).map(p => ({ k: p.k, o: petRec(p.k).o || '' })); }
function petsSig(list) { return list.map(p => p.k + ':' + p.o).join(','); }
// what friends see: [[pet number, outfit number (0 = normal)], ...]
function petState() { return petsOut().map(p => [PET_KINDS.findIndex(x => x.k === p.k), OUTFITS.findIndex(o => o.k === p.o) + 1]); }
function petsFromState(pt) { return (pt || []).map(([a, b]) => ({ k: PET_KINDS[a] ? PET_KINDS[a].k : 'dog', o: OUTFITS[b - 1] ? OUTFITS[b - 1].k : '' })); }

/* ---------- shop tab ---------- */
function petShopHtml() {
  return `<div class="sub">Pets follow you on every planet and ride along in your rocket. Holiday outfits are only for sale during their holiday month, so grab them while you can!</div>` +
    PET_KINDS.map(pk => {
      const r = petRec(pk.k);
      if (!r) return `<div class="rec"><span style="font-size:26px">${pk.icon}</span><div class="info"><div class="nm">${pk.name}</div><div class="ds">${pk.k === 'snake' ? 'Wraps around your rocket in space!' : 'Rides in a bubble dome on your rocket.'}</div><div class="cost">✦ ${pk.price}</div></div>${btn(`pet:${pk.k}`, 'Adopt', save.bits >= pk.price)}</div>`;
      const outs = [{ k: '', name: 'Normal', icon: '✨' }].concat(OUTFITS).map(o => {
        const own = !o.k || r.outs.includes(o.k), wearing = (r.o || '') === o.k;
        const b = wearing ? '<span class="good">wearing</span>' : own ? btn(`wear:${pk.k}:${o.k}`, 'Wear', true)
          : outfitOnSale(o) ? btn(`outfit:${pk.k}:${o.k}`, `Buy ✦ ${OUTFIT_PRICE}`, save.bits >= OUTFIT_PRICE) : `<span class="sub">on sale in ${o.monthName()}</span>`;
        return `<div class="outfit${wearing ? ' on' : ''}"><span>${o.icon} ${o.name}</span>${b}</div>`;
      }).join('');
      return `<div class="rec" style="flex-wrap:wrap"><span style="font-size:26px">${pk.icon}</span><div class="info"><div class="nm">${pk.name} <span class="good">yours</span></div><div class="ds">${r.on ? 'Coming along with you' : 'Staying home'}</div></div>${btn(`petOn:${pk.k}`, r.on ? 'Leave home' : 'Bring along', true)}<div class="outfits">${outs}</div></div>`;
    }).join('');
}
function petShopAction(a, b, c) {
  const pk = PET_KINDS.find(x => x.k === b);
  if (a === 'pet') { if (!pk || petRec(b) || save.bits < pk.price) return false; save.bits -= pk.price; save.pets[b] = { on: true, o: '', outs: [] }; SFX.win(); banner(`${pk.icon} New pet!`, `Your ${pk.name} will follow you on planets and ride in your rocket.`, 3200); return true; }
  const r = petRec(b); if (!r) return false;
  if (a === 'petOn') { r.on = !r.on; SFX.place(); return true; }
  if (a === 'wear') { if (c && !r.outs.includes(c)) return false; r.o = c || ''; SFX.place(); return true; }
  if (a === 'outfit') { const o = OUTFITS.find(x => x.k === c); if (!o || !outfitOnSale(o) || r.outs.includes(c) || save.bits < OUTFIT_PRICE) return false; save.bits -= OUTFIT_PRICE; r.outs.push(c); r.o = c; SFX.win(); toast(`${o.icon} Your ${pk.name} got the ${o.name} outfit! It's yours to keep forever.`, 'gold'); return true; }
  return false;
}

/* ---------- pet models ---------- */
const PET_COLORS = {
  '': { dog: ['#c8873a', '#f4e2c4'], cat: ['#e88a3a', '#fff4e4'], bunny: ['#f6f2ee', '#ffb8cc'], snake: ['#3fae4a', '#e8e070'] },
  halloween: { dog: ['#2a2232', '#ff8a1a'], cat: ['#1c1a22', '#ff8a1a'], bunny: ['#3a2a4a', '#ff8a1a'], snake: ['#2a2232', '#ff8a1a'] },
  christmas: { dog: ['#d8283a', '#ffffff'], cat: ['#d8283a', '#ffffff'], bunny: ['#ffffff', '#d8283a'], snake: ['#2a9a3a', '#d8283a'] },
  easter: { dog: ['#ffc0dc', '#fff6c0'], cat: ['#c8b0ff', '#ffffff'], bunny: ['#b8f0ff', '#ffc0dc'], snake: ['#fff0a0', '#b8f0ff'] },
};
function outfitHat(o, s) { // a holiday hat, s = size, sitting at y=0
  const g = new THREE.Group(), M = c => stdMat(c, { roughness: 0.6, metalness: 0 });
  if (o === 'halloween') { const brim = new THREE.Mesh(new THREE.CylinderGeometry(s * 1.3, s * 1.3, s * 0.08, 20), M('#1a1420')); const c = new THREE.Mesh(new THREE.ConeGeometry(s * 0.7, s * 1.9, 16), M('#1a1420')); c.position.y = s * 0.95; c.rotation.z = -0.25; const band = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.66, s * 0.7, s * 0.2, 16), M('#8a3aff')); band.position.y = s * 0.14; g.add(brim, c, band); }
  else if (o === 'christmas') { const c = new THREE.Mesh(new THREE.ConeGeometry(s * 0.8, s * 1.6, 16), M('#d8283a')); c.position.y = s * 0.8; c.rotation.z = 0.35; const brim = new THREE.Mesh(new THREE.TorusGeometry(s * 0.8, s * 0.2, 8, 20), M('#ffffff')); brim.rotation.x = Math.PI / 2; const pom = new THREE.Mesh(new THREE.SphereGeometry(s * 0.28, 10, 8), M('#ffffff')); pom.position.set(s * 0.55, s * 1.5, 0); g.add(c, brim, pom); }
  else if (o === 'easter') { for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, f = new THREE.Mesh(new THREE.SphereGeometry(s * 0.24, 10, 8), stdMat(['#ff8ac8', '#ffe14d', '#8ad8ff', '#b88aff'][i % 4], { roughness: 0.5, emissive: ['#ff8ac8', '#ffe14d', '#8ad8ff', '#b88aff'][i % 4], emissiveIntensity: 0.2 })); f.position.set(Math.sin(a) * s * 0.85, s * 0.1, Math.cos(a) * s * 0.85); g.add(f); } const ring = new THREE.Mesh(new THREE.TorusGeometry(s * 0.85, s * 0.07, 6, 24), M('#5ac85a')); ring.rotation.x = Math.PI / 2; g.add(ring); }
  return g;
}
function buildPet(kind, outfit) {
  const g = new THREE.Group(), bod = new THREE.Group(), legs = []; g.add(bod);
  const [c1, c2] = (PET_COLORS[outfit] || PET_COLORS[''])[kind], M = (c, o) => stdMat(c, Object.assign({ roughness: 0.7, metalness: 0 }, o));
  const m1 = M(c1), m2 = M(c2), dark = M('#1a1a1a');
  const ball = (rad, mat, x, y, z, sx = 1, sy = 1, sz = 1, parent = bod) => { const m = new THREE.Mesh(new THREE.SphereGeometry(rad, 16, 12), mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; parent.add(m); return m; };
  const eyeCol = outfit === 'halloween' ? '#ffb020' : '#ffffff';
  const eyes = (y, z, gap, rad, parent) => { for (const sd of [-1, 1]) { const e = ball(rad, M(eyeCol, { roughness: 0.2, emissive: outfit === 'halloween' ? '#ff8a00' : '#000000', emissiveIntensity: 0.8 }), sd * gap, y, z, 1, 1, 1, parent); const p = new THREE.Mesh(new THREE.SphereGeometry(rad * 0.55, 10, 8), new THREE.MeshBasicMaterial({ color: '#111' })); p.position.z = rad * 0.6; e.add(p); } };
  const leg = (mat, x, z, len, rad) => { const l = new THREE.Group(); l.position.set(x, len, z); const m = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad * 0.85, len, 8), mat); m.position.y = -len / 2; m.castShadow = true; l.add(m); bod.add(l); legs.push(l); };
  const head = new THREE.Group(); bod.add(head);
  let tail = null, hatY = 0.2, hatS = 0.12, h = 0.5, segs = null;
  if (kind === 'dog') {
    ball(0.26, m1, 0, 0.5, 0, 0.85, 0.8, 1.35); ball(0.16, m2, 0, 0.44, 0.15, 0.8, 0.7, 1);
    head.position.set(0, 0.72, 0.36); ball(0.19, m1, 0, 0, 0, 1, 0.95, 1, head); ball(0.1, m2, 0, -0.06, 0.16, 1, 0.75, 1.2, head); ball(0.04, dark, 0, -0.03, 0.28, 1, 1, 1, head);
    for (const sd of [-1, 1]) { const e = ball(0.08, M(outfit ? c2 : '#8a5222'), sd * 0.17, 0.02, -0.02, 0.5, 1.4, 0.8, head); e.rotation.z = sd * 0.3; }
    eyes(0.05, 0.14, 0.08, 0.04, head);
    for (const [x, z] of [[-0.11, 0.2], [0.11, 0.2], [-0.11, -0.2], [0.11, -0.2]]) leg(m1, x, z, 0.32, 0.05);
    tail = new THREE.Group(); tail.position.set(0, 0.56, -0.32); bod.add(tail); ball(0.06, m1, 0, 0.1, -0.06, 0.8, 0.8, 2.2, tail).rotation.x = -0.8;
    const col = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.03, 8, 20), M(outfit === 'christmas' ? '#2a9a3a' : '#3a8aff')); col.position.set(0, 0.62, 0.27); col.rotation.x = Math.PI / 2 - 0.5; bod.add(col);
    hatY = 0.16; hatS = 0.1; h = 0.6;
  } else if (kind === 'cat') {
    ball(0.22, m1, 0, 0.42, 0, 0.8, 0.8, 1.35); ball(0.13, m2, 0, 0.37, 0.12, 0.8, 0.7, 1);
    head.position.set(0, 0.62, 0.3); ball(0.17, m1, 0, 0, 0, 1.05, 0.95, 0.95, head); ball(0.07, m2, 0, -0.05, 0.13, 1.2, 0.8, 0.8, head); ball(0.025, M('#ff7a9a'), 0, -0.02, 0.2, 1, 1, 1, head);
    for (const sd of [-1, 1]) { const e = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.13, 4), m1); e.position.set(sd * 0.1, 0.16, -0.02); e.rotation.z = -sd * 0.25; head.add(e); }
    for (const sd of [-1, 1]) for (const k of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.16, 3), M('#ffffff')); w.rotation.z = Math.PI / 2 + k * 0.15; w.position.set(sd * 0.12, -0.04 + k * 0.015, 0.14); head.add(w); }
    eyes(0.04, 0.12, 0.07, 0.035, head);
    for (const [x, z] of [[-0.09, 0.17], [0.09, 0.17], [-0.09, -0.17], [0.09, -0.17]]) leg(m1, x, z, 0.26, 0.04);
    tail = new THREE.Group(); tail.position.set(0, 0.48, -0.28); bod.add(tail);
    const curve = new THREE.CatmullRomCurve3([new V3(0, 0, 0), new V3(0, 0.15, -0.12), new V3(0, 0.35, -0.12), new V3(0, 0.45, 0)]);
    const t = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.035, 6), m1); t.castShadow = true; tail.add(t);
    hatY = 0.15; hatS = 0.09; h = 0.5;
  } else if (kind === 'bunny') {
    ball(0.24, m1, 0, 0.32, 0, 0.9, 0.85, 1.1); ball(0.08, M('#ffffff'), 0, 0.36, -0.26);
    head.position.set(0, 0.58, 0.18); ball(0.17, m1, 0, 0, 0, 1, 0.95, 0.95, head); ball(0.025, M('#ff7a9a'), 0, -0.02, 0.17, 1, 1, 1, head);
    for (const sd of [-1, 1]) { const e = ball(0.06, m1, sd * 0.07, 0.26, -0.02, 0.7, 2.6, 0.5, head); e.rotation.z = -sd * 0.12; ball(0.035, m2, sd * 0.07, 0.26, 0.012, 0.6, 2.4, 0.3, head).rotation.z = -sd * 0.12; }
    eyes(0.04, 0.12, 0.07, 0.035, head);
    for (const [x, z] of [[-0.09, 0.12], [0.09, 0.12]]) leg(m1, x, z, 0.14, 0.045);
    for (const sd of [-1, 1]) ball(0.08, m1, sd * 0.13, 0.1, -0.05, 0.8, 0.7, 1.5);
    hatY = 0.42; hatS = 0.08; h = 0.45;
  } else { // snake: a chain of balls that wiggles when it slithers
    segs = [];
    for (let i = 0; i < 9; i++) { const r = 0.09 - i * 0.006; const s = ball(r, i % 2 ? m2 : m1, 0, r, -i * 0.13); segs.push(s); }
    head.position.set(0, 0.11, 0.13); ball(0.11, m1, 0, 0, 0, 1.1, 0.8, 1.3, head);
    eyes(0.05, 0.08, 0.06, 0.03, head);
    const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.005, 0.12), M('#ff3a5a')); tongue.position.set(0, -0.03, 0.17); head.add(tongue);
    hatY = 0.07; hatS = 0.08; h = 0.25;
  }
  if (outfit) { const hat = outfitHat(outfit, hatS); hat.position.y = hatY; head.add(hat);
    if (outfit === 'christmas' && kind !== 'snake') { const sc = new THREE.Mesh(new THREE.TorusGeometry(kind === 'bunny' ? 0.14 : 0.13, 0.035, 8, 20), M('#2a9a3a')); sc.position.copy(head.position).add(new V3(0, -0.13, -0.05)); sc.rotation.x = Math.PI / 2 - 0.3; bod.add(sc); }
    if (outfit === 'halloween' && kind !== 'snake') { const cape = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2.5), M('#5a1a8a')); cape.scale.set(0.8, 0.6, 1.1); cape.position.y = kind === 'bunny' ? 0.38 : kind === 'cat' ? 0.48 : 0.56; bod.add(cape); }
  }
  addRim(g, 0.3);
  return { g, bod, legs, head, kind, tail, segs, h, w: true };
}

/* ---------- pets on a planet ---------- */
function spawnShopPets() {
  (P.spets || []).forEach(a => P.scene.remove(a.g)); P.spets = [];
  petsOut().forEach((pt, k) => {
    const a = buildPet(pt.k, pt.o); a.i = 6 + k; petCatchUp(a); a.head0 = a.head.position.clone(); a.t = Math.random() * 10;
    P.scene.add(a.g); P.spets.push(a);
  });
  P.spetsSig = petsSig(petsOut());
}
function petsTick(dt) {
  if (P.spetsSig !== petsSig(petsOut())) spawnShopPets();
  for (const a of P.spets) {
    const p = a.g.position, dP = Math.hypot(p.x - PL.pos.x, p.z - PL.pos.z);
    a.away = Math.abs(p.y - PL.pos.y) > 2.6 ? (a.away || 0) + dt : 0;
    let moving = false, fast = false;
    // 2.1.1: pets walk beside you, a little in front, so you can see them in first person too
    const k = a.i - 6, sa = PL.yaw + Math.PI + (k % 2 ? -1 : 1) * (0.75 + Math.floor(k / 2) * 0.45), sx = PL.pos.x + Math.sin(sa) * 2.3, sz = PL.pos.z + Math.cos(sa) * 2.3, dS = Math.hypot(sx - p.x, sz - p.z);
    if (dP > 32 || Math.abs(p.y - PL.pos.y) > 10 || (a.away > 1.5 && PL.onGround) || (a.stuck > 1.5 && (dS > 4 || Math.abs(p.y - PL.pos.y) > 2.5)) || PL.deadT > 0) petBeside(a, sx, sz);
    else if (dS > 0.5) {
      a.dir = Math.atan2(sx - p.x, sz - p.z); const spd = dS > 6 ? 7 : dS > 2 ? 5 : 3; fast = dS > 6;
      moving = petStep(a, dt, spd); petProgress(a, dS, spd, dt);
    } else { a.stuck = 0; a.prevD = undefined; a.dir = PL.yaw + Math.PI; }
    poseAnimal(a, dt, moving, fast); animatePet(a, dt, moving);
  }
  remotePetsTick(dt);
}
function petBeside(a, x, z) {
  const f = petSpot(x, PL.pos.y + 0.2, z);
  if (f !== null && Math.abs(f - PL.pos.y) < 1.5) { a.g.position.set(x, f, z); a.stuck = 0; a.away = 0; a.vy = 0; a.prevD = undefined; } else petCatchUp(a);
}
function animatePet(a, dt, moving) {
  a.head.position.y = a.head0 ? a.head0.y : a.head.position.y; // no grazing for pets
  a.bod.position.y = 0;
  if (a.kind === 'bunny' && moving) a.bod.position.y = Math.abs(Math.sin(a.t * 9)) * 0.22;
  if (a.kind === 'snake') a.segs.forEach((s, i) => { s.position.x = Math.sin(a.t * (moving ? 9 : 2) - i * 0.8) * (moving ? 0.07 : 0.03) * Math.min(1, i * 0.5); });
  if (a.kind === 'dog' && a.tail) a.tail.rotation.y = Math.sin(a.t * 18) * 0.6;
  if (a.kind === 'cat' && a.tail) a.tail.rotation.z = Math.sin(a.t * 2) * 0.3;
}
// friends' pets trot along behind them
function remotePetsTick(dt) {
  const RP = P.rpets || (P.rpets = new Map());
  for (const [id, r] of P.remote) {
    const list = petsFromState(r.st.pt), sig = petsSig(list); let e = RP.get(id);
    if (!e || e.sig !== sig) {
      if (e) e.pets.forEach(a => P.scene.remove(a.g));
      e = { sig, pets: list.map((pt, k) => { const a = buildPet(pt.k, pt.o); a.i = k; a.head0 = a.head.position.clone(); a.t = Math.random() * 10; a.g.position.copy(r.g.position); P.scene.add(a.g); return a; }) };
      RP.set(id, e);
    }
    e.pets.forEach((a, k) => {
      const ang = (r.st.ry || 0) + (k - (e.pets.length - 1) / 2) * 0.7, tx = r.g.position.x + Math.sin(ang) * 1.8, tz = r.g.position.z + Math.cos(ang) * 1.8;
      const p = a.g.position, d = Math.hypot(tx - p.x, tz - p.z); let moving = false;
      if (d > 12) p.set(tx, r.g.position.y, tz);
      else if (d > 0.4) { a.dir = Math.atan2(tx - p.x, tz - p.z); const s = Math.min(d, (d > 4 ? 7 : 3.5) * dt); p.x += Math.sin(a.dir) * s; p.z += Math.cos(a.dir) * s; moving = true; }
      poseAnimal(a, dt, moving, d > 4); animatePet(a, dt, moving);
    });
  }
  for (const [id, e] of RP) if (!P.remote.has(id)) { e.pets.forEach(a => P.scene.remove(a.g)); RP.delete(id); } // friends who left take their pets
}

/* ---------- pets on the rocket (space) ---------- */
// rocket model space: y is the nose, +z is the top of the ship when flying
const ROCKET_PROFILE = [[0, -3], [0.95, -3], [1.18, -2.1], [1.25, -0.4], [1.12, 1.4], [0.8, 2.6], [0.62, 3.0]];
function rocketRadius(y) { for (let i = 1; i < ROCKET_PROFILE.length; i++) { const [r0, y0] = ROCKET_PROFILE[i - 1], [r1, y1] = ROCKET_PROFILE[i]; if (y <= y1) return r0 + (r1 - r0) * (y - y0) / (y1 - y0); } return 0.6; }
function dressRocketPets(model, list) {
  const u = model.userData, sig = petsSig(list); if (u.petSig === sig) return; u.petSig = sig;
  if (u.petVis) { model.remove(u.petVis); u.petVis = null; }
  if (!list.length) return;
  const vis = new THREE.Group(); model.add(vis); u.petVis = vis; u.domePets = [];
  const riders = list.filter(p => p.k !== 'snake'), snake = list.find(p => p.k === 'snake');
  if (riders.length) {
    const dome = new THREE.Group(); dome.position.set(0, -0.6, rocketRadius(-0.6) - 0.15); dome.rotation.x = Math.PI / 2; vis.add(dome); // dome "up" = top of the ship
    const R = 0.55 + riders.length * 0.12;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(R, R * 1.05, 0.2, 32), stdMat('#b9c3d6', { metalness: 0.85, roughness: 0.25 })); base.position.y = 0.1; dome.add(base);
    const glass = new THREE.Mesh(new THREE.SphereGeometry(R, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#bff6ff', transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.2, emissive: '#2fd8ff', emissiveIntensity: 0.15, depthWrite: false }));
    glass.position.y = 0.2; glass.renderOrder = 5; dome.add(glass);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(R, 0.05, 8, 32), stdMat('#ffffff', { metalness: 0.8, roughness: 0.2 })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.2; dome.add(ring);
    riders.forEach((pt, k) => {
      const a = buildPet(pt.k, pt.o), w = new THREE.Group(); a.g.rotation.y = Math.PI; a.g.scale.setScalar(0.9);
      w.add(a.g); w.position.set((k - (riders.length - 1) / 2) * 0.42, 0.2, 0); dome.add(w); a.head0 = a.head.position.clone(); a.t = k; u.domePets.push(a);
    });
  }
  if (snake) {
    const [c1, c2] = (PET_COLORS[snake.o] || PET_COLORS['']).snake, pts = [], turns = 2.25, y0 = -0.9, y1 = 2.35;
    for (let i = 0; i <= 80; i++) { const f = i / 80, y = y0 + (y1 - y0) * f, a = f * turns * Math.PI * 2, r = rocketRadius(y) + 0.13; pts.push(new V3(Math.sin(a) * r, y, Math.cos(a) * r)); }
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.15, 10), stdMat(c1, { roughness: 0.6 })); tube.castShadow = true; vis.add(tube);
    for (let i = 4; i < 80; i += 6) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), stdMat(c2, { roughness: 0.6 })), p = pts[i], k = 1 + 0.1 / Math.hypot(p.x, p.z); s.position.set(p.x * k, p.y, p.z * k); vis.add(s); }
    const end = pts[80], ang = turns * Math.PI * 2, hd = buildPet('snake', snake.o);
    const head = hd.head; head.parent.remove(head); head.scale.setScalar(1.6); head.position.copy(end).add(new V3(Math.sin(ang) * 0.1, 0.15, Math.cos(ang) * 0.1)); head.rotation.set(-0.9, ang, 0, 'YXZ'); vis.add(head);
  }
  vis.traverse(o => { if (o.isMesh) o.castShadow = true; });
}
function shipPetsTick(dt) {
  if (ship.model) { dressRocketPets(ship.model, petsOut()); bobDome(ship.model, dt); }
  for (const [id, o] of remoteShips) { const pe = NET.peers.get(id); if (pe) { dressRocketPets(o.m, petsFromState(pe.st.pt)); bobDome(o.m, dt); } }
}
function bobDome(model, dt) { for (const a of model.userData.domePets || []) { a.t += dt; a.bod.position.y = Math.abs(Math.sin(a.t * 3)) * 0.05; if (a.tail && a.kind === 'dog') a.tail.rotation.y = Math.sin(a.t * 16) * 0.6; a.head.rotation.y = Math.sin(a.t * 0.7) * 0.5; } }
