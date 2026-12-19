/* ================= 2.1.9: RACING WITH FRIENDS + POWER-UPS =================
   - Friend races: when friends are on the same track, the race host (first player in the lobby list) presses F
     to start a 3-2-1 countdown for everyone there. The HUD shows live places (1st/2nd/3rd...) and a podium at the end.
     No computer racers: alone, you race the clock like before.
   - Power-up rings sit on every track. Drive through one to get a random power-up, use it with G (or a click).
     Hits (Zap Bolt, Honey Puddle, Bomb) work on friends in every race, no PvP needed.
   Net: my state carries rc (race progress), rs (start signal), hz (my hazards), hx (hazards I set off), zp (zaps). */
const POWERUPS = [
  { id: 'boost', icon: '🚀', name: 'Rocket Boost', tip: 'a huge burst of speed' },
  { id: 'shield', icon: '🫧', name: 'Bubble Shield', tip: 'blocks the next hit' },
  { id: 'hop', icon: '🐸', name: 'Frog Hop', tip: 'a giant jump, clears a gap without a pad' },
  { id: 'honey', icon: '🍯', name: 'Honey Puddle', tip: 'drop it behind you, it slows whoever drives in' },
  { id: 'zap', icon: '⚡', name: 'Zap Bolt', tip: 'spins out the racer just ahead of you' },
  { id: 'magnet', icon: '🧲', name: 'Space Magnet', tip: 'pulls you toward the racer just ahead' },
  { id: 'bomb', icon: '💣', name: 'Bomb', tip: 'drop it behind you, it spins out whoever touches it' },
];
const PARTY = { P: null, item: null, rings: [], ringT: {}, hz: [], hzSeq: 1, hx: [], zp: [], zseq: 1, rs: null, seenRs: new Set(), seenZ: new Set(), gone: new Set(), hzMesh: new Map(),
  race: null, // { seq, cd, racers: Set(ids), fin: 0, podium: false, endT }
  bubble: null, fx: [] };
KART.spinT = 0; KART.slowT = 0; KART.boostT = 0; KART.magnetT = 0; KART.shieldT = 0;

/* ---------- who is racing with me ---------- */
function partyFriends() { // peers on my race track right now, in karts or not
  const out = []; if (!P || !P.p.race) return out;
  for (const [id, pe] of NET.peers) { const st = pe.st; if (st.m === 'p' && st.p === P.p.id && st.g === GALAXY_SEED && nowT - pe.t < 5) out.push([id, st]); }
  return out;
}
function partyLeader() { const ids = [NET.id || 'me', ...partyFriends().map(f => f[0])].sort(); return ids[0]; }
function myProgress() {
  const R = P && P.race; if (!R) return 0; const T = curTrack(), c = T.S[R.i] ? T.S[R.i].c : 0;
  if (T.open) return c;
  const pre = R.sec === RACE_SECS - 1 && R.cps.size === 0 && R.lap <= 1; // still behind the start line
  return (Math.max(1, R.lap) - 1) * T.len + (pre ? c - T.len : c);
}
// live standings: finished racers by time, then the rest by distance
function partyStandings() {
  const PR = PARTY.race; if (!PR) return [];
  const list = [{ id: NET.id || 'me', n: save.name || 'You', me: true, fin: PR.fin, prog: myProgress() }];
  for (const [id, st] of partyFriends()) if (st.rc && st.rc[1] === PR.seq) list.push({ id, n: st.n, fin: st.rc[3], prog: st.rc[2] });
  return list.sort((a, b) => (a.fin && b.fin) ? a.fin - b.fin : a.fin ? -1 : b.fin ? 1 : b.prog - a.prog);
}
const ORD = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const MEDAL = ['🥇', '🥈', '🥉'];
function racerAhead() { // the racer just ahead of me (for Zap Bolt and Space Magnet)
  const s = partyStandings(), i = s.findIndex(r => r.me); if (i <= 0) return null;
  for (let k = i - 1; k >= 0; k--) { if (s[k].fin) continue; const r = P.remote.get(s[k].id); if (r) return { id: s[k].id, n: s[k].n, g: r.g }; }
  return null;
}

/* ---------- net ---------- */
function partyNetState() {
  const o = {};
  if (P && P.p.race && P.race) {
    const PR = PARTY.race; o.rc = [P.p.id, PR ? PR.seq : 0, +myProgress().toFixed(1), PR ? +PR.fin.toFixed(2) : 0];
    if (PARTY.rs && nowT - PARTY.rs.t < 2.5) o.rs = [PARTY.rs.seq, P.p.id];
    o.hz = PARTY.hz.map(h => [h.id, h.k === 'bomb' ? 1 : 0, +h.x.toFixed(1), +h.y.toFixed(1), +h.z.toFixed(1)]);
    PARTY.hx = PARTY.hx.filter(h => nowT - h.t < 3); if (PARTY.hx.length) o.hx = PARTY.hx.map(h => h.key);
    PARTY.zp = PARTY.zp.filter(z => nowT - z.t < 1.5); if (PARTY.zp.length) o.zp = PARTY.zp.map(z => [z.to, z.s]);
  }
  return o;
}
function partyNetClean(st, out) {
  const num = v => (typeof v === 'number' && isFinite(v) ? v : 0);
  if (Array.isArray(st.rc) && st.rc.length === 4) out.rc = st.rc.map(num);
  if (Array.isArray(st.rs) && st.rs.length === 2) out.rs = st.rs.map(num);
  out.hz = Array.isArray(st.hz) ? st.hz.slice(0, 12).filter(Array.isArray).map(h => [num(h[0]) | 0, h[1] ? 1 : 0, num(h[2]), num(h[3]), num(h[4])]) : [];
  out.hx = Array.isArray(st.hx) ? st.hx.slice(0, 12).map(k => String(k).slice(0, 80)) : [];
  out.zp = Array.isArray(st.zp) ? st.zp.slice(0, 8).filter(Array.isArray).map(z => [String(z[0] || '').slice(0, 80), num(z[1])]) : [];
}
function partyNetIncoming(id, st) {
  if (!P || !P.p.race || st.p !== P.p.id || st.g !== GALAXY_SEED) return;
  // the race host started a race on my track
  if (st.rs && st.rs[1] === P.p.id && !PARTY.seenRs.has(st.rs[0]) && !GP.on) { PARTY.seenRs.add(st.rs[0]); partyBegin(st.rs[0], id); }
  // somebody set off one of my bombs
  for (const k of st.hx) { const [own, hid] = k.split('#'); if (own === (NET.id || 'me')) PARTY.hz = PARTY.hz.filter(h => h.id !== +hid); PARTY.gone.add(k); }
  // zapped!
  for (const [to, s] of st.zp) { const key = id + '#' + s; if (to !== NET.id || PARTY.seenZ.has(key)) continue; PARTY.seenZ.add(key); partyBolt(P.remote.get(id), null); partySpin(`⚡ ${st.n} zapped you!`); }
}

/* ---------- starting a race together ---------- */
function partyTryStart() {
  if (!P || !P.p.race || GP.on || RACE_TRACKS[P.p.track].path) return;
  const fr = partyFriends(); if (!fr.length) { toast('Friend races need a friend on this track. Alone, just drive through the checkered line!'); return; }
  if (partyLeader() !== (NET.id || 'me')) { const l = fr.find(f => f[0] === partyLeader()); toast(`${l ? l[1].n : 'The race host'} starts the race. Get ready!`); return; }
  if (PARTY.race && PARTY.race.cd > 0) return;
  const seq = 1 + Math.floor(Math.random() * 1e9); PARTY.rs = { seq, t: nowT }; PARTY.seenRs.add(seq); partyBegin(seq, NET.id || 'me');
}
function partyBegin(seq, hostId, solo) {
  if (!solo) raceStart(); KART.on = true; PL.third = true;
  // line up on the grid: 3 across, rows going back
  const ids = solo ? [NET.id || 'me'] : [NET.id || 'me', ...partyFriends().map(f => f[0])].sort(), slot = Math.max(0, ids.indexOf(NET.id || 'me'));
  const T = curTrack(), n = T.S.length, j = T.open ? Math.max(0, startIdx(T) - 6 * Math.floor(slot / 3)) : (startIdx(T) - 6 * Math.floor(slot / 3) + n) % n, s = T.S[j], o = ((slot % 3) - 1) * 2.4;
  PL.pos.set(s.x - s.dz * o, RACE_G + Math.round(s.y) + 1.05, s.z + s.dx * o); PL.yaw = Math.atan2(-s.dx, -s.dz); P.race.i = j;
  PARTY.race = { seq, cd: 3.99, racers: new Set(ids), fin: 0, podium: false, endT: 0, host: hostId, lastCd: 4 };
  PARTY.item = null; PARTY.hz = []; KART.spinT = KART.slowT = KART.boostT = KART.magnetT = KART.shieldT = 0;
  banner(solo ? `${RACE_TRACKS[P.p.track].icon} ${RACE_TRACKS[P.p.track].name}` : '🏁 Friend race!', solo ? `Race this pathway to ${RACE_TRACKS[GP.idx + 1] ? RACE_TRACKS[GP.idx + 1].name : 'the next track'}! It counts in your Grand Prix time.` : `${ids.length} racers. Get ready…`, 1600);
}
function partyCountdown(dt) {
  const PR = PARTY.race; if (!PR || PR.cd <= 0) return;
  PR.cd -= dt; KART.v = 0; PL.vel.x = PL.vel.z = 0;
  const c = Math.ceil(PR.cd);
  if (c !== PR.lastCd) { PR.lastCd = c; if (c > 0) { banner(String(c), '', 700); SFX.orb(); } }
  if (PR.cd <= 0) { // GO for everyone at once, no need to cross the line first
    const R = P.race; R.run = true; R.t = 0; R.lap = 1; R.cps.clear(); R.maxC = curTrack().S[R.i].c; R.sec = Math.floor(curTrack().S[R.i].c / curTrack().len * RACE_SECS);
    SFX.rune(); banner('GO!', curTrack().open ? 'Race to the finish line!' : `Lap 1 of ${raceLaps()}`, 1200); raceMusicStart();
  }
}
// raceTick calls this when I cross the finish line
function partyFinished(t) {
  const PR = PARTY.race; if (!PR || PR.fin) return false; PR.fin = t; PR.endT = nowT;
  const s = partyStandings(), place = s.findIndex(r => r.me) + 1;
  if (s.length < 2) { PR.podium = true; PR.podT = nowT; return true; }
  setTimeout(() => banner(`${MEDAL[place - 1] || '🏁'} You finished ${ORD(place)}!`, `${fmtRace(t)} · ${s.length} racers`, 4000), 2600);
  return true;
}
function partyPodium() {
  const PR = PARTY.race; if (!PR || !PR.fin || PR.podium) return;
  const s = partyStandings(), all = s.every(r => r.fin);
  if (!all && nowT - PR.endT < 60) return; // wait for everyone (up to a minute)
  if (nowT - PR.endT < 5) return; // let your own finish banner show first
  PR.podium = true; PR.podT = nowT; SFX.win();
  banner('🏆 Podium', s.slice(0, 3).map((r, i) => `${MEDAL[i]} ${r.me ? 'You' : r.n}${r.fin ? ' ' + fmtRace(r.fin) : ''}`).join('   '), 7000);
}
function partyHud() {
  const PR = PARTY.race, fr = partyFriends(); let h = '';
  if (PR && PR.cd > 0) h = ` · 🚦 ${Math.ceil(PR.cd)}`;
  else if (PR && P.race.run || PR && PR.fin && !PR.podium) { const s = partyStandings(), i = s.findIndex(r => r.me); if (s.length > 1) h = ` · ${MEDAL[i] || '🏁'} <b>${ORD(i + 1)}</b> of ${s.length}`; }
  else if (fr.length && !GP.on && !RACE_TRACKS[P.p.track].path) { const l = partyLeader(); h = l === (NET.id || 'me') ? ` · 👥 Press <b>F</b> to start a race with ${fr.length} friend${fr.length > 1 ? 's' : ''}` : ` · 👥 Waiting for ${(fr.find(f => f[0] === l) || [0, { n: 'the host' }])[1].n} to press F`; }
  if (PARTY.item) h += ` · ${PARTY.item.icon} <b>${PARTY.item.name}</b> (G to use)`;
  return h;
}

/* ---------- power-up rings ---------- */
function ringMesh() {
  const g = new THREE.Group();
  const mat = stdMat('#ff5ad2', { emissive: '#ff5ad2', emissiveIntensity: 1.4, transparent: true, opacity: 0.85 });
  const t = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.22, 10, 40), mat); t.position.y = 2.4; g.add(t);
  const q = textSprite('?', '#ffffff', 1.6); q.position.y = 2.4; g.add(q);
  const glow = glowSprite('#ff7ae0', 6, 0.35); glow.position.y = 2.4; g.add(glow);
  g.userData.mat = mat; g.userData.q = q; return g;
}
function partyBuildRings() {
  PARTY.P = P; PARTY.rings.forEach(r => r.g.parent && r.g.parent.remove(r.g)); PARTY.rings = []; PARTY.ringT = {};
  PARTY.hzMesh.forEach(m => m.parent && m.parent.remove(m)); PARTY.hzMesh.clear(); PARTY.hz = []; PARTY.item = null; PARTY.race = null;
  if (!P || !P.p.race) return;
  const T = curTrack(), n = T.S.length;
  for (const f of [0.17, 0.42, 0.67, 0.88]) {
    let k = Math.floor(n * f);
    for (let tries = 0; tries < 200; tries++) { const c = T.S[k].c; if (!T.G.some(G => c > G.c - 25 && c < G.c2 + 12)) break; k = (k + 10) % n; }
    const s = T.S[k], g = ringMesh(); g.position.set(s.x, RACE_G + Math.round(s.y) + 0.6, s.z); g.rotation.y = Math.atan2(s.dx, s.dz); P.scene.add(g);
    PARTY.rings.push({ g, k });
  }
}
function partyRings(dt) {
  PARTY.rings.forEach((r, i) => {
    const ready = nowT > (PARTY.ringT[i] || 0); r.g.children[0].rotation.z += dt * 2; r.g.userData.mat.opacity = ready ? 0.85 : 0.2; r.g.userData.q.visible = ready;
    r.g.userData.mat.emissive.setHSL((nowT * 0.3 + i * 0.25) % 1, 1, 0.55);
    if (!ready || !KART.on || PARTY.item) return;
    const p = r.g.position; if (Math.hypot(PL.pos.x - p.x, PL.pos.z - p.z) < 3 && Math.abs(PL.pos.y - p.y) < 3.5) {
      PARTY.ringT[i] = nowT + 4;
      const pool = partyFriends().length ? POWERUPS : POWERUPS.filter(u => u.id === 'boost' || u.id === 'hop'); // alone, only the ones that help you
      PARTY.item = pool[Math.floor(Math.random() * pool.length)]; SFX.orb(); banner(`${PARTY.item.icon} ${PARTY.item.name}!`, `${PARTY.item.tip}. Press G to use.`, 1800);
    }
  });
}

/* ---------- using power-ups ---------- */
function partyUse() {
  const it = PARTY.item; if (!it || !KART.on || !P || !P.p.race) return;
  if (PARTY.race && PARTY.race.cd > 0) return;
  const back = (d) => _v.set(PL.pos.x + Math.sin(PL.yaw) * d, PL.pos.y - 0.9, PL.pos.z + Math.cos(PL.yaw) * d);
  if (it.id === 'boost') { KART.boostT = 2.2; KART.v = Math.max(KART.v, 26); SFX.rune(); }
  else if (it.id === 'shield') { KART.shieldT = 12; SFX.orb(); }
  else if (it.id === 'hop') { PL.vel.y = 13; PL.onGround = false; KART.v = Math.min(26, Math.max(KART.v, 19) + 4); SFX.jump ? SFX.jump() : SFX.rune(); }
  else if (it.id === 'honey' || it.id === 'bomb') { const p = back(3.2); PARTY.hz.push({ id: PARTY.hzSeq++, k: it.id, x: p.x, y: p.y, z: p.z, t: nowT }); if (PARTY.hz.length > 6) PARTY.hz.shift(); SFX.land(); }
  else if (it.id === 'zap' || it.id === 'magnet') {
    const a = racerAhead(); if (!a) { toast(`Nobody ahead of you to ${it.id === 'zap' ? 'zap' : 'pull toward'}! Keep it for later.`); return; }
    if (it.id === 'zap') { PARTY.zp.push({ to: a.id, s: PARTY.zseq++, t: nowT }); partyBolt(null, a.g); SFX.crash(); toast(`⚡ You zapped ${a.n}!`, 'good'); }
    else { KART.magnetT = 3; KART.magnetTo = a.id; SFX.rune(); toast(`🧲 Pulling toward ${a.n}!`, 'good'); }
  }
  PARTY.item = null; NET.sendT = 0;
}
function partySpin(msg) { // spin out (unless the bubble shield pops instead)
  if (KART.shieldT > 0) { KART.shieldT = 0; SFX.hit(); toast('🫧 Your Bubble Shield blocked it!', 'good'); return; }
  KART.spinT = 1.3; KART.boostT = KART.magnetT = 0; SFX.hit(); toast(msg, 'bad');
}
function partyBolt(fromR, toG) { // a quick lightning line between two karts
  const a = fromR ? fromR.g.position : PL.pos, b = toG ? toG.position : PL.pos; if (!a || !b) return;
  const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector3(a.x + (b.x - a.x) * t + (i % 8 ? (Math.random() - 0.5) * 1.2 : 0), a.y + 1 + (b.y - a.y) * t + (i % 8 ? Math.random() * 0.8 : 0), a.z + (b.z - a.z) * t + (i % 8 ? (Math.random() - 0.5) * 1.2 : 0))); }
  const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#fff36a', transparent: true }));
  P.scene.add(l); PARTY.fx.push({ o: l, t: 0, life: 0.45 });
  P.parts.burst(b.x, b.y + 1, b.z, '#fff36a', 18, 6);
}

/* ---------- hazards on the road (mine and my friends') ---------- */
function hazardMesh(bomb) {
  const g = new THREE.Group();
  if (bomb) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), stdMat('#202028', { metalness: 0.3, roughness: 0.4 })); b.position.y = 0.5; g.add(b);
    const f = glowSprite('#ff4a2a', 1.4, 0.9); f.position.y = 1.1; g.add(f); g.userData.spark = f;
  } else {
    const d = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.08, 24), stdMat('#ffb21a', { emissive: '#a86a00', emissiveIntensity: 0.4, roughness: 0.15 })); d.position.y = 0.05; g.add(d);
  }
  return g;
}
function partyHazards() {
  const me = NET.id || 'me', live = new Map();
  PARTY.hz = PARTY.hz.filter(h => nowT - h.t < 25);
  for (const h of PARTY.hz) live.set(me + '#' + h.id, { bomb: h.k === 'bomb', x: h.x, y: h.y, z: h.z, mine: true, t: h.t });
  for (const [id, st] of partyFriends()) for (const h of st.hz) live.set(id + '#' + h[0], { bomb: !!h[1], x: h[2], y: h[3], z: h[4] });
  for (const [k, m] of PARTY.hzMesh) if (!live.has(k) || PARTY.gone.has(k)) { m.parent && m.parent.remove(m); PARTY.hzMesh.delete(k); }
  for (const [k, h] of live) {
    if (PARTY.gone.has(k)) continue;
    let m = PARTY.hzMesh.get(k); if (!m) { m = hazardMesh(h.bomb); m.position.set(h.x, h.y, h.z); P.scene.add(m); PARTY.hzMesh.set(k, m); }
    if (h.bomb && m.userData.spark) m.userData.spark.material.opacity = 0.4 + 0.6 * Math.abs(Math.sin(nowT * 9));
    if (!KART.on || (h.mine && nowT - h.t < 1.5)) continue; // your own drop can't get you right away
    const d = Math.hypot(PL.pos.x - h.x, PL.pos.z - h.z), dy = PL.pos.y - h.y;
    if (dy < -0.6 || dy > 2) continue;
    if (h.bomb && d < 1.5) {
      PARTY.gone.add(k); PARTY.hx.push({ key: k, t: nowT }); if (h.mine) PARTY.hz = PARTY.hz.filter(x => me + '#' + x.id !== k);
      P.parts.burst(h.x, h.y + 0.6, h.z, '#ffb84a', 26, 8); P.parts.burst(h.x, h.y + 0.6, h.z, '#8a8a96', 18, 4); SFX.crash();
      partySpin('💣 BOOM! You hit a bomb!'); NET.sendT = 0;
    } else if (!h.bomb && d < 1.9) { if (KART.slowT <= 0.05 && KART.shieldT <= 0) toast('🍯 Sticky honey!', 'bad'); if (KART.shieldT <= 0) KART.slowT = 0.9; }
  }
}

/* ---------- every frame on a race track (kartTick calls this) ---------- */
function partyTick(dt) {
  if (!P || !P.p.race) return;
  if (PARTY.P !== P) partyBuildRings();
  partyCountdown(dt); partyRings(dt); partyHazards(); partyPodium();
  for (const k of ['spinT', 'slowT', 'boostT', 'magnetT', 'shieldT']) KART[k] = Math.max(0, KART[k] - dt);
  if (KART.spinT > 0) PL.yaw += 11 * dt;
  if (KART.magnetT > 0) { const r = P.remote.get(KART.magnetTo); if (r) { const want = Math.atan2(-(r.g.position.x - PL.pos.x), -(r.g.position.z - PL.pos.z)); let d = want - PL.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); PL.yaw += clamp(d, -1, 1) * 1.6 * dt; } }
  // bubble around me while the shield is up
  if (KART.shieldT > 0) {
    if (!PARTY.bubble || PARTY.bubble.parent !== P.scene) { PARTY.bubble = new THREE.Mesh(new THREE.SphereGeometry(1.6, 24, 16), new THREE.MeshBasicMaterial({ color: '#8ae8ff', transparent: true, opacity: 0.22, depthWrite: false })); P.scene.add(PARTY.bubble); }
    PARTY.bubble.visible = true; PARTY.bubble.position.set(PL.pos.x, PL.pos.y + 0.7, PL.pos.z);
  } else if (PARTY.bubble) PARTY.bubble.visible = false;
  PARTY.fx = PARTY.fx.filter(f => { f.t += dt; f.o.material.opacity = 1 - f.t / f.life; if (f.t >= f.life) { f.o.parent && f.o.parent.remove(f.o); return false; } return true; });
  if (PARTY.race && PARTY.race.podium && nowT - PARTY.race.podT > 8) PARTY.race = null;
}
// kartSteer asks: how fast may I go right now?
function partyMax(max) {
  if (PARTY.race && PARTY.race.cd > 0) return 0;
  if (KART.spinT > 0) return 0;
  if (KART.slowT > 0) return Math.min(max, 6);
  if (KART.boostT > 0) return 30;
  if (KART.magnetT > 0) return max + 7;
  return max;
}
