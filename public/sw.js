// Service worker (PWA). Naikkan VERSI pada setiap perubahan fail dalam public/ supaya peranti memuat fail baharu.
// Hanya shell aplikasi dicache. API (/api/*), log masuk (/auth/*), gambar dan semua asal lain TIDAK pernah dicache.
const VERSI = 'md-v10';
const ASAS = ['/', '/app.js', '/api.js', '/ui.js', '/menu.js', '/skrin-log-masuk.js', '/skrin-setup.js', '/skrin-pengguna.js', '/skrin-ganti.js', '/bantu.js', '/hurai.js', '/skrin-sesi.js', '/skrin-urus-pelajar.js', '/skrin-import.js', '/pilih-pelajar.js', '/skrin-borang.js', '/skrin-utama.js', '/skrin-rekod.js', '/skrin-senarai.js', '/skrin-dipadam.js', '/gambar.js', '/csv.js', '/tempoh.js', '/skrin-analisis.js', '/skrin-homeroom.js', '/skrin-profil.js', '/skrin-audit.js', '/skrin-panduan.js', '/backup.js', '/kekal.js', '/gaya.css', '/manifest.webmanifest', '/offline.html', '/ikon/ikon-192.png', '/ikon/ikon-512.png'];
const TIDAK_DICACHE = /^\/(api|auth)\//;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSI).then((c) => c.addAll(ASAS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n !== VERSI).map((n) => caches.delete(n)))).then(() => self.clients.claim()));
});

// Hanya respons OK dan bukan pengalihan yang disimpan.
const simpan = (req, res) => { if (res.ok && !res.redirected) caches.open(VERSI).then((c) => c.put(req, res.clone())); return res; };

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || TIDAK_DICACHE.test(url.pathname)) return;
  if (req.mode === 'navigate') {
    // Rangkaian dahulu; jika luar talian, papar skrin "Tiada rangkaian".
    e.respondWith(fetch(req).catch(() => caches.match('/offline.html')));
    return;
  }
  // Fail statik shell: cache dahulu sambil dikemas kini di latar.
  e.respondWith(caches.match(req).then((dalamCache) => {
    const baharu = fetch(req).then((res) => simpan(req, res)).catch(() => dalamCache);
    return dalamCache || baharu;
  }));
});
