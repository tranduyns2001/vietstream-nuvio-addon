'use strict';

const express = require('express');

// Trang web đơn giản cho trình duyệt của PS4 (chữ lớn, điều hướng bằng tay cầm).
// Dùng cho nguồn NguonC: V7 Player không mở được trang nhúng, nhưng trình duyệt thì mở được.
//   /web                 -> tìm kiếm + phim mới
//   /web/phim/<slug>     -> danh sách tập, mỗi tập là một link mở trang phát của NguonC

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function page(title, body) {
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<style>
body{font-family:sans-serif;background:#111;color:#eee;margin:0;padding:24px;font-size:28px}
a{color:#ffb347;text-decoration:none}
a:focus,a:hover{background:#ffb347;color:#111}
input,button{font-size:28px;padding:10px 16px}
.row{margin:10px 0;padding:10px;border-bottom:1px solid #333}
.ep{display:inline-block;margin:8px;padding:10px 18px;border:2px solid #ffb347;border-radius:8px}
small{color:#999}
h1{font-size:36px}h2{font-size:30px}
</style></head><body>${body}</body></html>`;
}

function createWebRouter(providers) {
  const router = express.Router();
  const nc = () => providers.nguonc;

  router.get('/web', async (req, res) => {
    const p = nc();
    if (!p) return res.status(404).send(page('VietStream', '<h1>Nguồn NguonC đang tắt.</h1>'));
    const q = String(req.query.q || '').trim();
    let items = [];
    try {
      items = q ? await p.listCatalog('moi', { search: q }) : await p.listCatalog('moi', {});
    } catch { /* ignore */ }
    const rows = (items || [])
      .filter((m) => m && m.id)
      .map((m) => {
        const slug = String(m.id).slice(p.prefix.length);
        return `<div class="row"><a href="/web/phim/${encodeURIComponent(slug)}">${esc(m.name)}</a> <small>${esc(m.releaseInfo || '')}</small></div>`;
      })
      .join('');
    res.send(
      page(
        'VietStream - NguonC',
        `<h1>NguonC</h1>
<form method="get" action="/web"><input name="q" value="${esc(q)}" placeholder="Tìm phim"> <button type="submit">Tìm</button></form>
<h2>${q ? 'Kết quả' : 'Mới cập nhật'}</h2>${rows || '<p>Không có kết quả.</p>'}`
      )
    );
  });

  router.get('/web/phim/:slug', async (req, res) => {
    const p = nc();
    if (!p) return res.status(404).send(page('VietStream', '<h1>Nguồn NguonC đang tắt.</h1>'));
    let d = null;
    try {
      d = await p.detail(req.params.slug);
    } catch { /* ignore */ }
    if (!d) return res.status(404).send(page('Không tìm thấy', '<h1>Không tìm thấy phim.</h1><a href="/web">Về trang chủ</a>'));
    const servers = (d.servers || [])
      .map((s) => {
        const eps = (s.items || [])
          .filter((e) => e.embed || e.m3u8)
          .map((e) => `<a class="ep" href="${esc(e.m3u8 || e.embed)}" rel="noreferrer">${esc(e.name)}</a>`)
          .join('');
        return eps ? `<h2>${esc(s.serverName)}</h2><div>${eps}</div>` : '';
      })
      .join('');
    res.send(
      page(
        d.name,
        `<a href="/web">&larr; Về trang chủ</a><h1>${esc(d.name)}</h1>
<p><small>${esc(d.originalName || '')} ${esc(d.year || '')} ${esc(d.quality || '')}</small></p>
${servers || '<p>Chưa có tập nào.</p>'}`
      )
    );
  });

  return router;
}

module.exports = { createWebRouter, esc };
