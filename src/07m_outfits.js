/* ================= 2.2.3: OUTFITS (shirts and pants) =================
   Bought once in the Star Bits Shop (K) like hats, worn over your character skin. Friends see them.
   Save: shirts [ids], pants [ids], shirt, pant (id or ''), shirtCol, pantCol (color ids). Net: of = [shirt, pant, shirtCol, pantCol] numbers. */
const SHIRTS = [
  { id: 'tee', name: 'T-shirt', icon: '👕', price: 20, col: 'red', sleeve: 0.2 },
  { id: 'hoodie', name: 'Hoodie', icon: '🧥', price: 45, col: 'gray', sleeve: 0.44, hood: true, pocket: true },
  { id: 'jacket', name: 'Space jacket', icon: '🚀', price: 70, col: 'silver', sleeve: 0.44, shiny: true, zip: true, collar: true },
  { id: 'tux', name: 'Tuxedo top', icon: '🤵', price: 80, col: 'black', sleeve: 0.44, tux: true },
  { id: 'jersey', name: 'Sports jersey', icon: '🎽', price: 50, col: 'blue', sleeve: 0.16, number: true },
  { id: 'tiedye', name: 'Tie-dye shirt', icon: '🌈', price: 40, col: 'pink', sleeve: 0.2, tiedye: true },
];
const PANTS = [
  { id: 'jeans', name: 'Jeans', icon: '👖', price: 30, col: 'denim', len: 0.5, seams: true },
  { id: 'shorts', name: 'Shorts', icon: '🩳', price: 20, col: 'khaki', len: 0.2 },
  { id: 'cargo', name: 'Cargo pants', icon: '🪖', price: 45, col: 'green', len: 0.5, pockets: true },
  { id: 'track', name: 'Track pants', icon: '🏃', price: 40, col: 'black', len: 0.5, stripes: true },
  { id: 'armor', name: 'Armored space pants', icon: '🛡️', price: 75, col: 'silver', len: 0.5, plates: true, shiny: true },
];
const CLOTH_COLORS = [
  { id: 'red', name: 'Red', hex: '#e0303a' }, { id: 'orange', name: 'Orange', hex: '#ff8a2a' }, { id: 'yellow', name: 'Yellow', hex: '#ffd23a' },
  { id: 'green', name: 'Green', hex: '#4a9a4a' }, { id: 'blue', name: 'Blue', hex: '#2a6aff' }, { id: 'purple', name: 'Purple', hex: '#8a4aff' },
  { id: 'pink', name: 'Pink', hex: '#ff6ac0' }, { id: 'white', name: 'White', hex: '#f2f2f6' }, { id: 'gray', name: 'Gray', hex: '#7a7e88' },
  { id: 'black', name: 'Black', hex: '#1e1e26' }, { id: 'denim', name: 'Denim', hex: '#3a5a9a' }, { id: 'khaki', name: 'Khaki', hex: '#c8b07a' },
  { id: 'silver', name: 'Silver', hex: '#c8d0dc' }, { id: 'gold', name: 'Gold', hex: '#ffcf3a' },
];
const colHex = id => (CLOTH_COLORS.find(c => c.id === id) || CLOTH_COLORS[0]).hex;
function outfitsInit() {
  for (const k of ['shirts', 'pants']) if (!Array.isArray(save[k])) save[k] = [];
  if (!save.shirts.includes(save.shirt)) save.shirt = ''; if (!save.pants.includes(save.pant)) save.pant = '';
  if (typeof save.shirtCols !== 'object' || !save.shirtCols) save.shirtCols = {}; if (typeof save.pantCols !== 'object' || !save.pantCols) save.pantCols = {};
}
const shirtCol = id => save.shirtCols[id] || (SHIRTS.find(s => s.id === id) || {}).col || 'red';
const pantCol = id => save.pantCols[id] || (PANTS.find(s => s.id === id) || {}).col || 'denim';
function outfitState() {
  const si = SHIRTS.findIndex(s => s.id === save.shirt), pi = PANTS.findIndex(p => p.id === save.pant);
  return [si, pi, si >= 0 ? CLOTH_COLORS.findIndex(c => c.id === shirtCol(save.shirt)) : 0, pi >= 0 ? CLOTH_COLORS.findIndex(c => c.id === pantCol(save.pant)) : 0];
}

/* ---------- textures ---------- */
const CLOTH_TEX = new Map();
function clothTex(kind, hex, extra) {
  const key = kind + hex + (extra || ''); if (CLOTH_TEX.has(key)) return CLOTH_TEX.get(key);
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d');
  x.fillStyle = hex; x.fillRect(0, 0, 128, 128);
  if (kind === 'tiedye') { for (let r = 90; r > 0; r -= 10) { x.fillStyle = `hsl(${(r * 4) % 360},90%,62%)`; x.beginPath(); for (let a = 0; a <= 64; a++) { const t = a / 64 * Math.PI * 2, rr = r + Math.sin(t * 6) * 6; x.lineTo(64 + Math.cos(t) * rr, 64 + Math.sin(t) * rr); } x.fill(); } }
  if (kind === 'jersey') { x.fillStyle = 'rgba(255,255,255,0.9)'; x.fillRect(0, 0, 128, 10); x.font = 'bold 54px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(extra), 96, 70); x.fillText(String(extra), 32, 70); }
  if (kind === 'denim') { for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(255,255,255,${Math.random() * 0.08})`; x.fillRect(Math.random() * 128, Math.random() * 128, 2, 1); } }
  const t = new THREE.CanvasTexture(cv); CLOTH_TEX.set(key, t); return t;
}
function clothMat(hex, o = {}) {
  const m = o.map ? new THREE.MeshStandardMaterial({ color: '#ffffff', map: o.map, roughness: 0.75 }) : stdMat(hex, o.shiny ? { metalness: 0.6, roughness: 0.25 } : { roughness: 0.8 });
  return o.map || o.shiny ? m : itemSurface(m, 'fabric');
}

/* ---------- putting clothes on a hero model ---------- */
function applyOutfit(g, of) {
  if (!g) return; const u = g.userData; if (!u.head || !u.armL) return;
  const sig = (of || []).join(','); if (u.outfitSig === sig) return; u.outfitSig = sig;
  (u.outfit || []).forEach(o => o.parent && o.parent.remove(o)); u.outfit = [];
  const add = (parent, o) => { parent.add(o); u.outfit.push(o); o.traverse(m => { if (m.isMesh) m.castShadow = true; }); return o; };
  const S = of && SHIRTS[of[0]], Pn = of && PANTS[of[1]];
  if (S) {
    const hex = (CLOTH_COLORS[of[2]] || CLOTH_COLORS[0]).hex;
    const body = clothMat(hex, { shiny: S.shiny, map: S.tiedye ? clothTex('tiedye', hex) : S.number ? clothTex('jersey', hex, save.raceNum || 7) : null });
    add(g, ball(body, 0.325, 0.37, 0.245, 0, 1.06, 0));
    for (const a of [u.armL, u.armR]) add(a, limb(body, 0.102, S.sleeve));
    if (S.hood) add(g, ball(body, 0.2, 0.12, 0.1, 0, 1.36, -0.2));
    if (S.pocket) add(g, ball(clothMat(hex), 0.16, 0.07, 0.05, 0, 0.92, 0.215));
    if (S.zip) add(g, ball(stdMat('#e8eef6', { metalness: 0.9, roughness: 0.2 }), 0.012, 0.3, 0.02, 0, 1.05, 0.245));
    if (S.collar) add(g, (() => { const c = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.04, 8, 24), body); c.rotation.x = Math.PI / 2; c.position.y = 1.38; return c; })());
    if (S.tux) { add(g, ball(stdMat('#f6f6f8', { roughness: 0.6 }), 0.1, 0.28, 0.04, 0, 1.08, 0.225)); add(g, ball(stdMat('#c81e2e', { roughness: 0.5 }), 0.09, 0.04, 0.03, 0, 1.33, 0.24)); }
  }
  if (Pn) {
    const hex = (CLOTH_COLORS[of[3]] || CLOTH_COLORS[0]).hex, m = clothMat(hex, { shiny: Pn.shiny, map: Pn.seams ? clothTex('denim', hex) : null });
    add(g, ball(m, 0.3, 0.16, 0.235, 0, 0.8, 0));
    for (const l of [u.legL, u.legR]) {
      add(l, limb(m, 0.13, Pn.len));
      if (Pn.pockets) add(l, ball(clothMat(hex), 0.05, 0.08, 0.09, l === u.legL ? -0.12 : 0.12, -0.22, 0));
      if (Pn.stripes) add(l, ball(stdMat('#ffffff', { roughness: 0.6 }), 0.02, 0.27, 0.02, l === u.legL ? -0.13 : 0.13, -0.26, 0));
      if (Pn.plates) add(l, ball(stdMat('#8a94a6', { metalness: 0.85, roughness: 0.2 }), 0.1, 0.09, 0.06, 0, -0.32, 0.11));
    }
  }
}

/* ---------- shop section ---------- */
function outfitShopHtml() {
  const sec = (title, list, owned, cur, colOf, kind) => `<h4>${title}</h4>` + list.map(it => {
    const own = save[owned].includes(it.id), on = save[cur] === it.id, c = colOf(it.id);
    const colors = own ? `<div class="ds" style="display:flex;gap:4px;flex-wrap:wrap;margin-top:4px">${CLOTH_COLORS.map(cc => `<button type="button" title="${cc.name}" data-ocol="${kind}:${it.id}:${cc.id}" style="width:18px;height:18px;border-radius:50%;border:${cc.id === c ? '2px solid #fff' : '1px solid #0006'};background:${cc.hex};padding:0;cursor:pointer"></button>`).join('')}</div>` : '';
    return `<div class="rec"><span style="font-size:22px">${it.icon}</span><div class="info"><div class="nm">${it.name}${on ? ' <span class="good">wearing</span>' : ''}</div>${own ? colors : `<div class="cost">✦ ${it.price}</div>`}</div>${own ? btn(`owear:${kind}:${it.id}`, on ? 'Take off' : 'Wear', true) : btn(`obuy:${kind}:${it.id}`, 'Buy', save.bits >= it.price)}</div>`;
  }).join('');
  return `<h4 style="margin-top:10px">👕 Outfits</h4><div class="sub">Buy clothes once, then wear them any time and pick any color for free. Friends see your outfit!</div>`
    + sec('Shirts', SHIRTS, 'shirts', 'shirt', shirtCol, 's') + sec('Pants', PANTS, 'pants', 'pant', pantCol, 'p');
}
function outfitShopAction(a, b, c) {
  // a = obuy/owear, b = s|p, c = id  (colors use data-ocol, handled by outfitColorClick)
  if (a !== 'obuy' && a !== 'owear') return false;
  const shirt = b === 's', list = shirt ? SHIRTS : PANTS, it = list.find(x => x.id === c); if (!it) return false;
  const owned = shirt ? 'shirts' : 'pants', cur = shirt ? 'shirt' : 'pant';
  if (a === 'obuy') { if (save[owned].includes(it.id) || save.bits < it.price) return false; save.bits -= it.price; save[owned].push(it.id); save[cur] = it.id; SFX.win(); toast(`${it.icon} You got the ${it.name}! Pick a color below it.`, 'gold'); return true; }
  if (!save[owned].includes(it.id)) return false; save[cur] = save[cur] === it.id ? '' : it.id; SFX.place(); return true;
}
function outfitColorClick(e) {
  const t = e.target.closest('[data-ocol]'); if (!t) return false;
  const [k, id, col] = t.dataset.ocol.split(':'); if (!CLOTH_COLORS.some(c => c.id === col)) return true;
  if (k === 's' && save.shirts.includes(id)) { save.shirtCols[id] = col; save.shirt = id; } else if (k === 'p' && save.pants.includes(id)) { save.pantCols[id] = col; save.pant = id; } else return true;
  SFX.place(); queueSave(); NET.sendT = 0; renderShop(); return true;
}
