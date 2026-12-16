'use strict';
const test = require('node:test');
const assert = require('node:assert');
const express = require('express');
const { createWebRouter, esc } = require('../src/web');

test('esc thoát HTML', () => assert.strictEqual(esc('<a href="x">&'), '&lt;a href=&quot;x&quot;&gt;&amp;'));

test('/web/phim liệt kê tập có link embed', async () => {
  const fake = {
    nguonc: {
      prefix: 'nc_',
      listCatalog: async () => [{ id: 'nc_abc', name: 'Phim A' }],
      detail: async () => ({ name: 'Phim A', servers: [{ serverName: 'Vietsub', items: [{ name: '1', embed: 'https://e.example/x' }] }] })
    }
  };
  const app = express();
  app.use(createWebRouter(fake));
  const srv = app.listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const home = await (await fetch(`${base}/web`)).text();
    assert.match(home, /Phim A/);
    const d = await (await fetch(`${base}/web/phim/abc`)).text();
    assert.match(d, /href="https:\/\/e\.example\/x"/);
  } finally { srv.close(); }
});
