/* ================= SAVED + SHARED BUILDS (2.1) =================
   Every change to a planet's ground (mining holes, blocks, build pieces, crew builds) is an "edit":
   cell index -> block type, plus who made it. Your own edits are saved on this computer for each
   planet, so your builds are still there when you come back. In a lobby, everyone sends their own
   edits to everyone (also the ones made before a friend joined), and new edits are sent as they happen.
   Friends' edits are only kept while the lobby is open. Only the builder can break a build,
   unless both players have PvP on. */
const EDIT_KEY = 'galaxy-beyond-edits-';
const EDITS = new Map();   // planet id -> Map(cell index -> [type, owner uid])
const ESYNC = { out: new Map(), sendT: 0, sent: new Set(), loaded: false, full: [] };
function myUid() {
  if (!save.uid) { save.uid = Math.random().toString(36).slice(2, 10); queueSave(); }
  return save.uid;
}
function planetEdits(pid) { let m = EDITS.get(pid); if (!m) EDITS.set(pid, m = new Map()); return m; }
// "idx:type,idx:type" in base 36 keeps the save small
function packEdits(list) { return list.map(([i, t]) => i.toString(36) + ':' + t.toString(36)).join(','); }
function unpackEdits(s) {
  const out = []; if (typeof s !== 'string' || !s) return out;
  for (const part of s.split(',')) {
    const k = part.indexOf(':'); if (k < 1) continue;
    const i = parseInt(part.slice(0, k), 36), t = parseInt(part.slice(k + 1), 36);
    if (i >= 0 && i < W * H * D && t >= 0 && t < 256) out.push([i, t]);
  }
  return out;
}
function loadEdits() {
  if (ESYNC.loaded) return; ESYNC.loaded = true;
  let all = null; try { all = JSON.parse(localStorage.getItem(EDIT_KEY + GALAXY_SEED)); } catch (e) { }
  if (!all || typeof all !== 'object') return;
  const me = myUid();
  for (const pid in all) { const m = planetEdits(+pid); for (const [i, t] of unpackEdits(all[pid])) m.set(i, [t, me]); }
}
function writeEdits() {
  const me = myUid(), all = {};
  for (const [pid, m] of EDITS) { const mine = []; for (const [i, e] of m) if (e[1] === me) mine.push([i, e[0]]); if (mine.length) all[pid] = packEdits(mine); }
  try { localStorage.setItem(EDIT_KEY + GALAXY_SEED, JSON.stringify(all)); }
  catch (e) { if (!ESYNC.warned) { ESYNC.warned = true; toast('Your computer is out of save space, so some builds may not be saved.', 'bad'); } }
}
// save at most every 1.5 seconds (and right away when the page closes)
function flushEdits(now) {
  if (!ESYNC.dirty) return;
  const t = performance.now(); if (!ESYNC.dirtyT) ESYNC.dirtyT = t;
  if (now || t - ESYNC.dirtyT > 1500) { ESYNC.dirty = false; ESYNC.dirtyT = 0; writeEdits(); }
}
window.addEventListener('pagehide', () => flushEdits(true));
document.addEventListener('visibilitychange', () => { if (document.hidden) flushEdits(true); });
// enterPlanet calls this right after the ground is made
function applyPlanetEdits() {
  loadEdits();
  if (!P.base) P.base = P.world.slice(); // the planet's own ground, before anyone changed it
  const m = EDITS.get(P.p.id); if (!m) return;
  for (const [i, e] of m) P.world[i] = e[0];
}
// THE way to change the ground: sets the block, remembers who did it, and tells the lobby
function worldEdit(x, y, z, t) {
  if (x < 0 || z < 0 || x >= W || z >= D || y < 0 || y >= H) return;
  const i = idx(x, y, z); P.world[i] = t;
  planetEdits(P.p.id).set(i, [t, myUid()]);
  if (NET.mode) { let o = ESYNC.out.get(P.p.id); if (!o) ESYNC.out.set(P.p.id, o = new Map()); o.set(i, t); }
  ESYNC.dirty = true;
}
// who owns this block? (null = the planet's own ground, or you)
function blockOwner(x, y, z) {
  if (!P) return null;
  const m = EDITS.get(P.p.id); if (!m) return null;
  const e = m.get(idx(x, y, z)); if (!e || !e[0] || e[1] === myUid()) return null;
  let name = 'a friend', pvp = false;
  for (const [, pe] of NET.peers) if (pe.st.u === e[1]) { name = pe.st.n; pvp = !!pe.st.pvp; }
  return { uid: e[1], name, pvp };
}
// can I break this block? shows a message when not
function canBreak(x, y, z) {
  if (P && P.p.race) return false; // 2.1.4: the race track stays perfect
  const o = blockOwner(x, y, z); if (!o) return true;
  if (NET.pvp && o.pvp) return true;
  if (nowT - (ESYNC.toastT || -9) > 2.5) { ESYNC.toastT = nowT; toast(`That's ${o.name}'s build. Only they can break it (or turn PvP on together with P).`, 'bad'); }
  return false;
}

/* ---- lobby messages ---- */
// edits from other players: [{p: planet, e: "packed", o: owner uid}]
function onPeerEdits(list, fromSeed) {
  if (!Array.isArray(list) || (fromSeed | 0) !== GALAXY_SEED) return;
  loadEdits();
  const me = myUid(), touched = [];
  for (const it of list.slice(0, 200)) {
    if (!it || typeof it !== 'object') continue;
    const pid = it.p | 0, owner = String(it.o || '').slice(0, 16);
    if (!owner || owner === me) continue;
    const m = planetEdits(pid), here = P && mode === 'planet' && P.p.id === pid;
    for (const [i, t] of unpackEdits(it.e)) {
      m.set(i, [t, owner]);
      if (here && P.world[i] !== t) { P.world[i] = t; touched.push(i); }
    }
  }
  if (touched.length) remeshCells(touched);
}
function remeshCells(list) {
  const done = new Set();
  for (const i of list) {
    const x = i % W, z = Math.floor(i / W) % D, k = (x >> 2) + ',' + (z >> 2); // idx = x + z*W + y*W*D
    if (done.has(k)) continue; done.add(k); rebuildMeshes(x, z);
  }
  // a friend built where I'm standing: pop up on top
  let n = 0; while (collides(PL.pos.x, PL.pos.y, PL.pos.z) && n++ < 20) PL.pos.y += 1;
}
// all my own edits, cut into pieces small enough for one network message
function myEditPacks() {
  loadEdits();
  const me = myUid(), out = [];
  for (const [pid, m] of EDITS) {
    let chunk = [];
    for (const [i, e] of m) { if (e[1] !== me) continue; chunk.push([i, e[0]]); if (chunk.length >= 3000) { out.push({ p: pid, e: packEdits(chunk), o: me }); chunk = []; } }
    if (chunk.length) out.push({ p: pid, e: packEdits(chunk), o: me });
  }
  return out;
}
function sendEdits(list) {
  if (!list.length) return;
  for (let k = 0; k < list.length; k += 4) {
    const msg = { ed: list.slice(k, k + 4), g: GALAXY_SEED };
    if (NET.mode === 'peer') {
      if (NET.hostConn && NET.hostConn.open) NET.hostConn.send(msg);
      for (const c of NET.conns) if (c.open) c.send(Object.assign({ id: NET.id }, msg));
    }
  }
}
// called from netTick
function editSyncTick(dt) {
  flushEdits(false);
  if (!NET.mode) { ESYNC.out.clear(); return; }
  // someone new: send them everything I built (PeerJS goes through the host, so everyone gets it)
  const canSend = id => NET.mode !== 'peer' || (NET.host ? NET.conns.some(c => c.peer === id && c.open) : NET.hostConn && NET.hostConn.open);
  for (const [id] of NET.peers) if (!ESYNC.sent.has(id) && canSend(id)) { ESYNC.sent.add(id); ESYNC.full = myEditPacks(); }
  if (ESYNC.full.length && NET.mode === 'peer') { sendEdits(ESYNC.full.splice(0, 8)); }
  ESYNC.sendT -= dt;
  if (ESYNC.sendT <= 0 && ESYNC.out.size) {
    ESYNC.sendT = 0.15;
    const me = myUid(), list = [];
    for (const [pid, o] of ESYNC.out) list.push({ p: pid, e: packEdits([...o]), o: me });
    ESYNC.out.clear();
    if (NET.mode === 'peer') sendEdits(list);
    else ESYNC.recent.push({ t: nowT, s: ++ESYNC.seq, l: list });
  }
}
// claude.ai room: no direct messages, so recent edits ride in the shared state for a few seconds
ESYNC.recent = []; ESYNC.seq = 0; ESYNC.seen = {};
function editsOutgoing() {
  ESYNC.recent = ESYNC.recent.filter(r => nowT - r.t < 4);
  return ESYNC.recent.map(r => ({ s: r.s, l: r.l }));
}
function editsIncoming(id, st, raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.ed)) return;
  const seen = ESYNC.seen[id] || (ESYNC.seen[id] = new Set());
  for (const r of raw.ed.slice(0, 8)) {
    if (!r || seen.has(r.s)) continue; seen.add(r.s);
    onPeerEdits(r.l, st.g);
  }
  if (seen.size > 300) ESYNC.seen[id] = new Set([...seen].slice(-100));
}
// lobby closed: forget friends' builds (you keep your own)
function forgetPeerEdits() {
  const me = myUid(), touched = [];
  for (const [pid, m] of EDITS) for (const [i, e] of m) if (e[1] !== me) {
    m.delete(i);
    if (P && mode === 'planet' && P.p.id === pid) touched.push(i);
  }
  ESYNC.sent.clear(); ESYNC.full = [];
  if (touched.length && P && P.base) { // put the planet's own ground back
    for (const i of touched) P.world[i] = P.base[i];
    applyPlanetEdits(); remeshCells(touched);
  }
}
