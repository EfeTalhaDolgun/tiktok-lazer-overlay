// TikTok LIVE hediye -> overlay köprüsü
// Hediye gelince overlay'e WebSocket ile event gönderir.
const path = require('path');
const http = require('http');
const express = require('express');
const { WebSocketServer } = require('ws');
const { TikTokLiveConnection, WebcastEvent, ControlEvent } = require('tiktok-live-connector');
const { loadConfig, publicConfig } = require('./lib/config');
const { parseLink } = require('./lib/links');
const { buildDonationEvent } = require('./lib/donation');

const config = loadConfig(__dirname);
const PORT = config.port || 3000;

// ---------- HTTP + WS ----------
const app = express();
app.use(express.static(path.join(__dirname, 'public')));
app.get('/config', (_req, res) => res.json(publicConfig(config)));

// Test: /test?name=Ahmet&coins=150
app.get('/test', (req, res) => {
  const name = String(req.query.name || 'Test Kullanıcı').slice(0, 40);
  const coins = Number(req.query.coins || 100);
  handleDonation({ name, coins, gift: 'Test', source: 'test' });
  res.json({ ok: true, name, coins });
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server });

// role: overlay (yayın ekranı) | panel (kontrol paneli)
function sendTo(role, obj) {
  const msg = JSON.stringify(obj);
  for (const c of wss.clients) if (c.readyState === 1 && c.role === role) c.send(msg);
}
const broadcast = (obj) => sendTo('overlay', obj);

// ---------- Ücretsiz mod ----------
let freeUntil = 0; // Date.now() zamanı
const freeLeft = () => Math.max(0, freeUntil - Date.now());
const freeMsg = () => ({ type: 'free', remainingMs: freeLeft() });
const sendFree = () => { sendTo('overlay', freeMsg()); sendTo('panel', freeMsg()); };

// ---------- Müzik (geçici oynatma listesi, sadece bellekte) ----------
const music = { list: [], index: -1, playing: false, volume: 60, loop: true, error: '' };
let nextId = 1;

async function fetchTitle(item) {
  try {
    if (item.type === 'youtube') {
      const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + item.videoId)}`);
      if (r.ok) { const j = await r.json(); item.title = j.title; }
    } else {
      item.title = decodeURIComponent(new URL(item.url).pathname.split('/').pop() || item.url);
    }
  } catch {}
  sendMusicState();
}

const current = () => music.list[music.index] || null;
function sendMusicState() { sendTo('panel', { type: 'musicState', ...music }); }
function playCurrent(keepError) {
  const it = current();
  if (!keepError) music.error = '';
  if (!it) { music.playing = false; sendTo('overlay', { type: 'music', action: 'stop' }); }
  else { music.playing = true; sendTo('overlay', { type: 'music', action: 'load', item: it, volume: music.volume }); }
  sendMusicState();
}
function step(dir, keepError) {
  if (!music.list.length) { music.index = -1; return playCurrent(keepError); }
  let i = music.index + dir;
  if (i >= music.list.length) i = music.loop ? 0 : -1;
  if (i < 0 && dir < 0) i = music.loop ? music.list.length - 1 : 0;
  music.index = i;
  playCurrent(keepError);
}

function handleMusicCmd(m) {
  switch (m.cmd) {
    case 'add': {
      const p = parseLink(m.url);
      if (!p) { music.error = 'Geçersiz link'; return sendMusicState(); }
      const item = { id: nextId++, title: m.url, ...p };
      music.list.push(item);
      fetchTitle(item);
      if (music.index === -1 && m.autoplay !== false) { music.index = music.list.length - 1; playCurrent(); }
      else sendMusicState();
      break;
    }
    case 'remove': {
      const i = music.list.findIndex(x => x.id === m.id);
      if (i < 0) return;
      music.list.splice(i, 1);
      if (i === music.index) { if (music.index >= music.list.length) music.index = music.loop && music.list.length ? 0 : -1; playCurrent(); }
      else { if (i < music.index) music.index--; sendMusicState(); }
      break;
    }
    case 'move': {
      const i = music.list.findIndex(x => x.id === m.id), j = i + m.dir;
      if (i < 0 || j < 0 || j >= music.list.length) return;
      const cur = current();
      [music.list[i], music.list[j]] = [music.list[j], music.list[i]];
      music.index = cur ? music.list.indexOf(cur) : -1;
      sendMusicState();
      break;
    }
    case 'playId': music.index = music.list.findIndex(x => x.id === m.id); playCurrent(); break;
    case 'next': step(1); break;
    case 'prev': step(-1); break;
    case 'pause': music.playing = false; sendTo('overlay', { type: 'music', action: 'pause' }); sendMusicState(); break;
    case 'resume':
      if (!current()) { music.index = music.list.length ? 0 : -1; return playCurrent(); }
      music.playing = true; sendTo('overlay', { type: 'music', action: 'resume' }); sendMusicState(); break;
    case 'volume':
      music.volume = Math.max(0, Math.min(100, Number(m.value) || 0));
      sendTo('overlay', { type: 'music', action: 'volume', volume: music.volume }); sendMusicState(); break;
    case 'loop': music.loop = !!m.value; sendMusicState(); break;
    case 'clear': music.list = []; music.index = -1; playCurrent(); break;
  }
}

// overlay'den gelen olaylar
function handleOverlayEvent(m) {
  if (m.ev === 'ended') step(1);
  else if (m.ev === 'error') {
    const it = current();
    console.log('Müzik çalınamadı:', it && (it.title || it.url), m.msg || '');
    music.error = `Çalınamadı: ${it ? it.title : ''} (${m.msg || 'hata'}) — sıradakine geçildi`;
    sendMusicState();
    const failed = music.index;
    setTimeout(() => { if (music.index === failed) step(1, true); }, 1500);
  } else if (m.ev === 'blocked') {
    music.error = 'Tarayıcı otomatik sesi engelledi: overlay sayfasına bir kez tıkla (OBS\'de gerekmez).';
    sendMusicState();
  }
}

wss.on('connection', (ws, req) => {
  ws.role = new URL(req.url, 'http://x').searchParams.get('role') || 'overlay';
  ws.send(JSON.stringify(freeMsg()));
  if (ws.role === 'overlay') {
    const it = current();
    if (it && music.playing) ws.send(JSON.stringify({ type: 'music', action: 'load', item: it, volume: music.volume }));
  } else {
    ws.send(JSON.stringify({ type: 'musicState', ...music }));
  }
  ws.on('message', (raw) => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (ws.role === 'panel' && m.cmd) handleMusicCmd(m);
    else if (ws.role === 'overlay' && m.ev) handleOverlayEvent(m);
  });
});

app.get('/free/start', (req, res) => {
  const min = Math.max(1, Number(req.query.minutes) || 60);
  freeUntil = Date.now() + min * 60000;
  console.log(`Ücretsiz mod başladı: ${min} dk`);
  sendFree(); res.json({ ok: true, remainingMs: freeLeft() });
});
app.get('/free/stop', (_req, res) => { freeUntil = 0; console.log('Ücretsiz mod durduruldu'); sendFree(); res.json({ ok: true }); });
app.get('/free/status', (_req, res) => res.json({ remainingMs: freeLeft() }));

// ---------- Kademe ----------
function handleDonation({ name, coins, gift, source }) {
  const free = freeLeft() > 0;
  const ev = buildDonationEvent(config.tiers, { name, coins, gift }, free);
  if (!ev) return;
  console.log(`[${source}] ${name} -> ${gift} (${coins} coin) => ${ev.type}` +
    (ev.type === 'name' ? ` | ${ev.durationMs}ms x${ev.repeat}` : '') + (free ? ' | ÜCRETSİZ' : '') + ` | konfeti ${ev.confetti}`);
  broadcast(ev);
}

// ---------- TikTok ----------
let conn = null;
let retryTimer = null;

function connectTikTok() {
  if (!config.tiktokUsername) {
    console.log('tiktokUsername ayarlı değil (config.local.json) — sadece test modu çalışıyor.');
    return;
  }
  const opts = {};
  if (config.signApiKey) opts.signApiKey = config.signApiKey;
  conn = new TikTokLiveConnection(config.tiktokUsername, opts);

  conn.on(WebcastEvent.GIFT, (data) => {
    const d = data.giftDetails || {};
    // Seri (streak) hediyelerde sadece seri bitince say
    if (d.giftType === 1 && !data.repeatEnd) return;
    const count = data.repeatCount || 1;
    const coins = (d.diamondCount || 0) * count;
    const u = data.user || {};
    const name = (config.laser.useNickname ? u.nickname : u.uniqueId) || u.uniqueId || 'Anonim';
    handleDonation({ name, coins, gift: `${d.giftName || data.giftId} x${count}`, source: 'tiktok' });
  });

  conn.on(ControlEvent.DISCONNECTED, () => {
    console.log('TikTok bağlantısı koptu, 15 sn sonra tekrar denenecek.');
    scheduleRetry();
  });
  conn.on(ControlEvent.ERROR, (e) => console.error('TikTok hata:', e?.message || e));

  conn.connect()
    .then((s) => console.log(`TikTok'a bağlandı (roomId: ${s.roomId})`))
    .catch((e) => {
      console.error('Bağlanılamadı (yayın açık mı?):', e?.message || e);
      scheduleRetry();
    });
}

function scheduleRetry() {
  clearTimeout(retryTimer);
  retryTimer = setTimeout(connectTikTok, 15000);
}

server.listen(PORT, () => {
  console.log(`Overlay:     http://localhost:${PORT}/`);
  console.log(`Kontrol paneli: http://localhost:${PORT}/panel.html`);
  connectTikTok();
});
