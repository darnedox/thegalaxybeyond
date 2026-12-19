/* ================= ONLINE LOBBY =================
   Two adapters share one tiny protocol: each player shares its own state ~10x a second.
   - claude.ai artifact: the platform "room" (signed-in viewers of this page)
   - any static host (GitHub Pages): PeerJS, host id "tgbeyond-<code>", host relays to everyone (star) */
const NET = { mode: null, code: null, id: null, peers: new Map(), hits: [], seq: 0, seen: {}, pvp: false, sendT: 0, room: null, peer: null, conns: [], hostConn: null, host: false, joinWhy: null, chat: [], cseen: {} };
const roomApi = (window.claude && typeof window.claude.use === 'function') ? window.claude.use('room').catch(() => null) : Promise.resolve(null);
function netStatus(msg, cls = '') { const el = $('netStatus'); el.className = 'sub ' + cls; el.textContent = msg; }
function netBadge() {
  const b = $('netBadge'); if (!NET.mode) { b.hidden = true; return; }
  b.hidden = false; b.textContent = NET.peers.size ? `Lobby ${NET.code} · connected · ${NET.peers.size + 1} players` : `Lobby ${NET.code} · waiting for friends…`;
}
function myState() {
  const s = { n: save.name || 'Pilot', u: myUid(), g: GALAXY_SEED, h: save.hero, m: mode === 'planet' ? 'p' : 's', pvp: NET.pvp ? 1 : 0, co: cosState(), pt: petState(), kt: kartState(), dc: decalState(), of: outfitState() };
  if (mode === 'planet' && P) { Object.assign(s, { p: P.p.id, x: +PL.pos.x.toFixed(2), y: +PL.pos.y.toFixed(2), z: +PL.pos.z.toFixed(2), ry: +PL.yaw.toFixed(2), hp: Math.round(PL.hp), mv: +Math.hypot(PL.vel.x, PL.vel.z).toFixed(1) }); }
  else { const q = ship.g.quaternion, p = ship.g.position; Object.assign(s, { x: Math.round(p.x), y: Math.round(p.y), z: Math.round(p.z), q: [+q.x.toFixed(3), +q.y.toFixed(3), +q.z.toFixed(3), +q.w.toFixed(3)] }); }
  NET.hits = NET.hits.filter(h => nowT - h.t < 1.2); s.hits = NET.hits.map(h => ({ to: h.to, d: h.d, s: h.s }));
  const c = chatOutgoing(); if (c.length) s.c = c;
  if (NET.mode === 'room') { const e = editsOutgoing(); if (e.length) s.ed = e; }
  Object.assign(s, partyNetState());
  return s;
}
function cleanState(st) {
  if (!st || typeof st !== 'object') return null;
  const num = v => (typeof v === 'number' && isFinite(v) ? v : 0);
  const out = { n: cleanName(String(st.n || 'Pilot')) || 'Pilot', h: clamp(num(st.h) | 0, 0, HEROES.length - 1), m: st.m === 'p' ? 'p' : 's', pvp: st.pvp ? 1 : 0, g: (num(st.g) | 0) || CLASSIC_SEED, p: num(st.p) | 0, x: num(st.x), y: num(st.y), z: num(st.z), ry: num(st.ry), hp: num(st.hp), mv: clamp(num(st.mv), 0, 12) };
  out.co = Array.isArray(st.co) ? [clamp(num(st.co[0]) | 0, -1, HATS.length - 1), st.co[1] ? 1 : 0] : [-1, 0];
  out.pt = Array.isArray(st.pt) ? st.pt.slice(0, PET_KINDS.length).filter(p => Array.isArray(p)).map(p => [clamp(num(p[0]) | 0, 0, PET_KINDS.length - 1), clamp(num(p[1]) | 0, 0, OUTFITS.length)]) : [];
  out.kt = num(st.kt) >= 100 ? clamp(num(st.kt) | 0, 100, 99 + SUPERCARS.length * 32) : clamp(num(st.kt) | 0, 0, KART_COLORS.length);
  out.u = String(st.u || '').replace(/[^a-z0-9]/g, '').slice(0, 16);
  if (Array.isArray(st.q) && st.q.length === 4) out.q = st.q.map(num);
  out.hits = Array.isArray(st.hits) ? st.hits.slice(0, 20).filter(h => h && typeof h === 'object').map(h => ({ to: String(h.to || ''), d: clamp(num(h.d), 0, 200), s: num(h.s) })) : [];
  out.c = Array.isArray(st.c) ? st.c.slice(0, 4).filter(c => c && typeof c === 'object').map(c => ({ s: num(c.s), m: String(c.m || '').slice(0, CHAT_MAX) })) : [];
  out.dc = Array.isArray(st.dc) ? [clamp(num(st.dc[0]) | 0, 0, (1 << DECALS.length) - 1), clamp(num(st.dc[1]) | 0, 0, 99), clamp(num(st.dc[2]) | 0, 0, GLOWS.length - 1), clamp(num(st.dc[3]) | 0, 0, WHEELS.length - 1)] : [0, 0, 0, 0];
  out.of = Array.isArray(st.of) ? [clamp(num(st.of[0]) | 0, -1, SHIRTS.length - 1), clamp(num(st.of[1]) | 0, -1, PANTS.length - 1), clamp(num(st.of[2]) | 0, 0, CLOTH_COLORS.length - 1), clamp(num(st.of[3]) | 0, 0, CLOTH_COLORS.length - 1)] : [-1, -1, 0, 0];
  partyNetClean(st, out);
  return out;
}
function onPeerState(id, raw) {
  const st = cleanState(raw); if (!st || id === NET.id) return;
  const known = NET.peers.has(id);
  NET.peers.set(id, { st, t: nowT });
  if (!known) { toast(`${st.n} joined the lobby!`, 'good'); netBadge(); if (st.g !== GALAXY_SEED) setTimeout(() => toast(`${st.n} is in galaxy seed ${st.g}, you are in ${GALAXY_SEED}. Use the same seed (New galaxy on the title screen) to explore planets together!`, 'gold'), 1500); }
  chatIncoming(id, st); editsIncoming(id, st, raw); partyNetIncoming(id, st);
  // PvP hits aimed at me (only counts when both players turned PvP on)
  const seen = NET.seen[id] || (NET.seen[id] = new Set());
  for (const h of st.hits) {
    if (h.to !== NET.id || seen.has(h.s)) continue; seen.add(h.s);
    if (NET.pvp && st.pvp && mode === 'planet' && P && st.g === GALAXY_SEED && st.p === P.p.id) hurtPlayer(h.d, `${st.n} hit you!`, true);
  }
  if (seen.size > 200) NET.seen[id] = new Set([...seen].slice(-100));
}
function dropPeer(id) {
  const pe = NET.peers.get(id); if (!pe) return; NET.peers.delete(id);
  toast(`${pe.st.n} left the lobby.`); netBadge();
  const rs = remoteShips.get(id); if (rs) { space.remove(rs.g); remoteShips.delete(id); }
}

/* ---- adapter 1: claude.ai room ---- */
async function roomConnect(code) {
  const room = await roomApi; if (!room) return false;
  try {
    const r = await room.join('galaxy-' + code); NET.room = r; NET.mode = 'room'; NET.code = code;
    const me = r.peers().find(p => p.isMe); NET.id = me ? me.peer : 'me';
    r.onPeers(ch => {
      const mine = ch.peers.find(p => p.isMe); if (mine) NET.id = mine.peer;
      for (const p of ch.peers) if (!p.isMe && !p.sameTab && p.presence && p.presence.st) onPeerState(p.peer, p.presence.st);
      for (const p of ch.left) dropPeer(p.peer);
    });
    return true;
  } catch (e) { return false; }
}

/* ---- adapter 2: PeerJS (for GitHub Pages or any static host) ---- */
// Extra relay (TURN) servers help when home/school networks block direct connections.
const PEER_OPTS = { debug: 0, config: { iceServers: [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] },
  { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' },
  { urls: ['turn:openrelay.metered.ca:80', 'turn:openrelay.metered.ca:443', 'turn:openrelay.metered.ca:443?transport=tcp'], username: 'openrelayproject', credential: 'openrelayproject' }
] } };
function peerAvailable() { return typeof window.Peer === 'function'; }
function watchIce(c, onFail) {
  c.on('iceStateChanged', s => { if (s === 'failed') onFail(); });
}
function hostWire(c) {
  c.on('open', () => { if (!NET.conns.includes(c)) NET.conns.push(c); });
  c.on('data', d => {
    if (!d || typeof d !== 'object') return;
    if (d.ed) { onPeerEdits(d.ed, d.g); for (const o of NET.conns) if (o !== c && o.open) o.send({ id: c.peer, ed: d.ed, g: d.g }); return; } // builds: relay
    onPeerState(c.peer, d.st);
    for (const o of NET.conns) if (o !== c && o.open) o.send({ id: c.peer, st: d.st }); // relay
  });
  const bye = () => { if (!NET.conns.includes(c)) return; NET.conns = NET.conns.filter(x => x !== c); dropPeer(c.peer); for (const o of NET.conns) if (o.open) o.send({ id: c.peer, gone: 1 }); };
  c.on('close', bye); c.on('error', bye);
}
function peerHost(code) {
  return new Promise(res => {
    const pr = new Peer('tgbeyond-' + code, PEER_OPTS); let done = false;
    const finish = ok => { if (done) return; done = true; if (!ok) { try { pr.destroy(); } catch (e) { } } res(ok); };
    pr.on('open', id => { NET.peer = pr; NET.mode = 'peer'; NET.host = true; NET.code = code; NET.id = id; finish(true); });
    pr.on('error', err => { if (!done) finish(false); else if (err && err.type === 'network') netNote('Lost the lobby server. Trying again…'); });
    pr.on('disconnected', () => { if (NET.peer === pr && !pr.destroyed) setTimeout(() => { try { pr.reconnect(); } catch (e) { } }, 1500); });
    pr.on('connection', c => hostWire(c));
    setTimeout(() => finish(false), 15000);
  });
}
function peerJoin(code) {
  return new Promise(res => {
    const pr = new Peer(PEER_OPTS); let done = false;
    const finish = (ok, why) => {
      if (done) return; done = true;
      if (!ok) { try { pr.destroy(); } catch (e) { } NET.joinWhy = why; }
      res(ok);
    };
    pr.on('open', id => {
      netStatus(`Found the game server. Looking for lobby ${code}…`);
      const c = pr.connect('tgbeyond-' + code, { reliable: true, serialization: 'json' });
      watchIce(c, () => finish(false, 'blocked'));
      c.on('open', () => { if (done) { try { c.close(); } catch (e) { } return; } NET.peer = pr; NET.hostConn = c; NET.mode = 'peer'; NET.host = false; NET.code = code; NET.id = id; finish(true); });
      c.on('data', d => { if (!d || typeof d !== 'object') return; if (d.ed) onPeerEdits(d.ed, d.g); else if (d.gone) dropPeer(String(d.id)); else onPeerState(String(d.id || 'host'), d.st); });
      c.on('close', () => { if (NET.hostConn !== c) return; toast('The host left. Lobby closed.', 'bad'); NET.peers.forEach((_, id) => dropPeer(id)); NET.mode = null; NET.hostConn = null; netBadge(); forgetPeerEdits(); });
      netStatus(`Connecting to lobby ${code}… (this can take up to 20 seconds)`);
    });
    pr.on('error', err => finish(false, err && err.type === 'peer-unavailable' ? 'nolobby' : (err && (err.type === 'network' || err.type === 'server-error' || err.type === 'socket-error')) ? 'server' : 'blocked'));
    setTimeout(() => finish(false, 'blocked'), 25000);
  });
}
function netNote(msg) { const el = $('netStatus'); if (el) el.textContent = msg; }

/* ---- buttons ---- */
// the lobby code is also the galaxy seed: if it's a different galaxy, warp there first (page reload), then connect
function warpForLobby(code, role) {
  if (+code === GALAXY_SEED) return false;
  netStatus(`Warping to galaxy ${code}…`);
  try { writeSave(); localStorage.setItem('galaxy-beyond-lobby', JSON.stringify({ code, role })); } catch (e) { return false; }
  setTimeout(() => location.reload(), 300); return true;
}
async function netHost(forced) {
  if (NET.mode) { netStatus(`You're already in lobby ${NET.code}.`, 'good'); return; }
  const typed = $('lobbyCode').value.replace(/\D/g, '').slice(0, 4);
  const code = forced || (typed.length === 4 && +typed >= 1000 ? typed : GALAXY_SEED >= 1000 && GALAXY_SEED <= 9999 ? String(GALAXY_SEED) : String(1000 + Math.floor(Math.random() * 9000)));
  if (typed.length && typed.length !== 4 || (typed.length === 4 && +typed < 1000)) { netStatus('Lobby codes are 4 digits, from 1000 to 9999.', 'warn'); return; }
  if (warpForLobby(code, 'host')) return;
  netStatus('Opening a lobby…');
  const ok = (await roomConnect(code)) || (peerAvailable() && await peerHost(code));
  if (ok) { netStatus(`Lobby code: ${code} (that's also your galaxy seed). Tell your friends to type it and press Join.`, 'good'); $('lobbyCode').value = code; netBadge(); }
  else netStatus('Could not open a lobby. Check your internet and try again. You can still play solo!', 'warn');
}
async function netJoin() {
  if (NET.mode) { netStatus(`You're already in lobby ${NET.code}.`, 'good'); return; }
  const code = $('lobbyCode').value.replace(/\D/g, '').slice(0, 4);
  if (code.length !== 4) { netStatus('Type the 4-digit lobby code first.', 'warn'); return; }
  if (warpForLobby(code, 'join')) return;
  netStatus('Connecting to the game server…'); NET.joinWhy = null;
  const ok = (await roomConnect(code)) || (peerAvailable() && await peerJoin(code));
  if (ok) { netStatus(`Connected to lobby ${code}! You're in galaxy ${code} with your friends. Press Start mission.`, 'good'); netBadge(); }
  else if (NET.joinWhy === 'nolobby') netStatus(`No lobby ${code} found. Check the code, and make sure the host still has the game open on the same website.`, 'warn');
  else if (NET.joinWhy === 'server') netStatus('Could not reach the game server. Check your internet and try again.', 'warn');
  else netStatus(`Found lobby ${code} but your networks would not connect. Try again, or try both on the same Wi-Fi.`, 'warn');
}
function netTick(dt) {
  editSyncTick(dt);
  if (!NET.mode) return;
  NET.sendT -= dt;
  if (NET.sendT <= 0 && mode !== 'title' && mode !== 'loading') {
    NET.sendT = 0.1; const st = myState();
    if (NET.mode === 'room' && NET.room) NET.room.presence({ st }).catch(() => { });
    else if (NET.mode === 'peer') {
      if (NET.hostConn && NET.hostConn.open) NET.hostConn.send({ st });
      for (const c of NET.conns) if (c.open) c.send({ id: NET.id, st });
    }
  }
  // remote ships in space
  for (const [id, pe] of NET.peers) {
    const st = pe.st, rs = remoteShips.get(id);
    if (st.m !== 's' || nowT - pe.t > 10) { if (rs) rs.g.visible = false; continue; }
    const o = remoteShip(id, st); o.g.visible = mode === 'space' || mode === 'ending';
    const k = 1 - Math.exp(-dt * 8); o.g.position.x += (st.x - o.g.position.x) * k; o.g.position.y += (st.y - o.g.position.y) * k; o.g.position.z += (st.z - o.g.position.z) * k;
    if (o.g.position.distanceTo(tmpA.set(st.x, st.y, st.z)) > 2000) o.g.position.set(st.x, st.y, st.z);
    if (st.q) { tmpQ.set(st.q[0], st.q[1], st.q[2], st.q[3]).normalize(); o.g.quaternion.slerp(tmpQ, k); }
  }
  // time out silent peers (PeerJS has no presence)
  for (const [id, pe] of NET.peers) if (nowT - pe.t > 20) dropPeer(id);
}
