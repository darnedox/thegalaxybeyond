/* ================= FINDING MINERALS (2.2.7) =================
   1. Point at any ore: its name shows under the crosshair (from up to 16 blocks away).
   2. Diamonds twinkle, so they stand out from the other crystals in a cave.
   3. Diamond finder: within 28 blocks of a diamond, a pill at the top shows which way and how far. */
const FIND = { LABEL: 16, RADAR: 28, tag: '', radar: '' };
// buildCrystals() calls this with the open faces of every diamond: [x, y, z, dx, dy, dz]
function setGems(faces) {
  if (P.gems) P.gems.sprites.forEach(s => { P.scene.remove(s); s.material.dispose(); });
  const cells = new Map();
  for (const f of faces) { const k = f[0] + ',' + f[1] + ',' + f[2]; if (!cells.has(k)) cells.set(k, f); }
  const list = [...cells.values()], sprites = list.map(([x, y, z, dx, dy, dz]) => {
    const s = glowSprite('#c8f6ff', 1, 0.8); s.position.set(x + 0.5 + dx * 1.05, y + 0.5 + dy * 1.05, z + 0.5 + dz * 1.05); P.scene.add(s); return s;
  });
  P.gems = { list, sprites };
}
function rarityWord(m) { return m.id === DIAMOND ? 'Rare gem' : m.real ? 'Real mineral' : 'Space mineral'; }
function findTick(time, ctrl) {
  // name tag
  const hit = ctrl && !BUILD.on ? raycastVoxel(eye, look, FIND.LABEL) : null;
  const m = hit && hit.b >= B.ORE ? MINERALS[P.p.minerals[hit.b - B.ORE]] : null, tag = m ? m.name : '';
  if (tag !== FIND.tag) {
    FIND.tag = tag; const el = $('mineTag'); el.hidden = !m;
    if (m) el.innerHTML = `<i style="background:${oreHex(m.id)}"></i><b>${escapeHtml(m.name)}</b><span>${rarityWord(m)} · Tier ${m.tier}</span>`;
  }
  // twinkle + nearest diamond
  let best = null, bd = FIND.RADAR;
  if (P.gems) P.gems.list.forEach((g, i) => {
    const d = Math.hypot(g[0] + 0.5 - eye.x, g[1] + 0.5 - eye.y, g[2] + 0.5 - eye.z), s = P.gems.sprites[i];
    s.visible = d < 45; if (s.visible) { const tw = Math.pow(Math.abs(Math.sin(time * 2.2 + i * 1.7)), 3); s.scale.setScalar(0.9 + tw * 1.5); s.material.opacity = 0.35 + tw * 0.6; }
    if (d < bd) { bd = d; best = g; }
  });
  const el = $('gemRadar'), show = !!best && PL.deadT <= 0;
  if (el.hidden === show) el.hidden = !show;
  if (!show) { FIND.radar = ''; return; }
  const dx = best[0] + 0.5 - eye.x, dy = best[1] + 0.5 - eye.y, dz = best[2] + 0.5 - eye.z, sy = Math.sin(PL.yaw), cy = Math.cos(PL.yaw);
  const ang = Math.atan2(dx * cy - dz * sy, -dx * sy - dz * cy); // 0 = straight ahead, + = to the right
  $('gemArrow').style.transform = `rotate(${(ang * 180 / Math.PI).toFixed(0)}deg)`;
  const txt = `Diamond ${Math.max(1, Math.round(bd))} blocks away${dy < -3 ? ', below you' : dy > 3 ? ', above you' : ''}`;
  if (txt !== FIND.radar) { FIND.radar = txt; $('gemText').textContent = txt; }
}
