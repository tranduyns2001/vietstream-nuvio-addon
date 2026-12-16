'use strict';

const BaseProvider = require('./base');
const { mapImageUrl, cached, stripHtml, parseEpNum } = require('../utils');

// Nguồn TuTienTV (tutien.com.vn) — hoạt hình Trung Quốc (donghua).
// API JSON công khai:
//   GET /movies?page=N          -> mảng 30 phim (kèm tập mới nhất)
//   GET /search-movies?q=...    -> { success, data: [...] }
//   GET /movie/<slug>           -> { success, data: { ..., episodes: [...] } }
// Mỗi tập có m3u8Url2 là link HLS đầy đủ; m3u8Url là đường dẫn tương đối (không dùng).

const PAGE_SIZE = 30;

function unwrap(data) {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.data)) return data.data;
  return [];
}

function episodeUrl(ep) {
  if (!ep) return null;
  const u = ep.m3u8Url2 || null;
  return u && /^https?:\/\//i.test(u) ? u : null;
}

function splitGenres(g) {
  return String(g || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

class TutientvProvider extends BaseProvider {
  normalizeItem(it) {
    const cdn = this.cfg.cdnImage;
    return {
      slug: it.slug,
      name: it.title,
      originalName: it.title,
      year: it.year || undefined,
      type: Number(it.episodeCount) === 1 ? 'movie' : 'series',
      poster: mapImageUrl(it.thumbnailUrl2 || it.thumbnailUrl1, cdn),
      background: mapImageUrl(it.thumbnailUrl1 || it.thumbnailUrl2, cdn),
      description: stripHtml(it.description),
      genres: splitGenres(it.genre)
    };
  }

  toMeta(n) {
    return {
      id: `${this.prefix}${n.slug}`,
      type: n.type,
      name: n.name,
      poster: n.poster,
      posterShape: 'poster',
      background: n.background,
      releaseInfo: n.year ? String(n.year) : undefined,
      genres: n.genres && n.genres.length ? n.genres : undefined
    };
  }

  async search(q) {
    if (!q) return [];
    return cached(`tt:search:${q}`, 10 * 60 * 1000, async () => {
      const data = await this.request(`${this.cfg.apiUrl}/search-movies?q=${encodeURIComponent(q)}`);
      return unwrap(data).filter((i) => i && i.slug).map((i) => this.normalizeItem(i));
    });
  }

  async listCatalog(kind, extra = {}) {
    if (extra.search) return (await this.search(extra.search)).map((n) => this.toMeta(n));
    const page = Math.floor((parseInt(extra.skip, 10) || 0) / PAGE_SIZE) + 1;
    const data = await this.request(`${this.cfg.apiUrl}/movies?page=${page}`);
    return unwrap(data).filter((i) => i && i.slug).map((i) => this.toMeta(this.normalizeItem(i)));
  }

  async detail(slug) {
    return cached(`tt:detail:${slug}`, 30 * 60 * 1000, async () => {
      const data = await this.request(`${this.cfg.apiUrl}/movie/${encodeURIComponent(slug)}`);
      const d = data && data.data;
      if (!d || !d.slug) return null;
      const n = this.normalizeItem(d);
      const items = (d.episodes || [])
        .map((e, idx) => ({
          name: e.title || `Tập ${e.episodeNumber || idx + 1}`,
          slug: String(e.episodeNumber || idx + 1),
          m3u8: episodeUrl(e)
        }))
        .filter((e) => e.m3u8);
      const servers = [{ serverName: 'TuTienTV', items }];
      return {
        ...n,
        servers,
        videos: this.videosFromServers(servers, `${this.prefix}${d.slug}`)
      };
    });
  }

  async streamsFromSlug(slug, type, season, episode) {
    const d = await this.detail(slug);
    if (!d) return [];
    const isMovie = d.type !== 'series';
    const items = (d.servers[0] && d.servers[0].items) || [];
    const ep = this.pickEpisode(items, isMovie ? null : episode, isMovie);
    if (!ep) return [];
    const num = isMovie ? null : parseEpNum(ep.slug) || parseInt(episode, 10) || 1;
    return [
      this.makeStream({
        movieName: d.name,
        epLabel: isMovie ? 'Full' : `Tập ${num}`,
        audio: 'Vietsub',
        quality: 'HD',
        url: ep.m3u8,
        headers: {
          'User-Agent': require('../config').CONFIG.userAgent,
          Referer: this.cfg.referer
        }
      })
    ];
  }
}

module.exports = { TutientvProvider, episodeUrl, unwrap };
