/* ================= 2.1: STAR BITS, THE SHOP, BOMBS, HATS AND BIG HEADS =================
   David + David Jr's design (2026-12-18):
   - Star Bits are the new money. You get them by trading minerals (rarer minerals give more).
   - The Star Bits Shop (K, anywhere) sells bombs, hats, a big head, and 4 pets (see 07h_pets.js).
   - Bombs (G on a planet) dig a crater and hurt monsters and bosses. They can't break a friend's
     build unless you both have PvP on.
   - Friends in a lobby see your hat and big head.
   Save fields (old saves get defaults in shopInit): bits, bombs, hats [ids owned], hat (worn id or ''),
   bigOwned, bigOn, pets {kind: {on, o (outfit worn), outs [outfits owned]}}, seen21. */
const HATS = [
  { id: 'party', name: 'Party hat', price: 30, icon: '🥳' },
  { id: 'cowboy', name: 'Cowboy hat', price: 45, icon: '🤠' },
  { id: 'top', name: 'Top hat', price: 60, icon: '🎩' },
  { id: 'wizard', name: 'Wizard hat', price: 75, icon: '🧙' },
  { id: 'propeller', name: 'Propeller cap', price: 90, icon: '🚁' },
  { id: 'crown', name: 'Royal crown', price: 150, icon: '👑' },
  { id: 'tiny', name: 'Tiny hat', price: 10, icon: '🤏' }, // 2.1.3: always super tiny, you can barely see it
];
const BIG_HEAD_PRICE = 100;
const BOMB_PACKS = [{ n: 3, price: 15 }, { n: 10, price: 45 }];
const mineralBits = id => MINERALS[id].tier; // 2.1.1: tier 1 = 1 Star Bit ... tier 10 = 10
let shopTab = 'trade';

/* 2.2.5: secret codes, typed in at the bottom of the shop. Only a hash of each code is kept here so nobody can
   read the code out of the page source. once: true = one use per save; set it to false for unlimited uses. */
const SECRET_CODES = [{ id: 'bits10k', hash: 1702594914, bits: 10000, once: true }];
const codeHash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };
function redeemCode() {
  const inp = $('codeIn'), txt = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!txt) return;
  const c = SECRET_CODES.find(x => x.hash === codeHash(txt));
  inp.value = '';
  if (!c) { SFX.zap(); toast('That code does not work. Check the spelling and try again!', 'bad'); return; }
  if (c.once && save.codes.includes(c.id)) { toast('You already used that code!', 'bad'); return; }
  if (!save.codes.includes(c.id)) save.codes.push(c.id);
  save.bits += c.bits; SFX.win(); toast(`Secret code! +${c.bits} Star Bits`, 'gold');
  inp.blur(); renderShop(); writeSave(); updateStats();
}

function shopInit() {
  outfitsInit();
  if (!SHEETS.includes('shopBox')) SHEETS.push('shopBox');
  save.bits = Math.max(0, save.bits | 0); save.bombs = Math.max(0, save.bombs | 0);
  if (!Array.isArray(save.hats)) save.hats = [];
  if (!Array.isArray(save.codes)) save.codes = [];
  if (typeof save.hat !== 'string' || !save.hats.includes(save.hat)) save.hat = '';
  save.bigOwned = !!save.bigOwned; save.bigOn = save.bigOwned && !!save.bigOn;
  if (!save.pets || typeof save.pets !== 'object') save.pets = {};
  const chip = document.createElement('div'); chip.id = 'bombChip'; chip.hidden = true; $('planetHud').appendChild(chip);
  $('shopClose').addEventListener('click', () => { hideSheet('shopBox'); requestLock(); });
  document.querySelectorAll('#shopBox .tab').forEach(t => t.addEventListener('click', () => { shopTab = t.dataset.tab; renderShop(); }));
  $('shopBody').addEventListener('click', e => { if (outfitColorClick(e)) return; const b = e.target.closest('[data-act]'); if (b && !b.disabled) shopAction(b.dataset.act); });
  $('codeGo').addEventListener('click', redeemCode);
  $('codeIn').addEventListener('keydown', e => { if (e.code === 'Enter' || e.key === 'Enter') { e.preventDefault(); redeemCode(); } });
  $('bShop').addEventListener('click', () => { if ((mode === 'space' || mode === 'planet') && !uiOpen()) openShop(); });
}
function openShop(tab) { if (tab) shopTab = tab; renderShop(); showSheet('shopBox'); }
function bitsHtml() { return `<span class="bits">✦ ${save.bits} Star Bits</span>`; }
function renderShop() {
  document.querySelectorAll('#shopBox .tab').forEach(t => t.classList.toggle('on', t.dataset.tab === shopTab));
  $('shopBits').innerHTML = bitsHtml();
  const B_ = $('shopBody');
  if (shopTab === 'trade') {
    const ms = ownedMinerals();
    B_.innerHTML = `<div class="sub">Trade your minerals for Star Bits. Rarer minerals (higher tier) are worth more. Keep some for crafting gear!</div>
      ${ms.map(id => { const m = MINERALS[id], n = save.minerals[id], v = mineralBits(id);
        return `<div class="rec"><span class="dot" style="width:16px;height:16px;border-radius:4px;background:${drawIcon('gem', m.hex)}"></span><div class="info"><div class="nm">${escapeHtml(m.name)} <span class="sub">tier ${m.tier} · you have ${n}</span></div><div class="cost">1 → ✦ ${v}</div></div>${btn(`sell:${id}:1`, `Trade 1`, n >= 1)}${btn(`sell:${id}:10`, `Trade 10`, n >= 10)}${btn(`sell:${id}:all`, `All (✦ ${n * v})`, n >= 1)}</div>`; }).join('') || '<div class="empty">No minerals yet. Dig glowing ore out of the caves!</div>'}`;
  } else if (shopTab === 'style') {
    const worn = save.hat;
    B_.innerHTML = `<h4>Bombs</h4><div class="sub">Press <kbd>G</kbd> on a planet to throw one. Boom! Digs a crater and hurts monsters and bosses. You have <b>${save.bombs}</b>.</div>
      ${BOMB_PACKS.map(p => `<div class="rec"><span style="font-size:22px">💣</span><div class="info"><div class="nm">${p.n} bombs</div><div class="cost">✦ ${p.price}</div></div>${btn(`bomb:${p.n}:${p.price}`, 'Buy', save.bits >= p.price)}</div>`).join('')}
      <h4>Hats</h4><div class="sub">Buy a hat once, then wear it any time. Friends in your lobby see it too! (Press V on a planet to see yourself.)</div>
      ${HATS.map(h => { const own = save.hats.includes(h.id);
        return `<div class="rec"><span style="font-size:22px">${h.icon}</span><div class="info"><div class="nm">${h.name}${worn === h.id ? ' <span class="good">wearing</span>' : ''}</div>${own ? '' : `<div class="cost">✦ ${h.price}</div>`}</div>${own ? btn(`hat:${worn === h.id ? '' : h.id}`, worn === h.id ? 'Take off' : 'Wear', true) : btn(`buyhat:${h.id}`, 'Buy', save.bits >= h.price)}</div>`; }).join('')}
      ${kartShopHtml()}${carShopHtml()}${outfitShopHtml()}
      <h4>Big head</h4>
      <div class="rec"><span style="font-size:22px">🗿</span><div class="info"><div class="nm">Enlarged head${save.bigOn ? ' <span class="good">on</span>' : ''}</div><div class="ds">Make your head HUGE.</div>${save.bigOwned ? '' : `<div class="cost">✦ ${BIG_HEAD_PRICE}</div>`}</div>${save.bigOwned ? btn('big', save.bigOn ? 'Shrink back' : 'Make it big', true) : btn('buybig', 'Buy', save.bits >= BIG_HEAD_PRICE)}</div>`;
  } else B_.innerHTML = petShopHtml();
}
function shopAction(act) {
  const [a, b, c] = act.split(':');
  if (a === 'sell') {
    const id = +b, have = save.minerals[id] || 0, n = c === 'all' ? have : Math.min(have, +c); if (n <= 0) return;
    spendMineral(id, n); const got = n * mineralBits(id); save.bits += got; SFX.pickup(); pickupToast(`+${got} Star Bits`);
  } else if (a === 'bomb') { const n = +b, p = +c; if (save.bits < p) return; save.bits -= p; save.bombs += n; SFX.craft(); toast(`+${n} bombs! Press G on a planet to throw one.`, 'good'); }
  else if (a === 'buyhat') { const h = HATS.find(x => x.id === b); if (!h || save.bits < h.price || save.hats.includes(h.id)) return; save.bits -= h.price; save.hats.push(h.id); save.hat = h.id; SFX.win(); toast(`You got the ${h.name}! You're wearing it now.`, 'gold'); }
  else if (a === 'hat') { save.hat = b && save.hats.includes(b) ? b : ''; SFX.place(); }
  else if (a === 'buybig') { if (save.bits < BIG_HEAD_PRICE || save.bigOwned) return; save.bits -= BIG_HEAD_PRICE; save.bigOwned = save.bigOn = true; SFX.win(); toast('BIG HEAD MODE! Press V on a planet to see it.', 'gold'); }
  else if (a === 'big') { save.bigOn = !save.bigOn; SFX.place(); }
  else if (!petShopAction(a, b, c) && !kartShopAction(a, b) && !carShopAction(a, b) && !outfitShopAction(a, b, c)) return;
  renderShop(); writeSave(); updateStats();
}

/* ---------- hats and big heads on any hero model ---------- */
function hatModel(id) {
  const g = new THREE.Group(), M = (c, o) => stdMat(c, Object.assign({ roughness: 0.5, metalness: 0.1 }, o));
  const cyl = (r1, r2, h, m, y) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, 28), m); c.position.y = y; c.castShadow = true; g.add(c); return c; };
  const bl = (r, m, x, y, z) => { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), m); s.position.set(x, y, z); g.add(s); return s; };
  if (id === 'tiny') { const bk = M('#1c1c24', { roughness: 0.35 }); cyl(0.34, 0.34, 0.03, bk, 0.02); cyl(0.2, 0.2, 0.42, bk, 0.23); cyl(0.205, 0.205, 0.07, M('#e8203f'), 0.08); g.scale.setScalar(0.2); }
  else if (id === 'party') { const c = cyl(0, 0.15, 0.42, M('#ff5ac8'), 0.2); c.rotation.z = 0.12; bl(0.06, M('#ffe14d'), -0.025, 0.42, 0); for (let i = 0; i < 5; i++) bl(0.025, M(['#5affc8', '#ffe14d', '#3a8aff'][i % 3]), Math.sin(i * 1.3) * 0.1, 0.06 + i * 0.06, Math.cos(i * 1.3) * 0.1 * (1 - i * 0.15)); }
  else if (id === 'cowboy') { const br = M('#8a5a2e'); cyl(0.44, 0.44, 0.03, br, 0.02).scale.set(1, 1, 0.85); cyl(0.19, 0.23, 0.24, br, 0.14); cyl(0.235, 0.235, 0.05, M('#3a2010'), 0.05); }
  else if (id === 'top') { const bk = M('#1c1c24', { roughness: 0.35 }); cyl(0.34, 0.34, 0.03, bk, 0.02); cyl(0.2, 0.2, 0.42, bk, 0.23); cyl(0.205, 0.205, 0.07, M('#e8203f'), 0.08); }
  else if (id === 'wizard') { const pu = M('#5a2ab0'); cyl(0.36, 0.36, 0.03, pu, 0.02); const c = cyl(0, 0.24, 0.7, pu, 0.37); c.rotation.z = -0.15; for (let i = 0; i < 4; i++) bl(0.035, M('#ffe14d', { emissive: '#ffe14d', emissiveIntensity: 0.8 }), Math.sin(i * 2) * 0.17 * (1 - i * 0.2), 0.12 + i * 0.13, Math.cos(i * 2) * 0.17 * (1 - i * 0.2)); }
  else if (id === 'propeller') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.29, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), M('#3a8aff')); cap.scale.y = 0.7; g.add(cap);
    for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.295, 8, 6, i * Math.PI / 2, Math.PI / 4, 0, Math.PI / 2), M(['#ff3b5c', '#ffe14d'][i % 2])); s.scale.y = 0.71; g.add(s); }
    cyl(0.02, 0.02, 0.14, M('#cccccc', { metalness: 0.7 }), 0.25);
    const prop = new THREE.Group(); prop.position.y = 0.32; g.add(prop);
    for (const sd of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.012, 0.07), M('#ff3b5c')); b.position.x = sd * 0.17; b.rotation.x = sd * 0.25; prop.add(b); }
    g.userData.prop = prop;
  } else if (id === 'crown') {
    const gold = M('#ffcf3a', { metalness: 0.85, roughness: 0.2, emissive: '#6a4a00', emissiveIntensity: 0.3 });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.14, 28, 1, true), gold); band.material.side = THREE.DoubleSide; band.position.y = 0.06; g.add(band);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, p = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 8), gold); p.position.set(Math.sin(a) * 0.23, 0.19, Math.cos(a) * 0.23); g.add(p); bl(0.025, gold, Math.sin(a) * 0.23, 0.27, Math.cos(a) * 0.23); }
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; bl(0.035, M(['#e8203f', '#2a8aff', '#2adf6a'][i], { emissive: ['#e8203f', '#2a8aff', '#2adf6a'][i], emissiveIntensity: 0.5 }), Math.sin(a) * 0.24, 0.06, Math.cos(a) * 0.24); }
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
function cosSig(hat, big) { return (hat || '') + '|' + (big ? 1 : 0); }
function applyCos(g, hat, big) {
  if (!g) return; const u = g.userData; if (!u.head) return;
  const sig = cosSig(hat, big); if (u.cosSig === sig) return; u.cosSig = sig;
  if (u.hatM) { u.head.remove(u.hatM); u.hatM = null; }
  if (u.head0y === undefined) u.head0y = u.head.position.y;
  u.head.scale.setScalar(big ? 1.8 : 1); u.head.position.y = u.head0y + (big ? 0.24 : 0);
  if (hat && HATS.some(h => h.id === hat)) { u.hatM = hatModel(hat); u.hatM.position.y = 0.22; if (hat === 'tiny') { u.hatM.scale.divideScalar(u.head.scale.x); u.hatM.position.y = 0.285; } u.head.add(u.hatM); } // the tiny hat stays tiny, even on a big head
}
function spinHat(g, dt) { const p = g && g.userData.hatM && g.userData.hatM.userData.prop; if (p) p.rotation.y += dt * 14; }

/* ---------- bombs ---------- */
const BOMBS = [];
function bombModel() {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 12), stdMat('#22222c', { metalness: 0.5, roughness: 0.3 })); b.castShadow = true; g.add(b);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.08, 12), stdMat('#8a8a9a', { metalness: 0.8 })); cap.position.y = 0.22; g.add(cap);
  const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.14, 6), stdMat('#c8a070')); fuse.position.set(0.03, 0.31, 0); fuse.rotation.z = -0.4; g.add(fuse);
  const spark = glowSprite('#ffb84a', 0.7, 1); spark.position.set(0.07, 0.38, 0); g.add(spark); g.userData.spark = spark;
  return g;
}
function throwBomb() {
  if (mode !== 'planet' || !P || PL.deadT > 0) return;
  if (save.bombs <= 0) { toast('No bombs! Buy some in the Star Bits Shop (K).', 'bad'); return; }
  save.bombs--; queueSave();
  const o = new V3(PL.pos.x, PL.pos.y + 1.5, PL.pos.z), d = new V3(-Math.sin(PL.yaw) * Math.cos(PL.pitch), Math.sin(PL.pitch), -Math.cos(PL.yaw) * Math.cos(PL.pitch));
  const g = bombModel(); g.position.copy(o).addScaledVector(d, 0.8); P.scene.add(g);
  BOMBS.push({ g, vel: d.multiplyScalar(15).add(new V3(0, 4, 0)), t: 0, P });
  SFX.swing(); toast(`Bomb away! (${save.bombs} left)`);
}
function bombHitsSomething(p) {
  if (getB(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z))) return true;
  for (const m of P.mobs) if (!m.dead && m.g.position.distanceTo(p) < 1.1) return true;
  for (const b of [P.boss, P.ultra]) if (b && !b.dead && b.g.position.distanceTo(p) < (b === P.ultra ? 4.6 : 3.2)) return true;
  return p.y < 0;
}
function updateBombs(dt) {
  for (let i = BOMBS.length - 1; i >= 0; i--) {
    const bm = BOMBS[i];
    if (bm.P !== P || mode !== 'planet') { BOMBS.splice(i, 1); continue; } // left the planet
    bm.t += dt; bm.vel.y -= 20 * dt; const p = bm.g.position, prev = p.clone(); p.addScaledVector(bm.vel, dt);
    bm.g.rotation.x += dt * 6; bm.g.userData.spark.material.opacity = 0.6 + Math.random() * 0.4;
    if (bombHitsSomething(p) || bm.t > 4) { p.copy(prev); explode(p); P.scene.remove(bm.g); BOMBS.splice(i, 1); }
  }
}
const BLAST_R = 2.7;
function explode(at) {
  SFX.crash(); setTimeout(() => SFX.hit(), 60);
  for (const [c, n, s] of [['#ffb84a', 30, 9], ['#ff5a1a', 24, 7], ['#fff2a0', 14, 11], ['#8a8a96', 26, 4]]) P.parts.burst(at.x, at.y, at.z, c, n, s);
  const fl = glowSprite('#ffc06a', 9, 1); fl.position.copy(at); P.scene.add(fl); (P.flashes = P.flashes || []).push({ s: fl, t: 0 });
  // dig the crater (never the bottom of the world, never a friend's build unless you both have PvP on)
  const cells = [], minerals = {}, r = BLAST_R, cx = Math.floor(at.x), cy = Math.floor(at.y), cz = Math.floor(at.z);
  for (let x = cx - 3; x <= cx + 3; x++) for (let y = cy - 3; y <= cy + 3; y++) for (let z = cz - 3; z <= cz + 3; z++) {
    if (y < 1 || (x + 0.5 - at.x) ** 2 + (y + 0.5 - at.y) ** 2 + (z + 0.5 - at.z) ** 2 > r * r) continue;
    const b = getB(x, y, z); if (!b || b === B.CORE) continue;
    const o = blockOwner(x, y, z); if (o && !(NET.pvp && o.pvp)) continue;
    if (b >= B.ORE) { const id = P.p.minerals[b - B.ORE]; minerals[id] = (minerals[id] || 0) + 1; }
    worldEdit(x, y, z, 0); cells.push([x, y, z]);
  }
  if (cells.length) buildRemesh(cells);
  for (const id in minerals) { const k = minerals[id] * mineMul(), first = addMineral(+id, k); if (first) toast(`NEW MINERAL: ${MINERALS[id].name}! (tier ${MINERALS[id].tier}, ${mineralsFound()}/${MINERALS.length} found)`, 'gold'); else pickupToast(`+${k} ${MINERALS[id].name}`); }
  // hurt monsters and bosses nearby (more in the middle of the blast)
  const hurt = (target, pos, rad, dmg) => { const d = pos.distanceTo(at) - rad; if (d < 4.5) damageEnemy(target, Math.round(dmg * (1 - Math.max(0, d) / 6)), _v.subVectors(pos, at)); };
  for (const m of P.mobs.slice()) if (!m.dead) hurt({ kind: 'mob', o: m }, m.g.position, 0.5, 70);
  if (P.boss && !P.boss.dead) hurt({ kind: 'boss', o: P.boss }, P.boss.g.position, 2.5, 90);
  if (P.ultra && !P.ultra.dead) hurt({ kind: 'boss', o: P.ultra }, P.ultra.g.position, 3.5, 90);
  if (NET.pvp) for (const [id, rp] of P.remote) if (rp.st.pvp && rp.st.hp > 0 && rp.g.position.distanceTo(at) < 4.5) damageEnemy({ kind: 'player', o: rp, id }, 25, _v);
  // you don't get hurt by your own bomb, but it does give you a push
  const pd = PL.pos.distanceTo(at); if (pd < 5) { _w.subVectors(PL.pos, at).setY(0).normalize(); PL.vel.addScaledVector(_w, 6 * (1 - pd / 5)); PL.vel.y += 5 * (1 - pd / 5); }
  queueSave(); renderHotbar();
}
function updateFlashes(dt) {
  if (!P || !P.flashes) return;
  for (let i = P.flashes.length - 1; i >= 0; i--) { const f = P.flashes[i]; f.t += dt; f.s.material.opacity = Math.max(0, 1 - f.t * 3); f.s.scale.setScalar(9 + f.t * 14); if (f.t > 0.35) { P.scene.remove(f.s); P.flashes.splice(i, 1); } }
}

/* ---------- every frame ---------- */
let shopUiT = 0;
function shopTick(dt) {
  if (mode === 'planet' && P) {
    updateBombs(dt); updateFlashes(dt);
    if (PL.model) { applyCos(PL.model, save.hat, save.bigOn); spinHat(PL.model, dt); applyOutfit(PL.model, outfitState()); }
    for (const [, r] of P.remote) { const co = r.st.co || [-1, 0]; applyCos(r.g, HATS[co[0]] ? HATS[co[0]].id : '', co[1]); spinHat(r.g, dt); applyOutfit(r.g, r.st.of); }
    petsTick(dt);
  } else if (mode === 'space') shipPetsTick(dt);
  shopUiT -= dt;
  if (shopUiT <= 0) {
    shopUiT = 0.3;
    const st = $('stBits'); if (st) st.textContent = save.bits;
    const chip = $('bombChip'); if (chip) { chip.hidden = mode !== 'planet' || !save.bombs; chip.textContent = `💣 ${save.bombs} · G to throw`; }
  }
}
// what friends see: [hat number or -1, big head 0/1]
function cosState() { return [HATS.findIndex(h => h.id === save.hat), save.bigOn ? 1 : 0]; }

addEventListener('keydown', e => {
  if (e.repeat || (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA'))) return;
  if (mode !== 'space' && mode !== 'planet') return;
  if (e.code === 'KeyK' && !CHAT.open) { e.stopImmediatePropagation(); if (!$('shopBox').hidden) { hideSheet('shopBox'); requestLock(); } else if (!uiOpen()) openShop(); }
  if (e.code === 'KeyG' && mode === 'planet' && !(P && P.p.race) && !BUILD.on && !uiOpen() && !CHAT.open) { e.stopImmediatePropagation(); throwBomb(); }
}, true);
