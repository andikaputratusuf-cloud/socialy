// Pencarian lagu lewat YouTube Music (cara yang sama dengan proyek Sonara).
let client;
async function yt() {
  client ||= (async () => {
    const { default: YTMusic } = await import('ytmusic-api');
    const c = new YTMusic();
    await c.initialize({ GL: 'ID', HL: 'en' });
    return c;
  })().catch(e => { client = null; throw e; });
  return client;
}
const thumb = (list, id) => {
  const url = [...(list || [])].sort((a, b) => (b.width || 0) - (a.width || 0))[0]?.url;
  return url ? url.replace(/=w\d+-h\d+[^&]*/, '=w226-h226-l90-rj') : `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
};
module.exports = async (req, res) => {
  const q = String(req.query.q || '').trim().slice(0, 100);
  if (!q) return res.status(200).json({ results: [] });
  try {
    const songs = await (await yt()).searchSongs(q);
    res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');
    res.status(200).json({
      results: songs.slice(0, 25).map(s => ({ id: s.videoId, title: s.name, artist: s.artist?.name || '', dur: s.duration || 0, thumb: thumb(s.thumbnails, s.videoId) }))
    });
  } catch (e) {
    console.error(e);
    res.status(502).json({ error: 'Pencarian lagu sedang tidak tersedia', results: [] });
  }
};
