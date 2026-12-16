'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { YumeianimeProvider, parseList, parseHls } = require('../src/providers/yumeianime');

const cfg = { id: 'yumeianime', name: 'YumeiAnime', prefix: 'ym_', apiUrl: 'https://yumei-anime.com', referer: 'https://yumei-anime.com/', proxy: true };

// payload Next.js: JSON bị escape dấu "
const esc = (s) => s.replace(/"/g, '\\"');
const LIST = esc('{"id":"1","title":"Doraemon Movie 01: Test (1980)","slug":"doraemon-movie-01-test-1980","path":"/thu-vien/doraemon-movies/doraemon-movie-01-test-1980","type":"VIDEO","thumbnail":{"original":"https://cdn.yumei-anime.com/a/Movie-1.jpg"}},{"id":"2","title":"Thư mục","slug":"x","path":"/thu-vien/x","type":"FOLDER","thumbnail":{"original":"https://cdn.yumei-anime.com/a/F.jpg"}}');

test('Yumei parseList keeps only VIDEO items with poster and year', () => {
  const items = parseList(LIST);
  assert.equal(items.length, 1);
  assert.equal(items[0].slug, 'doraemon-movie-01-test-1980');
  assert.equal(items[0].year, 1980);
  assert.equal(items[0].poster, 'https://cdn.yumei-anime.com/a/Movie-1.jpg');
});

test('Yumei parseHls reads the m3u8 URL from the payload', () => {
  const html = esc('"sources":[{"code":"C","hlsUrl":"https://cdn.yumei-anime.com/videos/abc/index.m3u8","id":"1"}]');
  assert.equal(parseHls(html), 'https://cdn.yumei-anime.com/videos/abc/index.m3u8');
  assert.equal(parseHls('nothing'), null);
});

test('Yumei catalog has no second page and search filters by title', async () => {
  const p = new YumeianimeProvider(cfg);
  p.list = async () => parseList(LIST);
  assert.deepEqual(await p.listCatalog('doraemon', { skip: '20' }), []);
  const metas = await p.listCatalog('doraemon', {});
  assert.equal(metas[0].id, 'ym_doraemon-movie-01-test-1980');
  assert.equal((await p.listCatalog('doraemon', { search: 'doraemon' })).length, 1);
  assert.equal((await p.listCatalog('doraemon', { search: 'zzz' })).length, 0);
});
