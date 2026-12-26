const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { loadConfig, publicConfig } = require('../lib/config');
const { parseLink } = require('../lib/links');
const { buildDonationEvent } = require('../lib/donation');

const root = path.join(__dirname, '..');
const { tiers } = JSON.parse(fs.readFileSync(path.join(root, 'config.json'), 'utf8'));
const gift = (coins) => ({ name: 'Ayşe', coins, gift: 'Gül' });

test('gizli alanlar tarayıcıya gönderilmez', () => {
  const pub = publicConfig({ port: 3000, signApiKey: 'x', tiktokUsername: 'y' });
  assert.deepEqual(pub, { port: 3000 });
});

test("repodaki config.json'da kişisel alan yok", () => {
  const c = JSON.parse(fs.readFileSync(path.join(root, 'config.json'), 'utf8'));
  assert.equal('signApiKey' in c, false);
  assert.equal('tiktokUsername' in c, false);
});

test('ayar önceliği: config.json < config.local.json < ortam değişkeni', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'overlay-'));
  t.after(() => fs.rmSync(dir, { recursive: true }));
  fs.writeFileSync(path.join(dir, 'config.json'), '{"port":3000,"tiktokUsername":"a"}');
  assert.equal(loadConfig(dir, {}).tiktokUsername, 'a');
  fs.writeFileSync(path.join(dir, 'config.local.json'), '{"tiktokUsername":"b"}');
  assert.deepEqual(loadConfig(dir, {}), { port: 3000, tiktokUsername: 'b' });
  assert.equal(loadConfig(dir, { TIKTOK_USERNAME: 'c' }).tiktokUsername, 'c');
});

test('kademe: coin miktarına uyan en yüksek kademe seçilir', () => {
  assert.equal(buildDonationEvent(tiers, gift(0)), null);
  assert.equal(buildDonationEvent(tiers, gift(99)).type, 'confetti');
  const e = buildDonationEvent(tiers, gift(100));
  assert.equal(e.type, 'name');
  assert.equal(e.durationMs, 7000);
  assert.equal(buildDonationEvent(tiers, gift(5000)).repeat, 5);
});

test('ücretsiz modda küçük hediye de isim yazdırır, konfetisi kendi kademesinden gelir', () => {
  const e = buildDonationEvent(tiers, gift(1), true);
  assert.equal(e.type, 'name');
  assert.equal(e.confetti, 60);
});

test('müzik linkleri: YouTube biçimleri, mp3 ve geçersiz linkler', () => {
  const id = 'abcdefghijk';
  for (const u of [`https://www.youtube.com/watch?v=${id}`, `https://youtu.be/${id}?t=5`, `https://youtube.com/shorts/${id}`]) {
    assert.equal(parseLink(u).videoId, id);
  }
  assert.equal(parseLink('https://example.com/a.mp3').type, 'audio');
  assert.equal(parseLink('javascript:alert(1)'), null);
  assert.equal(parseLink('merhaba'), null);
});
