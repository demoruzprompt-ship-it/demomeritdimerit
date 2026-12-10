import test from 'node:test';
import assert from 'node:assert/strict';
import { bacaKuki } from '../src/lib/sesi.js';

const minta = (cookie) => new Request('https://contoh.my/api/saya', cookie === undefined ? {} : { headers: { cookie } });

test('kuki sesi dibaca walaupun ada kuki lain di hadapannya (contoh g_state daripada butang Google)', () => {
  assert.equal(bacaKuki(minta('md_sesi=abc')), 'abc');
  assert.equal(bacaKuki(minta('g_state={"i_l":0}; md_sesi=abc')), 'abc');
  assert.equal(bacaKuki(minta('a=1;md_sesi=abc; b=2')), 'abc');
  assert.equal(bacaKuki(minta('a=1;   md_sesi=abc')), 'abc');
});

test('kuki dengan nama yang hanya berakhir md_sesi tidak diterima', () => {
  assert.equal(bacaKuki(minta('xmd_sesi=jahat')), null);
  assert.equal(bacaKuki(minta('a=1; xmd_sesi=jahat')), null);
  assert.equal(bacaKuki(minta()), null);
});
