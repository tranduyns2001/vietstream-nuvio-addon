'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { TutientvProvider, episodeUrl, unwrap } = require('../src/providers/tutientv');

const cfg = {
  id: 'tutientv',
  name: 'TuTienTV',
  prefix: 'tt_',
  apiUrl: 'https://api.tutien.com.vn',
  cdnImage: 'https://img.tutien.com.vn',
  referer: 'https://tutien.com.vn/',
  proxy: true
};

test('TuTienTV unwrap handles array and {data: []}', () => {
  assert.deepEqual(unwrap([1]), [1]);
  assert.deepEqual(unwrap({ data: [2] }), [2]);
  assert.deepEqual(unwrap(null), []);
});

test('TuTienTV only uses absolute m3u8Url2', () => {
  assert.equal(episodeUrl({ m3u8Url: 'movies/a/b.m3u8', m3u8Url2: 'https://x3.tutien.com.vn/movie/a/1/playlist.m3u8' }), 'https://x3.tutien.com.vn/movie/a/1/playlist.m3u8');
  assert.equal(episodeUrl({ m3u8Url: 'movies/a/b.m3u8', m3u8Url2: null }), null);
});

test('TuTienTV catalog maps items and paginates by skip', async () => {
  const p = new TutientvProvider(cfg);
  const urls = [];
  p.request = async (u) => {
    urls.push(u);
    return [{ slug: 'tien-nghich', title: 'Tiên Nghịch', thumbnailUrl1: '/thumbnail/a.jpg', genre: 'Cổ Trang,Tiên Hiệp', episodeCount: 171 }];
  };
  const metas = await p.listCatalog('hoat-hinh', { skip: '30' });
  assert.match(urls[0], /\/movies\?page=2$/);
  assert.equal(metas[0].id, 'tt_tien-nghich');
  assert.equal(metas[0].type, 'series');
  assert.equal(metas[0].poster, 'https://img.tutien.com.vn/thumbnail/a.jpg');
  assert.deepEqual(metas[0].genres, ['Cổ Trang', 'Tiên Hiệp']);
});

test('TuTienTV resolves requested episode stream', async () => {
  const p = new TutientvProvider(cfg);
  p.request = async () => ({
    success: true,
    data: {
      slug: 'tt-test-slug', title: 'Test', episodeCount: 2,
      episodes: [
        { episodeNumber: 1, title: 'Tập 1', m3u8Url2: 'https://x3.tutien.com.vn/movie/t/1/playlist.m3u8' },
        { episodeNumber: 2, title: 'Tập 2', m3u8Url2: 'https://x3.tutien.com.vn/movie/t/2/playlist.m3u8' }
      ]
    }
  });
  const s = await p.streamsFromSlug('tt-test-slug', 'series', 1, 2);
  assert.equal(s.length, 1);
  assert.equal(s[0].url, 'https://x3.tutien.com.vn/movie/t/2/playlist.m3u8');
  assert.equal(s[0].behaviorHints.proxyHeaders.request.Referer, 'https://tutien.com.vn/');
});
