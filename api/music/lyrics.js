// Lirik tersinkron dari LRCLIB (sumber yang sama dengan proyek Sonara).
function parse(lrc) {
  const out = [];
  for (const row of lrc.split(/\r?\n/)) {
    const times = [...row.matchAll(/\[(\d{1,3}):(\d{2}(?:\.\d{1,3})?)\]/g)];
    const text = row.replace(/\[[^\]]*\]/g, '').trim();
    if (text) times.forEach(m => out.push({ t: Number(m[1]) * 60 + Number(m[2]), text }));
  }
  return out.sort((a, b) => a.t - b.t);
}
module.exports = async (req, res) => {
  const title = String(req.query.title || '').replace(/\s*[([][^)\]]*[)\]]/g, '').trim().slice(0, 120);
  const artist = String(req.query.artist || '').split(/,|&|feat\.|ft\./i)[0].trim().slice(0, 80);
  const duration = Number(req.query.duration) || 0;
  if (!title) return res.status(200).json({ lines: [] });
  try {
    const url = new URL('https://lrclib.net/api/search');
    url.searchParams.set('track_name', title);
    if (artist) url.searchParams.set('artist_name', artist);
    const r = await fetch(url, { headers: { 'User-Agent': 'Socialy/1.0' }, signal: AbortSignal.timeout(6000) });
    const list = r.ok ? await r.json() : [];
    const synced = list.filter(x => x.syncedLyrics);
    // pilih versi yang durasinya paling dekat
    synced.sort((a, b) => Math.abs(a.duration - duration) - Math.abs(b.duration - duration));
    res.setHeader('Cache-Control', 's-maxage=86400');
    res.status(200).json({ lines: synced[0] ? parse(synced[0].syncedLyrics) : [] });
  } catch {
    res.status(200).json({ lines: [] });
  }
};
