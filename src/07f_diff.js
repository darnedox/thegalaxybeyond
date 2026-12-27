/* ---------- 2.0: DIFFICULTY MODES, BOSS MERCY, REWARD MULTIPLIER, ASTEROID TREASURE, MISSION LOG ----------
   David Jr's design (2026-11-27):
   - Difficulty modes Apprentice, Explorer, Stuntman. Change any time (title screen, pause menu, Mission Log).
   - Lose to the same boss 5 times and it gets easier (and again at 10).
   - Stuntman reward: beat a boss to earn a "Reward Multiplier" that doubles mining for 5 minutes on planets.
   - Risky choice: fly through asteroid belts to grab glowing treasure crystals.
   - Track deaths, time played and bosses defeated (Mission Log, J key).
   Save fields (old saves get defaults in diffInit): diff, stats {deaths,time,bosses}, bossLoss {seed:planet: n},
   rmult (multipliers you own), rmultT (seconds left on the active one), seen20 (saw the 2.0 splash). */
const DIFFS = {
  apprentice: { name: 'Apprentice', icon: '🛡️', dmg: 0.55, bossHp: 0.7, mobHp: 0.7, dur: 10, col: '#5affc8',
    desc: 'Monsters and bosses hit softer and have less health. Gear wears out slower.' },
  explorer: { name: 'Explorer', icon: '🧭', dmg: 1, bossHp: 1, mobHp: 1, dur: 20, col: '#ffd34d',
    desc: 'The normal game.' },
  stuntman: { name: 'Stuntman', icon: '🔥', dmg: 1.4, bossHp: 1.35, mobHp: 1.3, dur: 25, col: '#ff5a7a',
    desc: 'Tougher monsters and bosses. Every boss you beat gives a Reward Multiplier (x2 mining for 5 minutes). Asteroid treasure counts double.' }
};
const DIFF_KEYS = ['apprentice', 'explorer', 'stuntman'];
const RMULT_TIME = 300;
function diff() { return DIFFS[save.diff] || DIFFS.explorer; }
function diffInit() {
  if (!SHEETS.includes('logBox')) SHEETS.push('logBox');
  if (!DIFFS[save.diff]) save.diff = 'explorer'; // old saves start on Explorer
  if (!save.stats || typeof save.stats !== 'object') save.stats = { deaths: 0, time: 0, bosses: save.saved.length + (save.ultraKills || 0) };
  if (!save.bossLoss || typeof save.bossLoss !== 'object') save.bossLoss = {};
  save.rmult = save.rmult | 0; save.rmultT = Math.max(0, +save.rmultT || 0);
}
function setDiff(k) {
  if (!DIFFS[k] || save.diff === k) return;
  save.diff = k; writeSave(); renderDiffPickers(); updateGearLine();
  if (mode === 'space' || mode === 'planet') toast(`Difficulty: ${DIFFS[k].name}. ${k === 'stuntman' ? 'Good luck, daredevil!' : k === 'apprentice' ? 'Take it easy and learn the ropes.' : 'The normal game.'}`, 'gold');
}

/* boss mercy */
function lossKey(p) { return `${GALAXY_SEED}:${p.id}`; }
function bossLosses(p) { return (save.bossLoss && save.bossLoss[lossKey(p)]) || 0; }
function mercyLevel(p) { return Math.min(2, Math.floor(bossLosses(p) / 5)); }
function mercyMul(p) { return [1, 0.8, 0.65][mercyLevel(p)]; }
function bossMaxHp(p) { return Math.round((520 + p.tier * 260) * diff().bossHp * mercyMul(p)); }
function bossFightOn() { return P && P.boss && !P.boss.dead && P.boss.awake; }
// damage you take, after difficulty and boss mercy (PvP hits are left alone)
function diffDamage(dmg) { let k = diff().dmg; if (bossFightOn()) k *= mercyMul(P.p); return dmg * k; }
function onPlayerKO() {
  save.stats.deaths++;
  if (bossFightOn()) {
    const p = P.p, before = mercyLevel(p); save.bossLoss[lossKey(p)] = bossLosses(p) + 1;
    if (mercyLevel(p) > before) P.mercyMsg = true;
  }
  writeSave();
}
function afterRespawn() {
  if (P && P.boss && !P.boss.dead) { P.boss.maxHp = P.boss.hp = bossMaxHp(P.p); }
  if (P && P.mercyMsg) {
    P.mercyMsg = false; const n = bossLosses(P.p);
    setTimeout(() => banner('The boss is getting tired!', `You've tried ${n} times. ${P ? P.p.theme.boss.name : 'The boss'} now has less health and hits softer. You can do this!`, 4200), 600);
  }
}
function onBossBeaten(ultra) {
  save.stats.bosses++;
  if (!ultra && P) delete save.bossLoss[lossKey(P.p)];
  if (save.diff === 'stuntman') {
    save.rmult += ultra ? 2 : 1;
    setTimeout(() => toast(`STUNTMAN REWARD: ${ultra ? '2 Reward Multipliers' : 'a Reward Multiplier'}! Press X on a planet for x2 mining for 5 minutes.`, 'gold'), 2600);
  }
  writeSave();
}

/* reward multiplier */
function rmultOn() { return save.rmultT > 0; }
function mineMul() { return rmultOn() ? 2 : 1; }
function useRmult() {
  if (rmultOn()) { toast(`Your Reward Multiplier is already on (${fmtTime(save.rmultT)} left).`); return; }
  if (!save.rmult) { toast('You have no Reward Multipliers. Beat bosses on Stuntman to earn them!'); return; }
  save.rmult--; save.rmultT = RMULT_TIME; writeSave(); SFX.orb();
  banner('x2 MINING!', 'Reward Multiplier on: everything you mine counts double for 5 minutes of planet time.', 2800);
  renderLog();
}
function fmtTime(s) { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = s % 60; return h ? `${h}h ${m}m` : `${m}:${String(ss).padStart(2, '0')}`; }
function diffTick(dt) {
  if (mode === 'space' || mode === 'planet') save.stats.time += dt;
  const badge = $('rmBadge');
  if (save.rmultT > 0 && mode === 'planet') {
    save.rmultT = Math.max(0, save.rmultT - dt);
    if (save.rmultT <= 0) { toast('Your Reward Multiplier ran out.', 'bad'); writeSave(); }
  }
  const show = mode === 'planet' && save.rmultT > 0;
  badge.hidden = !show; if (show) { const t = `x2 MINING · ${fmtTime(save.rmultT)}`; if (badge.textContent !== t) badge.textContent = t; }
}

/* asteroid treasure: a glowing crystal hides in the middle of every asteroid field, wrapped in extra rocks */
const belts = (() => {
  const r = mulberry32(2020), list = [];
  const fields = [];
  for (let i = 0; i < PLANETS.length - 1; i++) fields.push({ c: PLANETS[i].pos.clone().lerp(PLANETS[i + 1].pos, 0.5), p: PLANETS[i + 1] });
  fields.push({ c: START.clone().lerp(PLANETS[0].pos, 0.6), p: PLANETS[0] });
  fields.push({ c: PLANETS[PLANETS.length - 1].pos.clone().lerp(EDGE_GATE, 0.5), p: PLANETS[PLANETS.length - 1] });
  const geo = new THREE.OctahedronGeometry(1, 0); geo.scale(0.7, 1.4, 0.7);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: '#ffffff' }), fields.length);
  mesh.frustumCulled = false;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new V3(), col = new THREE.Color();
  fields.forEach((f, i) => {
    const pos = new V3(f.c.x + (r() - 0.5) * 120, f.c.y + (r() - 0.5) * 80, f.c.z + (r() - 0.5) * 120);
    const min = MINERALS[f.p.minerals[3]], hex = min ? min.hex : '#9ff';
    const glow = glowSprite(hex, 90, 0.85); glow.position.copy(pos); space.add(glow);
    col.set(hex); mesh.setColorAt(i, col);
    list.push({ pos, p: f.p, hex, glow, alive: true, spin: r() * 6 });
  });
  // guard rocks: a tight ring of asteroids around each crystal (reuses the asteroid look)
  const rockGeo = asteroids.mesh.geometry, per = 10;
  const rocks = new THREE.InstancedMesh(rockGeo, asteroids.mesh.material, list.length * per); rocks.frustumCulled = false;
  const rockList = [];
  list.forEach(t => { for (let k = 0; k < per; k++) {
    const a = r() * Math.PI * 2, b = (r() - 0.5) * 1.6, rad = 38 + r() * 40;
    const pos = new V3(t.pos.x + Math.cos(a) * Math.cos(b) * rad, t.pos.y + Math.sin(b) * rad, t.pos.z + Math.sin(a) * Math.cos(b) * rad);
    const size = 5 + r() * 9; rockList.push({ pos, size, rot: new THREE.Euler(r() * 6, r() * 6, r() * 6), spin: new V3((r() - 0.5) * 0.8, (r() - 0.5) * 0.8, 0), alive: true, guard: true });
    col.setHSL(0.05 + r() * 0.05, 0.2, 0.3 + r() * 0.2); rocks.setColorAt(rockList.length - 1, col);
  } });
  space.add(mesh); space.add(rocks);
  // guard rocks join the normal asteroid list for crashes, but draw with their own mesh
  const omdUpdate = OMD.on && omdRocks(rocks, rockList);
  function update(dt, time) {
    for (let i = 0; i < list.length; i++) {
      const t = list[i]; t.spin += dt * 1.5; q.setFromEuler(new THREE.Euler(0, t.spin, 0.3)); sc.setScalar(t.alive ? 6 + Math.sin(time * 3 + i) * 0.8 : 0.0001);
      m4.compose(t.pos, q, sc); mesh.setMatrixAt(i, m4); t.glow.visible = t.alive;
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (omdUpdate) { omdUpdate(dt); return; }
    for (let i = 0; i < rockList.length; i++) {
      const a = rockList[i]; a.rot.x += a.spin.x * dt; a.rot.y += a.spin.y * dt; q.setFromEuler(a.rot); sc.setScalar(a.alive ? a.size : 0.0001);
      m4.compose(a.pos, q, sc); rocks.setMatrixAt(i, m4);
    }
    rocks.instanceMatrix.needsUpdate = true;
  }
  return { list, rockList, update };
})();
function beltTick(dt, time) {
  belts.update(dt, time);
  if (mode !== 'space') return;
  const s = ship, st = shipStats(), sp = s.g.position;
  for (const a of belts.rockList) {
    if (!a.alive) continue; const rr = a.size + 3.2;
    if (Math.abs(a.pos.x - sp.x) > rr || Math.abs(a.pos.z - sp.z) > rr || Math.abs(a.pos.y - sp.y) > rr) continue;
    if (a.pos.distanceToSquared(sp) < rr * rr) {
      a.alive = false; const dmg = (6 + Math.abs(s.vel) * 0.05 + a.size * 0.6) * (save.diff === 'apprentice' ? 0.6 : save.diff === 'stuntman' ? 1.3 : 1);
      s.hull -= dmg; s.vel *= 0.35; s.shake = 0.7; SFX.crash();
      toast(s.hull > 0 ? `Asteroid hit! Hull ${Math.max(0, Math.round(s.hull))}/${st.hullMax}` : 'Hull broken!', 'bad');
      setTimeout(() => { a.alive = true; }, 45000);
      if (s.hull <= 0) emergencyWarp();
      break;
    }
  }
  for (const t of belts.list) {
    if (!t.alive) continue;
    if (t.pos.distanceToSquared(sp) < 22 * 22) {
      t.alive = false; setTimeout(() => { t.alive = true; }, 180000);
      const k = save.diff === 'stuntman' ? 2 : 1, id = t.p.minerals[3], m = MINERALS[id], n = 3 * k, orbs = 2 * k;
      const first = addMineral(id, n); save.orbs += orbs; save.stats.crystals = (save.stats.crystals || 0) + 1; writeSave();
      SFX.orb(); for (let i = 0; i < 50; i++) trail.emit(t.pos, tmpB.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(80), t.hex);
      toast(`ASTEROID TREASURE! +${n} ${m.name}${first ? ' (NEW!)' : ''} and +${orbs} enchant orbs`, 'gold');
    }
  }
}

/* difficulty pickers (title screen + pause menu + Mission Log) */
function diffPickerHtml() {
  return DIFF_KEYS.map(k => { const d = DIFFS[k], on = (save.diff || 'explorer') === k;
    return `<button type="button" class="diffBtn${on ? ' on' : ''}" data-diff="${k}" aria-pressed="${on}" style="--dc:${d.col}"><span>${d.icon}</span><b>${d.name}</b></button>`; }).join('');
}
function renderDiffPickers() {
  document.querySelectorAll('.diffPick').forEach(el => { el.innerHTML = diffPickerHtml(); });
  document.querySelectorAll('.diffDesc').forEach(el => { el.textContent = diff().desc; });
  if (!$('logBox').hidden) renderLog();
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-diff]'); if (!b) return; audioInit(); SFX.place(); setDiff(b.dataset.diff); b.blur(); });

/* Mission Log */
function nextGoalText() {
  if (tutActive()) return 'Finish the tutorial on Earth.';
  for (let s = 0; s < SYSTEMS.length; s++) if (!sysDone(s)) {
    const t = sysTodoText(s);
    return `${SYSTEMS[s].name} System: ${t}. Then the warp gate to ${SYSTEMS[s + 1] ? SYSTEMS[s + 1].name : 'the Edge Gate'} opens.`;
  }
  return save.leftGalaxy ? 'You left the galaxy! Explore new galaxies with a new galaxy seed on the title screen.' : 'Every system is done! Fly to the Edge Gate and leave the galaxy.';
}
function renderLog() {
  const st = save.stats, bossTotal = PLANETS.filter(p => p.boss).length;
  const tiles = [['⏱️', 'Time played', fmtTime(st.time)], ['💀', 'Knock-outs', st.deaths], ['👑', 'Bosses beaten', st.bosses],
    ['🏡', 'Villages saved', `${save.saved.length}/${bossTotal}`], ['🪐', 'Planets explored', `${save.visited.length}/${PLANETS.length}`], ['💎', 'Minerals found', `${mineralsFound()}/${MINERALS.length}`],
    ['☄️', 'Asteroid treasures', st.crystals || 0], ['✨', 'Reward Multipliers', save.rmult]];
  const sys = SYSTEMS.map((sy, s) => { const n = sysCount(s), tot = sy.planets.length, open = sysOpen(s);
    return `<div class="logSys${open ? '' : ' locked'}"><span>${open ? (n === tot ? '✅' : '🟢') : '🔒'} ${escapeHtml(sy.name)}</span><div class="bar"><i style="width:${n / tot * 100}%;background:${SUN_COLORS[s % SUN_COLORS.length]}"></i></div><b>${n}/${tot}</b></div>`; }).join('');
  const tough = PLANETS.filter(p => bossLosses(p) > 0 && !save.saved.includes(p.id)).sort((a, b) => bossLosses(b) - bossLosses(a)).slice(0, 3)
    .map(p => { const n = bossLosses(p), lv = mercyLevel(p); return `<li>${escapeHtml(p.theme.boss.name)} on ${escapeHtml(p.name)}: ${n} tr${n > 1 ? 'ies' : 'y'}${lv ? ` · <span class="good">easier now (${lv === 2 ? 'much ' : ''}weaker)</span>` : ` · gets easier after ${5 - n % 5} more`}</li>`; }).join('');
  $('logBody').innerHTML = `
    <div class="logGoal"><div class="lbl">Next goal</div>${escapeHtml(nextGoalText())}</div>
    <div class="logTiles">${tiles.map(t => `<div class="logTile"><span>${t[0]}</span><b>${t[2]}</b><small>${t[1]}</small></div>`).join('')}</div>
    <h4>Solar systems</h4><div class="logSystems">${sys}</div>
    ${tough ? `<h4>Tough bosses</h4><ul class="logTough">${tough}</ul>` : ''}
    <h4>Difficulty</h4><div class="diffPick"></div><div class="diffDesc sub"></div>
    <div class="row" style="justify-content:flex-start;margin-top:8px">
      <button class="btn${save.rmult && !rmultOn() ? '' : ' ghost'}" id="bUseRm" type="button" ${save.rmult && !rmultOn() ? '' : 'disabled'}>${rmultOn() ? `x2 mining on · ${fmtTime(save.rmultT)}` : `Use Reward Multiplier (X) · ${save.rmult} left`}</button>
    </div>`;
  $('logBody').querySelector('.diffPick').innerHTML = diffPickerHtml(); $('logBody').querySelector('.diffDesc').textContent = diff().desc;
  $('bUseRm').onclick = () => { if (mode !== 'planet') { toast('Use it when you land on a planet. The timer only runs on planets.'); } useRmult(); };
}
function openLog() { renderLog(); showSheet('logBox'); }

/* 2.0 celebration splash */
function showWhatsNew() { if (save.seen21) return; $('newBox').hidden = false; }
function closeWhatsNew() { $('newBox').hidden = true; save.seen20 = save.seen21 = true; writeSave(); }

addEventListener('keydown', e => {
  if (e.repeat || (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA'))) return;
  if (!$('newBox').hidden && (e.code === 'Enter' || e.code === 'Escape')) { e.stopImmediatePropagation(); closeWhatsNew(); return; }
  if (mode !== 'space' && mode !== 'planet') return;
  if (e.code === 'KeyJ') { e.stopImmediatePropagation(); if (!$('logBox').hidden) { hideSheet('logBox'); requestLock(); } else if (!uiOpen()) openLog(); }
  if (e.code === 'KeyX' && !uiOpen() && !CHAT.open) { e.stopImmediatePropagation(); if (mode === 'planet') useRmult(); else toast('Land on a planet first. The Reward Multiplier timer only runs on planets.'); }
}, true);
