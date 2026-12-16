'use strict';

const BaseProvider = require('./base');
const { getText, cached, normTitle } = require('../utils');

// Nguồn YumeiAnime (yumei-anime.com) — kho phim hoạt hình cũ.
// Trang dùng Next.js: dữ liệu nằm trong payload nhúng ở HTML (chuỗi JSON đã escape),
// link HLS (index.m3u8) công khai, không bảo vệ.
// Hiện chỉ lấy được bộ "Doraemon Movies" từ HTML tĩnh; các bộ khác tải bằng JS phía client
// nên chưa đưa vào.

const COLLECTION = 'doraemon-movies';

function unescapePayload(html) {
  return String(html || '').replace(/\\"/g, '"');
}

// Danh sách phim (VIDEO) trong payload của trang bộ sưu tập
function parseList(html) {
  const h = unescapePayload(html);
  const re = /"title":"([^"]+)","slug":"([^"]+)","path":"([^"]+)","type":"VIDEO".{0,1500}?"original":"([^"]+)"/g;
  const seen = new Set();
  const items = [];
  for (const m of h.matchAll(re)) {
    if (seen.has(m[2])) continue;
    seen.add(m[2]);
    const year = (m[1].match(/\((\d{4})\)/) || [])[1];
    items.push({
      slug: m[2],
      name: m[1],
      originalName: m[1],
      year: year ? parseInt(year, 10) : undefined,
      type: 'movie',
      poster: /^https?:\/\//.test(m[4]) ? m[4] : undefined
    });
  }
  return items;
}

function parseHls(html) {
  const h = unescapePayload(html);
  const m = h.match(/"hlsUrl":"(https?:\/\/[^"]+\.m3u8)"/);
  return m ? m[1] : null;
}

class YumeianimeProvider extends BaseProvider {
  async list() {
    return cached('yumei:list', 30 * 60 * 1000, async () => {
      const html = await getText(`${this.cfg.apiUrl}/thu-vien/${COLLECTION}`, {
        headers: { Referer: this.cfg.referer }
      });
      const items = html ? parseList(html) : [];
      return items.length ? items : null;
    });
  }

  toMeta(n) {
    return {
      id: `${this.prefix}${n.slug}`,
      type: 'movie',
      name: n.name,
      poster: n.poster,
      posterShape: 'poster',
      background: n.poster,
      releaseInfo: n.year ? String(n.year) : undefined
    };
  }

  async search(q) {
    const key = normTitle(q);
    if (!key) return [];
    return ((await this.list()) || []).filter((i) => normTitle(i.name).includes(key));
  }

  async listCatalog(kind, extra = {}) {
    if (extra.search) return (await this.search(extra.search)).map((n) => this.toMeta(n));
    if (parseInt(extra.skip, 10) > 0) return []; // chỉ có 1 trang
    return ((await this.list()) || []).map((n) => this.toMeta(n));
  }

  async detail(slug) {
    return cached(`yumei:detail:${slug}`, 30 * 60 * 1000, async () => {
      const base = ((await this.list()) || []).find((i) => i.slug === slug);
      if (!base) return null;
      const html = await getText(`${this.cfg.apiUrl}/thu-vien/${COLLECTION}/${encodeURIComponent(slug)}`, {
        headers: { Referer: this.cfg.referer }
      });
      const m3u8 = html ? parseHls(html) : null;
      if (!m3u8) return null;
      return {
        ...base,
        servers: [{ serverName: 'YumeiAnime', items: [{ name: 'Full', slug: 'full', m3u8 }] }],
        videos: []
      };
    });
  }

  async streamsFromSlug(slug) {
    const d = await this.detail(slug);
    if (!d) return [];
    return [
      this.makeStream({
        movieName: d.name,
        epLabel: 'Full',
        audio: 'Yumei',
        quality: 'HD',
        url: d.servers[0].items[0].m3u8,
        headers: {
          'User-Agent': require('../config').CONFIG.userAgent,
          Referer: this.cfg.referer
        }
      })
    ];
  }
}

module.exports = { YumeianimeProvider, parseList, parseHls };
