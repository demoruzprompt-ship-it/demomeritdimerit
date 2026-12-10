// Ujian fail statik: CSP ketat, tiada kod sebaris (serasi CSP), PWA, dan semua fail cache wujud.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';

const baca = (f) => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8');
const wujud = (f) => existsSync(new URL('../public/' + f, import.meta.url));

test('_headers: CSP ketat dan header keselamatan', () => {
  const h = baca('_headers');
  const csp = h.match(/Content-Security-Policy: (.+)/)[1];
  for (const d of ["default-src 'self'", "object-src 'none'", "base-uri 'none'", "frame-ancestors 'none'", "form-action 'self'"]) assert.ok(csp.includes(d), d);
  assert.match(csp, /script-src 'self' https:\/\/accounts\.google\.com\/gsi\/client(;|$)/);
  assert.ok(!/unsafe-inline|unsafe-eval/.test(csp.replace(/style-src[^;]*;/, '')), 'skrip tanpa unsafe-*');
  assert.ok(!/unsafe-eval/.test(csp));
  assert.match(csp, /frame-src https:\/\/accounts\.google\.com\/gsi\//);
  assert.ok(!/https:\/\/(?!accounts\.google\.com)/.test(csp), 'tiada sumber luar selain Google Identity Services');
  assert.match(h, /X-Content-Type-Options: nosniff/);
  assert.match(h, /Referrer-Policy: /);
  assert.match(h, /\/sw\.js\s+Cache-Control: no-cache/);
});

test('HTML: tiada skrip atau gaya sebaris, tiada pautan fon atau CDN luar', () => {
  for (const f of ['index.html', 'offline.html']) {
    const s = baca(f);
    assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>/i.test(s), f + ': skrip sebaris');
    assert.ok(!/<style/i.test(s), f + ': <style> sebaris');
    assert.ok(!/\sstyle=/i.test(s), f + ': atribut style');
    assert.ok(!/\son\w+=/i.test(s), f + ': pengendali on*');
    assert.ok(!/https?:\/\/(?!accounts\.google\.com)/.test(s.replace(/<meta[^>]*>/g, '')), f + ': sumber luar');
  }
});

test('JS frontend: tiada innerHTML dengan data dinamik, eval atau atribut style', () => {
  for (const f of readdirSync(new URL('../public/', import.meta.url)).filter((x) => x.endsWith('.js') && x !== 'sw.js')) {
    const s = baca(f);
    assert.ok(!/\beval\(|new Function\(|document\.write/.test(s), f + ': eval/document.write');
    assert.ok(!/setAttribute\(\s*['"]style/.test(s), f + ': setAttribute style (disekat CSP)');
    const dalam = [...s.matchAll(/innerHTML\s*=/g)].length;
    assert.ok(f === 'ui.js' ? dalam <= 1 : dalam === 0, f + ': innerHTML');
  }
});

test('manifest PWA: nama, warna tema navy, ikon 192/512 dan maskable wujud', () => {
  const m = JSON.parse(baca('manifest.webmanifest'));
  assert.equal(m.theme_color, '#16365C');
  assert.equal(m.display, 'standalone');
  assert.match(m.name, /MRSM PARIT/i);
  const saiz = m.icons.map((i) => i.sizes);
  assert.ok(saiz.includes('192x192') && saiz.includes('512x512'));
  assert.ok(m.icons.some((i) => i.purpose === 'maskable'));
  for (const i of m.icons) assert.ok(wujud(i.src.slice(1)), i.src);
});

test('service worker: semua fail ASAS wujud; API dan auth tidak dicache; VERSI ditetapkan', () => {
  const sw = baca('sw.js');
  assert.match(sw, /const VERSI = 'md-v\d+'/);
  const asas = JSON.parse(sw.match(/const ASAS = (\[.*?\]);/s)[1].replace(/'/g, '"'));
  for (const f of asas) assert.ok(f === '/' ? wujud('index.html') : wujud(f.slice(1)), 'tiada: ' + f);
  assert.match(sw, /TIDAK_DICACHE = \/\^\\\/\(api\|auth\)\\\//);
  assert.ok(wujud('offline.html'));
  assert.ok(!asas.some((f) => /^\/(api|auth)\//.test(f)));
});
