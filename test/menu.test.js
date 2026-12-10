import test from 'node:test';
import assert from 'node:assert/strict';
import { SKRIN, menuUntuk, cariSkrin, boleh, BAR_BAWAH, FASA_SIAP } from '../public/menu.js';

// Matriks AFD seksyen 2 (S-02 hingga S-16, kecuali S-05 butiran dan S-17 awam yang bukan item menu).
const IKUT_AFD = {
  ADMIN: ['utama', 'rekod-demerit', 'rekod-merit', 'pelajar', 'analisis', 'homeroom', 'urus-pelajar', 'import', 'sesi', 'tetapan-senarai', 'pengguna', 'drive', 'audit', 'panduan'],
  KEYIN_PADAM: ['utama', 'rekod-demerit', 'rekod-merit', 'pelajar', 'analisis', 'homeroom', 'panduan'],
  KEYIN: ['utama', 'rekod-demerit', 'rekod-merit', 'pelajar', 'analisis', 'homeroom'],
  PEMERHATI: ['utama', 'pelajar', 'analisis', 'homeroom'],
};

for (const [role, jangka] of Object.entries(IKUT_AFD)) {
  test(`menu ${role} sepadan AFD`, () => {
    assert.deepEqual(menuUntuk(role).map((s) => s.id).sort(), [...jangka].sort());
  });
}

test('role tidak dikenali tidak nampak sebarang skrin', () => {
  assert.deepEqual(menuUntuk('TETAMU'), []);
  assert.deepEqual(menuUntuk(undefined), []);
});

test('ID skrin unik dan cariSkrin/boleh konsisten', () => {
  const id = SKRIN.map((s) => s.id);
  assert.equal(new Set(id).size, id.length);
  assert.equal(cariSkrin('pengguna').s, 'S-13');
  assert.equal(cariSkrin('__proto__'), null);
  assert.equal(boleh(cariSkrin('pengguna'), 'KEYIN_PADAM'), false);
  assert.equal(boleh(cariSkrin('pengguna'), 'ADMIN'), true);
});

test('bar bawah mobile hanya mengandungi skrin yang semua role boleh buka', () => {
  for (const b of BAR_BAWAH) for (const r of Object.keys(IKUT_AFD)) assert.ok(boleh(cariSkrin(b), r), `${b} untuk ${r}`);
});

test('skrin yang dibina setakat Fasa 1 ialah Urus Pengguna dan Semakan Setup sahaja', () => {
  assert.deepEqual(SKRIN.filter((s) => s.fasa <= FASA_SIAP).map((s) => s.id).sort(), ['drive', 'pengguna']);
});
