// Müzik linkini çözer: YouTube ya da doğrudan ses dosyası. Geçersizse null döner.
function parseLink(url) {
  url = String(url || '').trim();
  let u; try { u = new URL(url); } catch { return null; }
  const host = u.hostname.replace(/^www\.|^m\.|^music\./, '');
  let vid = null;
  if (host === 'youtu.be') vid = u.pathname.slice(1, 12);
  else if (host === 'youtube.com') {
    vid = u.searchParams.get('v');
    const m = u.pathname.match(/^\/(shorts|embed|live)\/([\w-]{11})/);
    if (!vid && m) vid = m[2];
  }
  if (vid && /^[\w-]{11}$/.test(vid)) return { type: 'youtube', videoId: vid, url };
  if (/^https?:$/.test(u.protocol)) return { type: 'audio', url };
  return null;
}

module.exports = { parseLink };
