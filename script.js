/* BIRAWA — Wedding Planner
   Front-end demo. Seluruh akun dan data disimpan di browser (localStorage). */
'use strict';

const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

/* ---------- helpers ---------- */
function esc(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch]));
}
function icon(name, cls) {
  return '<svg class="' + (cls || 'ic') + '" aria-hidden="true"><use href="#i-' + name + '"></use></svg>';
}
const moneyFmt = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });
function money(n) { return moneyFmt.format(Number(n) || 0); }
function shortMoney(n) {
  n = Number(n) || 0;
  const abs = Math.abs(n);
  if (abs >= 1e9) return 'Rp' + (n / 1e9).toFixed(abs % 1e9 ? 1 : 0) + ' M';
  if (abs >= 1e6) return 'Rp' + (n / 1e6).toFixed(abs % 1e6 ? 1 : 0) + ' jt';
  if (abs >= 1e3) return 'Rp' + Math.round(n / 1e3) + ' rb';
  return money(n);
}
function uid(prefix) {
  return (prefix || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
function todayISO() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function addDaysISO(days) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + Number(days || 0));
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function toDate(value) {
  if (!value) return null;
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value;
  const s = String(value);
  const d = new Date(s.length === 10 ? s + 'T00:00:00' : s);
  return isNaN(d.getTime()) ? null : d;
}
function fmtDate(value) {
  const d = toDate(value);
  if (!d) return '—';
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}
function fmtDateLong(value) {
  const d = toDate(value);
  if (!d) return 'Tanggal belum diatur';
  return d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}
function fmtDateShort(value) {
  const d = toDate(value);
  if (!d) return '—';
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}
function daysUntil(value) {
  const d = toDate(value);
  if (!d) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((target - today) / 86400000);
}
function firstName() {
  const name = String((user && user.name) || 'Sahabat').trim();
  return name.split(/\s+/)[0] || 'Sahabat';
}
function initialsOf(name) {
  return String(name || 'A').trim().split(/\s+/).slice(0, 2).map(x => x[0] || '').join('').toUpperCase() || 'A';
}
function safeImg(url) {
  const u = String(url || '').trim();
  if (/^assets\/photo-[0-9]+-[a-z0-9]+\.jpg$/.test(u)) return u;
  const original = u.match(/^https:\/\/images\.unsplash\.com\/(photo-[0-9]+-[a-z0-9]+)(?:\?|$)/);
  if (original && PRESET_MOODS.some(m => m.img === 'assets/' + original[1] + '.jpg')) return 'assets/' + original[1] + '.jpg';
  return /^(https?:\/\/|data:image\/)/i.test(u) && u.length < 1600 ? u : '';
}
function cssUrl(url) {
  return String(url || '').replace(/'/g, '%27').replace(/\)/g, '%29');
}
function imageSource(value) {
  const raw = String(value || '').trim();
  if (/^https:\/\//i.test(raw)) return raw;
  return 'assets/' + raw.replace(/^assets\//, '');
}
function imageFallback(value) {
  const raw = String(value || '').trim();
  return /^https:\/\//i.test(raw) ? 'assets/photo-1519741497674-611481863552.jpg' : imageSource(raw);
}
function waNumber(value) {
  let d = String(value || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.charAt(0) === '0') d = '62' + d.slice(1);
  return d;
}
function contactHTML(contact) {
  const c = String(contact || '').trim();
  if (!c) return '<span class="empty-note">Belum ada kontak</span>';
  if (c.indexOf('@') > 0) return '<a href="mailto:' + esc(c) + '">' + esc(c) + '</a>';
  const num = waNumber(c);
  if (num.length >= 8) return '<a href="https://wa.me/' + num + '" target="_blank" rel="noopener">' + esc(c) + '</a>';
  return esc(c);
}
function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(value || '').trim());
}
function readStorage(storage, key) {
  try { return window[storage].getItem(key); }
  catch (err) { return null; }
}
function readJSON(key, fallback) {
  try {
    const raw = readStorage('localStorage', key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (err) {
    return fallback;
  }
}
function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (err) {
    console.warn('Penyimpanan browser penuh atau diblokir.', err);
    return false;
  }
}
function download(filename, content, type) {
  const blob = new Blob([content], { type: type || 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}
function pickFile(accept) {
  return new Promise(resolve => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.style.position = 'fixed';
    input.style.left = '-9999px';
    document.body.appendChild(input);
    input.addEventListener('change', () => {
      const file = input.files && input.files[0] ? input.files[0] : null;
      input.remove();
      resolve(file);
    });
    input.click();
  });
}
async function copyText(text) {
  try {
    if (navigator.clipboard && location.protocol !== 'file:') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (err) { /* fallback di bawah */ }
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', 'readonly');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
  area.remove();
  return ok;
}
function b64encode(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  bytes.forEach(b => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64decode(value) {
  let s = String(value || '').replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  const bin = atob(s);
  const bytes = Uint8Array.from(bin, ch => ch.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}
function hashStr(text) {
  let h = 5381;
  const s = String(text || '');
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h) ^ s.charCodeAt(i);
  return (h >>> 0).toString(36);
}

/* SHA-256 sinkron — cukup untuk demo autentikasi lokal */
function sha256(ascii) {
  function rr(value, amount) { return (value >>> amount) | (value << (32 - amount)); }
  const maxWord = Math.pow(2, 32);
  let result = '';
  const words = [];
  const asciiBitLength = ascii.length * 8;
  const initial = sha256.h = sha256.h || [];
  const k = sha256.k = sha256.k || [];
  let primeCounter = k.length;
  const isComposite = {};
  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
      initial[primeCounter] = (Math.pow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (Math.pow(candidate, 1 / 3) * maxWord) | 0;
    }
  }
  const hash = initial.slice(0, 8);
  ascii += '\x80';
  while (ascii.length % 64 - 56) ascii += '\x00';
  for (let i = 0; i < ascii.length; i++) {
    const j = ascii.charCodeAt(i);
    if (j >> 8) return '';
    words[i >> 2] |= j << (((3 - i) % 4) * 8);
  }
  words[words.length] = (asciiBitLength / maxWord) | 0;
  words[words.length] = asciiBitLength;
  for (let j = 0; j < words.length;) {
    const w = words.slice(j, j += 16);
    const oldHash = hash.slice(0);
    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15];
      const w2 = w[i - 2];
      const a = hash[0];
      const e = hash[4];
      const temp1 = hash[7]
        + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25))
        + ((e & hash[5]) ^ ((~e) & hash[6]))
        + k[i]
        + (w[i] = (i < 16) ? w[i] : (
          w[i - 16]
          + (rr(w15, 7) ^ rr(w15, 18) ^ (w15 >>> 3))
          + w[i - 7]
          + (rr(w2, 17) ^ rr(w2, 19) ^ (w2 >>> 10))
        ) | 0);
      const temp2 = (rr(a, 2) ^ rr(a, 13) ^ rr(a, 22))
        + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
      hash.unshift((temp1 + temp2) | 0);
      hash[4] = (hash[4] + temp1) | 0;
      hash.length = 8;
    }
    for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
  }
  for (let i = 0; i < 8; i++) {
    for (let j = 3; j + 1; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? '0' : '') + b.toString(16);
    }
  }
  return result;
}
function digest(text) {
  const bytes = new TextEncoder().encode(String(text));
  let bin = '';
  bytes.forEach(b => { bin += String.fromCharCode(b); });
  return sha256(bin);
}

/* ---------- constants ---------- */
const STORE = {
  users: 'aurelia_users_v3',
  session: 'aurelia_session_v3',
  theme: 'aurelia_theme_v3',
  ws: 'aurelia_ws_v3_',
  legacyUsers: 'aurelia_users_v2',
  legacyData: 'aurelia_planner_v2',
  rsvp: 'aurelia_rsvp_v1_',
  inbox: 'aurelia_inbox_v1',
  newsletter: 'aurelia_newsletter_v1',
  migrated: 'aurelia_migrated_v3',
  demoEmail: 'demo@aurelia.id',
  demoPass: 'demo123'
};
const PLANS = {
  Intimate: { price: 0, note: 'Paket eksplorasi · cocok untuk mulai merencanakan', desc: 'Persiapan awal yang manis dan rapi' },
  Signature: { listPrice: 3950000, price: 3250000, note: 'Sekali bayar · premium planner essentials', desc: 'Perencanaan premium dengan fitur lengkap' },
  Evermore: { listPrice: 7950000, price: 6490000, note: 'Sekali bayar · luxury planning suite', desc: 'Pengalaman luxury planning paling lengkap' }
};
const VENUE_TYPES = ["— Pilih tipe venue —","Ballroom Hotel","Gedung Pernikahan","Aula Serbaguna","Convention Hall","Garden Venue","Villa & Resort","Chapel / House of Worship","Private Estate","Restoran Eksklusif","Outdoor Tepi Pantai","Glasshouse Venue","Pendopo Adat"];
const VENUE_OPTIONS = ["— Pilih venue —","Grand Ballroom Hotel","Heritage Royal Hall","Ivory Garden Pavilion","Premiere Convention Center","Seaside Chapel & Lawn","Amarta Private Estate","The Royal Nusantara","Sudirman Grand Convention","Sakura Garden Venue","Aruna Lakeside Resort","Aurelia Sky Ballroom","Magnolia Wedding House","Cendana Heritage Pavilion","The Glasshouse Estate","Aurora Beach Club","Meridian Grand Hotel","Puspa Botanical Garden","Royal Amethyst Hall","The Marigold Resort","Vantara Convention & Wedding","Custom Venue Lainnya"];
const HALL_OPTIONS = ["— Pilih aula / ballroom —","Grand Ballroom","Royal Heritage Hall","Ivory Glass Pavilion","Sapphire Hall","Ocean Chapel Lawn","The Manor Hall","Pendopo Agung","Emerald Convention Hall","Sakura Pavilion","Lakeside Ballroom","Sky Ballroom","Magnolia Main Hall","Cendana Hall","Glasshouse Hall","Sunset Deck & Hall","Meridian Ballroom","Botanical Pavilion","Amethyst Grand Hall","Marigold Grand Hall","Vantara Main Hall","Custom Hall Lainnya"];
const THEME_STYLE_OPTIONS = ["— Pilih tema utama —","Royal Champagne","Ivory Garden","Azure by the Sea","Moonlit Pearl","Regal Javanese","Opaline Modern Luxe","Blush Serenade","Midnight Noir","Sakura Dream","Terracotta Love","Emerald Regency","Pearl Coast","Javanese Heritage","Celestial Gold","Minimalist White","Lavender Haze","Tropical Paradise","Art Deco Glam","Candlelight Romance","Royal Batik Nusantara"];
const VENUE_COLLECTION = [{"id":"birawa-venue-01","name":"Grand Ballroom Hotel","type":"Ballroom Hotel","hall":"Grand Ballroom","city":"Jakarta","pax":"300–1.200 tamu","price":225000000,"img":"https://img.magnific.com/premium-photo/luxury-hotel-ballroom-set-up-extravagant-wedding-with-floral-arrangements-crystal-decor_1314467-184221.jpg?q=80&semt=ais_hybrid&w=740","note":"Pilihan ballroom hotel dengan area penerima tamu, akses vendor, dan ruang acara yang dapat disesuaikan dengan kebutuhan perayaan.","includes":["Area acara sesuai kapasitas","Ruang persiapan keluarga / bridal room","Area penerima tamu & vendor","Dukungan kebersihan dan operasional"],"fallback":"venue-curation-01.webp","photoCredit":"Foto referensi eksternal — cek lisensi sebelum publikasi komersial"},{"id":"birawa-venue-02","name":"Heritage Royal Hall","type":"Gedung Pernikahan","hall":"Royal Heritage Hall","city":"Bandung","pax":"250–700 tamu","price":178000000,"img":"https://www.jtb.co.jp/wed/chapel/okinawa/images/the_ginoza_resort_chura_no_kyokai_img01.jpg","note":"Pilihan gedung pernikahan dengan area penerima tamu, akses vendor, dan ruang acara yang dapat disesuaikan dengan kebutuhan perayaan.","includes":["Area acara sesuai kapasitas","Ruang persiapan keluarga / bridal room","Area penerima tamu & vendor","Dukungan kebersihan dan operasional"],"fallback":"venue-curation-02.webp","photoCredit":"Foto referensi eksternal — cek lisensi sebelum publikasi komersial"},{"id":"birawa-venue-03","name":"Ivory Garden Pavilion","type":"Garden Venue","hall":"Ivory Glass Pavilion","city":"Bogor","pax":"150–400 tamu","price":154000000,"img":"https://img.partyslate.com/4ef3e8a7-a857-414b-97b4-4a16a2552dce-ps.jpg?tr=w-1200","note":"Pilihan garden venue dengan area penerima tamu, akses vendor, dan ruang acara yang dapat disesuaikan dengan kebutuhan perayaan.","includes":["Area acara sesuai kapasitas","Ruang persiapan keluarga / bridal room","Area penerima tamu & vendor","Dukungan kebersihan dan operasional"],"fallback":"venue-curation-03.webp","photoCredit":"Foto referensi eksternal — cek lisensi sebelum publikasi komersial"},{"id":"birawa-venue-04","name":"Premiere Convention Center","type":"Convention Hall","hall":"Sapphire Hall","city":"Surabaya","pax":"600–1.500 tamu","price":268000000,"img":"https://jessicavilchez.com/wp-content/uploads/2024/02/miami-wedding-photographer-jessica-vilchez-5251-scaled.jpg","note":"Pilihan convention hall dengan area penerima tamu, akses vendor, dan ruang acara yang dapat disesuaikan dengan kebutuhan perayaan.","includes":["Area acara sesuai kapasitas","Ruang persiapan keluarga / bridal room","Area penerima tamu & vendor","Dukungan kebersihan dan operasional"],"fallback":"venue-curation-04.webp","photoCredit":"Foto referensi eksternal — cek lisensi sebelum publikasi komersial"},{"id":"birawa-venue-05","name":"Seaside Chapel & Lawn","type":"Chapel / Scenic Venue","hall":"Ocean Chapel Lawn","city":"Bali","pax":"80–220 tamu","price":196000000,"img":"https://lightoflove.com.ph/wp-content/uploads/2025/06/Featured-Venue-3.jpg","note":"Pilihan chapel / scenic venue dengan area penerima tamu, akses vendor, dan ruang acara yang dapat disesuaikan dengan kebutuhan perayaan.","includes":["Area acara sesuai kapasitas","Ruang persiapan keluarga / bridal room","Area penerima tamu & vendor","Dukungan kebersihan dan operasional"],"fallback":"venue-curation-05.webp","photoCredit":"Foto referensi eksternal — cek lisensi sebelum publikasi komersial"},{"id":"birawa-venue-06","name":"Amarta Private Estate","type":"Private Estate","hall":"The Manor Hall","city":"Yogyakarta","pax":"180–320 tamu","price":172000000,"img":"https://cdn-brilio-net.akamaized.net/news/2021/11/24/217642/1603199-potret-pendopo-soimah-yang-etnik-abis.jpg","note":"Pilihan private estate dengan area penerima tamu, akses vendor, dan ruang acara yang dapat disesuaikan dengan kebutuhan perayaan.","includes":["Area acara sesuai kapasitas","Ruang persiapan keluarga / bridal room","Area penerima tamu & vendor","Dukungan kebersihan dan operasional"],"fallback":"venue-curation-06.webp","photoCredit":"Foto referensi eksternal — cek lisensi sebelum publikasi komersial"},{"id":"birawa-venue-07","name":"The Royal Nusantara","type":"Gedung Adat","hall":"Pendopo Agung","city":"Solo","pax":"250–600 tamu","price":188000000,"img":"https://www.vidanta.com/documents/36219/190709/1n-Vidanta-nuevo-vallarta-weddings-gallery-1.jpg/78ddca35-36b7-dd3f-ed05-1304c55d3f75?t=1726709560512","note":"Pilihan gedung adat dengan area penerima tamu, akses vendor, dan ruang acara yang dapat disesuaikan dengan kebutuhan perayaan.","includes":["Area acara sesuai kapasitas","Ruang persiapan keluarga / bridal room","Area penerima tamu & vendor","Dukungan kebersihan dan operasional"],"fallback":"venue-curation-07.webp","photoCredit":"Foto referensi eksternal — cek lisensi sebelum publikasi komersial"},{"id":"birawa-venue-08","name":"Sudirman Grand Convention","type":"Convention Hall","hall":"Emerald Convention Hall","city":"Jakarta","pax":"500–1.800 tamu","price":285000000,"img":"https://images.squarespace-cdn.com/content/v1/5c1971b8506fbe73566b56b3/1647043461575-64KOI9LFVFCPAA1QSAVF/LLG%2BEvents%2Bx%2BJill%2B%26%2BFred%2B-%2B002.jpeg","note":"Pilihan convention hall dengan area penerima tamu, akses vendor, dan ruang acara yang dapat disesuaikan dengan kebutuhan perayaan.","includes":["Area acara sesuai kapasitas","Ruang persiapan keluarga / bridal room","Area penerima tamu & vendor","Dukungan kebersihan dan operasional"],"fallback":"venue-curation-08.webp","photoCredit":"Foto referensi eksternal — cek lisensi sebelum publikasi komersial"},{"id":"birawa-venue-09","name":"Sakura Garden Venue","type":"Garden Venue","hall":"Sakura Pavilion","city":"Bogor","pax":"100–350 tamu","price":148000000,"img":"https://cdn.zexy.net/p/wedding/0000006896/1006864004/images/001008814509_750_750.jpg","note":"Pilihan garden venue dengan area penerima tamu, akses vendor, dan ruang acara yang dapat disesuaikan dengan kebutuhan perayaan.","includes":["Area acara sesuai kapasitas","Ruang persiapan keluarga / bridal room","Area penerima tamu & vendor","Dukungan kebersihan dan operasional"],"fallback":"venue-curation-09.webp","photoCredit":"Foto referensi eksternal — cek lisensi sebelum publikasi komersial"},{"id":"birawa-venue-10","name":"Aruna Lakeside Resort","type":"Hotel & Resort","hall":"Lakeside Ballroom","city":"Puncak","pax":"180–500 tamu","price":210000000,"img":"https://images.squarespace-cdn.com/content/v1/5fad6f1d211ab272dad021a6/c0d2530c-0b87-4892-b40c-f688e4b57dd4/CJP.Natalie.Ryan.WEDDING-238.jpg","note":"Pilihan hotel & resort dengan area penerima tamu, akses vendor, dan ruang acara yang dapat disesuaikan dengan kebutuhan perayaan.","includes":["Area acara sesuai kapasitas","Ruang persiapan keluarga / bridal room","Area penerima tamu & vendor","Dukungan kebersihan dan operasional"],"fallback":"venue-curation-10.webp","photoCredit":"Foto referensi eksternal — cek lisensi sebelum publikasi komersial"},{"id":"birawa-venue-11","name":"Aurelia Sky Ballroom","type":"Ballroom Hotel","hall":"Sky Ballroom","city":"Tangerang","pax":"300–900 tamu","price":238000000,"img":"https://akcdn.detik.net.id/api/wm/2021/11/25/6-penampakan-pendopo-soimah-yang-jadi-tempat-nikah-sang-adik_169.jpeg?w=1200","note":"Pilihan ballroom hotel dengan area penerima tamu, akses vendor, dan ruang acara yang dapat disesuaikan dengan kebutuhan perayaan.","includes":["Area acara sesuai kapasitas","Ruang persiapan keluarga / bridal room","Area penerima tamu & vendor","Dukungan kebersihan dan operasional"],"fallback":"venue-curation-11.webp","photoCredit":"Foto referensi eksternal — cek lisensi sebelum publikasi komersial"},{"id":"birawa-venue-12","name":"Magnolia Wedding House","type":"Gedung Pernikahan","hall":"Magnolia Main Hall","city":"Depok","pax":"200–550 tamu","price":165000000,"img":"https://media2.insideweddings.com/images/bc7af7cd7368af38ba431da1fe6d6f5a.width-1280.jpg","note":"Pilihan gedung pernikahan dengan area penerima tamu, akses vendor, dan ruang acara yang dapat disesuaikan dengan kebutuhan perayaan.","includes":["Area acara sesuai kapasitas","Ruang persiapan keluarga / bridal room","Area penerima tamu & vendor","Dukungan kebersihan dan operasional"],"fallback":"venue-curation-12.webp","photoCredit":"Foto referensi eksternal — cek lisensi sebelum publikasi komersial"},{"id":"birawa-venue-13","name":"Cendana Heritage Pavilion","type":"Aula Eksklusif","hall":"Cendana Hall","city":"Semarang","pax":"150–450 tamu","price":159000000,"img":"https://cdn.zexy.net/pb/7770044403/01/688_446/3410996_688_446.jpg","note":"Pilihan aula eksklusif dengan area penerima tamu, akses vendor, dan ruang acara yang dapat disesuaikan dengan kebutuhan perayaan.","includes":["Area acara sesuai kapasitas","Ruang persiapan keluarga / bridal room","Area penerima tamu & vendor","Dukungan kebersihan dan operasional"],"fallback":"venue-curation-13.webp","photoCredit":"Foto referensi eksternal — cek lisensi sebelum publikasi komersial"},{"id":"birawa-venue-14","name":"The Glasshouse Estate","type":"Glasshouse Venue","hall":"Glasshouse Hall","city":"Jakarta Selatan","pax":"100–300 tamu","price":205000000,"img":"https://media-assets.ad-italia.it/photos/645632a2595977d1ddb1fc49/1%3A1/pass/undefined","note":"Pilihan glasshouse venue dengan area penerima tamu, akses vendor, dan ruang acara yang dapat disesuaikan dengan kebutuhan perayaan.","includes":["Area acara sesuai kapasitas","Ruang persiapan keluarga / bridal room","Area penerima tamu & vendor","Dukungan kebersihan dan operasional"],"fallback":"venue-curation-14.webp","photoCredit":"Foto referensi eksternal — cek lisensi sebelum publikasi komersial"},{"id":"birawa-venue-15","name":"Aurora Beach Club","type":"Beach Venue","hall":"Sunset Deck & Hall","city":"Lombok","pax":"100–400 tamu","price":220000000,"img":"https://www.arabiaweddings.com/sites/default/files/styles/max980/public/articles/2025/01/screenshot_2025-01-07_at_2.54.41_pm.png?itok=zZM0nUEt","note":"Pilihan beach venue dengan area penerima tamu, akses vendor, dan ruang acara yang dapat disesuaikan dengan kebutuhan perayaan.","includes":["Area acara sesuai kapasitas","Ruang persiapan keluarga / bridal room","Area penerima tamu & vendor","Dukungan kebersihan dan operasional"],"fallback":"venue-curation-15.webp","photoCredit":"Foto referensi eksternal — cek lisensi sebelum publikasi komersial"},{"id":"birawa-venue-16","name":"Meridian Grand Hotel","type":"Ballroom Hotel","hall":"Meridian Ballroom","city":"Jakarta","pax":"350–1.000 tamu","price":248000000,"img":"https://cdn0.weddingwire.com/vendor/906084/3_2/1280/jpg/309645032-437021991749294-5599543351360006771-n_51_480609-166992256184607.jpeg","note":"Pilihan ballroom hotel dengan area penerima tamu, akses vendor, dan ruang acara yang dapat disesuaikan dengan kebutuhan perayaan.","includes":["Area acara sesuai kapasitas","Ruang persiapan keluarga / bridal room","Area penerima tamu & vendor","Dukungan kebersihan dan operasional"],"fallback":"venue-curation-16.webp","photoCredit":"Foto referensi eksternal — cek lisensi sebelum publikasi komersial"},{"id":"birawa-venue-17","name":"Puspa Botanical Garden","type":"Garden Venue","hall":"Botanical Pavilion","city":"Bandung","pax":"120–380 tamu","price":152000000,"img":"https://static.showit.co/800/ClfC6j0QT9-XuBghA0JsJQ/55654/ryp_w_sarah_nick-1371.jpg","note":"Pilihan garden venue dengan area penerima tamu, akses vendor, dan ruang acara yang dapat disesuaikan dengan kebutuhan perayaan.","includes":["Area acara sesuai kapasitas","Ruang persiapan keluarga / bridal room","Area penerima tamu & vendor","Dukungan kebersihan dan operasional"],"fallback":"venue-curation-17.webp","photoCredit":"Foto referensi eksternal — cek lisensi sebelum publikasi komersial"},{"id":"birawa-venue-18","name":"Royal Amethyst Hall","type":"Gedung Pernikahan","hall":"Amethyst Grand Hall","city":"Bekasi","pax":"300–850 tamu","price":190000000,"img":"https://images.squarespace-cdn.com/content/v1/63c87e9a1a70f87326b52451/10454481-1fae-4fd5-aabe-582d9d29aa16/Ashley-Ryan-multicultural-wedding-Petronella-Photography_322.jpg","note":"Pilihan gedung pernikahan dengan area penerima tamu, akses vendor, dan ruang acara yang dapat disesuaikan dengan kebutuhan perayaan.","includes":["Area acara sesuai kapasitas","Ruang persiapan keluarga / bridal room","Area penerima tamu & vendor","Dukungan kebersihan dan operasional"],"fallback":"venue-curation-18.webp","photoCredit":"Foto referensi eksternal — cek lisensi sebelum publikasi komersial"},{"id":"birawa-venue-19","name":"The Marigold Resort","type":"Resort Venue","hall":"Marigold Grand Hall","city":"Bali","pax":"120–450 tamu","price":232000000,"img":"https://hiddengardenflowers.com/cdn/shop/files/wedding-new-1.jpg?v=1757181314&width=900","note":"Pilihan resort venue dengan area penerima tamu, akses vendor, dan ruang acara yang dapat disesuaikan dengan kebutuhan perayaan.","includes":["Area acara sesuai kapasitas","Ruang persiapan keluarga / bridal room","Area penerima tamu & vendor","Dukungan kebersihan dan operasional"],"fallback":"venue-curation-19.webp","photoCredit":"Foto referensi eksternal — cek lisensi sebelum publikasi komersial"},{"id":"birawa-venue-20","name":"Vantara Convention & Wedding","type":"Convention Hall","hall":"Vantara Main Hall","city":"Tangerang Selatan","pax":"400–1.200 tamu","price":259000000,"img":"https://coolsis.cool-style.com.tw/rails/active_storage/blobs/proxy/eyJfcmFpbHMiOnsibWVzc2FnZSI6IkJBaHBBNlVUQnc9PSIsImV4cCI6bnVsbCwicHVyIjoibG9jYWwifX0=--278b7159c80d33f96691e9dfedd441abccbf89c7/collage.jpg","note":"Pilihan convention hall dengan area penerima tamu, akses vendor, dan ruang acara yang dapat disesuaikan dengan kebutuhan perayaan.","includes":["Area acara sesuai kapasitas","Ruang persiapan keluarga / bridal room","Area penerima tamu & vendor","Dukungan kebersihan dan operasional"],"fallback":"venue-curation-20.webp","photoCredit":"Foto referensi eksternal — cek lisensi sebelum publikasi komersial"}];
const STUDIO_GROUPS = [
  { id: 'theme', label: 'Tema pernikahan & dekorasi', estimate: 'Estimasi dekorasi & styling', items: [{"id":"royal","name":"Royal Champagne","note":"Ballroom megah dengan kristal, bunga putih, dan aksen champagne gold.","amount":89000000,"img":"https://elegantize.com/images/home/2366abf6-75ec-4ed4-9837-cb9ee6146cd9.webp","swatches":["#c7a56d","#fff9eb","#687b91"],"venue":"Royal concept","guestRange":"250–800 pax","includes":["Backdrop & stage styling","Floral arrangement premium","Table centerpiece & signage","Lighting ambience & aisle styling"],"fallback":"theme-curation-01.webp"},{"id":"garden","name":"Ivory Garden","note":"Nuansa taman lembut dengan dedaunan segar, ivory, dan detail romantis.","amount":64000000,"img":"https://weddingsutra.com/images/Vendor_Images/Wedding_Planners/ikigaii-planners/ikigaii-planners-12.jpg","swatches":["#8f9e7e","#fffaf1","#d9c19a"],"venue":"Garden concept","guestRange":"150–400 pax","includes":["Backdrop & stage styling","Floral arrangement premium","Table centerpiece & signage","Lighting ambience & aisle styling"],"fallback":"theme-curation-02.webp"},{"id":"azure","name":"Azure by the Sea","note":"Palet biru laut, mawar putih, dan cahaya lentera emas untuk pesta tepi laut.","amount":78000000,"img":"https://img.partyslate.com/companies-cover-image/8141/image-a046da34-8a7d-4db8-aed4-64180e5788f2.jpg?tr=w-3840","swatches":["#b68a92","#f7eee9","#263d58"],"venue":"Beach concept","guestRange":"250–800 pax","includes":["Backdrop & stage styling","Floral arrangement premium","Table centerpiece & signage","Lighting ambience & aisle styling"],"fallback":"theme-curation-03.webp"},{"id":"moonlit","name":"Moonlit Pearl","note":"Monokrom lembut dengan aksen pearl dan silver untuk pesta malam.","amount":96000000,"img":"https://cdn0.weddingwire.com/vendor/873722/3_2/640/png/d62b7e84-5b1f-40ec-b72a-e125a44b7264_51_2227378-177136783841204.jpeg","swatches":["#c7a56d","#fff9eb","#687b91"],"venue":"Indoor concept","guestRange":"150–400 pax","includes":["Backdrop & stage styling","Floral arrangement premium","Table centerpiece & signage","Lighting ambience & aisle styling"],"fallback":"theme-curation-04.webp"},{"id":"regal-javanese","name":"Regal Javanese","note":"Konsep adat Jawa dengan gebyok, ukiran, dan bunga tradisional premium.","amount":105000000,"img":"https://static.wixstatic.com/media/914b8a_445c0eb480bc43aebec26fa651d63883~mv2.jpg/v1/fill/w_1000%2Ch_667%2Cal_c%2Cq_85%2Cusm_0.66_1.00_0.01/914b8a_445c0eb480bc43aebec26fa651d63883~mv2.jpg","swatches":["#8f9e7e","#fffaf1","#d9c19a"],"venue":"Adat concept","guestRange":"250–800 pax","includes":["Backdrop & stage styling","Floral arrangement premium","Table centerpiece & signage","Lighting ambience & aisle styling"],"fallback":"theme-curation-05.webp"},{"id":"opaline","name":"Opaline Modern Luxe","note":"Gaya modern bersih dengan dominasi putih, nude, dan pencahayaan dramatis.","amount":84500000,"img":"https://www.latableraffinee.com/assets/food-plating-2-CV6C0CSJ.jpg","swatches":["#b68a92","#f7eee9","#263d58"],"venue":"Modern concept","guestRange":"150–400 pax","includes":["Backdrop & stage styling","Floral arrangement premium","Table centerpiece & signage","Lighting ambience & aisle styling"],"fallback":"theme-curation-06.webp"},{"id":"blush-serenade","name":"Blush Serenade","note":"Palet dusty rose dan ivory dengan bunga lembut untuk suasana romantis.","amount":72000000,"img":"https://media.abcsalles.com/images/1/articles/720x540/841695/les-essentiels-decoration-pour-un-mariage-sur-le-theme-provence-lavande.jpeg","swatches":["#c7a56d","#fff9eb","#687b91"],"venue":"Romantic concept","guestRange":"250–800 pax","includes":["Backdrop & stage styling","Floral arrangement premium","Table centerpiece & signage","Lighting ambience & aisle styling"],"fallback":"theme-curation-07.webp"},{"id":"midnight-noir","name":"Midnight Noir","note":"Dekorasi hitam, emas, dan cahaya candle untuk resepsi malam yang dramatis.","amount":99000000,"img":"https://i.pinimg.com/736x/6a/92/ac/6a92ac4d84729b3de855ba94fc425f55.jpg","swatches":["#8f9e7e","#fffaf1","#d9c19a"],"venue":"Evening concept","guestRange":"150–400 pax","includes":["Backdrop & stage styling","Floral arrangement premium","Table centerpiece & signage","Lighting ambience & aisle styling"],"fallback":"theme-curation-08.webp"},{"id":"sakura-dream","name":"Sakura Dream","note":"Inspirasi taman Jepang dengan bunga pastel dan detail kayu natural.","amount":76000000,"img":"https://cdn.meroevent.com/cdn-cgi/image/quality%3D100/admin/decoration/f82b1e6fb7334eeda8e5352a48e00dfa.JPG","swatches":["#b68a92","#f7eee9","#263d58"],"venue":"Garden concept","guestRange":"250–800 pax","includes":["Backdrop & stage styling","Floral arrangement premium","Table centerpiece & signage","Lighting ambience & aisle styling"],"fallback":"theme-curation-09.webp"},{"id":"terracotta-love","name":"Terracotta Love","note":"Warna terracotta, peach, dan beige untuk pesta hangat bernuansa earthy.","amount":68000000,"img":"https://www.rsvppartyrentalsny.com/wp-content/uploads/2023/04/Ashley-Ryan-multicultural-wedding-Petronella-Photography_322.jpg","swatches":["#c7a56d","#fff9eb","#687b91"],"venue":"Earthy concept","guestRange":"150–400 pax","includes":["Backdrop & stage styling","Floral arrangement premium","Table centerpiece & signage","Lighting ambience & aisle styling"],"fallback":"theme-curation-10.webp"},{"id":"emerald-regency","name":"Emerald Regency","note":"Hijau emerald dan gold dengan komposisi floral yang megah.","amount":94000000,"img":"https://i.weddinghero.ca/gallery/5508/preview_r5-event-design_r16aX71k.jpg","swatches":["#8f9e7e","#fffaf1","#d9c19a"],"venue":"Classic concept","guestRange":"250–800 pax","includes":["Backdrop & stage styling","Floral arrangement premium","Table centerpiece & signage","Lighting ambience & aisle styling"],"fallback":"theme-curation-11.webp"},{"id":"pearl-coast","name":"Pearl Coast","note":"Nuansa coastal dengan putih mutiara, pasir, dan aksen biru lembut.","amount":82000000,"img":"https://static.showit.co/1200/vEuTBlGWS8aBXnt6ZMIhPA/124649/emerald-green-gold-luxury-reception-vinyl-floor-greenery-donut-table-centrepiece-candles.png","swatches":["#b68a92","#f7eee9","#263d58"],"venue":"Coastal concept","guestRange":"150–400 pax","includes":["Backdrop & stage styling","Floral arrangement premium","Table centerpiece & signage","Lighting ambience & aisle styling"],"fallback":"theme-curation-12.webp"},{"id":"javanese-heritage","name":"Javanese Heritage","note":"Rangkaian adat Nusantara dengan sentuhan tradisi dan kemewahan.","amount":112000000,"img":"https://media2.insideweddings.com/images/bc7af7cd7368af38ba431da1fe6d6f5a.width-1280.jpg?variant=13","swatches":["#c7a56d","#fff9eb","#687b91"],"venue":"Adat concept","guestRange":"250–800 pax","includes":["Backdrop & stage styling","Floral arrangement premium","Table centerpiece & signage","Lighting ambience & aisle styling"],"fallback":"theme-curation-13.webp"},{"id":"celestial-gold","name":"Celestial Gold","note":"Instalasi lampu gantung, aksen gold, dan detail bintang yang elegan.","amount":108000000,"img":"https://media2.insideweddings.com/images/bc7af7cd7368af38ba431da1fe6d6f5a.width-1280.jpg?variant=14","swatches":["#8f9e7e","#fffaf1","#d9c19a"],"venue":"Luxury concept","guestRange":"150–400 pax","includes":["Backdrop & stage styling","Floral arrangement premium","Table centerpiece & signage","Lighting ambience & aisle styling"],"fallback":"theme-curation-14.webp"},{"id":"minimalist-white","name":"Minimalist White","note":"Dekorasi minimalis putih dengan garis bersih dan komposisi bunga modern.","amount":59000000,"img":"photo-1511285560929-80b456fea0bc.jpg","swatches":["#b68a92","#f7eee9","#263d58"],"venue":"Minimal concept","guestRange":"250–800 pax","includes":["Backdrop & stage styling","Floral arrangement premium","Table centerpiece & signage","Lighting ambience & aisle styling"],"fallback":"photo-1511285560929-80b456fea0bc.jpg"},{"id":"lavender-haze","name":"Lavender Haze","note":"Lavender, lilac, dan silver untuk perayaan yang lembut dan dreamy.","amount":74000000,"img":"photo-1537633552985-df8429e8048b.jpg","swatches":["#c7a56d","#fff9eb","#687b91"],"venue":"Pastel concept","guestRange":"150–400 pax","includes":["Backdrop & stage styling","Floral arrangement premium","Table centerpiece & signage","Lighting ambience & aisle styling"],"fallback":"photo-1537633552985-df8429e8048b.jpg"},{"id":"tropical-paradise","name":"Tropical Paradise","note":"Daun tropis, bunga eksotis, dan warna cerah untuk pesta outdoor.","amount":79000000,"img":"photo-1464366400600-7168b8af9bc3.jpg","swatches":["#8f9e7e","#fffaf1","#d9c19a"],"venue":"Tropical concept","guestRange":"250–800 pax","includes":["Backdrop & stage styling","Floral arrangement premium","Table centerpiece & signage","Lighting ambience & aisle styling"],"fallback":"photo-1464366400600-7168b8af9bc3.jpg"},{"id":"art-deco-glam","name":"Art Deco Glam","note":"Geometri art deco, brass, dan detail hitam yang sophisticated.","amount":102000000,"img":"photo-1519225421980-715cb0215aed.jpg","swatches":["#b68a92","#f7eee9","#263d58"],"venue":"Art Deco concept","guestRange":"150–400 pax","includes":["Backdrop & stage styling","Floral arrangement premium","Table centerpiece & signage","Lighting ambience & aisle styling"],"fallback":"photo-1519225421980-715cb0215aed.jpg"},{"id":"candlelight-romance","name":"Candlelight Romance","note":"Ribuan titik cahaya lilin, bunga ivory, dan meja intimate.","amount":91000000,"img":"photo-1523438885200-e635ba2c371e.jpg","swatches":["#c7a56d","#fff9eb","#687b91"],"venue":"Romantic concept","guestRange":"250–800 pax","includes":["Backdrop & stage styling","Floral arrangement premium","Table centerpiece & signage","Lighting ambience & aisle styling"],"fallback":"photo-1523438885200-e635ba2c371e.jpg"},{"id":"royal-batik","name":"Royal Batik Nusantara","note":"Motif batik, warna maroon, dan gold dalam tata dekorasi kontemporer.","amount":107000000,"img":"photo-1519167758481-83f550bb49b3.jpg","swatches":["#8f9e7e","#fffaf1","#d9c19a"],"venue":"Nusantara concept","guestRange":"150–400 pax","includes":["Backdrop & stage styling","Floral arrangement premium","Table centerpiece & signage","Lighting ambience & aisle styling"],"fallback":"photo-1519167758481-83f550bb49b3.jpg"}] },
  { id: 'groom', label: 'Busana pengantin pria', estimate: 'Estimasi sewa', items: [
    { id: 'tuxedo', name: 'Midnight Tuxedo', note: 'Tuksedo beludru hitam dengan dasi kupu-kupu.', amount: 2800000, img: 'tuxedo.webp' },
    { id: 'beskap', name: 'Beskap Keemasan', note: 'Beskap putih dengan bros emas dan kain batik.', amount: 3400000, img: 'beskap.webp' },
    { id: 'azure-suit', name: 'Azure Tailored Suit', note: 'Setelan biru muda dengan potongan modern.', amount: 2600000, img: 'azure-suit.webp' },
    { id: 'navy-tux', name: 'Admiral Navy Tuxedo', note: 'Tuksedo navy klasik dengan lapel satin.', amount: 3200000, img: 'navy-tux.webp' },
    { id: 'ivory-jacket', name: 'Ivory Dinner Jacket', note: 'Jaket ivory dengan celana hitam.', amount: 3100000, img: 'ivory-jacket.webp' },
    { id: 'black-beskap', name: 'Beskap Jawa Klasik', note: 'Beskap hitam dipadukan dengan kain batik.', amount: 3600000, img: 'black-beskap.webp' },
    { id: 'linen-suit', name: 'Sand Linen Suit', note: 'Setelan linen krem untuk acara luar ruang.', amount: 2400000, img: 'linen-suit.webp' },
    { id: 'emerald-tux', name: 'Emerald Velvet Tuxedo', note: 'Beludru hijau zamrud untuk resepsi malam.', amount: 3800000, img: 'emerald-tux.webp' },
    { id: 'gray-suit', name: 'Ash Three-Piece Suit', note: 'Setelan abu dengan rompi senada.', amount: 2900000, img: 'gray-suit.webp' },
    { id: 'gold-traditional', name: 'Adat Hitam & Emas', note: 'Busana adat dengan detail bordir emas.', amount: 4600000, img: 'gold-traditional.webp' },
    { id: 'burgundy-tux', name: 'Burgundy Tuxedo', note: 'Tuksedo burgundy dengan aksesori hitam.', amount: 3500000, img: 'burgundy-tux.webp' }
  ] },
  { id: 'bride', label: 'Busana pengantin perempuan', estimate: 'Estimasi sewa', items: [
    { id: 'satin', name: 'Ivory Satin Gown', note: 'Gaun satin ivory dengan veil panjang.', amount: 6200000, img: 'satin.webp' },
    { id: 'kebaya', name: 'Kebaya Puspa Emas', note: 'Kebaya renda ivory-emas dengan kain batik.', amount: 7400000, img: 'kebaya.webp' },
    { id: 'blue-gown', name: 'Blue Silk Reverie', note: 'Gaun biru lembut dengan renda dan lengan panjang.', amount: 6800000, img: 'blue-gown.webp' },
    { id: 'pearl-gown', name: 'Pearl A-Line Gown', note: 'Gaun putih mutiara dengan siluet A-line.', amount: 5800000, img: 'pearl-gown.webp' },
    { id: 'gold-gown', name: 'Champagne Embroidered Gown', note: 'Bordir emas lembut di atas kain champagne.', amount: 8200000, img: 'gold-gown.webp' },
    { id: 'hijab-gown', name: 'Ivory Hijab Bridal', note: 'Gaun putih berlengan panjang dengan hijab senada.', amount: 6500000, img: 'hijab-gown.webp' },
    { id: 'red-kebaya', name: 'Kebaya Merah Klasik', note: 'Kebaya merah dengan detail bordir dan kain batik.', amount: 7300000, img: 'red-kebaya.webp' },
    { id: 'rose-gown', name: 'Dusty Rose Tulle', note: 'Lapisan tulle merah muda lembut.', amount: 6100000, img: 'rose-gown.webp' },
    { id: 'mermaid-gown', name: 'Ivory Mermaid Gown', note: 'Siluet mermaid dengan ekor gaun menjuntai.', amount: 6900000, img: 'mermaid-gown.webp' },
    { id: 'lace-gown', name: 'Heritage Lace Gown', note: 'Renda putih klasik dengan lengan panjang.', amount: 7600000, img: 'lace-gown.webp' },
    { id: 'silver-gown', name: 'Silver Blue Bridal', note: 'Gaun biru perak dengan detail berkilau.', amount: 7900000, img: 'silver-gown.webp' }
  ] }
];
const SERVICE_CATALOG = [{"id":"photo-video","name":"Photography & Cinematic Film","category":"Dokumentasi","price":18500000,"note":"Liputan foto, video cinematic, highlight film, dan album pilihan."},{"id":"makeup","name":"Bridal Makeup & Hairdo","category":"Beauty","price":8500000,"note":"Makeup pengantin, hairdo, touch-up, dan pendamping keluarga inti."},{"id":"catering","name":"Premium Catering Experience","category":"Jamuan","price":32500000,"note":"Menu buffet, food stall, tasting menu, dan kru pelayanan."},{"id":"entertainment","name":"Live Music & Entertainment","category":"Hiburan","price":12500000,"note":"Band akustik, vocalist, sound system, dan operator."},{"id":"mc","name":"Professional MC & Ceremony Host","category":"Acara","price":5500000,"note":"MC akad/resepsi dengan koordinasi susunan acara."},{"id":"invitation","name":"Digital Invitation & Guest RSVP","category":"Undangan","price":2500000,"note":"Undangan digital, QR RSVP, dan rekap kehadiran."},{"id":"souvenir","name":"Curated Premium Souvenir","category":"Souvenir","price":7500000,"note":"Souvenir personal, packaging, dan meja display."},{"id":"transport","name":"VIP Guest & Bridal Transport","category":"Transportasi","price":6800000,"note":"Mobil pengantin, kendaraan keluarga, dan koordinasi penjemputan."},{"id":"lighting","name":"Atmospheric Lighting & LED","category":"Produksi","price":14500000,"note":"Lighting ambience, moving head, LED screen, dan operator teknis."},{"id":"planner","name":"Full-Service Wedding Coordinator","category":"Wedding Planner","price":22000000,"note":"Koordinator utama, floor manager, dan tim usher pada hari H."}];
const TASK_CATS = ['Perencanaan', 'Venue', 'Keuangan', 'Tamu', 'Vendor', 'Busana', 'Dekorasi', 'Administrasi', 'Undangan', 'Hari H', 'Akad & Pemberkatan', 'Dokumentasi', 'Transportasi', 'Akomodasi', 'Lainnya'];
const PRIORITIES = ['High', 'Medium', 'Low'];
const GUEST_GROUPS = ['Keluarga', 'Sahabat', 'Rekan Kerja', 'Tetangga', 'VIP', 'Umum', 'Lainnya'];
const RSVP_STATUS = ['Hadir', 'Menunggu', 'Tidak hadir'];
const VENDOR_TYPES = ['Venue', 'Catering', 'Dekorasi', 'Fotografi', 'Videografi', 'Busana', 'Makeup', 'Undangan', 'Hiburan', 'Wedding Organizer', 'MC', 'Souvenir', 'Transportasi', 'Akomodasi', 'Lainnya'];
const VENDOR_STATUSES = ['Negosiasi', 'Terpilih', 'Selesai', 'Batal'];
const EXPENSE_CATS = ['Venue', 'Catering', 'Dekorasi', 'Busana', 'Makeup', 'Fotografi', 'Videografi', 'Undangan', 'Hiburan', 'Wedding Organizer', 'MC', 'Souvenir', 'Transportasi', 'Akomodasi', 'Lainnya'];
const PALETTE = [
  { name: 'Navy', hex: '#142d4b' },
  { name: 'Gold', hex: '#b99a69' },
  { name: 'Blue', hex: '#6687aa' },
  { name: 'Sage', hex: '#8fa48e' },
  { name: 'Blush', hex: '#c9a6a0' },
  { name: 'Sand', hex: '#d8c7ae' }
];
const PRESET_MOODS = [
  { title: 'Garden Romance', note: 'Floral arch, sage & ivory', img: 'assets/photo-1497250681960-ef046c08a56e.jpg' },
  { title: 'The Grand Venue', note: 'Ballroom dengan cahaya hangat', img: 'assets/photo-1519741497674-611481863552.jpg' },
  { title: 'Elegant Table', note: 'Meja panjang, lilin, dan bunga', img: 'assets/photo-1519167758481-83f550bb49b3.jpg' },
  { title: 'Bridal Moments', note: 'Detail busana dan veil', img: 'assets/photo-1537633552985-df8429e8048b.jpg' },
  { title: 'The Little Details', note: 'Cincin, undangan, dan souvenirs', img: 'assets/photo-1511285560929-80b456fea0bc.jpg' },
  { title: 'Dream Celebration', note: 'Suasana malam penuh cahaya', img: 'assets/photo-1464366400600-7168b8af9bc3.jpg' }
];
const TESTIMONIALS = [
  { quote: 'Birawa membuat persiapan pernikahan kami terasa ringan. Semua detail tersimpan rapi, dan kami bisa fokus menikmati momennya.', name: 'Rania & Adit', role: 'Menikah · Jakarta, 2026', ini: 'RA' },
  { quote: 'Checklist dan budget-nya sangat membantu. Kami jadi tahu apa yang harus dikerjakan minggu ini tanpa merasa kewalahan.', name: 'Salsa & Dimas', role: 'Menikah · Bandung, 2025', ini: 'SD' },
  { quote: 'Undangan digitalnya cantik dan mudah dibagikan. Keluarga kami bisa membuka detail acara langsung dari ponsel.', name: 'Nadia & Fajar', role: 'Menikah · Semarang, 2026', ini: 'NF' }
];
const VIEW_META = {
  overview: { title: 'Ringkasan', eyebrow: 'YOUR WEDDING, YOUR WAY' },
  venue: { title: 'Venue & Aula', eyebrow: 'FIND YOUR PERFECT PLACE' },
  services: { title: 'Layanan Tambahan', eyebrow: 'THE FINER DETAILS' },
  checklist: { title: 'Checklist', eyebrow: 'ONE STEP AT A TIME' },
  guests: { title: 'Daftar Tamu', eyebrow: 'THE PEOPLE YOU LOVE' },
  budget: { title: 'Perencana Budget', eyebrow: 'EVERY DETAIL IN BALANCE' },
  vendors: { title: 'Vendor Tracker', eyebrow: 'YOUR DREAM TEAM' },
  agenda: { title: 'Agenda Persiapan', eyebrow: 'KALENDER PERNIKAHAN' },
  rundown: { title: 'Rundown Hari H', eyebrow: 'THE FLOW OF YOUR DAY' },
  studio: { title: 'Tema & Busana', eyebrow: 'KOLEKSI BIRAWA' },
  moodboard: { title: 'Moodboard', eyebrow: 'COLLECT YOUR INSPIRATION' },
  seating: { title: 'Denah Duduk', eyebrow: 'A PLACE FOR EVERYONE' },
  invite: { title: 'Undangan Digital', eyebrow: 'A LITTLE INVITATION' },
  transactions: { title: 'Riwayat Transaksi', eyebrow: 'YOUR PURCHASE HISTORY' },
  settings: { title: 'Pengaturan', eyebrow: 'MAKE THIS SPACE YOURS' }
};
const ENTITIES = {
  task: {
    label: 'Tugas', eyebrow: 'CHECKLIST', hint: 'Tentukan langkah kecil yang membawa kamu lebih dekat ke hari H.',
    fields: [
      { name: 'title', label: 'Nama tugas', type: 'text', required: true, full: true, placeholder: 'Contoh: Konfirmasi dekorasi dengan florist' },
      { name: 'cat', label: 'Kategori', type: 'select', options: TASK_CATS },
      { name: 'priority', label: 'Prioritas', type: 'select', options: PRIORITIES },
      { name: 'due', label: 'Tenggat', type: 'date', full: true }
    ]
  },
  guest: {
    label: 'Tamu', eyebrow: 'GUEST LIST', hint: 'Simpan kontak dan status RSVP tamu undanganmu.',
    fields: [
      { name: 'name', label: 'Nama tamu', type: 'text', required: true, full: true, placeholder: 'Nama atau keluarga' },
      { name: 'contact', label: 'Kontak / WhatsApp', type: 'text', placeholder: '08xx atau email' },
      { name: 'group', label: 'Kelompok', type: 'select', options: GUEST_GROUPS },
      { name: 'status', label: 'Status RSVP', type: 'select', options: RSVP_STATUS },
      { name: 'note', label: 'Catatan', type: 'text', full: true, placeholder: 'Contoh: 2 orang, alergi seafood' }
    ]
  },
  expense: {
    label: 'Pengeluaran', eyebrow: 'BUDGET', hint: 'Catat pembayaran vendor atau kebutuhan acara.',
    fields: [
      { name: 'name', label: 'Nama pengeluaran', type: 'text', required: true, full: true, placeholder: 'Contoh: DP venue' },
      { name: 'cat', label: 'Kategori', type: 'select', options: EXPENSE_CATS },
      { name: 'amount', label: 'Nominal (Rp)', type: 'number', required: true, min: 1, placeholder: '0' },
      { name: 'date', label: 'Tanggal', type: 'date', full: true }
    ]
  },
  vendor: {
    label: 'Vendor', eyebrow: 'VENDOR TRACKER', hint: 'Simpan vendor pilihan, harga, dan status kerja samanya.',
    fields: [
      { name: 'name', label: 'Nama vendor', type: 'text', required: true, full: true, placeholder: 'Nama bisnis atau kontak' },
      { name: 'type', label: 'Kategori', type: 'select', options: VENDOR_TYPES },
      { name: 'status', label: 'Status', type: 'select', options: VENDOR_STATUSES },
      { name: 'contact', label: 'Kontak', type: 'text', placeholder: 'WhatsApp / email' },
      { name: 'price', label: 'Nilai kontrak (Rp)', type: 'number', min: 0, placeholder: '0' },
      { name: 'note', label: 'Catatan', type: 'textarea', full: true, placeholder: 'Detail paket, termin, atau hal penting' }
    ]
  },
  rundown: {
    label: 'Agenda', eyebrow: 'RUNDOWN', hint: 'Susun alur acara dari persiapan hingga penutupan.',
    fields: [
      { name: 'time', label: 'Waktu', type: 'time', required: true },
      { name: 'title', label: 'Nama agenda', type: 'text', required: true, placeholder: 'Contoh: Akad nikah' },
      { name: 'place', label: 'Lokasi', type: 'text', full: true, placeholder: 'Area utama / ruang rias' },
      { name: 'note', label: 'Catatan', type: 'textarea', full: true, placeholder: 'PIC, perlengkapan, atau detail acara' }
    ]
  },
  seat: {
    label: 'Meja', eyebrow: 'SEATING CHART', hint: 'Buat meja lalu tempatkan tamu dari daftar tamu atau kartu meja.',
    fields: [
      { name: 'name', label: 'Nama meja', type: 'text', required: true, full: true, placeholder: 'Contoh: Meja 01 · Keluarga' },
      { name: 'zone', label: 'Zona', type: 'text', placeholder: 'Area depan / tengah' },
      { name: 'capacity', label: 'Kapasitas kursi', type: 'number', min: 1, max: 40, placeholder: '8' }
    ]
  },
  mood: {
    label: 'Catatan Inspirasi', eyebrow: 'MOODBOARD', hint: 'Simpan referensi visual atau ide yang ingin kamu ingat.',
    fields: [
      { name: 'title', label: 'Judul', type: 'text', required: true, full: true, placeholder: 'Contoh: Dekorasi meja utama' },
      { name: 'img', label: 'URL gambar (opsional)', type: 'text', full: true, placeholder: 'https://...' },
      { name: 'note', label: 'Catatan', type: 'textarea', full: true, placeholder: 'Warna, bunga, tekstur, atau detail favorit' }
    ]
  },
  event: {
    label: 'Detail Acara', eyebrow: 'YOUR WEDDING', hint: 'Informasi ini dipakai untuk countdown, undangan digital, kalender, dan inspirasi venue premium.',
    fields: [
      { name: 'bride', label: 'Nama mempelai wanita', type: 'text', placeholder: 'Nama lengkap' },
      { name: 'groom', label: 'Nama mempelai pria', type: 'text', placeholder: 'Nama lengkap' },
      { name: 'date', label: 'Tanggal acara', type: 'date' },
      { name: 'time', label: 'Waktu acara', type: 'time' },
      { name: 'venueType', label: 'Tipe venue', type: 'select', options: VENUE_TYPES },
      { name: 'venue', label: 'Nama venue', type: 'select', options: VENUE_OPTIONS },
      { name: 'hall', label: 'Aula / ballroom', type: 'select', options: HALL_OPTIONS },
      { name: 'guestCount', label: 'Estimasi tamu', type: 'number', min: 0, placeholder: '300' },
      { name: 'themePackage', label: 'Tema utama', type: 'select', options: THEME_STYLE_OPTIONS, full: true },
      { name: 'city', label: 'Kota', type: 'text', placeholder: 'Kota acara' },
      { name: 'phone', label: 'WhatsApp kontak', type: 'text', full: true, placeholder: '08xx' },
      { name: 'address', label: 'Alamat lengkap', type: 'textarea', full: true, placeholder: 'Alamat venue untuk undangan dan peta' },
      { name: 'story', label: 'Cerita undangan', type: 'textarea', full: true, placeholder: 'Kalimat pembuka undangan...' }
    ]
  },
  budget: {
    label: 'Anggaran', eyebrow: 'BUDGET PLANNER', hint: 'Ubah total dana yang ingin kamu alokasikan untuk pernikahan.',
    fields: [
      { name: 'budget', label: 'Total anggaran (Rp)', type: 'number', required: true, min: 0, full: true, placeholder: '50000000' }
    ]
  },
  profile: {
    label: 'Profil', eyebrow: 'YOUR PROFILE', hint: 'Nama ini tampil di workspace dan sapaan halaman utama.',
    fields: [
      { name: 'name', label: 'Nama lengkap', type: 'text', required: true, full: true, placeholder: 'Nama kamu' }
    ]
  }
};
const KIND_KEY = { task: 'tasks', guest: 'guests', expense: 'expenses', vendor: 'vendors', rundown: 'rundown', seat: 'seats', mood: 'mood' };

/* ---------- state ---------- */
let user = null;
let data = null;
let activeView = 'overview';
let authMode = 'login';
let pendingPlan = null;
let formState = null;
let confirmCb = null;
let toastTimer = null;
let lastFocus = null;
let lightboxList = [];
let lightboxIndex = 0;
let testimonialIndex = 0;
let testimonialTimer = null;
let invTimer = null;
let inviteCtx = null;
let receiptTxId = null;
let pendingView = null;
let pendingStudio = null;
const expandedStudioGroups = new Set();
let viewAnimation = null;
let rememberedEmail = '';
const filters = {
  tasks: { q: '', cat: 'all', status: 'all' },
  guests: { q: '', status: 'all', group: 'all' },
  expenses: { q: '', cat: 'all' },
  vendors: { q: '', type: 'all', status: 'all' }
};

/* ---------- workspace data ---------- */
function wsKey(email) { return STORE.ws + String(email || '').toLowerCase(); }
function getUsers() {
  const list = readJSON(STORE.users, []);
  return Array.isArray(list) ? list.filter(u => u && u.email) : [];
}
function seedTask(title, cat, priority, due, done) {
  return { id: uid('tsk'), title, cat, priority, due, done: !!done };
}
function newWorkspace() {
  const tasks = [
    seedTask('Tentukan konsep dan tema pernikahan', 'Perencanaan', 'High', addDaysISO(14), false),
    seedTask('Tentukan tanggal dan venue acara', 'Venue', 'High', addDaysISO(10), false),
    seedTask('Susun estimasi anggaran', 'Keuangan', 'High', addDaysISO(7), false),
    seedTask('Buat daftar tamu keluarga', 'Tamu', 'Medium', addDaysISO(21), false),
    seedTask('Pilih fotografer dan videografer', 'Vendor', 'Medium', addDaysISO(30), false),
    seedTask('Tentukan dekorasi dan florist', 'Dekorasi', 'Medium', addDaysISO(35), false),
    seedTask('Pilih busana pengantin', 'Busana', 'Low', addDaysISO(45), false),
    seedTask('Siapkan dokumen pernikahan', 'Administrasi', 'High', addDaysISO(60), false)
  ];
  return {
    event: { bride: '', groom: '', date: '', time: '', venueType: '', venue: '', hall: '', guestCount: '', themePackage: '', city: '', address: '', phone: '', story: '', addons: [] },
    budget: 50000000,
    plan: 'Intimate',
    studio: { theme: '', groom: '', bride: '', fitting: '', notes: '' },
    tasks,
    expenses: [],
    guests: [],
    vendors: [],
    rundown: [],
    mood: [],
    seats: [],
    transactions: []
  };
}
function demoState() {
  const d = newWorkspace();
  d.event = {
    bride: 'Rania Putri', groom: 'Adit Pratama', date: addDaysISO(128), time: '09:00',
    venueType: 'Ballroom Hotel', venue: 'Grand Ballroom Hotel', hall: 'Grand Ballroom', guestCount: '420', themePackage: 'Royal Champagne', city: 'Jakarta',
    address: 'Jl. Jenderal Sudirman Kav. 52-53, Jakarta Selatan',
    phone: '6281234567890',
    story: 'Dua cerita yang bertemu, tumbuh bersama, dan memilih untuk melangkah seumur hidup. Kami menantikan kehadiran dan doa restu Anda di hari bahagia kami.'
  };
  d.budget = 150000000;
  d.plan = 'Signature';
  d.tasks = [
    seedTask('Tentukan tanggal dan venue acara', 'Venue', 'High', addDaysISO(-2), true),
    seedTask('Susun anggaran pernikahan', 'Keuangan', 'High', addDaysISO(-1), true),
    seedTask('Pilih fotografer dan videografer', 'Vendor', 'High', addDaysISO(14), true),
    seedTask('Konsultasi dekorasi dan florist', 'Dekorasi', 'Medium', addDaysISO(25), false),
    seedTask('Finalisasi daftar tamu', 'Tamu', 'High', addDaysISO(30), false),
    seedTask('Pilih busana dan fitting pertama', 'Busana', 'Medium', addDaysISO(40), false),
    seedTask('Siapkan dokumen administrasi', 'Administrasi', 'Medium', addDaysISO(21), false),
    seedTask('Desain undangan digital', 'Undangan', 'Low', addDaysISO(48), false),
    seedTask('Cicipi menu catering', 'Vendor', 'Medium', addDaysISO(35), false),
    seedTask('Susun rundown hari H', 'Hari H', 'High', addDaysISO(60), false),
    seedTask('Konfirmasi jumlah kursi dan meja', 'Venue', 'Medium', addDaysISO(72), false),
    seedTask('Konfirmasi pembayaran vendor', 'Keuangan', 'High', addDaysISO(68), false)
  ];
  d.seats = [
    { id: uid('seat'), name: 'Meja 01 · Keluarga Inti', zone: 'Area depan', capacity: 8 },
    { id: uid('seat'), name: 'Meja 02 · Keluarga Besar', zone: 'Area tengah', capacity: 10 },
    { id: uid('seat'), name: 'Meja 03 · Sahabat', zone: 'Area tengah', capacity: 10 },
    { id: uid('seat'), name: 'Meja 04 · Rekan Kerja', zone: 'Area belakang', capacity: 10 }
  ];
  d.guests = [
    { id: uid('gst'), name: 'Bapak & Ibu Wijaya', contact: '0812-3456-7890', group: 'Keluarga', status: 'Hadir', seatId: d.seats[0].id, note: '2 orang' },
    { id: uid('gst'), name: 'Raka Wijaya', contact: '0812-3456-7891', group: 'Keluarga', status: 'Hadir', seatId: d.seats[0].id, note: '' },
    { id: uid('gst'), name: 'Nadia Putri', contact: '0813-2211-3344', group: 'Keluarga', status: 'Hadir', seatId: d.seats[1].id, note: '' },
    { id: uid('gst'), name: 'Bapak & Ibu Santoso', contact: '0813-2211-3355', group: 'Keluarga', status: 'Hadir', seatId: d.seats[1].id, note: '2 orang' },
    { id: uid('gst'), name: 'Dimas Prakoso', contact: '0857-8899-1100', group: 'Sahabat', status: 'Hadir', seatId: d.seats[2].id, note: '' },
    { id: uid('gst'), name: 'Salsabila', contact: '0857-8899-1101', group: 'Sahabat', status: 'Hadir', seatId: d.seats[2].id, note: '' },
    { id: uid('gst'), name: 'Yoga Pratama', contact: '0857-8899-1102', group: 'Sahabat', status: 'Hadir', seatId: d.seats[2].id, note: '' },
    { id: uid('gst'), name: 'Fajar Nugroho', contact: '0821-4455-6677', group: 'Rekan Kerja', status: 'Menunggu', seatId: '', note: '' },
    { id: uid('gst'), name: 'Intan Permata', contact: '0821-4455-6678', group: 'Rekan Kerja', status: 'Menunggu', seatId: '', note: '' },
    { id: uid('gst'), name: 'Maya Lestari', contact: '0819-7788-2211', group: 'Keluarga', status: 'Menunggu', seatId: '', note: '' },
    { id: uid('gst'), name: 'Bapak & Ibu Hartono', contact: '0819-7788-2212', group: 'Tetangga', status: 'Tidak hadir', seatId: '', note: 'Di luar kota' },
    { id: uid('gst'), name: 'Kevin Tanujaya', contact: '0812-9988-7766', group: 'Rekan Kerja', status: 'Tidak hadir', seatId: '', note: '' }
  ];
  d.expenses = [
    { id: uid('exp'), name: 'DP venue The Grand Ballroom', cat: 'Venue', amount: 25000000, date: addDaysISO(-42), note: '' },
    { id: uid('exp'), name: 'DP catering 300 pax', cat: 'Catering', amount: 18000000, date: addDaysISO(-35), note: '' },
    { id: uid('exp'), name: 'Dekorasi utama dan floral arch', cat: 'Dekorasi', amount: 8500000, date: addDaysISO(-28), note: '' },
    { id: uid('exp'), name: 'Paket fotografi dan video', cat: 'Fotografi', amount: 5000000, date: addDaysISO(-21), note: '' },
    { id: uid('exp'), name: 'Busana pengantin dan fitting', cat: 'Busana', amount: 4000000, date: addDaysISO(-14), note: '' },
    { id: uid('exp'), name: 'Desain undangan digital', cat: 'Undangan', amount: 1500000, date: addDaysISO(-7), note: '' },
    { id: uid('exp'), name: 'Band akustik resepsi', cat: 'Hiburan', amount: 3500000, date: addDaysISO(-3), note: '' }
  ];
  d.vendors = [
    { id: uid('vnd'), name: 'The Grand Ballroom', type: 'Venue', contact: '021-555-0199', price: 45000000, status: 'Terpilih', note: 'Kapasitas 400 pax · termasuk ruang rias' },
    { id: uid('vnd'), name: 'Lumiere Catering', type: 'Catering', contact: '0812-7700-1122', price: 36000000, status: 'Terpilih', note: 'Menu fusion Indonesia · free tasting 6 pax' },
    { id: uid('vnd'), name: 'Bloom & Vine', type: 'Dekorasi', contact: 'hello@bloomvine.demo', price: 18500000, status: 'Negosiasi', note: 'Konsep garden romantic, menunggu revisi quotation' },
    { id: uid('vnd'), name: 'Aperture Stories', type: 'Fotografi', contact: '0857-3300-4455', price: 12000000, status: 'Terpilih', note: 'Paket full day + album premium' },
    { id: uid('vnd'), name: 'Ayu Makeup Artist', type: 'Makeup', contact: '0819-6600-7788', price: 6500000, status: 'Selesai', note: 'Sudah trial, look soft glam' }
  ];
  d.rundown = [
    { id: uid('rdn'), time: '06:30', title: 'Persiapan pengantin', place: 'Ruang rias', note: 'Makeup, busana, dan foto persiapan' },
    { id: uid('rdn'), time: '08:00', title: 'Tamu mulai hadir', place: 'Area resepsi', note: 'Registrasi dan welcome drink' },
    { id: uid('rdn'), time: '09:00', title: 'Akad nikah', place: 'The Grand Ballroom', note: 'Dipandu MC dan penghulu' },
    { id: uid('rdn'), time: '11:00', title: 'Resepsi dibuka', place: 'Grand Ballroom', note: 'Entrance pengantin' },
    { id: uid('rdn'), time: '11:30', title: 'Makan malam dan hiburan', place: 'Grand Ballroom', note: 'Band akustik dan photobooth' },
    { id: uid('rdn'), time: '13:00', title: 'Foto bersama keluarga', place: 'Photo corner', note: 'Keluarga inti dan besar' },
    { id: uid('rdn'), time: '14:00', title: 'Penutupan dan ucapan terima kasih', place: 'Grand Ballroom', note: 'Doorprize dan farewell' }
  ];
  d.mood = PRESET_MOODS.slice(0, 3).map(p => ({ id: uid('mood'), title: p.title, note: p.note, img: p.img }));
  d.transactions = [{
    id: uid('trx'), plan: 'Signature', amount: PLANS.Signature.price, method: 'Virtual Account (Demo)',
    name: 'Rania & Adit', date: new Date(Date.now() - 86400000 * 3).toISOString(),
    status: 'Berhasil (Demo)', ref: 'BRW-DEMO01'
  }];
  return d;
}
function normalizeWorkspace(raw) {
  const base = newWorkspace();
  const d = Object.assign({}, base, raw || {});
  d.event = Object.assign({}, base.event, (raw && raw.event) || {});
  d.event.addons = Array.isArray(d.event.addons) ? d.event.addons : [];
  d.budget = Math.max(0, Number(d.budget) || 0);
  d.plan = Object.hasOwn(PLANS, d.plan) ? d.plan : 'Intimate';
  d.studio = Object.assign({}, base.studio, raw && raw.studio);
  for (const group of STUDIO_GROUPS) {
    if (!group.items.some(item => item.id === d.studio[group.id])) d.studio[group.id] = '';
  }
  d.studio.fitting = /^\d{4}-\d{2}-\d{2}$/.test(d.studio.fitting) ? d.studio.fitting : '';
  d.studio.notes = String(d.studio.notes || '').slice(0, 500);
  const list = key => (Array.isArray(d[key]) ? d[key] : []);
  d.tasks = list('tasks').map(t => {
    if (Array.isArray(t)) return { id: uid('tsk'), title: String(t[0] || 'Tugas'), cat: t[2] || 'Umum', priority: 'Medium', due: '', done: !!t[1] };
    return {
      id: t.id || uid('tsk'), title: String(t.title || t.name || 'Tugas'),
      cat: t.cat || t.category || 'Umum',
      priority: PRIORITIES.indexOf(t.priority) >= 0 ? t.priority : 'Medium',
      due: t.due || '', done: !!t.done
    };
  });
  d.expenses = list('expenses').map(x => ({
    id: x.id || uid('exp'), name: x.name || 'Pengeluaran', cat: x.cat || x.category || 'Lainnya',
    amount: Number(x.amount) || 0, date: x.date || todayISO(), note: x.note || ''
  }));
  d.guests = list('guests').map(g => ({
    id: g.id || uid('gst'), name: g.name || 'Tamu', contact: g.contact || '',
    group: g.group || 'Umum',
    status: RSVP_STATUS.indexOf(g.status) >= 0 ? g.status : 'Menunggu',
    seatId: g.seatId || '', note: g.note || ''
  }));
  d.vendors = list('vendors').map(v => ({
    id: v.id || uid('vnd'), name: v.name || 'Vendor', type: v.type || 'Lainnya',
    contact: v.contact || '', price: Number(v.price) || 0,
    status: VENDOR_STATUSES.indexOf(v.status) >= 0 ? v.status : 'Negosiasi',
    note: v.note || ''
  }));
  d.rundown = list('rundown').map(r => ({
    id: r.id || uid('rdn'), time: r.time || '09:00', title: r.title || 'Agenda',
    place: r.place || '', note: r.note || ''
  }));
  d.mood = list('mood').map(m => ({
    id: m.id || uid('mood'), title: m.title || 'Inspirasi', note: m.note || '', img: m.img || ''
  }));
  d.seats = list('seats').map(s => ({
    id: s.id || uid('seat'), name: s.name || 'Meja', zone: s.zone || '',
    capacity: Math.max(1, Number(s.capacity || s.count) || 8)
  }));
  d.transactions = list('transactions').map(t => ({
    id: t.id || uid('trx'), plan: PLANS[t.plan] ? t.plan : 'Signature',
    amount: Number(t.amount) || 0, method: t.method || 'Virtual Account (Demo)',
    name: t.name || '', date: t.date || new Date().toISOString(),
    status: t.status || 'Berhasil (Demo)', ref: t.ref || 'AUR-' + hashStr(t.id || Date.now()).toUpperCase()
  }));
  return d;
}
function loadWorkspace(email) {
  const raw = readJSON(wsKey(email), null);
  if (raw) return normalizeWorkspace(raw);
  if (String(email).toLowerCase() === STORE.demoEmail) return demoState();
  return newWorkspace();
}
function saveWorkspace() {
  if (!user || !data) return;
  if (!writeJSON(wsKey(user.email), data)) toast('Data gagal disimpan. Penyimpanan browser mungkin penuh.', 'error');
}

/* ---------- ui basics ---------- */
function toast(message, type) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = message;
  el.className = 'toast show' + (type ? ' ' + type : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = 'toast'; }, 3200);
}
function jumpTo(y) {
  const root = document.documentElement;
  const prev = root.style.scrollBehavior;
  root.style.scrollBehavior = 'auto';
  window.scrollTo(0, y || 0);
  root.style.scrollBehavior = prev;
}
function openModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  if (!$$('.modal-backdrop.open').length) lastFocus = document.activeElement;
  el.classList.add('open');
  el.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  setTimeout(() => {
    if (!el.classList.contains('open')) return;
    const target = id === 'authModal' ? $(authMode === 'register' ? '#authName' : '#authEmail') : el.querySelector('input:not([type=hidden]):not([disabled]), select, textarea, button');
    if (target) target.focus();
  }, 80);
}
function closeModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.remove('open');
  el.setAttribute('aria-hidden', 'true');
  if (!$$('.modal-backdrop.open').length) {
    document.body.style.overflow = '';
    if (lastFocus && typeof lastFocus.focus === 'function') {
      try { lastFocus.focus(); } catch (err) { /* abaikan */ }
    }
  }
  if (id === 'confirmModal') confirmCb = null;
}
function askConfirm(options) {
  $('#confirmTitle').textContent = options.title || 'Lanjutkan tindakan ini?';
  $('#confirmText').textContent = options.text || 'Tindakan ini tidak dapat dibatalkan.';
  $('#confirmYes').textContent = options.label || 'Ya, lanjutkan';
  $('#confirmYes').className = 'btn ' + (options.danger === false ? 'btn-primary' : 'btn-danger');
  confirmCb = options.onYes || null;
  openModal('confirmModal');
}
function applyTheme(theme, persist) {
  const next = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = next;
  if (persist !== false) writeJSON(STORE.theme, next);
  const meta = $('#metaTheme');
  if (meta) meta.setAttribute('content', next === 'dark' ? '#0d1824' : '#fbfcfe');
  syncThemeChoices();
}
function syncThemeChoices() {
  const current = document.documentElement.dataset.theme;
  $$('.theme-choice').forEach(btn => btn.classList.toggle('active', btn.dataset.themeValue === current));
}
function showPublic() {
  $('#loginOpen').textContent = user && data ? 'Dashboard' : 'Masuk';
  $('#topbar').classList.remove('hidden');
  $('#publicPage').classList.remove('hidden');
  $('#footer').classList.remove('hidden');
  $('#workspace').classList.add('hidden');
  $('#invitePage').classList.add('hidden');
  closeSidebar();
  closeMenu();
}
function showWorkspaceOnly() {
  $('#topbar').classList.add('hidden');
  $('#publicPage').classList.add('hidden');
  $('#footer').classList.add('hidden');
  $('#invitePage').classList.add('hidden');
  $('#workspace').classList.remove('hidden');
  closeSidebar();
}
function updateUserUI() {
  if (!user || !data) return;
  const initial = initialsOf(user.name);
  const planInfo = PLANS[data.plan] || PLANS.Intimate;
  $('#profileName').textContent = user.name;
  $('#profileSub').textContent = data.event.date ? fmtDateShort(data.event.date) : 'Personal workspace';
  $('#profileAvatar').textContent = initial.charAt(0) || 'A';
  $('#topUserName').textContent = user.name;
  $('#topInitial').textContent = initial.charAt(0) || 'A';
  $('#topUserPlan').textContent = data.plan + ' plan';
  $('#planName').textContent = data.plan;
  $('#planNote').textContent = planInfo.note;
  $('#sidePlanBtn').textContent = data.plan === 'Evermore' ? 'Paket teratas ✦' : 'Upgrade paket ↗';
  $('#sidePlanBtn').disabled = data.plan === 'Evermore';
}
function enterWorkspace(view) {
  if (!user || !data) return;
  showWorkspaceOnly();
  updateUserUI();
  render(view || 'overview');
  $('#viewTitle').focus({ preventScroll: true });
  jumpTo(0);
  requestAnimationFrame(() => jumpTo(0));
}
function leaveWorkspace() {
  showPublic();
  jumpTo(0);
}
function refresh(focusSelector) {
  const y = window.scrollY;
  render(activeView);
  jumpTo(y);
  if (focusSelector) {
    const el = $(focusSelector);
    if (el) {
      el.focus();
      if (el.setSelectionRange && el.type !== 'email') {
        try { el.setSelectionRange(el.value.length, el.value.length); } catch (err) { /* abaikan */ }
      }
    }
  }
}

/* ---------- authentication ---------- */
function setAuthMode(mode) {
  authMode = mode === 'register' ? 'register' : 'login';
  const isLogin = authMode === 'login';
  $('#nameField').classList.toggle('hidden', isLogin);
  $('#loginTab').classList.toggle('active', isLogin);
  $('#loginTab').setAttribute('aria-selected', String(isLogin));
  $('#registerTab').classList.toggle('active', !isLogin);
  $('#registerTab').setAttribute('aria-selected', String(!isLogin));
  $('#authTitle').innerHTML = isLogin ? 'Selamat datang kembali.' : 'Buat akun Birawa.';
  $('#authSubtitle').textContent = isLogin
    ? 'Masuk untuk melanjutkan rencana istimewamu.'
    : 'Buat akun untuk menyimpan semua rencana pernikahan.';
  $('#authSubmit').innerHTML = (isLogin ? 'Masuk ' : 'Buat akun ') + icon('arrow');
  $('#authPassword').autocomplete = isLogin ? 'current-password' : 'new-password';
  $('#authPassword').type = 'password';
  $('#passToggle').setAttribute('aria-label', 'Tampilkan kata sandi');
  $('#authError').hidden = true;
  $$('#authForm [aria-invalid]').forEach(input => input.removeAttribute('aria-invalid'));
}
function authError(message, field) {
  const error = $('#authError');
  error.textContent = message;
  error.hidden = false;
  if (field) {
    const input = $(field);
    input.setAttribute('aria-invalid', 'true');
    input.focus();
  }
}
function openAuth(mode, view, plan, studio) {
  pendingStudio = studio || null;
  pendingPlan = plan || null;
  pendingView = view || null;
  setAuthMode(mode || 'login');
  if (authMode === 'login' && rememberedEmail && rememberedEmail !== STORE.demoEmail && !$('#authEmail').value) {
    $('#authEmail').value = rememberedEmail;
  }
  openModal('authModal');
}
function saveSession(remember, email) {
  clearSession();
  try {
    if (remember) localStorage.setItem(STORE.session, email);
  } catch (err) { /* Sesi tetap aktif selama halaman terbuka. */ }
}
function clearSession() {
  for (const type of ['localStorage', 'sessionStorage']) {
    try { window[type].removeItem(STORE.session); }
    catch (err) { /* Penyimpanan dapat diblokir oleh browser. */ }
  }
}
function finishAuth(account, message) {
  user = { name: account.name, email: account.email };
  const remember = $('#rememberMe').checked;
  rememberedEmail = remember ? account.email : '';
  saveSession(remember, account.email);
  data = loadWorkspace(account.email);
  saveWorkspace();
  const plan = pendingPlan;
  pendingPlan = null;
  closeModal('authModal');
  if (pendingStudio) selectStudio(pendingStudio.group, pendingStudio.item);
  pendingStudio = null;
  enterWorkspace(pendingView);
  pendingView = null;
  toast(message || 'Berhasil masuk. Selamat datang!');
  $('#authForm').reset();
  $('#authPassword').value = '';
  if (plan) {
    setTimeout(() => {
      if (!plan.price) setPlan(plan.plan, 0, { free: true });
      else openPayment(plan.plan, plan.price);
    }, 350);
  }
}
function handleAuthSubmit(e) {
  e.preventDefault();
  $('#authError').hidden = true;
  $$('#authForm [aria-invalid]').forEach(input => input.removeAttribute('aria-invalid'));
  const name = $('#authName').value.trim();
  const email = $('#authEmail').value.trim().toLowerCase();
  const password = $('#authPassword').value;
  if (!validEmail(email)) { authError('Masukkan alamat email yang valid.', '#authEmail'); return; }
  if (password.length < 6) { authError('Kata sandi minimal 6 karakter.', '#authPassword'); return; }
  const users = getUsers();
  if (authMode === 'register') {
    if (name.length < 2) { authError('Isi nama lengkap terlebih dahulu.', '#authName'); return; }
    if (users.some(u => u.email === email)) { authError('Email sudah terdaftar. Silakan masuk.', '#authEmail'); return; }
    const account = { name, email, pass: digest(password), createdAt: new Date().toISOString() };
    users.push(account);
    if (!writeJSON(STORE.users, users)) {
      authError('Akun gagal disimpan. Periksa izin atau kapasitas penyimpanan browser.');
      return;
    }
    finishAuth(account, 'Akun berhasil dibuat. Selamat merencanakan!');
  } else {
    const account = users.find(u => u.email === email);
    if (!account || account.pass !== digest(password)) {
      authError('Email atau kata sandi tidak sesuai.', '#authPassword');
      return;
    }
    finishAuth(account, 'Berhasil masuk. Selamat datang kembali!');
  }
}
function ensureDemoUser() {
  const users = getUsers();
  let demo = users.find(u => u.email === STORE.demoEmail);
  if (!demo) {
    demo = { name: 'Rania & Adit', email: STORE.demoEmail, pass: digest(STORE.demoPass), createdAt: new Date().toISOString(), demo: true };
    users.push(demo);
    writeJSON(STORE.users, users);
  }
  const button = $('#authDemo');
  if (button) button.title = 'Masuk dengan contoh rencana pernikahan';
}
function demoLogin() {
  let users = getUsers();
  let demo = users.find(u => u.email === STORE.demoEmail);
  if (!demo) {
    demo = { name: 'Rania & Adit', email: STORE.demoEmail, pass: digest(STORE.demoPass), createdAt: new Date().toISOString(), demo: true };
    users.push(demo);
    writeJSON(STORE.users, users);
  }
  user = { name: demo.name, email: demo.email };
  rememberedEmail = '';
  saveSession(false, demo.email);
  data = loadWorkspace(demo.email);
  saveWorkspace();
  const plan = pendingPlan;
  pendingPlan = null;
  closeModal('authModal');
  if (pendingStudio) selectStudio(pendingStudio.group, pendingStudio.item);
  pendingStudio = null;
  enterWorkspace(pendingView);
  pendingView = null;
  toast('Kamu masuk dengan akun demo. Jelajahi semua fitur ✦');
  if (plan) {
    setTimeout(() => {
      if (!plan.price) setPlan(plan.plan, 0, { free: true });
      else openPayment(plan.plan, plan.price);
    }, 350);
  }
}
function recallLogin() {
  const email = readStorage('localStorage', STORE.session);
  if (email && getUsers().some(account => account.email === email)) rememberedEmail = email;
}
function confirmLogout() {
  askConfirm({
    title: 'Keluar dari workspace?',
    text: 'Data rencanamu tetap tersimpan dan bisa dibuka kembali dengan akun yang sama.',
    label: 'Keluar',
    onYes: () => {
      clearSession();
      rememberedEmail = '';
      $('#authForm').reset();
      user = null;
      data = null;
      showPublic();
      jumpTo(0);
      toast('Kamu sudah keluar. Sampai jumpa lagi!', 'info');
    }
  });
}
function migrateLegacy() {
  if (readStorage('localStorage', STORE.migrated) === '1') return;
  try {
    const legacyUsers = readJSON(STORE.legacyUsers, []);
    const users = getUsers();
    const legacyEmails = [];
    if (Array.isArray(legacyUsers)) {
      legacyUsers.forEach(old => {
        if (!old || !old.email) return;
        const email = String(old.email).trim().toLowerCase();
        legacyEmails.push(email);
        if (!users.some(u => u.email === email)) {
          users.push({
            name: old.name || 'Pasangan', email,
            pass: digest(String(old.password || old.pass || 'demo123')),
            createdAt: new Date().toISOString()
          });
        }
      });
      writeJSON(STORE.users, users);
    }
    const legacyData = readJSON(STORE.legacyData, null);
    if (legacyData && legacyEmails.length) {
      const migrated = migrateLegacyData(legacyData);
      legacyEmails.forEach(email => {
        if (!readStorage('localStorage', wsKey(email))) writeJSON(wsKey(email), migrated);
      });
    }
    localStorage.setItem(STORE.migrated, '1');
  } catch (err) {
    console.warn('Migrasi data lama dilewati.', err);
  }
}
function migrateLegacyData(old) {
  const d = newWorkspace();
  d.event = Object.assign({}, d.event, old.event || {});
  d.budget = Number(old.budget) || d.budget;
  d.plan = PLANS[old.plan] ? old.plan : 'Intimate';
  if (Array.isArray(old.tasks)) d.tasks = old.tasks.map(t => {
    if (Array.isArray(t)) return { id: uid('tsk'), title: String(t[0] || 'Tugas'), cat: t[2] || 'Umum', priority: 'Medium', due: '', done: !!t[1] };
    return t;
  });
  if (Array.isArray(old.guests)) d.guests = old.guests.map(g => ({
    id: g.id || uid('gst'), name: g.name || 'Tamu', contact: g.contact || '', group: g.group || 'Umum',
    status: RSVP_STATUS.indexOf(g.status) >= 0 ? g.status : 'Menunggu', seatId: g.seatId || '', note: g.note || ''
  }));
  if (Array.isArray(old.expenses)) d.expenses = old.expenses.map(x => ({
    id: x.id || uid('exp'), name: x.name || 'Pengeluaran', cat: x.cat || x.category || 'Lainnya',
    amount: Number(x.amount) || 0, date: x.date || todayISO(), note: x.note || ''
  }));
  if (Array.isArray(old.vendors)) d.vendors = old.vendors;
  if (Array.isArray(old.rundown)) d.rundown = old.rundown;
  if (Array.isArray(old.mood)) d.mood = old.mood;
  if (Array.isArray(old.seats)) d.seats = old.seats;
  if (Array.isArray(old.transactions)) d.transactions = old.transactions;
  return normalizeWorkspace(d);
}

/* ---------- workspace render ---------- */
function welcome(title, desc, actions) {
  const meta = VIEW_META[activeView] || VIEW_META.overview;
  return '<div class="welcome-row' + (activeView === 'overview' ? ' overview-welcome' : '') + '"><div><span class="eyebrow">' + esc(meta.eyebrow) + '</span><h2>' + title + '</h2><p>' + esc(desc) + '</p></div>' +
    (actions ? '<div class="welcome-actions">' + actions + '</div>' : '') + '</div>';
}
function statGrid(items) {
  return '<div class="stat-grid">' + items.map(item =>
    '<div class="stat-card' + (item.accent ? ' accent' : '') + '"><span>' + esc(item.label) + '</span><strong>' + item.value + '</strong><small>' + esc(item.note || '') + '</small>' +
    (item.icon ? '<i class="stat-icon">' + icon(item.icon) + '</i>' : '') + '</div>'
  ).join('') + '</div>';
}
function progressMeta(left, right) {
  return '<div class="progress-meta"><span>' + left + '</span><b>' + right + '</b></div>';
}
function emptyState(iconName, title, text, action) {
  return '<div class="empty-state"><span class="empty-icon">' + icon(iconName) + '</span><b>' + esc(title) + '</b><p>' + esc(text) + '</p>' + (action || '') + '</div>';
}
function filterSearch(path, placeholder, value) {
  return '<label class="filter-search">' + icon('search') + '<input type="search" data-filter="' + path + '" value="' + esc(value) + '" placeholder="' + esc(placeholder) + '" aria-label="' + esc(placeholder) + '"></label>';
}
function filterSelect(path, options, current) {
  return '<select class="select-sm" data-filter="' + path + '" aria-label="Filter">' + options.map(opt => {
    const value = typeof opt === 'string' ? opt : opt.value;
    const label = typeof opt === 'string' ? opt : opt.label;
    return '<option value="' + esc(value) + '"' + (String(current) === String(value) ? ' selected' : '') + '>' + esc(label) + '</option>';
  }).join('') + '</select>';
}
function filterCount(shown, total) {
  return '<span class="filter-count">' + shown + ' / ' + total + ' item</span>';
}
function dueHtml(task) {
  if (!task.due) return '';
  const d = daysUntil(task.due);
  let cls = '';
  let label = fmtDateShort(task.due);
  if (!task.done && d !== null && d < 0) { cls = 'overdue'; label = 'Terlambat ' + Math.abs(d) + ' hari'; }
  else if (!task.done && d !== null && d === 0) { cls = 'soon'; label = 'Tenggat hari ini'; }
  else if (!task.done && d !== null && d <= 3) { cls = 'soon'; label = 'Tenggat ' + d + ' hari lagi'; }
  return '<span class="due ' + cls + '">' + icon('calendar') + esc(label) + '</span>';
}
function spent() {
  return (data ? data.expenses : []).reduce((total, item) => total + (Number(item.amount) || 0), 0);
}
function taskRow(task) {
  return '<div class="task-row' + (task.done ? ' done' : '') + '">' +
    '<input type="checkbox" data-task-check="' + task.id + '"' + (task.done ? ' checked' : '') + ' aria-label="Tandai ' + esc(task.title) + '">' +
    '<div class="task-main"><span class="task-title">' + esc(task.title) + '</span>' +
    '<div class="task-meta"><span class="tag blue">' + esc(task.cat) + '</span><span class="priority ' + String(task.priority || 'Medium').toLowerCase() + '">' + esc(task.priority) + '</span>' + dueHtml(task) + '</div></div>' +
    '<div class="task-actions"><button type="button" class="icon-mini" data-act="edit" data-kind="task" data-id="' + task.id + '" aria-label="Ubah tugas">' + icon('edit') + '</button>' +
    '<button type="button" class="icon-mini danger" data-act="del" data-kind="task" data-id="' + task.id + '" aria-label="Hapus tugas">' + icon('trash') + '</button></div></div>';
}
function overviewTaskRow(task) {
  return '<label class="task-row"><input type="checkbox" data-task-check="' + task.id + '" aria-label="Tandai ' + esc(task.title) + '">' +
    '<span class="task-main"><span class="task-title">' + esc(task.title) + '</span><span class="task-meta"><span class="tag blue">' + esc(task.cat) + '</span>' + dueHtml(task) + '</span></span></label>';
}
function countCard(c) {
  if (c === null) {
    return '<section class="count-card"><span class="eyebrow">SAVE THE DATE</span><h3>Tentukan tanggal hari bahagiamu</h3>' +
      '<p class="empty-note">Countdown akan tampil setelah tanggal acara disimpan.</p>' +
      '<button class="btn btn-white btn-sm" data-act="event">Atur detail acara ' + icon('arrow') + '</button></section>';
  }
  const d = toDate(data.event.date);
  const month = d ? d.toLocaleDateString('id-ID', { month: 'short' }).toUpperCase() : '—';
  const year = d ? d.getFullYear() : '—';
  return '<section class="count-card"><span class="eyebrow">' + (c >= 0 ? 'THE BIG DAY IS COMING' : 'A BEAUTIFUL MEMORY') + '</span>' +
    '<h3>' + (c >= 0 ? esc(fmtDateLong(data.event.date)) : 'Hari bahagiamu telah berlalu') + '</h3>' +
    '<div class="count-numbers"><div><strong>' + Math.abs(c) + '</strong><small>HARI ' + (c >= 0 ? 'LAGI' : 'LALU') + '</small></div>' +
    '<div><strong>' + esc(month) + '</strong><small>' + esc(String(year)) + '</small></div></div>' +
    '<div class="count-meta">' + icon('pin') + esc(data.event.venue || 'Venue belum diatur') + (data.event.city ? ' · ' + esc(data.event.city) : '') + '</div>' +
    '<button class="btn btn-white btn-sm" data-act="event">Perbarui detail ' + icon('arrow') + '</button></section>';
}

/* ---------- views ---------- */
function viewOverview() {
  const total = data.tasks.length;
  const done = data.tasks.filter(t => t.done).length;
  const pct = total ? Math.round(done / total * 100) : 0;
  const used = spent();
  const budgetPct = data.budget ? Math.round(used / data.budget * 100) : 0;
  const confirmed = data.guests.filter(g => g.status === 'Hadir').length;
  const c = daysUntil(data.event.date);
  const next = data.rundown.slice().sort((a, b) => String(a.time).localeCompare(String(b.time))).slice(0, 4);
  const themeGroup = STUDIO_GROUPS.find(group => group.id === 'theme');
  const groomGroup = STUDIO_GROUPS.find(group => group.id === 'groom');
  const brideGroup = STUDIO_GROUPS.find(group => group.id === 'bride');
  const selectedTheme = themeGroup && themeGroup.items.find(item => item.id === data.studio.theme);
  const selectedGroom = groomGroup && groomGroup.items.find(item => item.id === data.studio.groom);
  const selectedBride = brideGroup && brideGroup.items.find(item => item.id === data.studio.bride);
  const selectedAddons = Array.isArray(data.event.addons) ? data.event.addons.length : 0;
  const openTasks = data.tasks.filter(t => !t.done)
    .sort((a, b) => String(a.due || '9999-12-31').localeCompare(String(b.due || '9999-12-31'))).slice(0, 5);

  return welcome('Halo, ' + esc(firstName()) + '.',
    'Pantau persiapan, pengeluaran, dan konfirmasi tamu dari sini.',
    '<button class="btn btn-outline" data-act="event">' + icon('calendar') + ' Detail acara</button>' +
    '<button class="btn btn-primary" data-act="print-report">' + icon('printer') + ' Cetak ringkasan</button>') +
    '<section class="workspace-hero"><div class="workspace-hero-copy"><span class="eyebrow">BIRAWA PRIVATE WEDDING SPACE</span><h2>' + esc(data.event.bride || 'The Bride') + ' <i>&</i> ' + esc(data.event.groom || 'The Groom') + '</h2><p>' + esc(data.event.venue || 'Pilih venue impianmu') + (data.event.hall ? ' · ' + esc(data.event.hall) : '') + '</p><div class="workspace-hero-actions"><button class="btn btn-gold" data-act="event">Lengkapi detail acara ' + icon('arrow') + '</button><button class="btn btn-glass" data-act="go" data-view="venue">Jelajahi venue</button></div></div><div class="workspace-hero-count"><small>' + (c === null ? 'MENUJU HARI BAHAGIA' : (c >= 0 ? 'HARI MENUJU PERNIKAHAN' : 'HARI SEJAK PERNIKAHAN')) + '</small><strong>' + (c === null ? '—' : Math.abs(c)) + '</strong><span>' + (data.event.date ? fmtDateShort(data.event.date) : 'Tanggal belum ditentukan') + '</span></div><span class="workspace-hero-ornament">✧</span></section>' +
    statGrid([
      { label: 'PROGRES PERSIAPAN', value: pct + '%', note: done + ' dari ' + total + ' tugas selesai', icon: 'checklist' },
      { label: 'TOTAL ANGGARAN', value: shortMoney(data.budget), note: 'Dana yang direncanakan', icon: 'wallet' },
      { label: 'TOTAL PENGELUARAN', value: shortMoney(used), note: data.expenses.length + ' pengeluaran tercatat', icon: 'receipt' },
      { label: 'TAMU TERKONFIRMASI', value: String(confirmed), note: 'Dari ' + data.guests.length + ' tamu terdaftar', icon: 'users', accent: true }
    ]) +
    '<section class="overview-spotlights">' +
    '<article class="spotlight-card spotlight-card-primary"><small>CURATED DIRECTION</small><h3>' + esc(data.event.venue || 'Venue impian belum dipilih') + '</h3><p>' + esc(selectedTheme ? selectedTheme.name : 'Pilih tema dekorasi untuk melengkapi mood keseluruhan acara.') + '</p><div class="spotlight-meta"><span>' + icon('home') + esc(data.event.hall || 'Aula / ballroom belum dipilih') + '</span><span>' + icon('sparkle') + esc(selectedTheme ? selectedTheme.name : 'Tema dekorasi belum dipilih') + '</span></div><button class="btn btn-glass" data-act="go" data-view="venue">Atur venue &amp; aula</button></article>' +
    '<article class="spotlight-card"><small>FASHION CURATION</small><h3>' + esc(selectedBride ? selectedBride.name : 'Busana pengantin wanita') + '</h3><p>' + esc(selectedGroom ? selectedGroom.name : 'Lengkapi dengan busana pengantin pria agar konsep terlihat selaras dan premium.') + '</p><div class="selection-pills"><span>' + (selectedBride ? 'Bride look siap' : 'Bride look belum dipilih') + '</span><span>' + (selectedGroom ? 'Groom look siap' : 'Groom look belum dipilih') + '</span></div><button class="btn btn-outline" data-act="go" data-view="studio">Lihat busana</button></article>' +
    '<article class="spotlight-card"><small>PLANNER NOTES</small><h3>' + shortMoney(data.budget - used) + ' sisa budget</h3><p>' + esc(selectedAddons ? (selectedAddons + ' layanan tambahan sudah dipilih untuk melengkapi pengalaman acara.') : 'Belum ada layanan tambahan yang dipilih. Tambahkan dokumentasi, catering, atau hiburan sesuai kebutuhan.') + '</p><div class="selection-pills"><span>' + confirmed + ' tamu hadir</span><span>' + selectedAddons + ' layanan dipilih</span></div><button class="btn btn-outline" data-act="go" data-view="services">Kelola layanan</button></article>' +
    '</section>' +
    '<section class="dashboard-tools"><h3>Ruang perencanaan</h3><div class="dashboard-tool-grid">' +
    [
      ['venue','home','Venue & aula','20 pilihan tempat acara'],
      ['services','sparkle','Layanan tambahan','Dokumentasi, catering, hiburan'],
      ['agenda','calendar','Agenda persiapan','Tenggat dan fitting'],
      ['studio','sparkle','Tema & busana','Koleksi dan estimasi'],
      ['vendors','briefcase','Vendor','Kontak dan penawaran'],
      ['seating','table','Denah duduk','Meja dan penempatan tamu'],
      ['invite','mail','Undangan','Desain dan RSVP'],
      ['moodboard','image','Moodboard','Referensi visual']
    ].map(([view, glyph, title, note]) => '<button type="button" class="dashboard-tool" data-act="go" data-view="' + view + '">' +
      icon(glyph) + '<span><b>' + title + '</b><small>' + note + '</small></span>' + icon('arrow') + '</button>').join('') +
    '</div></section>' +
    '<div class="overview-grid"><div class="overview-col">' +
    '<section class="panel"><div class="panel-head"><h3>Perjalanan persiapan</h3><button class="text-action" data-act="go" data-view="checklist">Lihat semua ' + icon('arrow') + '</button></div>' +
    progressMeta(done + ' tugas selesai', pct + '%') + '<div class="progress-track"><i style="width:' + pct + '%"></i></div>' +
    '<div class="task-list">' + (openTasks.length ? openTasks.map(overviewTaskRow).join('') :
      emptyState('check', 'Semua tugas selesai', 'Waktunya menikmati prosesnya. ✦')) + '</div></section>' +
    '<section class="panel"><div class="panel-head"><h3>Ringkasan budget</h3><button class="text-action" data-act="go" data-view="budget">Detail ' + icon('arrow') + '</button></div>' +
    progressMeta('Dana terpakai', budgetPct + '%') + '<div class="budget-bar"><i class="' + (used > data.budget ? 'over' : '') + '" style="width:' + Math.min(100, budgetPct) + '%"></i></div>' +
    progressMeta('Sisa anggaran', '<b>' + money(data.budget - used) + '</b>') +
    '<p class="empty-note">' + (data.expenses.length ? data.expenses.length + ' pengeluaran tercatat. Buka budget untuk melihat rincian kategori.' : 'Belum ada pengeluaran. Mulai catat saat kamu membayar vendor pertama.') + '</p></section>' +
    '</div><div class="overview-col">' + countCard(c) +
    '<section class="panel"><div class="panel-head"><h3>Alur hari H</h3><button class="text-action" data-act="go" data-view="rundown">Rundown ' + icon('arrow') + '</button></div>' +
    (next.length ? '<div class="task-list">' + next.map(r =>
      '<div class="task-row"><span class="tag gold">' + esc(r.time) + '</span><div class="task-main"><span class="task-title">' + esc(r.title) + '</span><span class="task-meta"><span class="due">' + icon('pin') + esc(r.place || 'Lokasi belum diisi') + '</span></span></div></div>'
    ).join('') + '</div>' : '<p class="empty-note">Belum ada agenda. Susun alur acara agar hari H berjalan tenang.</p>') + '</section>' +
    '<section class="panel"><div class="panel-head"><h3>Aksi cepat</h3></div><div class="overview-actions">' +
    '<button class="btn btn-outline" data-act="add-guest">' + icon('plus') + ' Tamu</button>' +
    '<button class="btn btn-outline" data-act="add-vendor">' + icon('plus') + ' Vendor</button>' +
    '<button class="btn btn-outline" data-act="add-rundown">' + icon('plus') + ' Agenda</button>' +
    '<button class="btn btn-outline" data-act="go" data-view="invite">' + icon('mail') + ' Undangan</button>' +
    '</div></section></div></div>';
}

function viewChecklist() {
  const f = filters.tasks;
  const total = data.tasks.length;
  const done = data.tasks.filter(t => t.done).length;
  const pct = total ? Math.round(done / total * 100) : 0;
  const overdue = data.tasks.filter(t => !t.done && t.due && daysUntil(t.due) < 0).length;
  const q = f.q.toLowerCase();
  const list = data.tasks.filter(t => {
    if (f.cat !== 'all' && t.cat !== f.cat) return false;
    if (f.status === 'open' && t.done) return false;
    if (f.status === 'done' && !t.done) return false;
    return !q || (t.title + ' ' + t.cat).toLowerCase().indexOf(q) >= 0;
  });
  return welcome('Checklist <em>Hari Bahagia.</em>',
    'Tandai setiap langkah yang selesai. Small steps, big moments.',
    '<button class="btn btn-primary" data-act="add-task">' + icon('plus') + ' Tambah tugas</button>' +
    '<button class="btn btn-outline" data-act="print-report">' + icon('printer') + ' Cetak</button>') +
    statGrid([
      { label: 'TOTAL TUGAS', value: String(total), note: 'Seluruh rencana persiapan', icon: 'checklist' },
      { label: 'SELESAI', value: String(done), note: pct + '% dari daftar', icon: 'check' },
      { label: 'BELUM SELESAI', value: String(total - done), note: 'Langkah yang masih menunggu', icon: 'clock' },
      { label: 'TERLAMBAT', value: String(overdue), note: overdue ? 'Perlu perhatian ekstra' : 'Semua sesuai jadwal', icon: 'alert', accent: overdue > 0 }
    ]) +
    '<section class="panel"><div class="panel-head"><h3>Daftar persiapan</h3><span class="tag gold">' + pct + '% selesai</span></div>' +
    '<div class="progress-track"><i style="width:' + pct + '%"></i></div>' +
    '<div class="filter-bar">' + filterSearch('tasks.q', 'Cari tugas...', f.q) +
    filterSelect('tasks.cat', [{ value: 'all', label: 'Semua kategori' }].concat(TASK_CATS.map(c => ({ value: c, label: c }))), f.cat) +
    filterSelect('tasks.status', [{ value: 'all', label: 'Semua status' }, { value: 'open', label: 'Belum selesai' }, { value: 'done', label: 'Selesai' }], f.status) +
    filterCount(list.length, total) + '</div>' +
    (list.length ? '<div class="task-list">' + list.map(taskRow).join('') + '</div>' :
      (total ? '<div class="filter-empty show">Tidak ada tugas yang cocok dengan filter ini.</div>' :
        emptyState('checklist', 'Belum ada tugas', 'Tambahkan rencana pertamamu untuk memulai checklist.', '<button class="btn btn-primary" data-act="add-task">' + icon('plus') + ' Tambah tugas</button>'))) +
    '</section>';
}

function seatOptionsFor(guest) {
  if (!data.seats.length) return '<option value="">Belum ada meja</option>';
  return '<option value="">— Belum diatur —</option>' + data.seats.map(seat => {
    const count = data.guests.filter(g => g.seatId === seat.id).length;
    const full = count >= seat.capacity && guest.seatId !== seat.id;
    return '<option value="' + seat.id + '"' + (guest.seatId === seat.id ? ' selected' : '') + (full ? ' disabled' : '') + '>' +
      esc(seat.name) + (full ? ' (penuh)' : ' (' + count + '/' + seat.capacity + ')') + '</option>';
  }).join('');
}
function guestStatusSelect(guest) {
  const cls = guest.status === 'Hadir' ? 'good' : guest.status === 'Tidak hadir' ? 'no' : 'wait';
  return '<select class="row-select status-select ' + cls + '" data-guest-status="' + guest.id + '" aria-label="Status RSVP ' + esc(guest.name) + '">' +
    RSVP_STATUS.map(s => '<option value="' + s + '"' + (guest.status === s ? ' selected' : '') + '>' + s + '</option>').join('') + '</select>';
}
function viewGuests() {
  const f = filters.guests;
  const total = data.guests.length;
  const groups = Array.from(new Set(data.guests.map(g => g.group).filter(Boolean)));
  const q = f.q.toLowerCase();
  const list = data.guests.filter(g => {
    if (f.status !== 'all' && g.status !== f.status) return false;
    if (f.group !== 'all' && g.group !== f.group) return false;
    return !q || (g.name + ' ' + g.contact + ' ' + g.group + ' ' + g.note).toLowerCase().indexOf(q) >= 0;
  });
  return welcome('Daftar <em>Tamu Undangan.</em>',
    'Catat siapa yang akan berbagi kebahagiaan, lalu pantau konfirmasi kehadirannya.',
    '<button class="btn btn-outline" data-act="import-guests">' + icon('upload') + ' Impor CSV</button>' +
    '<button class="btn btn-primary" data-act="add-guest">' + icon('plus') + ' Tambah tamu</button>') +
    statGrid([
      { label: 'TOTAL TAMU', value: String(total), note: 'Termasuk keluarga dan sahabat', icon: 'users' },
      { label: 'HADIR', value: String(data.guests.filter(g => g.status === 'Hadir').length), note: 'Sudah mengonfirmasi hadir', icon: 'check' },
      { label: 'MENUNGGU RSVP', value: String(data.guests.filter(g => g.status === 'Menunggu').length), note: 'Belum memberikan jawaban', icon: 'clock' },
      { label: 'TIDAK HADIR', value: String(data.guests.filter(g => g.status === 'Tidak hadir').length), note: 'Tidak dapat bergabung', icon: 'info' }
    ]) +
    '<section class="panel"><div class="panel-head"><h3>Guest list & RSVP</h3><div class="panel-actions">' +
    '<button class="text-action" data-act="export-guests">' + icon('download') + ' Export CSV</button>' +
    '<button class="text-action" data-act="go" data-view="seating">' + icon('table') + ' Denah duduk</button></div></div>' +
    '<div class="filter-bar">' + filterSearch('guests.q', 'Cari nama atau kontak...', f.q) +
    filterSelect('guests.status', [{ value: 'all', label: 'Semua RSVP' }].concat(RSVP_STATUS.map(s => ({ value: s, label: s }))), f.status) +
    filterSelect('guests.group', [{ value: 'all', label: 'Semua kelompok' }].concat(groups.map(g => ({ value: g, label: g }))), f.group) +
    filterCount(list.length, total) + '</div>' +
    (total ? (list.length ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>TAMU</th><th>KONTAK</th><th>KELOMPOK</th><th>RSVP</th><th>MEJA</th><th></th></tr></thead><tbody>' +
      list.map(g => '<tr><td><b>' + esc(g.name) + '</b><small>' + esc(g.note || '—') + '</small></td>' +
        '<td>' + contactHTML(g.contact) + '</td>' +
        '<td><span class="tag blue">' + esc(g.group) + '</span></td>' +
        '<td>' + guestStatusSelect(g) + '</td>' +
        '<td><select class="row-select" data-guest-seat="' + g.id + '" aria-label="Meja untuk ' + esc(g.name) + '">' + seatOptionsFor(g) + '</select></td>' +
        '<td><div class="row-actions"><button type="button" class="icon-mini" data-act="edit" data-kind="guest" data-id="' + g.id + '" aria-label="Ubah tamu">' + icon('edit') + '</button>' +
        '<button type="button" class="icon-mini danger" data-act="del" data-kind="guest" data-id="' + g.id + '" aria-label="Hapus tamu">' + icon('trash') + '</button></div></td></tr>').join('') +
      '</tbody></table></div>' : '<div class="filter-empty show">Tidak ada tamu yang cocok dengan filter ini.</div>') :
      emptyState('users', 'Belum ada tamu', 'Tambahkan tamu atau impor daftar dari file CSV.', '<button class="btn btn-primary" data-act="add-guest">' + icon('plus') + ' Tambah tamu</button>')) +
    '</section>';
}

function expenseBreakdown() {
  return EXPENSE_CATS.map((cat, i) => ({
    cat,
    amount: data.expenses.filter(e => e.cat === cat).reduce((sum, e) => sum + (Number(e.amount) || 0), 0),
    color: PALETTE[i % PALETTE.length].hex
  })).filter(item => item.amount > 0);
}
function viewBudget() {
  const f = filters.expenses;
  const used = spent();
  const remaining = data.budget - used;
  const pct = data.budget ? Math.round(used / data.budget * 100) : 0;
  const q = f.q.toLowerCase();
  const rows = data.expenses.filter(e => {
    if (f.cat !== 'all' && e.cat !== f.cat) return false;
    return !q || (e.name + ' ' + e.cat + ' ' + e.note).toLowerCase().indexOf(q) >= 0;
  });
  const cats = expenseBreakdown();
  const catTotal = cats.reduce((sum, item) => sum + item.amount, 0);
  let acc = 0;
  const stops = catTotal ? cats.map(item => {
    const start = acc;
    acc += item.amount / catTotal * 100;
    return item.color + ' ' + start.toFixed(2) + '% ' + acc.toFixed(2) + '%';
  }).join(', ') : 'var(--surface-3) 0 100%';
  const maxCat = cats.reduce((max, item) => Math.max(max, item.amount), 1);
  const catOptions = ['all'].concat(Array.from(new Set(EXPENSE_CATS.concat(data.expenses.map(e => e.cat)))));
  return welcome('Perencana <em>Budget.</em>',
    'Atur dana dengan bijak agar setiap detail tetap dalam rencana.',
    '<button class="btn btn-outline" data-act="budget">' + icon('edit') + ' Ubah anggaran</button>' +
    '<button class="btn btn-primary" data-act="print-report">' + icon('printer') + ' Laporan</button>') +
    statGrid([
      { label: 'ANGGARAN TOTAL', value: shortMoney(data.budget), note: 'Dana yang direncanakan', icon: 'wallet' },
      { label: 'SUDAH DIGUNAKAN', value: shortMoney(used), note: data.expenses.length + ' pengeluaran tercatat', icon: 'receipt' },
      { label: 'SISA ANGGARAN', value: shortMoney(remaining), note: remaining < 0 ? 'Melebihi anggaran' : 'Masih tersedia', icon: 'check', accent: remaining < 0 },
      { label: 'PERSENTASE TERPAKAI', value: pct + '%', note: 'Dari total anggaran', icon: 'grid' }
    ]) +
    '<div class="overview-grid"><div class="overview-col">' +
    '<section class="panel"><div class="panel-head"><h3>Alokasi kategori</h3><span class="tag blue">' + (data.budget ? pct : 0) + '% terpakai</span></div>' +
    '<div class="donut-layout"><div class="donut" style="--stops:' + stops + '"><div class="donut-center"><strong>' + pct + '%</strong><small>TERPAKAI</small></div></div>' +
    '<div class="legend">' + (cats.length ? cats.map(item => '<div class="legend-row"><span class="legend-dot" style="background:' + item.color + '"></span><span>' + esc(item.cat) + '</span><b>' + shortMoney(item.amount) + '</b></div>').join('') : '<p class="legend-empty">Belum ada pengeluaran untuk dipetakan.</p>') + '</div></div>' +
    (cats.length ? '<div class="cat-bars">' + cats.map(item => '<div><div class="cat-bar-head"><span>' + esc(item.cat) + '</span><b>' + money(item.amount) + '</b></div><div class="cat-bar-track"><i style="width:' + Math.max(3, Math.round(item.amount / maxCat * 100)) + '%;background:' + item.color + '"></i></div></div>').join('') + '</div>' : '') +
    '</section>' +
    '<section class="panel"><div class="panel-head"><h3>Catat pengeluaran baru</h3><span class="eyebrow">TRACK EVERY RUPIAH</span></div>' +
    '<form class="inline-form" id="expenseForm"><input name="name" placeholder="Nama pengeluaran" required>' +
    '<select name="cat">' + EXPENSE_CATS.map(c => '<option>' + c + '</option>').join('') + '</select>' +
    '<input name="amount" type="number" min="1" inputmode="numeric" placeholder="Nominal (Rp)" required>' +
    '<button class="btn btn-primary" type="submit">' + icon('plus') + ' Simpan</button></form>' +
    '<div class="filter-bar">' + filterSearch('expenses.q', 'Cari pengeluaran...', f.q) +
    filterSelect('expenses.cat', catOptions.map(c => ({ value: c, label: c === 'all' ? 'Semua kategori' : c })), f.cat) +
    filterCount(rows.length, data.expenses.length) + '</div>' +
    (data.expenses.length ? (rows.length ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>PENGELUARAN</th><th>KATEGORI</th><th>NOMINAL</th><th></th></tr></thead><tbody>' +
      rows.map(e => '<tr><td><b>' + esc(e.name) + '</b><small>' + fmtDate(e.date) + '</small></td>' +
        '<td><span class="tag blue">' + esc(e.cat) + '</span></td><td class="cell-amount">' + money(e.amount) + '</td>' +
        '<td><div class="row-actions"><button type="button" class="icon-mini" data-act="edit" data-kind="expense" data-id="' + e.id + '" aria-label="Ubah pengeluaran">' + icon('edit') + '</button>' +
        '<button type="button" class="icon-mini danger" data-act="del" data-kind="expense" data-id="' + e.id + '" aria-label="Hapus pengeluaran">' + icon('trash') + '</button></div></td></tr>').join('') +
      '</tbody></table></div>' : '<div class="filter-empty show">Tidak ada pengeluaran yang cocok.</div>') :
      '<p class="empty-note">Belum ada pengeluaran tercatat. Mulai dari DP venue atau vendor pertamamu.</p>') +
    '</section></div><div class="overview-col">' +
    '<section class="panel"><div class="panel-head"><h3>Kesehatan anggaran</h3></div>' +
    '<div class="budget-bar"><i class="' + (used > data.budget ? 'over' : '') + '" style="width:' + Math.min(100, pct) + '%"></i></div>' +
    '<div class="progress-meta"><span>Terpakai</span><b>' + money(used) + '</b></div>' +
    '<div class="progress-meta"><span>Sisa</span><b>' + money(remaining) + '</b></div>' +
    '<p class="empty-note" style="margin-top:10px">' + (remaining < 0 ? 'Pengeluaran sudah melebihi anggaran. Tinjau kategori terbesar dan sesuaikan rencana.' : 'Sisakan dana darurat sekitar 10% untuk kebutuhan tak terduga menjelang hari H.') + '</p></section>' +
    '<section class="panel"><div class="panel-head"><h3>Tips hemat</h3></div><p class="empty-note">Prioritaskan hal yang paling terlihat dan paling kamu rasakan: venue, catering, dan fotografi. Untuk detail kecil, negosiasikan paket bundling dengan vendor.</p></section>' +
    '</div></div>';
}

function vendorTagClass(status) {
  return status === 'Terpilih' ? 'green' : status === 'Negosiasi' ? 'amber' : status === 'Batal' ? 'red' : 'blue';
}
function viewVendors() {
  const f = filters.vendors;
  const types = Array.from(new Set(data.vendors.map(v => v.type).filter(Boolean)));
  const q = f.q.toLowerCase();
  const list = data.vendors.filter(v => {
    if (f.type !== 'all' && v.type !== f.type) return false;
    if (f.status !== 'all' && v.status !== f.status) return false;
    return !q || (v.name + ' ' + v.type + ' ' + v.contact + ' ' + v.note).toLowerCase().indexOf(q) >= 0;
  });
  const totalPrice = data.vendors.reduce((sum, v) => sum + (Number(v.price) || 0), 0);
  return welcome('Vendor <em>Tracker.</em>',
    'Simpan kontak, kategori, dan status vendor pilihanmu dalam satu direktori.',
    '<button class="btn btn-primary" data-act="add-vendor">' + icon('plus') + ' Tambah vendor</button>') +
    statGrid([
      { label: 'TOTAL VENDOR', value: String(data.vendors.length), note: 'Vendor yang dipertimbangkan', icon: 'briefcase' },
      { label: 'TERPILIH', value: String(data.vendors.filter(v => v.status === 'Terpilih').length), note: 'Sudah dikunci', icon: 'check' },
      { label: 'NEGOSIASI', value: String(data.vendors.filter(v => v.status === 'Negosiasi').length), note: 'Masih dalam pembicaraan', icon: 'message' },
      { label: 'ESTIMASI BIAYA', value: shortMoney(totalPrice), note: 'Total nilai kontrak vendor', icon: 'wallet', accent: true }
    ]) +
    '<section class="panel"><div class="panel-head"><h3>Direktori vendor</h3><span class="tag blue">' + data.vendors.length + ' vendor</span></div>' +
    '<div class="filter-bar">' + filterSearch('vendors.q', 'Cari vendor...', f.q) +
    filterSelect('vendors.type', [{ value: 'all', label: 'Semua kategori' }].concat(types.map(t => ({ value: t, label: t }))), f.type) +
    filterSelect('vendors.status', [{ value: 'all', label: 'Semua status' }].concat(VENDOR_STATUSES.map(s => ({ value: s, label: s }))), f.status) +
    filterCount(list.length, data.vendors.length) + '</div>' +
    (data.vendors.length ? (list.length ? '<div class="vendor-grid">' + list.map(v =>
      '<article class="vendor-card"><div class="vendor-head"><span class="vendor-symbol">' + icon('briefcase') + '</span>' +
      '<div class="vendor-actions"><button type="button" class="icon-mini" data-act="edit" data-kind="vendor" data-id="' + v.id + '" aria-label="Ubah vendor">' + icon('edit') + '</button>' +
      '<button type="button" class="icon-mini danger" data-act="del" data-kind="vendor" data-id="' + v.id + '" aria-label="Hapus vendor">' + icon('trash') + '</button></div></div>' +
      '<span class="vendor-type">' + esc(v.type) + '</span><h3>' + esc(v.name) + '</h3>' +
      '<div class="vendor-meta"><span>' + icon('phone') + contactHTML(v.contact) + '</span>' +
      '<span>' + icon('wallet') + '<b class="vendor-price">' + (v.price ? money(v.price) : 'Harga belum diisi') + '</b></span>' +
      '<span><span class="tag ' + vendorTagClass(v.status) + '">' + esc(v.status) + '</span></span></div>' +
      (v.note ? '<p class="vendor-note">' + esc(v.note) + '</p>' : '') + '</article>').join('') + '</div>' :
      '<div class="filter-empty show">Tidak ada vendor yang cocok dengan filter ini.</div>') :
      emptyState('briefcase', 'Belum ada vendor', 'Tambahkan venue, katering, fotografer, dan vendor impianmu.', '<button class="btn btn-primary" data-act="add-vendor">' + icon('plus') + ' Tambah vendor</button>')) +
    '</section>';
}

function viewRundown() {
  const rows = data.rundown.slice().sort((a, b) => String(a.time).localeCompare(String(b.time)));
  const first = rows.length ? rows[0].time : '—';
  const last = rows.length ? rows[rows.length - 1].time : '—';
  return welcome('Rundown <em>Hari H.</em>',
    'Susun alur acara agar setiap momen berjalan tepat waktu dan tenang.',
    '<button class="btn btn-outline" data-act="print-report">' + icon('printer') + ' Cetak rundown</button>' +
    '<button class="btn btn-primary" data-act="add-rundown">' + icon('plus') + ' Tambah agenda</button>') +
    statGrid([
      { label: 'TOTAL AGENDA', value: String(rows.length), note: 'Momen dalam susunan acara', icon: 'clock' },
      { label: 'MULAI', value: first, note: 'Agenda pertama', icon: 'calendar' },
      { label: 'SELESAI', value: last, note: 'Agenda terakhir', icon: 'check' },
      { label: 'TANGGAL ACARA', value: data.event.date ? fmtDateShort(data.event.date) : '—', note: data.event.date ? 'Hari bahagia' : 'Belum diatur', icon: 'heart', accent: true }
    ]) +
    '<section class="panel"><div class="panel-head"><h3>Wedding day timeline</h3><span class="tag gold">' + esc(data.event.venue || 'Venue belum diatur') + '</span></div>' +
    (rows.length ? '<div class="timeline">' + rows.map(r =>
      '<div class="timeline-item"><span class="timeline-dot"></span><div class="timeline-card"><span class="timeline-time">' + esc(r.time) + '</span>' +
      '<div class="timeline-body"><b>' + esc(r.title) + '</b><small>' + esc([r.place, r.note].filter(Boolean).join(' · ') || 'Detail belum diisi') + '</small></div>' +
      '<div class="timeline-actions"><button type="button" class="icon-mini" data-act="edit" data-kind="rundown" data-id="' + r.id + '" aria-label="Ubah agenda">' + icon('edit') + '</button>' +
      '<button type="button" class="icon-mini danger" data-act="del" data-kind="rundown" data-id="' + r.id + '" aria-label="Hapus agenda">' + icon('trash') + '</button></div></div></div>').join('') + '</div>' :
      emptyState('clock', 'Belum ada agenda', 'Mulai dari persiapan pengantin hingga penutupan acara.', '<button class="btn btn-primary" data-act="add-rundown">' + icon('plus') + ' Tambah agenda</button>')) +
    '</section>';
}

function moodCard(mood) {
  const img = safeImg(mood.img);
  return '<article class="mood-card" data-act="mood-open" data-id="' + mood.id + '" tabindex="0" style="' + (img ? "background-image:url('" + cssUrl(img) + "')" : '') + '">' +
    '<div class="mood-actions"><button type="button" class="icon-mini" data-act="edit" data-kind="mood" data-id="' + mood.id + '" aria-label="Ubah inspirasi">' + icon('edit') + '</button>' +
    '<button type="button" class="icon-mini danger" data-act="del" data-kind="mood" data-id="' + mood.id + '" aria-label="Hapus inspirasi">' + icon('trash') + '</button></div>' +
    '<div class="mood-caption"><b>' + esc(mood.title) + '</b><small>' + esc(mood.note || 'Inspirasi tersimpan') + '</small></div></article>';
}
function presetCard(preset, index) {
  return '<article class="mood-card" data-act="mood-open" data-index="' + index + '" tabindex="0" style="background-image:url(\'' + cssUrl(preset.img) + '\')">' +
    '<div class="mood-actions"><button type="button" class="icon-mini" data-act="save-mood" data-index="' + index + '" aria-label="Simpan ke moodboard">' + icon('plus') + '</button></div>' +
    '<div class="mood-caption"><b>' + esc(preset.title) + '</b><small>' + esc(preset.note) + '</small></div></article>';
}
function viewMoodboard() {
  return welcome('Moodboard <em>Inspirasi.</em>',
    'Kumpulkan referensi warna, dekorasi, busana, dan suasana impianmu.',
    '<button class="btn btn-primary" data-act="add-mood">' + icon('plus') + ' Tambah catatan</button>') +
    '<section class="panel"><div class="panel-head"><h3>Inspirasi tersimpan</h3><span class="tag gold">' + data.mood.length + ' item</span></div>' +
    (data.mood.length ? '<div class="mood-grid">' + data.mood.map(moodCard).join('') + '</div>' :
      emptyState('image', 'Moodboard masih kosong', 'Simpan catatan pribadi atau ambil inspirasi dari koleksi di bawah.', '<button class="btn btn-primary" data-act="add-mood">' + icon('plus') + ' Tambah catatan</button>')) +
    '</section>' +
    '<section class="panel"><div class="panel-head"><h3>Palet warna</h3><span class="eyebrow">KLIK UNTUK MENYALIN</span></div><div class="palette-panel">' +
    PALETTE.map(c => '<button type="button" class="swatch" data-act="copy-hex" data-hex="' + c.hex + '"><i style="background:' + c.hex + '"></i>' + esc(c.name) + ' · ' + c.hex + '</button>').join('') +
    '</div></section>' +
    '<section class="panel"><div class="panel-head"><h3>Koleksi Birawa</h3><span class="eyebrow">SIMPAN KE BOARD</span></div><div class="mood-grid">' +
    PRESET_MOODS.map(presetCard).join('') + '</div></section>';
}

function viewSeating() {
  const assigned = data.guests.filter(g => g.seatId && data.seats.some(s => s.id === g.seatId)).length;
  const unassigned = data.guests.filter(g => !g.seatId || !data.seats.some(s => s.id === g.seatId));
  const capacity = data.seats.reduce((sum, s) => sum + (Number(s.capacity) || 0), 0);
  return welcome('Denah <em>Tempat Duduk.</em>',
    'Atur pembagian meja dan jumlah kursi untuk keluarga maupun tamu.',
    '<button class="btn btn-primary" data-act="add-seat">' + icon('plus') + ' Tambah meja</button>') +
    statGrid([
      { label: 'JUMLAH MEJA', value: String(data.seats.length), note: 'Meja yang sudah dibuat', icon: 'table' },
      { label: 'TOTAL KURSUS', value: String(capacity), note: 'Kapasitas seluruh meja', icon: 'grid' },
      { label: 'TAMU DITEMPATKAN', value: String(assigned), note: 'Sudah punya meja', icon: 'check' },
      { label: 'BELUM DITEMPATKAN', value: String(unassigned.length), note: 'Perlu diatur', icon: 'users', accent: unassigned.length > 0 }
    ]) +
    '<section class="panel"><div class="panel-head"><h3>Seating arrangement</h3><button class="text-action" data-act="print-report">' + icon('printer') + ' Cetak denah</button></div>' +
    (data.seats.length ? '<div class="seat-grid">' + data.seats.map(seat => {
      const guests = data.guests.filter(g => g.seatId === seat.id);
      const pct = seat.capacity ? Math.min(100, Math.round(guests.length / seat.capacity * 100)) : 0;
      const free = Math.max(0, seat.capacity - guests.length);
      const available = unassigned.filter(g => g.status === 'Hadir');
      return '<article class="seat-card"><div class="seat-head"><div><b>' + esc(seat.name) + '</b><small>' + esc(seat.zone || 'Tanpa zona') + '</small></div>' +
        '<div class="seat-actions"><button type="button" class="icon-mini" data-act="edit" data-kind="seat" data-id="' + seat.id + '" aria-label="Ubah meja">' + icon('edit') + '</button>' +
        '<button type="button" class="icon-mini danger" data-act="del" data-kind="seat" data-id="' + seat.id + '" aria-label="Hapus meja">' + icon('trash') + '</button></div></div>' +
        '<div class="seat-occupancy"><span>' + guests.length + ' / ' + seat.capacity + ' kursi</span><span>' + pct + '%</span></div>' +
        '<div class="mini-bar"><i style="width:' + pct + '%"></i></div>' +
        '<div class="seat-guests">' + (guests.length ? guests.map(g =>
          '<span class="guest-chip">' + esc(g.name) + '<button type="button" data-act="unassign" data-id="' + g.id + '" aria-label="Keluarkan ' + esc(g.name) + '">×</button></span>').join('') :
          '<span class="seat-empty">Belum ada tamu di meja ini.</span>') + '</div>' +
        (free > 0 && available.length ? '<div class="seat-assign"><select data-assign-select="' + seat.id + '" aria-label="Pilih tamu untuk ' + esc(seat.name) + '">' +
          available.map(g => '<option value="' + g.id + '">' + esc(g.name) + '</option>').join('') + '</select>' +
          '<button type="button" class="btn btn-outline" data-act="assign" data-id="' + seat.id + '">Tempatkan</button></div>' : '') +
        '<div class="seat-foot"><small>Sisa ' + free + ' kursi</small><small>' + esc(seat.zone || '') + '</small></div></article>';
    }).join('') + '</div>' :
      emptyState('table', 'Belum ada meja', 'Tambahkan meja VIP, keluarga, atau meja tamu lainnya.', '<button class="btn btn-primary" data-act="add-seat">' + icon('plus') + ' Tambah meja</button>')) +
    '</section>';
}

function inviteMessage() {
  const e = data.event;
  return 'Kepada Yth. Bapak/Ibu/Saudara/i,\n\nDengan penuh sukacita kami mengundang Anda untuk hadir di pernikahan ' +
    (e.bride || 'mempelai wanita') + ' & ' + (e.groom || 'mempelai pria') +
    (e.date ? ' pada ' + fmtDateLong(e.date) : '') +
    (e.venue ? ' di ' + e.venue + (e.city ? ', ' + e.city : '') : '') +
    '.\n\nDetail undangan: ' + inviteLink() + '\n\nMerupakan suatu kebahagiaan bagi kami apabila Anda berkenan hadir dan memberikan doa restu.';
}
function invitePreviewHTML() {
  const e = data.event;
  return '<div class="invite-preview"><span class="script">Together with our families</span>' +
    '<h2>' + esc(e.bride || 'Nama Mempelai') + ' <span>&amp;</span> ' + esc(e.groom || 'Pasangan') + '</h2>' +
    '<p>' + esc(e.story || 'Dengan penuh rasa syukur, kami mengundang Anda untuk hadir dan memberikan doa restu pada hari bahagia kami.') + '</p>' +
    '<p class="invite-when"><b>' + esc(e.date ? fmtDateLong(e.date) : 'Tanggal acara belum diatur') + '</b>' +
    '<small>' + esc([e.time ? e.time + ' WIB' : '', e.hall || '', e.venue || 'Venue belum diatur', e.city].filter(Boolean).join(' · ')) + '</small></p>' +
    '<span class="script">We would be honoured by your presence</span></div>';
}
function viewInvite() {
  const ready = data.event.bride && data.event.groom && data.event.date && data.event.venue;
  return welcome('Undangan <em>Digital.</em>',
    'Preview undangan yang dapat dibagikan kepada keluarga dan sahabat melalui satu tautan.',
    '<button class="btn btn-outline" data-act="event">' + icon('edit') + ' Edit detail acara</button>' +
    '<button class="btn btn-primary" data-act="preview-invite">' + icon('eye') + ' Buka undangan</button>') +
    (ready ? '' : '<div class="invite-tip" style="margin-bottom:14px">' + icon('info') + '<span>Lengkapi nama mempelai, tanggal, dan venue agar undangan siap dibagikan.</span></div>') +
    '<section class="panel">' + invitePreviewHTML() +
    '<div class="invite-actions"><button class="btn btn-primary" data-act="copy-invite">' + icon('copy') + ' Salin tautan</button>' +
    '<button class="btn btn-outline" data-act="share-wa">' + icon('message') + ' Bagikan WhatsApp</button>' +
    '<button class="btn btn-outline" data-act="download-ics">' + icon('calendar') + ' Simpan kalender</button>' +
    '<button class="btn btn-outline" data-act="print-invite">' + icon('printer') + ' Cetak</button></div></section>' +
    '<section class="panel"><div class="panel-head"><h3>Detail undangan</h3></div><div class="inv-details" style="margin-bottom:0">' +
    '<div class="inv-detail"><span>' + icon('calendar') + '</span><small>TANGGAL</small><b>' + esc(data.event.date ? fmtDate(data.event.date) : 'Belum diatur') + '</b><p>' + esc(data.event.time || 'Waktu menyusul') + '</p></div>' +
    '<div class="inv-detail"><span>' + icon('pin') + '</span><small>VENUE</small><b>' + esc(data.event.hall || data.event.venue || 'Belum diatur') + '</b><p>' + esc([data.event.venueType, data.event.venue, data.event.city].filter(Boolean).join(' · ') || 'Lokasi menyusul') + '</p></div>' +
    '<div class="inv-detail"><span>' + icon('heart') + '</span><small>PASANGAN</small><b>' + esc(data.event.bride || 'Mempelai') + ' &amp; ' + esc(data.event.groom || 'Pasangan') + '</b><p>Dengan penuh cinta</p></div>' +
    '</div></section>' +
    '<div class="invite-tip">' + icon('info') + '<span>Tautan undangan dibuat langsung dari data di browser ini. Agar bisa dibuka orang lain, unggah folder website ke hosting. Setelah itu, salin tautan dan bagikan.</span></div>';
}

function viewTransactions() {
  const total = data.transactions.reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
  return welcome('Riwayat <em>Transaksi.</em>',
    'Lihat paket dan simulasi pembayaran yang pernah dilakukan di akun ini.',
    '<button class="btn btn-outline" data-act="upgrade">' + icon('star') + ' Kelola paket</button>') +
    statGrid([
      { label: 'JUMLAH TRANSAKSI', value: String(data.transactions.length), note: 'Riwayat pembayaran demo', icon: 'receipt' },
      { label: 'TOTAL NOMINAL', value: shortMoney(total), note: 'Tidak ada uang sungguhan', icon: 'wallet' },
      { label: 'PAKET AKTIF', value: data.plan, note: (PLANS[data.plan] || PLANS.Intimate).desc, icon: 'star', accent: true },
      { label: 'STATUS', value: 'Demo', note: 'Pembayaran hanya simulasi', icon: 'info' }
    ]) +
    '<section class="panel"><div class="panel-head"><h3>Pembayaran paket</h3><span class="tag blue">' + data.transactions.length + ' transaksi</span></div>' +
    (data.transactions.length ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>TANGGAL</th><th>PAKET</th><th>METODE</th><th>NOMINAL</th><th>STATUS</th><th></th></tr></thead><tbody>' +
      data.transactions.map(t => '<tr><td><b>' + fmtDate(t.date) + '</b><small>' + esc(t.ref) + '</small></td>' +
        '<td>' + esc(t.plan) + '</td><td>' + esc(t.method) + '</td><td class="cell-amount">' + money(t.amount) + '</td>' +
        '<td><span class="tag green">' + esc(t.status) + '</span></td>' +
        '<td><button type="button" class="text-action" data-act="receipt" data-id="' + t.id + '">' + icon('receipt') + ' Bukti</button></td></tr>').join('') +
      '</tbody></table></div>' : emptyState('receipt', 'Belum ada transaksi', 'Pembayaran paket Signature dan Evermore adalah simulasi. Tidak ada uang sungguhan yang ditagihkan.')) +
    '</section>';
}

function agendaItems() {
  const items = data.tasks.filter(task => !task.done && typeof task.due === 'string' && toDate(task.due))
    .map(task => ({ date: task.due, label: task.title, type: 'Checklist', view: 'checklist' }));
  if (data.studio.fitting) items.push({ date: data.studio.fitting, label: 'Fitting busana', type: 'Busana', view: 'studio' });
  if (typeof data.event.date === 'string' && toDate(data.event.date)) items.push({ date: data.event.date, label: 'Hari pernikahan', type: 'Acara', view: 'rundown' });
  return items.sort((a, b) => a.date.localeCompare(b.date));
}
function viewAgenda() {
  const items = agendaItems();
  const groups = [
    { title: 'Akan datang', rows: items.filter(item => daysUntil(item.date) >= 0) },
    { title: 'Tanggal terlewat', rows: items.filter(item => daysUntil(item.date) < 0) }
  ];
  return welcome('Agenda <em>Persiapan.</em>', 'Lihat tenggat checklist, jadwal fitting, dan tanggal pernikahan.',
    '<button class="btn btn-primary" data-act="add-task">' + icon('plus') + ' Tambah tugas</button>') +
    '<div class="agenda-grid">' + groups.map(group => '<section class="panel"><div class="panel-head"><h3>' + group.title +
      '</h3></div>' + (group.rows.length ? group.rows.map(item => '<button type="button" class="agenda-row" data-act="go" data-view="' +
        item.view + '"><span class="tag blue">' + fmtDateShort(item.date) + '</span><span><b>' + esc(item.label) +
        '</b><small>' + item.type + '</small></span>' + icon('arrow') + '</button>').join('') :
        '<p class="empty-note">Belum ada agenda di bagian ini.</p>') + '</section>').join('') + '</div>';
}
function studioCatalog(workspace) {
  if (!workspace) return renderPublicStudioShowcases();
  return STUDIO_GROUPS.map(group => {
    const selected = workspace ? data.studio[group.id] : '';
    const cards = group.items.map(item => {
        const chosen = selected === item.id;
        const swatches = item.swatches ? '<div class="studio-swatches" aria-hidden="true">' +
          item.swatches.map(color => '<i style="background:' + color + '"></i>').join('') + '</div>' : '';
        const meta = (item.venue || item.guestRange) ? '<div class="studio-meta"><span>' + esc(item.venue || group.label) + '</span><span>' + esc(item.guestRange || group.estimate) + '</span></div>' : '';
        const includes = item.includes ? '<ul class="studio-includes">' + item.includes.slice(0, 4).map(row => '<li>' + esc(row) + '</li>').join('') + '</ul>' : '';
        return '<article class="studio-card' + (chosen ? ' selected' : '') + '"><img class="studio-image studio-image-' +
          group.id + '" src="' + esc(imageSource(item.img)) + '" onerror="this.onerror=null;this.src=\'' + esc(imageFallback(item.fallback || item.img)) + '\'" alt="' + esc(item.name) + '" loading="lazy">' +
          '<div class="studio-copy">' + meta + '<h4>' + item.name + '</h4><p>' + item.note + '</p>' + swatches + includes +
          '<small>' + group.estimate + '</small><strong>' + money(item.amount) + '</strong>' +
          '<button class="btn ' + (chosen ? 'btn-primary' : 'btn-outline') + '" type="button" data-act="studio-pick" data-group="' +
          group.id + '" data-id="' + item.id + '"' + (workspace ? ' aria-pressed="' + chosen + '"' : '') + '>' +
          (chosen ? '✓ Dipilih · batalkan' : 'Pilih ' + (group.id === 'theme' ? 'tema' : 'busana')) + '</button></div></article>';
      });
    const expanded = workspace && (expandedStudioGroups.has(group.id) || group.items.slice(3).some(item => item.id === selected));
    const more = cards.length > 3 ? '<details class="studio-more" data-studio-group="' + group.id + '"' + (expanded ? ' open' : '') +
      '><summary><span class="studio-show">Lihat ' + (cards.length - 3) + ' pilihan lainnya</span><span class="studio-hide">Tutup pilihan tambahan</span></summary>' +
      '<div class="studio-grid">' + cards.slice(3).join('') + '</div></details>' : '';
    return '<section class="studio-group"><h3>' + group.label + ' <small>' + cards.length + ' pilihan</small></h3><div class="studio-grid">' +
      cards.slice(0, 3).join('') + '</div>' + more + '</section>';
  }).join('');
}
function publicStudioCard(group, item) {
  const swatches = item.swatches ? '<div class="studio-swatches" aria-hidden="true">' + item.swatches.map(color => '<i style="background:' + color + '"></i>').join('') + '</div>' : '';
  const includes = item.includes ? '<ul class="studio-includes">' + item.includes.slice(0, 3).map(row => '<li>' + esc(row) + '</li>').join('') + '</ul>' : '';
  const meta = (item.venue || item.guestRange) ? '<div class="studio-meta"><span>' + esc(item.venue || group.label) + '</span><span>' + esc(item.guestRange || group.estimate) + '</span></div>' : '<div class="studio-meta"><span>' + esc(group.label) + '</span><span>' + esc(group.estimate) + '</span></div>';
  return '<article class="studio-card studio-card-public"><img class="studio-image studio-image-' + group.id + '" src="' + esc(imageSource(item.img)) + '" onerror="this.onerror=null;this.src=\'' + esc(imageFallback(item.fallback || item.img)) + '\'" alt="' + esc(item.name) + '" loading="lazy">' +
    '<div class="studio-copy">' + meta + '<h4>' + esc(item.name) + '</h4><p>' + esc(item.note) + '</p>' + swatches + includes + '<small>' + esc(group.estimate) + '</small><strong>' + money(item.amount) + '</strong>' +
    '<button class="btn btn-outline catalog-pick-btn" type="button" data-catalog-pick="' + group.id + '" data-catalog-id="' + item.id + '">Pilih koleksi</button></div></article>';
}
function renderPublicStudioShowcases() {
  return STUDIO_GROUPS.map(group => '<section class="showcase-group">' +
    '<div class="showcase-head"><div><h3>' + esc(group.label) + '</h3><p>' + esc(group.estimate) + ' · geser untuk melihat lebih banyak pilihan.</p></div>' +
    '<div class="showcase-controls"><button class="slider-btn" type="button" data-slider-btn="prev" aria-label="Sebelumnya">‹</button><button class="slider-btn" type="button" data-slider-btn="next" aria-label="Berikutnya">›</button></div></div>' +
    '<div class="slider-shell" data-slider-shell><div class="slider-track studio-slider-track" data-slider-track>' +
      group.items.map(item => publicStudioCard(group, item)).join('') + '</div></div></section>').join('');
}
function renderPublicVenueCollection() {
  return '<div class="showcase-group showcase-group-venue">' +
    '<div class="showcase-head"><div><h3>Kurasi venue premium Birawa</h3><p>Geser ke samping untuk melihat ballroom, hall, garden venue, hingga private estate.</p></div>' +
    '<div class="showcase-controls"><button class="slider-btn" type="button" data-slider-btn="prev" aria-label="Sebelumnya">‹</button><button class="slider-btn" type="button" data-slider-btn="next" aria-label="Berikutnya">›</button></div></div>' +
    '<div class="slider-shell slider-shell-venue" data-slider-shell><div class="slider-track venue-slider-track" data-slider-track>' +
      VENUE_COLLECTION.map(item => '<article class="venue-card reveal">' +
        '<div class="venue-card-media"><img class="venue-card-photo" src="' + esc(imageSource(item.img)) + '" onerror="this.onerror=null;this.src=\'' + esc(imageFallback(item.fallback)) + '\'" alt="' + esc(item.name) + '" loading="lazy">' +
        '<span class="venue-type-badge">' + esc(item.type) + '</span></div>' +
        '<div class="venue-card-copy">' +
          '<div class="venue-card-meta"><span>' + esc(item.city) + '</span><span>' + esc(item.pax) + '</span></div>' +
          '<h3>' + esc(item.name) + '</h3>' +
          '<h4>' + esc(item.hall) + '</h4>' +
          '<p>' + esc(item.note) + '</p>' +
          '<ul class="venue-includes">' + item.includes.map(row => '<li>' + esc(row) + '</li>').join('') + '</ul>' +
          '<div class="venue-price"><small>Estimasi paket venue*</small><strong>' + money(item.price) + '</strong></div>' +
          '<button class="btn btn-primary venue-pick-btn" type="button" data-venue-pick="' + item.id + '">Pilih venue & aula</button>' +
        '</div></article>').join('') +
    '</div></div></div>';
}
function initShowcaseSliders(root = document) {
  root.querySelectorAll('[data-slider-shell]').forEach(shell => {
    if (shell.dataset.ready === '1') return;
    shell.dataset.ready = '1';
    const track = shell.querySelector('[data-slider-track]');
    if (!track) return;
    const host = shell.closest('.showcase-group');
    const prev = host ? host.querySelector('[data-slider-btn="prev"]') : null;
    const next = host ? host.querySelector('[data-slider-btn="next"]') : null;
    const update = () => {
      const max = Math.max(0, track.scrollWidth - track.clientWidth - 4);
      if (prev) prev.disabled = track.scrollLeft <= 4;
      if (next) next.disabled = track.scrollLeft >= max;
    };
    const move = dir => track.scrollBy({ left: dir * Math.max(track.clientWidth * 0.82, 280), behavior: 'smooth' });
    if (prev) prev.addEventListener('click', () => move(-1));
    if (next) next.addEventListener('click', () => move(1));
    track.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update, { passive: true });
    track.querySelectorAll('img').forEach(img => img.addEventListener('load', update, { once: true }));
    update();
  });
}
function studioSummary() {
  const picked = STUDIO_GROUPS.map(group => ({ group, item: group.items.find(item => item.id === data.studio[group.id]) }));
  const total = picked.reduce((sum, row) => sum + (row.item ? row.item.amount : 0), 0);
  return '<dl class="studio-totals">' + picked.map(({ group, item }) => '<div><dt>' + group.label +
    '</dt><dd>' + (item ? item.name + ' · ' + money(item.amount) : 'Belum dipilih') + '</dd></div>').join('') +
    '<div><dt>Total estimasi</dt><dd><strong>' + money(total) + '</strong></dd></div></dl>';
}
function viewStudio() {
  return welcome('Tema &amp; <em>Busana.</em>', 'Simpan pilihan kedua mempelai dan rencanakan jadwal fitting.') +
    '<div class="studio-overview"><section class="panel"><div class="panel-head"><h3>Pilihanmu</h3></div>' + studioSummary() +
    '<p class="empty-note">Harga katalog bersifat ilustratif. Estimasi ini belum masuk ke catatan pengeluaran.</p></section>' +
    '<section class="panel"><div class="panel-head"><h3>Jadwal fitting</h3></div><form id="fittingForm">' +
    '<div class="field"><label for="fittingDate">Tanggal fitting</label><input id="fittingDate" type="date" value="' + esc(data.studio.fitting) + '"></div>' +
    '<div class="field"><label for="fittingNotes">Catatan fitting</label><textarea id="fittingNotes" maxlength="500" rows="2" placeholder="Lokasi, jam, atau penyesuaian busana">' + esc(data.studio.notes) + '</textarea></div>' +
    '<button type="submit" class="btn btn-primary">Simpan jadwal</button></form></section></div>' + studioCatalog(true);
}
function selectStudio(groupId, itemId, toggle = false) {
  const group = STUDIO_GROUPS.find(group => group.id === groupId);
  if (!data || !group || !group.items.some(item => item.id === itemId)) return;
  data.studio[groupId] = toggle && data.studio[groupId] === itemId ? '' : itemId;
  saveWorkspace();
}


function viewVenue() {
  const chosen = data.event.venue || '';
  const count = VENUE_COLLECTION.length;
  return welcome('Venue &amp; <em>Aula Pilihan.</em>', 'Bandingkan inspirasi ballroom, gedung, convention hall, garden venue, dan private estate. Tiap pilihan menampilkan aula, kapasitas, kota, fasilitas, dan estimasi agar proses kurasi terasa lebih premium.',
    '<button class="btn btn-outline" data-act="event">' + icon('edit') + ' Detail acara</button>') +
    statGrid([
      { label: 'KURASI VENUE', value: String(count), note: 'Pilihan inspirasi', icon: 'home' },
      { label: 'VENUE TERPILIH', value: chosen ? '1' : '0', note: chosen || 'Belum memilih venue', icon: 'check', accent: !!chosen },
      { label: 'KAPASITAS', value: '80–1.800', note: 'Rentang kapasitas inspirasi', icon: 'users' },
      { label: 'AREA', value: '20', note: 'Konsep venue & aula', icon: 'pin' }
    ]) +
    '<section class="panel venue-dashboard-panel"><div class="panel-head"><div><h3>Kurasi venue Birawa</h3><p class="empty-note">Nama dan estimasi adalah konsep katalog; konfirmasi langsung sebelum pemesanan.</p></div>' +
    '<span class="tag gold">20 PILIHAN</span></div><div class="venue-filter-row">' +
    '<label class="filter-search">' + icon('search') + '<input id="venueSearch" type="search" placeholder="Cari nama venue, kota, atau aula..." aria-label="Cari venue"></label>' +
    '<select id="venueTypeFilter" class="select-sm" aria-label="Filter tipe venue"><option value="all">Semua tipe venue</option>' +
    Array.from(new Set(VENUE_COLLECTION.map(v => v.type))).map(type => '<option value="' + esc(type) + '">' + esc(type) + '</option>').join('') +
    '</select></div><div class="venue-dashboard-grid" id="venueDashboardGrid">' +
    VENUE_COLLECTION.map(item => '<article class="venue-dashboard-card" data-search="' + esc((item.name + ' ' + item.hall + ' ' + item.city + ' ' + item.type).toLowerCase()) + '" data-type="' + esc(item.type) + '">' +
      '<div class="venue-dashboard-image"><img src="' + esc(imageSource(item.img)) + '" onerror="this.onerror=null;this.src=\'' + esc(imageFallback(item.fallback)) + '\'" alt="' + esc(item.name) + '" loading="lazy"><span>' + esc(item.type) + '</span></div>' +
      '<div class="venue-dashboard-copy"><div class="venue-card-meta"><span>' + esc(item.city) + '</span><span>' + esc(item.pax) + '</span></div><h3>' + esc(item.name) + '</h3><h4>' + esc(item.hall) + '</h4><p>' + esc(item.note) + '</p>' +
      '<ul>' + item.includes.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul><div class="venue-dashboard-price"><small>Estimasi ilustratif</small><strong>' + money(item.price) + '</strong></div>' +
      '<button class="btn ' + (chosen === item.name ? 'btn-primary' : 'btn-outline') + '" data-act="venue-select" data-id="' + item.id + '">' + (chosen === item.name ? '✓ Venue terpilih' : 'Pilih venue & aula') + '</button></div></article>').join('') +
    '</div><p class="fine-print">Foto merupakan referensi visual dari sumber eksternal. Pastikan hak penggunaan gambar dan ketersediaan venue dikonfirmasi sebelum website dipublikasikan secara komersial.</p></section>';
}
function viewServices() {
  const chosen = data.event.addons || [];
  const total = SERVICE_CATALOG.filter(item => chosen.includes(item.id)).reduce((sum, item) => sum + item.price, 0);
  return welcome('Layanan <em>Tambahan.</em>', 'Lengkapi hari bahagiamu dengan layanan profesional yang bisa dipilih sesuai kebutuhan, mulai dari dokumentasi hingga wedding coordinator premium.',
    '<button class="btn btn-outline" data-act="go" data-view="budget">' + icon('wallet') + ' Lihat budget</button>') +
    statGrid([
      { label: 'LAYANAN TERSEDIA', value: String(SERVICE_CATALOG.length), note: 'Kategori pendukung acara', icon: 'sparkle' },
      { label: 'LAYANAN DIPILIH', value: String(chosen.length), note: 'Pilihan di workspace ini', icon: 'check', accent: chosen.length > 0 },
      { label: 'ESTIMASI TAMBAHAN', value: shortMoney(total), note: 'Belum dicatat sebagai transaksi', icon: 'wallet' },
      { label: 'STATUS', value: 'Draft', note: 'Menunggu konfirmasi vendor', icon: 'checklist' }
    ]) +
    '<section class="panel"><div class="panel-head"><div><h3>Curated wedding services</h3><p class="empty-note">Pilih layanan untuk dimasukkan ke rencana acara.</p></div><span class="tag gold">ADD-ON</span></div>' +
    '<div class="service-grid">' + SERVICE_CATALOG.map(item => {
      const active = chosen.includes(item.id);
      return '<article class="service-card' + (active ? ' selected' : '') + '"><span class="service-icon">' + icon('sparkle') + '</span><small>' + esc(item.category) + '</small><h3>' + esc(item.name) + '</h3><p>' + esc(item.note) + '</p><strong>' + money(item.price) + '</strong>' +
        '<button class="btn ' + (active ? 'btn-primary' : 'btn-outline') + '" data-act="service-toggle" data-id="' + item.id + '">' + (active ? '✓ Ditambahkan · hapus' : 'Tambahkan layanan') + '</button></article>';
    }).join('') + '</div><div class="service-total"><span>Total estimasi layanan tambahan</span><strong>' + money(total) + '</strong></div>' +
    '<p class="fine-print">Nominal merupakan estimasi katalog untuk perencanaan awal, bukan invoice atau penawaran vendor yang mengikat.</p></section>';
}

function viewSettings() {
  const size = new Blob([JSON.stringify(data)]).size;
  const kb = (size / 1024).toFixed(1);
  const plan = PLANS[data.plan] || PLANS.Intimate;
  const dark = document.documentElement.dataset.theme === 'dark';
  return welcome('Pengaturan <em>Akun.</em>', 'Kelola profil, tampilan, paket, dan data workspace-mu.') +
    '<div class="settings-grid">' +
    '<section class="settings-tile"><div class="tile-head"><h3>Profil pengguna</h3><span class="tag blue">AKUN</span></div>' +
    '<p><b>' + esc(user.name) + '</b><br>' + (user.email === STORE.demoEmail ? 'Akun demo Birawa' : esc(user.email)) + '</p>' +
    '<button class="btn btn-outline" data-act="profile">' + icon('edit') + ' Ubah nama</button></section>' +
    '<section class="settings-tile"><h3>Tampilan</h3><p>Pilih suasana workspace yang paling nyaman untukmu.</p>' +
    '<div class="theme-choices"><button type="button" class="theme-choice' + (!dark ? ' active' : '') + '" data-act="theme" data-theme-value="light">' + icon('sun') + ' Terang</button>' +
    '<button type="button" class="theme-choice' + (dark ? ' active' : '') + '" data-act="theme" data-theme-value="dark">' + icon('moon') + ' Gelap</button></div></section>' +
    '<section class="settings-tile"><h3>Paket & akses</h3><div class="plan-current"><span class="plan-mark">' + icon('star') + '</span><div><b>' + data.plan + '</b><small>' + esc(plan.note) + '</small></div></div>' +
    '<p>' + esc(plan.desc) + '. Semua fitur demo dapat dicoba.</p>' +
    '<button class="btn btn-primary" data-act="upgrade"' + (data.plan === 'Evermore' ? ' disabled' : '') + '>' + (data.plan === 'Evermore' ? 'Paket tertinggi aktif' : 'Upgrade paket') + '</button></section>' +
    '<section class="settings-tile"><h3>Data & backup</h3><div class="storage-box"><span>Ukuran data workspace</span><b>' + kb + ' KB</b></div>' +
    '<p>Data tersimpan di Local Storage browser ini. Unduh backup sebelum berpindah perangkat atau membersihkan browser.</p>' +
    '<div class="settings-actions"><button class="btn btn-outline" data-act="export-json">' + icon('download') + ' Backup JSON</button>' +
    '<button class="btn btn-outline" data-act="import-json">' + icon('upload') + ' Impor backup</button></div></section>' +
    '<section class="settings-tile"><h3>Detail acara</h3><p>' + esc(data.event.bride || 'Mempelai') + ' &amp; ' + esc(data.event.groom || 'Pasangan') + '<br>' +
    esc(data.event.date ? fmtDateLong(data.event.date) : 'Tanggal belum diatur') + '<br>' + esc([data.event.hall || '', data.event.venue || 'Venue belum diatur'].filter(Boolean).join(' · ')) + '</p>' +
    '<button class="btn btn-outline" data-act="event">' + icon('calendar') + ' Edit detail acara</button></section>' +
    '<section class="settings-tile danger-zone"><h3>Zona hati-hati</h3><p>Reset akan menghapus tugas, anggaran, tamu, vendor, dan seluruh data acara di workspace ini.</p>' +
    '<div class="settings-actions"><button class="btn btn-danger" data-act="reset">' + icon('trash') + ' Reset workspace</button>' +
    '<button class="btn btn-outline" data-act="logout">' + icon('logout') + ' Keluar akun</button></div></section>' +
    '</div>';
}

const VIEWS = {
  overview: viewOverview,
  venue: viewVenue,
  services: viewServices,
  checklist: viewChecklist,
  guests: viewGuests,
  budget: viewBudget,
  vendors: viewVendors,
  agenda: viewAgenda,
  rundown: viewRundown,
  studio: viewStudio,
  moodboard: viewMoodboard,
  seating: viewSeating,
  invite: viewInvite,
  transactions: viewTransactions,
  settings: viewSettings
};
function render(view) {
  if (!data) return;
  const next = Object.hasOwn(VIEWS, view) ? view : 'overview';
  const previous = activeView;
  activeView = next;
  const links = $$('.side-link[data-view]');
  links.forEach(btn => {
    const selected = btn.dataset.view === next;
    btn.classList.toggle('active', selected);
    if (selected) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });
  $('#viewTitle').textContent = VIEW_META[next].title;
  $('#viewEyebrow').textContent = VIEW_META[next].eyebrow;
  const content = $('#viewContent');
  content.innerHTML = VIEWS[next]();
  if (previous !== next) {
    if (viewAnimation) viewAnimation.cancel();
    if (content.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const direction = links.findIndex(link => link.dataset.view === next) >=
        links.findIndex(link => link.dataset.view === previous) ? 1 : -1;
      viewAnimation = content.animate([
        { transform: 'translateX(' + (direction * 22) + 'px)', opacity: .35 },
        { transform: 'translateX(0)', opacity: 1 }
      ], { duration: 350, easing: 'cubic-bezier(.22,.68,.18,1)' });
    }
    jumpTo(0);
    $('#viewTitle').focus({ preventScroll: true });
  }
  updateUserUI();
  renderNotifications();
}

/* ---------- notifications ---------- */
function notifications() {
  const list = [];
  if (!data) return list;
  const c = daysUntil(data.event.date);
  if (c !== null) {
    if (c >= 0 && c <= 60) list.push({
      icon: 'calendar', tone: 'green',
      title: c === 0 ? 'Hari bahagiamu tiba!' : c + ' hari menuju hari H',
      text: fmtDate(data.event.date) + ' · ' + (data.event.venue || 'venue belum diisi'),
      view: 'overview'
    });
    if (c < 0) list.push({ icon: 'heart', tone: 'red', title: 'Hari bahagia telah lewat', text: 'Semoga kenangannya selalu tersimpan indah.', view: 'overview' });
  }
  const fittingDays = daysUntil(data.studio.fitting);
  if (fittingDays !== null && fittingDays >= 0 && fittingDays <= 7) {
    list.push({ icon: 'calendar', tone: 'green', title: 'Jadwal fitting busana',
      text: fmtDate(data.studio.fitting), view: 'studio' });
  }
  data.tasks.filter(t => !t.done && t.due).map(t => ({ task: t, d: daysUntil(t.due) }))
    .filter(x => x.d !== null && x.d <= 7).sort((a, b) => a.d - b.d).slice(0, 4)
    .forEach(x => list.push({
      icon: 'checklist', tone: x.d < 0 ? 'red' : '',
      title: (x.d < 0 ? 'Terlambat: ' : x.d === 0 ? 'Hari ini: ' : 'Tenggat ' + x.d + ' hari: ') + x.task.title,
      text: x.task.cat + ' · ' + fmtDateShort(x.task.due), view: 'checklist'
    }));
  const waiting = data.guests.filter(g => g.status === 'Menunggu').length;
  if (waiting) list.push({ icon: 'users', tone: '', title: waiting + ' tamu belum konfirmasi', text: 'Follow up RSVP agar jumlah kursi lebih akurat.', view: 'guests' });
  if (data.seats.length) {
    const un = data.guests.filter(g => g.status === 'Hadir' && !g.seatId).length;
    if (un) list.push({ icon: 'table', tone: '', title: un + ' tamu belum punya meja', text: 'Lengkapi denah duduk sebelum hari H.', view: 'seating' });
  }
  const neg = data.vendors.filter(v => v.status === 'Negosiasi').length;
  if (neg) list.push({ icon: 'briefcase', tone: '', title: neg + ' vendor masih negosiasi', text: 'Pastikan harga dan tanggal sudah dikunci.', view: 'vendors' });
  if (data.budget && spent() > data.budget * 0.9) list.push({
    icon: 'wallet', tone: 'red', title: 'Anggaran hampir habis',
    text: 'Terpakai ' + Math.round(spent() / data.budget * 100) + '% dari total anggaran.', view: 'budget'
  });
  return list.slice(0, 9);
}
function renderNotifications() {
  if (!data) return;
  const list = notifications();
  const badge = $('#bellBadge');
  if (badge) {
    badge.textContent = String(list.length);
    badge.dataset.zero = list.length ? 'false' : 'true';
  }
  const count = $('#notifCount');
  if (count) count.textContent = list.length + ' item';
  const wrap = $('#notifList');
  if (!wrap) return;
  wrap.innerHTML = list.length ? list.map((n, i) =>
    '<button type="button" class="notif-item" data-notif-view="' + n.view + '"><span class="notif-icon ' + n.tone + '">' + icon(n.icon) + '</span>' +
    '<span><b>' + esc(n.title) + '</b><small>' + esc(n.text) + '</small></span></button>'
  ).join('') : '<div class="notif-empty">Tidak ada pengingat baru. Semua terkendali ✦</div>';
}
function hideNotif() {
  const panel = $('#notifPanel');
  if (panel) panel.classList.add('hidden');
  const bell = $('#bellBtn');
  if (bell) bell.setAttribute('aria-expanded', 'false');
}

/* ---------- search ---------- */
function hideSearch() {
  const box = $('#searchResults');
  if (box) box.classList.add('hidden');
}
function searchAll(query) {
  const q = String(query || '').toLowerCase().trim();
  if (!q || !data) return [];
  const out = [];
  for (const group of STUDIO_GROUPS) {
    for (const item of group.items) {
      if ((item.name + ' ' + group.label).toLowerCase().includes(q)) out.push({ view: 'studio', icon: 'sparkle', label: item.name, meta: group.label });
    }
  }
  data.tasks.forEach(t => {
    if ((t.title + ' ' + t.cat).toLowerCase().indexOf(q) >= 0) out.push({ view: 'checklist', icon: 'checklist', label: t.title, meta: 'Tugas · ' + t.cat });
  });
  data.guests.forEach(g => {
    if ((g.name + ' ' + g.contact + ' ' + g.group).toLowerCase().indexOf(q) >= 0) out.push({ view: 'guests', icon: 'users', label: g.name, meta: 'Tamu · ' + g.group });
  });
  data.vendors.forEach(v => {
    if ((v.name + ' ' + v.type + ' ' + v.contact).toLowerCase().indexOf(q) >= 0) out.push({ view: 'vendors', icon: 'briefcase', label: v.name, meta: 'Vendor · ' + v.type });
  });
  data.expenses.forEach(e => {
    if ((e.name + ' ' + e.cat).toLowerCase().indexOf(q) >= 0) out.push({ view: 'budget', icon: 'wallet', label: e.name, meta: 'Pengeluaran · ' + money(e.amount) });
  });
  data.rundown.forEach(r => {
    if ((r.title + ' ' + r.place).toLowerCase().indexOf(q) >= 0) out.push({ view: 'rundown', icon: 'clock', label: r.time + ' · ' + r.title, meta: 'Agenda · ' + (r.place || 'Hari H') });
  });
  data.seats.forEach(s => {
    if ((s.name + ' ' + s.zone).toLowerCase().indexOf(q) >= 0) out.push({ view: 'seating', icon: 'table', label: s.name, meta: 'Meja · ' + (s.zone || 'Seating') });
  });
  data.mood.forEach(m => {
    if ((m.title + ' ' + m.note).toLowerCase().indexOf(q) >= 0) out.push({ view: 'moodboard', icon: 'image', label: m.title, meta: 'Moodboard' });
  });
  return out.slice(0, 14);
}
function renderSearch(query) {
  const box = $('#searchResults');
  if (!box) return;
  const hits = searchAll(query);
  if (!String(query).trim()) { box.classList.add('hidden'); return; }
  box.innerHTML = hits.length ? hits.map(hit =>
    '<button type="button" class="search-hit" data-search-view="' + hit.view + '"><span class="search-hit-icon">' + icon(hit.icon) + '</span>' +
    '<span><b>' + esc(hit.label) + '</b><small>' + esc(hit.meta) + '</small></span></button>'
  ).join('') : '<div class="search-empty">Tidak ada hasil untuk “' + esc(query) + '”.</div>';
  box.classList.remove('hidden');
}

/* ---------- entity modal ---------- */
function fieldHTML(field, value) {
  const id = 'ef_' + field.name;
  let control = '';
  if (field.type === 'select') {
    control = '<select id="' + id + '">' + field.options.map(opt =>
      '<option value="' + esc(opt) + '"' + (String(value) === String(opt) ? ' selected' : '') + '>' + esc(opt) + '</option>'
    ).join('') + '</select>';
  } else if (field.type === 'textarea') {
    control = '<textarea id="' + id + '" placeholder="' + esc(field.placeholder || '') + '">' + esc(value) + '</textarea>';
  } else {
    control = '<input id="' + id + '" type="' + (field.type || 'text') + '" value="' + esc(value) + '" placeholder="' + esc(field.placeholder || '') + '"' +
      (field.min !== undefined ? ' min="' + field.min + '"' : '') +
      (field.max !== undefined ? ' max="' + field.max + '"' : '') + '>';
  }
  return '<div class="dynamic-field' + (field.full ? ' full' : '') + '"><label for="' + id + '">' + esc(field.label) + (field.required ? ' *' : '') + '</label>' + control + '</div>';
}
function openEntity(kind, id) {
  const def = ENTITIES[kind];
  if (!def || !data) return;
  let item = null;
  if (kind === 'event') item = data.event;
  else if (kind === 'budget') item = { budget: data.budget };
  else if (kind === 'profile') item = { name: (user && user.name) || '' };
  else {
    const arr = data[KIND_KEY[kind]] || [];
    item = id ? arr.find(x => x.id === id) : null;
  }
  formState = { kind, id: id || null, fields: def.fields };
  $('#formEyebrow').textContent = def.eyebrow;
  $('#formTitle').textContent = (id ? 'Ubah ' : 'Tambah ') + def.label;
  $('#formHint').textContent = def.hint || '';
  $('#dynamicFields').innerHTML = def.fields.map(f => fieldHTML(f, item ? (item[f.name] !== undefined ? item[f.name] : '') : '')).join('') +
    '<button class="btn btn-primary btn-block" type="submit">Simpan perubahan ' + icon('arrow') + '</button>';
  openModal('formModal');
}
function handleEntitySubmit(e) {
  e.preventDefault();
  if (!formState || !data) return;
  const values = {};
  for (const field of formState.fields) {
    const el = document.getElementById('ef_' + field.name);
    let value = el ? el.value : '';
    if (typeof value === 'string') value = value.trim();
    if (field.type === 'number') {
      value = Math.max(Number(value) || 0, field.min !== undefined ? field.min : 0);
    }
    if (field.required && (!value || (field.type === 'number' && Number(value) <= 0 && field.min !== 0))) {
      toast('Lengkapi kolom ' + field.label + '.', 'error');
      if (el) el.focus();
      return;
    }
    values[field.name] = value;
  }
  const kind = formState.kind;
  const id = formState.id;
  const def = ENTITIES[kind];
  if (kind === 'mood' && values.img && !safeImg(values.img)) {
    toast('URL gambar harus diawali http(s):// atau data:image/.', 'error');
    return;
  }
  if (kind === 'event') {
    data.event = Object.assign({}, data.event, values);
  } else if (kind === 'budget') {
    data.budget = Number(values.budget) || 0;
  } else if (kind === 'profile') {
    if (values.name.length < 2) { toast('Nama terlalu pendek.', 'error'); return; }
    const users = getUsers();
    const account = users.find(u => u.email === user.email);
    if (account) { account.name = values.name; writeJSON(STORE.users, users); }
    user = Object.assign({}, user, { name: values.name });
  } else {
    const key = KIND_KEY[kind];
    const arr = data[key];
    if (id) {
      const item = arr.find(x => x.id === id);
      if (item) Object.assign(item, values);
    } else {
      if (kind === 'task') values.done = false;
      if (kind === 'guest') { values.seatId = ''; if (!values.status) values.status = 'Menunggu'; }
      if (kind === 'expense') { if (!values.date) values.date = todayISO(); }
      if (kind === 'seat') { if (!values.capacity) values.capacity = 8; }
      if (kind === 'mood' && !values.img) values.img = '';
      arr.unshift(Object.assign({ id: uid(kind) }, values));
    }
  }
  saveWorkspace();
  closeModal('formModal');
  render(activeView);
  toast(def.label + (id ? ' berhasil diperbarui.' : ' berhasil ditambahkan.'));
}

/* ---------- actions ---------- */
function deleteItem(kind, id) {
  const map = {
    task: ['tasks', 'tugas'], guest: ['guests', 'tamu'], expense: ['expenses', 'pengeluaran'],
    vendor: ['vendors', 'vendor'], rundown: ['rundown', 'agenda'], seat: ['seats', 'meja'], mood: ['mood', 'catatan inspirasi']
  };
  if (!map[kind]) return;
  const key = map[kind][0];
  const label = map[kind][1];
  const item = (data[key] || []).find(x => x.id === id);
  if (!item) return;
  const name = item.name || item.title || 'item ini';
  askConfirm({
    title: 'Hapus ' + label + '?',
    text: '“' + name + '” akan dihapus dari workspace. Tindakan ini tidak dapat dibatalkan.',
    label: 'Hapus',
    onYes: () => {
      if (kind === 'seat') data.guests.forEach(g => { if (g.seatId === id) g.seatId = ''; });
      data[key] = data[key].filter(x => x.id !== id);
      saveWorkspace();
      render(activeView);
      toast(label.charAt(0).toUpperCase() + label.slice(1) + ' berhasil dihapus.', 'info');
    }
  });
}
function assignSeat(seatId) {
  const select = document.querySelector('[data-assign-select="' + seatId + '"]');
  const guestId = select ? select.value : '';
  const seat = data.seats.find(s => s.id === seatId);
  const guest = data.guests.find(g => g.id === guestId);
  if (!seat || !guest) { toast('Pilih tamu terlebih dahulu.', 'error'); return; }
  const count = data.guests.filter(g => g.seatId === seatId).length;
  if (count >= seat.capacity) { toast('Meja ini sudah penuh.', 'error'); return; }
  guest.seatId = seatId;
  saveWorkspace();
  refresh();
  toast(guest.name + ' ditempatkan di ' + seat.name + '.');
}
function openReceipt(id) {
  const tx = data.transactions.find(t => t.id === id);
  if (!tx) return;
  receiptTxId = id;
  $('#receiptBody').innerHTML = receiptHTML(tx);
  openModal('receiptModal');
}
function receiptHTML(tx) {
  return '<div class="receipt-doc"><div class="receipt-brand"><div><b>Birawa</b><small>WEDDING PLANNER</small></div>' +
    '<div style="text-align:right"><small>' + esc(tx.ref) + '</small><small>' + fmtDate(tx.date) + '</small></div></div>' +
    '<div class="receipt-row"><span>Paket</span><b>' + esc(tx.plan) + '</b></div>' +
    '<div class="receipt-row"><span>Metode</span><b>' + esc(tx.method) + '</b></div>' +
    '<div class="receipt-row"><span>Nama</span><b>' + esc(tx.name || (user && user.name) || '—') + '</b></div>' +
    '<div class="receipt-row"><span>Status</span><b>' + esc(tx.status) + '</b></div>' +
    '<div class="receipt-total"><span>TOTAL</span><b>' + money(tx.amount) + '</b></div></div>' +
    '<p class="fine-print">Simulasi pembayaran demo. Tidak ada uang sungguhan yang ditagihkan.</p>';
}
function setPlan(plan, price, options) {
  if (!data || !PLANS[plan]) return;
  const opts = options || {};
  data.plan = plan;
  if (!opts.free) {
    data.transactions.unshift({
      id: uid('trx'), plan, amount: Number(price) || PLANS[plan].price,
      method: opts.method || 'Virtual Account (Demo)', name: opts.name || (user && user.name) || '—',
      date: new Date().toISOString(), status: 'Berhasil (Demo)',
      ref: 'BRW-' + Date.now().toString(36).toUpperCase()
    });
  }
  saveWorkspace();
  updateUserUI();
  if (!$('#workspace').classList.contains('hidden')) render(activeView);
  toast(opts.free ? 'Paket ' + plan + ' aktif.' : 'Pembayaran demo berhasil. Paket ' + plan + ' aktif ✦');
}
function openPayment(plan, price) {
  if (!user) { openAuth('login', null, { plan, price }); return; }
  if (plan === data.plan) { toast('Paket ' + plan + ' sudah aktif.', 'info'); return; }
  if (!price) { setPlan(plan, 0, { free: true }); return; }
  $('#paymentPlanName').textContent = plan;
  $('#paymentAmount').textContent = money(price);
  const discount = (PLANS[plan].listPrice || price) - price;
  $('#paymentSavings').hidden = discount <= 0;
  $('#paymentSavings').textContent = discount > 0 ? 'Hemat ' + money(discount) : '';
  $('#paymentDescription').textContent = 'Aktifkan paket ' + plan + ' dan buka semua fitur perencanaan.';
  $('#paymentName').value = user.name;
  $('#paymentForm').dataset.plan = plan;
  openModal('paymentModal');
}
function openUpgrade() {
  if (!data) return;
  if (data.plan === 'Intimate') openPayment('Signature', PLANS.Signature.price);
  else if (data.plan === 'Signature') openPayment('Evermore', PLANS.Evermore.price);
  else toast('Paket Evermore sudah aktif — semua fitur terbuka untukmu.', 'info');
}
function handlePaymentSubmit(e) {
  e.preventDefault();
  const plan = $('#paymentForm').dataset.plan;
  const price = PLANS[plan] && PLANS[plan].price;
  if (!user || !data || !price || plan === data.plan) return;
  const name = $('#paymentName').value.trim();
  const method = $('#paymentMethod').value;
  if (!name) { toast('Isi nama pemilik akun.', 'error'); $('#paymentName').focus(); return; }
  closeModal('paymentModal');
  setPlan(plan, price, { method, name });
}
function choosePlan(plan) {
  if (!Object.hasOwn(PLANS, plan)) return;
  const price = PLANS[plan].price;
  if (!user) {
    openAuth('register', null, { plan, price });
    toast('Buat akun dulu untuk menyimpan paket pilihanmu.', 'info');
    return;
  }
  if (plan === data.plan) { toast('Paket ' + plan + ' sudah aktif.', 'info'); return; }
  if (!price) { setPlan(plan, 0, { free: true }); return; }
  openPayment(plan, price);
}
function resetWorkspace() {
  askConfirm({
    title: 'Reset seluruh workspace?',
    text: 'Checklist, budget, tamu, vendor, moodboard, undangan, dan transaksi akan dihapus dari perangkat ini.',
    label: 'Ya, reset',
    onYes: () => {
      data = newWorkspace();
      saveWorkspace();
      render('settings');
      toast('Workspace berhasil direset.', 'info');
    }
  });
}

/* ---------- invite page ---------- */
function invitePayload() {
  const e = data ? data.event : {};
  return { b: e.bride || '', g: e.groom || '', d: e.date || '', t: e.time || '', v: [e.hall, e.venue].filter(Boolean).join(' · '), c: e.city || '', a: e.address || '', s: e.story || '' };
}
function inviteLink() {
  try {
    return location.href.split('?')[0].split('#')[0] + '?i=' + encodeURIComponent(b64encode(JSON.stringify(invitePayload())));
  } catch (err) {
    return location.href;
  }
}
function rsvpFormHTML() {
  return '<form id="rsvpForm" novalidate>' +
    '<div class="field"><label for="rsvpName">Nama kamu</label><input id="rsvpName" name="name" placeholder="Nama lengkap" required autocomplete="name"></div>' +
    '<div class="field"><label for="rsvpAttendance">Kehadiran</label><select id="rsvpAttendance" name="attendance"><option>Hadir</option><option>Tidak hadir</option><option>Masih ragu</option></select></div>' +
    '<div class="field"><label for="rsvpCount">Jumlah orang</label><input id="rsvpCount" name="count" type="number" min="1" max="10" value="1"></div>' +
    '<div class="field"><label for="rsvpMessage">Ucapan atau doa</label><textarea id="rsvpMessage" name="message" rows="3" placeholder="Tulis pesan untuk mempelai..."></textarea></div>' +
    '<button class="btn btn-primary btn-block" type="submit">Kirim konfirmasi ' + icon('heart') + '</button>' +
    '<small class="fine-print">Demo · konfirmasi tersimpan di browser perangkat ini.</small></form>';
}
function inviteThanksHTML(name, attendance) {
  return '<div class="inv-thanks"><span class="done-icon">' + icon('check') + '</span><h3>Terima kasih, ' + esc(name) + '</h3>' +
    '<p>Konfirmasi “' + esc(attendance) + '” sudah tercatat. Doa dan kabar baikmu sangat berarti bagi kami.</p>' +
    '<div class="inv-actions"><button type="button" class="btn btn-outline btn-sm" data-act="rsvp-again">Ubah jawaban</button>' +
    '<button type="button" class="btn btn-primary btn-sm" data-act="invite-calendar">' + icon('calendar') + ' Simpan tanggal</button></div></div>';
}
function inviteHTML(obj) {
  const dateLine = obj.d ? fmtDateLong(obj.d) : 'Tanggal akan segera diumumkan';
  const mapsQuery = [obj.v, obj.c, obj.a].filter(Boolean).join(', ');
  const mapsUrl = mapsQuery ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(mapsQuery) : '';
  return '<section class="inv-hero"><div class="inv-ornament">✦ ✦ ✦</div>' +
    '<span class="inv-eyebrow">THE WEDDING OF</span>' +
    '<h1 class="inv-names">' + esc(obj.b || 'Mempelai') + '<span>&amp;</span>' + esc(obj.g || 'Pasangan') + '</h1>' +
    '<p class="inv-script">Together with our families</p>' +
    '<div class="inv-date-line"><i></i>' + esc(dateLine) + '<i></i></div>' +
    '<div class="inv-countdown" id="invCountdown"></div>' +
    '<div class="inv-scroll">SCROLL TO DISCOVER<i></i></div></section>' +
    '<div class="inv-body"><div class="inv-intro"><span class="eyebrow">WITH GREAT JOY</span>' +
    '<h2>Kami mengundang Anda untuk berbagi kebahagiaan</h2>' +
    '<p>' + esc(obj.s || 'Dengan penuh rasa syukur, kami mengundang Anda untuk hadir dan memberikan doa restu pada hari bahagia kami.') + '</p></div>' +
    '<div class="inv-details"><div class="inv-detail"><span>' + icon('calendar') + '</span><small>TANGGAL</small><b>' + esc(obj.d ? fmtDate(obj.d) : 'Segera diumumkan') + '</b><p>' + esc(obj.t ? obj.t + ' WIB' : 'Waktu menyusul') + '</p></div>' +
    '<div class="inv-detail"><span>' + icon('pin') + '</span><small>VENUE</small><b>' + esc(obj.v || 'Segera diumumkan') + '</b><p>' + esc([obj.c, obj.a].filter(Boolean).join(' · ') || 'Lokasi menyusul') + '</p></div>' +
    '<div class="inv-detail"><span>' + icon('heart') + '</span><small>PASANGAN</small><b>' + esc(obj.b || 'Mempelai') + ' &amp; ' + esc(obj.g || 'Pasangan') + '</b><p>Dengan penuh cinta</p></div></div>' +
    '<div class="inv-section-head"><span class="eyebrow">WILL YOU JOIN US?</span><h2>Konfirmasi kehadiran</h2></div>' +
    '<div class="inv-rsvp" id="invRsvp">' + rsvpFormHTML() + '</div>' +
    '<div class="inv-actions">' +
    (mapsUrl ? '<a class="btn btn-outline" href="' + esc(mapsUrl) + '" target="_blank" rel="noopener">' + icon('pin') + ' Lihat peta</a>' : '') +
    (obj.d ? '<button type="button" class="btn btn-white" data-act="invite-calendar">' + icon('calendar') + ' Simpan kalender</button>' : '') +
    '</div>' +
    '<div class="inv-footer"><span class="script">With love,</span>' + esc(obj.b || 'Mempelai') + ' &amp; ' + esc(obj.g || 'Pasangan') +
    '<br>Terima kasih telah menjadi bagian dari cerita kami.</div></div>';
}
function startInviteCountdown(obj) {
  clearInterval(invTimer);
  invTimer = null;
  const target = obj.d ? new Date(obj.d + 'T' + (obj.t || '09:00') + ':00') : null;
  const tick = () => {
    const el = $('#invCountdown');
    if (!el) return;
    if (!target || isNaN(target.getTime())) {
      el.innerHTML = '<div><b>TBA</b><small>TANGGAL</small></div>';
      return;
    }
    let diff = target.getTime() - Date.now();
    if (diff <= 0) {
      el.innerHTML = '<div><b>HARI INI</b><small>BAHAGIA</small></div>';
      clearInterval(invTimer);
      invTimer = null;
      return;
    }
    const days = Math.floor(diff / 86400000);
    diff -= days * 86400000;
    const hours = Math.floor(diff / 3600000);
    diff -= hours * 3600000;
    const minutes = Math.floor(diff / 60000);
    diff -= minutes * 60000;
    const seconds = Math.floor(diff / 1000);
    el.innerHTML = '<div><b>' + days + '</b><small>HARI</small></div><div><b>' + hours + '</b><small>JAM</small></div>' +
      '<div><b>' + minutes + '</b><small>MENIT</small></div><div><b>' + seconds + '</b><small>DETIK</small></div>';
  };
  tick();
  invTimer = setInterval(tick, 1000);
}
function showInvitePage(obj, from) {
  inviteCtx = { obj, from: from || 'public', key: STORE.rsvp + hashStr(JSON.stringify(obj)) };
  $('#topbar').classList.add('hidden');
  $('#publicPage').classList.add('hidden');
  $('#footer').classList.add('hidden');
  $('#workspace').classList.add('hidden');
  $('#invitePage').classList.remove('hidden');
  $('#inviteContent').innerHTML = inviteHTML(obj);
  startInviteCountdown(obj);
  jumpTo(0);
}
function showInviteError(message) {
  inviteCtx = { obj: null, from: 'public', key: STORE.rsvp + hashStr(message || 'invalid') };
  $('#topbar').classList.add('hidden');
  $('#publicPage').classList.add('hidden');
  $('#footer').classList.add('hidden');
  $('#workspace').classList.add('hidden');
  $('#invitePage').classList.remove('hidden');
  clearInterval(invTimer);
  $('#inviteContent').innerHTML = '<div class="inv-error"><div><b>Undangan tidak ditemukan</b><p>' + esc(message || 'Tautan undangan tidak valid atau sudah rusak.') + '</p>' +
    '<button class="btn btn-primary" type="button" data-act="invite-home">Kembali ke beranda</button></div></div>';
}
function closeInvitePage() {
  const from = inviteCtx ? inviteCtx.from : 'public';
  clearInterval(invTimer);
  invTimer = null;
  inviteCtx = null;
  $('#invitePage').classList.add('hidden');
  $('#inviteContent').innerHTML = '';
  try { history.replaceState({}, '', location.pathname); } catch (err) { /* abaikan */ }
  if (from === 'workspace' && user && data) {
    showWorkspaceOnly();
    render(activeView);
    jumpTo(0);
  } else {
    showPublic();
    jumpTo(0);
  }
}
function handleRSVP(e) {
  e.preventDefault();
  if (!inviteCtx || !inviteCtx.obj) return;
  const name = $('#rsvpName').value.trim();
  const attendance = $('#rsvpAttendance').value;
  const count = Math.max(1, Number($('#rsvpCount').value) || 1);
  const message = $('#rsvpMessage').value.trim();
  if (name.length < 2) { toast('Isi nama kamu terlebih dahulu.', 'error'); $('#rsvpName').focus(); return; }
  const list = readJSON(inviteCtx.key, []);
  const record = { name, attendance, count, message, at: new Date().toISOString() };
  const index = Array.isArray(list) ? list.findIndex(r => String(r.name).toLowerCase() === name.toLowerCase()) : -1;
  if (Array.isArray(list) && index >= 0) list[index] = record;
  else if (Array.isArray(list)) list.unshift(record);
  writeJSON(inviteCtx.key, Array.isArray(list) ? list : [record]);
  $('#invRsvp').innerHTML = inviteThanksHTML(name, attendance);
  toast('Konfirmasi kehadiran berhasil disimpan. Terima kasih!');
}

/* ---------- calendar / print ---------- */
function icsStamp(d) {
  const p = n => String(n).padStart(2, '0');
  return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + 'T' + p(d.getHours()) + p(d.getMinutes()) + '00';
}
function icsStampUTC(d) {
  const p = n => String(n).padStart(2, '0');
  return d.getUTCFullYear() + p(d.getUTCMonth() + 1) + p(d.getUTCDate()) + 'T' + p(d.getUTCHours()) + p(d.getUTCMinutes()) + p(d.getUTCSeconds()) + 'Z';
}
function icsEscape(text) {
  return String(text || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
}
function buildICS(ev) {
  if (!ev || !ev.date) return '';
  const parts = String(ev.time || '09:00').split(':').map(Number);
  const start = toDate(ev.date);
  if (!start) return '';
  start.setHours(Number.isFinite(parts[0]) ? parts[0] : 9, Number.isFinite(parts[1]) ? parts[1] : 0, 0, 0);
  const end = new Date(start.getTime() + 6 * 3600000);
  const now = new Date();
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Birawa//Wedding Planner//ID', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT', 'UID:' + uid('evt') + '@birawa.demo', 'DTSTAMP:' + icsStampUTC(now),
    'DTSTART:' + icsStamp(start), 'DTEND:' + icsStamp(end),
    'SUMMARY:' + icsEscape('Pernikahan ' + (ev.bride || 'Mempelai') + ' & ' + (ev.groom || 'Pasangan')),
    'LOCATION:' + icsEscape([ev.venue, ev.city, ev.address].filter(Boolean).join(', ')),
    'DESCRIPTION:' + icsEscape(ev.story || 'Kami menantikan kehadiran dan doa restu Anda.'),
    'END:VEVENT', 'END:VCALENDAR'
  ].join('\r\n');
}
function downloadICS() {
  const source = inviteCtx && inviteCtx.obj
    ? { bride: inviteCtx.obj.b, groom: inviteCtx.obj.g, date: inviteCtx.obj.d, time: inviteCtx.obj.t, venue: inviteCtx.obj.v, city: inviteCtx.obj.c, address: inviteCtx.obj.a, story: inviteCtx.obj.s }
    : data.event;
  const ics = buildICS(source);
  if (!ics) { toast('Atur tanggal acara terlebih dahulu.', 'error'); return; }
  download('birawa-' + (source.bride || 'undangan').toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.ics', ics, 'text/calendar;charset=utf-8');
  toast('File kalender berhasil diunduh.');
}
function printHTML(html) {
  const sheet = $('#printSheet');
  if (!sheet) return;
  sheet.innerHTML = '<div class="print-doc">' + html + '</div>';
  document.body.classList.add('printing');
  const done = () => {
    document.body.classList.remove('printing');
    window.removeEventListener('afterprint', done);
  };
  window.addEventListener('afterprint', done);
  setTimeout(() => { try { window.print(); } catch (err) { done(); } }, 80);
  setTimeout(done, 60000);
}
function docHeader(title, subtitle) {
  return '<div class="print-head"><div><b>BIRAWA</b><small>WEDDING PLANNER</small></div>' +
    '<span>' + esc(title) + '<br>' + esc(new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })) + '</span></div>' +
    '<h1>' + esc(title) + '</h1><p class="print-sub">' + esc(subtitle) + '</p>';
}
function docFooter() {
  return '<div class="print-foot">Dokumen dibuat dari Birawa Wedding Planner · Demo project<br>' + esc(user ? user.email : '') + '</div>';
}
function printReport(view) {
  if (!data) return;
  if (view === 'invite') { printInvite(); return; }
  let title = 'Ringkasan Pernikahan';
  let body = '';
  const couple = (data.event.bride || 'Mempelai') + ' & ' + (data.event.groom || 'Pasangan');
  if (view === 'checklist') {
    title = 'Checklist Persiapan';
    body = '<p>' + data.tasks.filter(t => t.done).length + ' dari ' + data.tasks.length + ' tugas selesai.</p>' +
      '<table><thead><tr><th>Status</th><th>Tugas</th><th>Kategori</th><th>Prioritas</th><th>Tenggat</th></tr></thead><tbody>' +
      data.tasks.map(t => '<tr><td>' + (t.done ? 'Selesai' : 'Belum') + '</td><td>' + esc(t.title) + '</td><td>' + esc(t.cat) + '</td><td>' + esc(t.priority) + '</td><td>' + (t.due ? fmtDateShort(t.due) : '—') + '</td></tr>').join('') + '</tbody></table>';
  } else if (view === 'guests') {
    title = 'Daftar Tamu & RSVP';
    body = '<p>Total ' + data.guests.length + ' tamu · ' + data.guests.filter(g => g.status === 'Hadir').length + ' hadir · ' + data.guests.filter(g => g.status === 'Menunggu').length + ' menunggu.</p>' +
      '<table><thead><tr><th>Nama</th><th>Kontak</th><th>Kelompok</th><th>RSVP</th><th>Meja</th></tr></thead><tbody>' +
      data.guests.map(g => {
        const seat = data.seats.find(s => s.id === g.seatId);
        return '<tr><td>' + esc(g.name) + '</td><td>' + esc(g.contact || '—') + '</td><td>' + esc(g.group) + '</td><td>' + esc(g.status) + '</td><td>' + esc(seat ? seat.name : '—') + '</td></tr>';
      }).join('') + '</tbody></table>';
  } else if (view === 'budget') {
    title = 'Laporan Anggaran';
    body = '<p>Anggaran ' + money(data.budget) + ' · terpakai ' + money(spent()) + ' · sisa ' + money(data.budget - spent()) + '.</p>' +
      '<table><thead><tr><th>Tanggal</th><th>Pengeluaran</th><th>Kategori</th><th>Nominal</th></tr></thead><tbody>' +
      data.expenses.map(e => '<tr><td>' + fmtDateShort(e.date) + '</td><td>' + esc(e.name) + '</td><td>' + esc(e.cat) + '</td><td>' + money(e.amount) + '</td></tr>').join('') + '</tbody></table>' +
      '<div class="print-total"><span>TOTAL PENGELUARAN</span><span>' + money(spent()) + '</span></div>';
  } else if (view === 'vendors') {
    title = 'Direktori Vendor';
    body = '<table><thead><tr><th>Vendor</th><th>Kategori</th><th>Kontak</th><th>Status</th><th>Nilai</th></tr></thead><tbody>' +
      data.vendors.map(v => '<tr><td>' + esc(v.name) + '</td><td>' + esc(v.type) + '</td><td>' + esc(v.contact || '—') + '</td><td>' + esc(v.status) + '</td><td>' + (v.price ? money(v.price) : '—') + '</td></tr>').join('') + '</tbody></table>';
  } else if (view === 'rundown') {
    title = 'Rundown Hari H';
    body = '<p>' + couple + (data.event.date ? ' · ' + fmtDateLong(data.event.date) : '') + '</p>' +
      '<table><thead><tr><th>Waktu</th><th>Agenda</th><th>Lokasi</th><th>Catatan</th></tr></thead><tbody>' +
      data.rundown.slice().sort((a, b) => String(a.time).localeCompare(String(b.time))).map(r => '<tr><td>' + esc(r.time) + '</td><td>' + esc(r.title) + '</td><td>' + esc(r.place || '—') + '</td><td>' + esc(r.note || '—') + '</td></tr>').join('') + '</tbody></table>';
  } else if (view === 'seating') {
    title = 'Denah Tempat Duduk';
    body = '<table><thead><tr><th>Meja</th><th>Zona</th><th>Kapasitas</th><th>Tamu</th></tr></thead><tbody>' +
      data.seats.map(s => '<tr><td>' + esc(s.name) + '</td><td>' + esc(s.zone || '—') + '</td><td>' + s.capacity + '</td><td>' + esc(data.guests.filter(g => g.seatId === s.id).map(g => g.name).join(', ') || '—') + '</td></tr>').join('') + '</tbody></table>';
  } else if (view === 'transactions') {
    title = 'Riwayat Transaksi';
    body = '<table><thead><tr><th>Tanggal</th><th>Paket</th><th>Metode</th><th>Nominal</th><th>Status</th></tr></thead><tbody>' +
      data.transactions.map(t => '<tr><td>' + fmtDate(t.date) + '</td><td>' + esc(t.plan) + '</td><td>' + esc(t.method) + '</td><td>' + money(t.amount) + '</td><td>' + esc(t.status) + '</td></tr>').join('') + '</tbody></table>';
  } else if (view === 'agenda') {
    title = 'Agenda Persiapan';
    body = '<table><thead><tr><th>Tanggal</th><th>Agenda</th><th>Kategori</th></tr></thead><tbody>' +
      agendaItems().map(item => '<tr><td>' + fmtDate(item.date) + '</td><td>' + esc(item.label) + '</td><td>' +
        item.type + '</td></tr>').join('') + '</tbody></table>';
  } else if (view === 'studio') {
    title = 'Tema, Busana & Fitting';
    body = studioSummary() + '<h2>Jadwal fitting</h2><p>' + fmtDate(data.studio.fitting) +
      '<br>' + esc(data.studio.notes || 'Belum ada catatan.') + '</p>';
  } else if (view === 'moodboard') {
    title = 'Moodboard';
    body = '<table><thead><tr><th>Judul</th><th>Catatan</th><th>Referensi</th></tr></thead><tbody>' +
      data.mood.map(m => '<tr><td>' + esc(m.title) + '</td><td>' + esc(m.note || '—') + '</td><td>' + esc(m.img ? 'URL tersimpan' : 'Tanpa gambar') + '</td></tr>').join('') + '</tbody></table>';
  } else {
    body = '<h2>Detail Acara</h2><p>' + esc(couple) + '<br>' + esc(data.event.date ? fmtDateLong(data.event.date) : 'Tanggal belum diatur') + '<br>' +
      esc([data.event.time, data.event.venue, data.event.city].filter(Boolean).join(' · ') || 'Venue belum diatur') + '</p>' +
      '<h2>Ringkasan</h2><table><tbody>' +
      '<tr><td>Progres persiapan</td><td>' + (data.tasks.length ? Math.round(data.tasks.filter(t => t.done).length / data.tasks.length * 100) : 0) + '%</td></tr>' +
      '<tr><td>Total anggaran</td><td>' + money(data.budget) + '</td></tr>' +
      '<tr><td>Total pengeluaran</td><td>' + money(spent()) + '</td></tr>' +
      '<tr><td>Sisa anggaran</td><td>' + money(data.budget - spent()) + '</td></tr>' +
      '<tr><td>Tamu terdaftar</td><td>' + data.guests.length + ' orang</td></tr>' +
      '<tr><td>Tamu hadir</td><td>' + data.guests.filter(g => g.status === 'Hadir').length + ' orang</td></tr>' +
      '<tr><td>Vendor</td><td>' + data.vendors.length + '</td></tr></tbody></table>' +
      '<h2>Tugas yang belum selesai</h2><table><thead><tr><th>Tugas</th><th>Kategori</th><th>Tenggat</th></tr></thead><tbody>' +
      data.tasks.filter(t => !t.done).map(t => '<tr><td>' + esc(t.title) + '</td><td>' + esc(t.cat) + '</td><td>' + (t.due ? fmtDateShort(t.due) : '—') + '</td></tr>').join('') + '</tbody></table>';
  }
  printHTML(docHeader(title, couple + (data.event.date ? ' · ' + fmtDateLong(data.event.date) : '')) + body + docFooter());
}
function printInvite() {
  if (!data) return;
  const e = data.event;
  printHTML('<div class="print-invite"><div class="script">Together with our families</div>' +
    '<div class="names">' + esc(e.bride || 'Mempelai') + ' &amp; ' + esc(e.groom || 'Pasangan') + '</div>' +
    '<p>' + esc(e.story || 'Dengan penuh rasa syukur, kami mengundang Anda untuk hadir dan memberikan doa restu.') + '</p>' +
    '<p><b>' + esc(e.date ? fmtDateLong(e.date) : 'Tanggal belum diatur') + '</b><br>' + esc(e.time || '') + '<br>' +
    esc([e.venue, e.city].filter(Boolean).join(' · ') || 'Venue belum diatur') + '<br>' + esc(e.address || '') + '</p>' +
    '<div class="script">We would be honoured by your presence</div></div>' + docFooter());
}

/* ---------- CSV & backup ---------- */
function csvEscape(value) {
  const s = String(value == null ? '' : value);
  return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function exportGuests() {
  if (!data.guests.length) { toast('Belum ada tamu untuk diekspor.', 'error'); return; }
  const rows = [['Nama', 'Kontak', 'Kelompok', 'Status RSVP', 'Meja', 'Catatan']];
  data.guests.forEach(g => {
    const seat = data.seats.find(s => s.id === g.seatId);
    rows.push([g.name, g.contact, g.group, g.status, seat ? seat.name : '', g.note]);
  });
  download('birawa-tamu-' + todayISO() + '.csv', '\ufeff' + rows.map(r => r.map(csvEscape).join(',')).join('\r\n'), 'text/csv;charset=utf-8');
  toast('Daftar tamu berhasil diekspor.');
}
function parseCSV(text) {
  const rows = [];
  let row = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cur += '"'; i++; }
        else quoted = false;
      } else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cur); cur = ''; }
    else if (ch === '\n') { row.push(cur); cur = ''; if (row.some(c => c.trim() !== '')) rows.push(row); row = []; }
    else if (ch !== '\r') cur += ch;
  }
  if (cur !== '' || row.length) { row.push(cur); if (row.some(c => c.trim() !== '')) rows.push(row); }
  return rows;
}
async function importGuestsCSV() {
  const file = await pickFile('.csv,text/csv');
  if (!file) return;
  let text = '';
  try { text = await file.text(); } catch (err) { toast('Gagal membaca file CSV.', 'error'); return; }
  const rows = parseCSV(text);
  if (!rows.length) { toast('File CSV kosong.', 'error'); return; }
  const header = rows[0].map(c => String(c).trim().toLowerCase());
  const hasHeader = header.some(h => h === 'nama' || h === 'name');
  const pick = names => {
    for (const name of names) {
      const index = header.indexOf(name);
      if (index >= 0) return index;
    }
    return -1;
  };
  const cols = hasHeader ? {
    name: pick(['nama', 'name']), contact: pick(['kontak', 'contact', 'phone', 'telepon', 'whatsapp']),
    group: pick(['kelompok', 'group', 'kategori']), status: pick(['status', 'rsvp', 'status rsvp']),
    seat: pick(['meja', 'seat', 'table']), note: pick(['catatan', 'note'])
  } : { name: 0, contact: 1, group: 2, status: 3, seat: 4, note: 5 };
  const body = hasHeader ? rows.slice(1) : rows;
  let added = 0;
  body.forEach(row => {
    const get = index => (index >= 0 && row[index] !== undefined) ? String(row[index]).trim() : '';
    const name = get(cols.name);
    if (!name) return;
    const rawStatus = get(cols.status);
    const status = RSVP_STATUS.find(s => s.toLowerCase() === rawStatus.toLowerCase()) || 'Menunggu';
    const seatName = get(cols.seat);
    const seat = data.seats.find(s => s.name.toLowerCase() === seatName.toLowerCase());
    data.guests.push({
      id: uid('gst'), name, contact: get(cols.contact), group: get(cols.group) || 'Umum',
      status, seatId: seat ? seat.id : '', note: get(cols.note)
    });
    added++;
  });
  if (!added) { toast('Tidak ada baris tamu yang bisa diimpor.', 'error'); return; }
  saveWorkspace();
  render('guests');
  toast(added + ' tamu berhasil diimpor.');
}
function exportBackup() {
  if (!data) return;
  const payload = {
    app: 'Birawa Wedding Planner', version: 3,
    exportedAt: new Date().toISOString(),
    user: { name: user.name, email: user.email }, data
  };
  download('birawa-backup-' + todayISO() + '.json', JSON.stringify(payload, null, 2));
  toast('Backup JSON berhasil diunduh.');
}
async function importBackup() {
  const file = await pickFile('application/json,.json');
  if (!file) return;
  let parsed = null;
  try { parsed = JSON.parse(await file.text()); } catch (err) { toast('File JSON tidak valid.', 'error'); return; }
  const incoming = parsed && parsed.data ? parsed.data : parsed;
  if (!incoming || typeof incoming !== 'object' || (!Array.isArray(incoming.tasks) && !Array.isArray(incoming.guests))) {
    toast('Struktur backup tidak dikenali.', 'error');
    return;
  }
  askConfirm({
    title: 'Impor backup ini?',
    text: 'Data workspace saat ini akan diganti dengan isi backup' + (parsed.user && parsed.user.email ? ' milik ' + parsed.user.email : '') + '.',
    label: 'Impor',
    danger: false,
    onYes: () => {
      data = normalizeWorkspace(incoming);
      saveWorkspace();
      render('settings');
      toast('Backup berhasil diimpor.');
    }
  });
}

function initLoaderSequence() {
  const percent = $('#loaderPercent');
  const stage = $('#loaderStage');
  const msg = $('#loaderMessage');
  const bar = $('#loaderTrackBar');
  const stages = [
    'Memoles layar pembuka premium…',
    'Menata venue, tema, dan busana…',
    'Menyiapkan dashboard wedding planner…',
    'Birawa siap menyambutmu.'
  ];
  if (!percent || !stage || !msg) return;
  let value = 0;
  const timer = setInterval(() => {
    value = Math.min(100, value + 4);
    percent.textContent = value + '%';
    if (bar) bar.style.width = value + '%';
    const idx = value < 28 ? 0 : value < 58 ? 1 : value < 86 ? 2 : 3;
    stage.textContent = stages[idx];
    msg.textContent = stages[idx];
    if (value >= 100) clearInterval(timer);
  }, 65);
}
function initHeroSlider() {
  const hero = $('#home');
  if (!hero) return;
  const slides = $$('.hero-media .hero-image', hero);
  const dots = $$('#heroDots button', hero);
  if (slides.length < 2) return;
  let index = 0;
  const setSlide = next => {
    index = (next + slides.length) % slides.length;
    slides.forEach((img, i) => img.classList.toggle('is-active', i === index));
    dots.forEach((dot, i) => dot.classList.toggle('is-active', i === index));
  };
  dots.forEach((dot, i) => dot.addEventListener('click', () => setSlide(i)));
  setInterval(() => setSlide(index + 1), 4600);
}

/* ---------- public site ---------- */
let navSections = ['home', 'fitur', 'inspirasi', 'koleksi', 'venue', 'paket', 'faq', 'kontak'];
function scrollPublic() {
  const y = window.scrollY;
  const header = $('#topbar');
  if (header) header.classList.toggle('scrolled', y > 8);
  const progress = $('#scrollProgress');
  if (progress) {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    progress.style.transform = 'scaleX(' + Math.min(1, y / maxScroll) + ')';
  }
  const top = $('#toTop');
  if (top) top.classList.toggle('show', y > 600);
  let current = 'home';
  navSections.forEach(id => {
    const section = document.getElementById(id);
    if (section && section.getBoundingClientRect().top <= 150) current = id;
  });
  $$('.nav-link').forEach(link => link.classList.toggle('active', link.getAttribute('href') === '#' + current));
}
function closeMenu() {
  const nav = $('#mainNav');
  if (!nav) return;
  nav.classList.remove('open');
  const toggle = $('#menuToggle');
  if (toggle) toggle.setAttribute('aria-expanded', 'false');
}
function closeSidebar() {
  const sidebar = $('#sidebar');
  if (!sidebar) return;
  sidebar.classList.remove('open');
  const toggle = $('#sideToggle');
  if (toggle) toggle.setAttribute('aria-expanded', 'false');
}
function initPublic() {
  window.addEventListener('scroll', scrollPublic, { passive: true });
  scrollPublic();

  const menuToggle = $('#menuToggle');
  if (menuToggle) menuToggle.addEventListener('click', () => {
    const nav = $('#mainNav');
    const open = !nav.classList.contains('open');
    nav.classList.toggle('open', open);
    menuToggle.setAttribute('aria-expanded', String(open));
  });
  $('#mainNav').addEventListener('click', e => {
    const link = e.target.closest('.nav-link');
    if (!link) return;
    closeMenu();
    const target = $(link.getAttribute('href'));
    const heading = target && target.querySelector('h1, h2');
    if (heading && heading.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      heading.animate([{ transform: 'translateX(-12px)' }, { transform: 'translateX(0)' }],
        { duration: 520, easing: 'cubic-bezier(.22,.68,.18,1)' });
    }
  });

  $$('.theme-toggle').forEach(btn => btn.addEventListener('click', () => {
    applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  }));

  $('#loginOpen').addEventListener('click', () => user && data ? enterWorkspace('overview') : openAuth('login'));
  $('#registerOpen').addEventListener('click', () => openAuth('register'));
  $('#heroStart').addEventListener('click', () => { if (user && data) enterWorkspace(); else openAuth('register'); });
  $('#closingStart').addEventListener('click', () => { if (user && data) enterWorkspace(); else openAuth('register'); });
  $$('[data-launch]').forEach(link => link.addEventListener('click', e => {
    e.preventDefault();
    if (user && data) enterWorkspace(link.dataset.launch);
    else openAuth('login', link.dataset.launch);
  }));

  $$('.chip[data-filter]').forEach(chip => chip.addEventListener('click', () => {
    $$('.chip[data-filter]').forEach(other => {
      other.classList.toggle('active', other === chip);
      other.setAttribute('aria-pressed', String(other === chip));
    });
    const filter = chip.dataset.filter;
    $$('.gallery-item').forEach(item => item.classList.toggle('is-hidden', filter !== 'all' && item.dataset.cat !== filter));
  }));
  $$('.gallery-item').forEach(item => {
    item.addEventListener('click', () => openGallery(item));
    item.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openGallery(item); }
    });
  });

  $$('.faq-q').forEach(button => button.addEventListener('click', () => {
    const item = button.closest('.faq-item');
    const open = !item.classList.contains('open');
    item.classList.toggle('open', open);
    button.setAttribute('aria-expanded', String(open));
  }));

  initTestimonials();
  $('#toTop').addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  $('#publicCollection').innerHTML = studioCatalog(false);
  const venueHolder = $('#publicVenueCollection');
  if (venueHolder) venueHolder.innerHTML = renderPublicVenueCollection();
  initShowcaseSliders();
  // Public catalogue selection: save to the signed-in wedding workspace.
  $$('#publicVenueCollection [data-venue-pick]').forEach(button => button.addEventListener('click', () => {
    const item = VENUE_COLLECTION.find(row => row.id === button.dataset.venuePick);
    if (!item) return;
    if (!user || !data) { openAuth('register'); return; }
    data.event = data.event || {};
    data.event.venue = item.name;
    data.event.hall = item.hall;
    data.event.venueType = item.type;
    data.event.city = item.city;
    saveWorkspace();
    toast(item.name + ' · ' + item.hall + ' tersimpan di detail acara.', 'success');
  }));
  $$('#publicCollection [data-catalog-pick]').forEach(button => button.addEventListener('click', () => {
    const groupId = button.dataset.catalogPick;
    const itemId = button.dataset.catalogId;
    if (!user || !data) { openAuth('register'); return; }
    if (groupId === 'theme') data.studio.theme = itemId;
    else if (groupId === 'groom') data.studio.groom = itemId;
    else if (groupId === 'bride') data.studio.bride = itemId;
    saveWorkspace();
    toast('Pilihan koleksi tersimpan di dashboard.', 'success');
  }));
  initReveal();
  $$('.plan-button').forEach(button => {
    const plan = PLANS[button.dataset.plan];
    const discount = plan.listPrice ? Math.round(100 * (1 - plan.price / plan.listPrice)) : 0;
    button.closest('.package').querySelector('[data-plan-price]').innerHTML = plan.price ?
      '<div class="package-promo"><del>' + money(plan.listPrice) + '</del><span>Hemat ' + discount + '%</span></div>' +
      '<strong>' + money(plan.price) + '</strong> <small>/ sekali bayar</small>' :
      '<div class="package-promo"></div><strong>Gratis</strong> <small>/ selamanya</small>';
    button.addEventListener('click', () => choosePlan(button.dataset.plan));
  });
}
function openGallery(item) {
  const visible = $$('.gallery-item').filter(el => !el.classList.contains('is-hidden'));
  lightboxList = visible.map(el => ({ src: el.dataset.img, title: el.dataset.title }));
  lightboxIndex = Math.max(0, visible.indexOf(item));
  updateLightbox();
  openModal('lightbox');
}
function updateLightbox() {
  const item = lightboxList[lightboxIndex];
  if (!item) return;
  $('#lbImage').style.backgroundImage = 'url("' + cssUrl(item.src) + '")';
  $('#lbCaption').textContent = item.title || '';
}
function openLightbox(items, index) {
  if (!items.length) return;
  lightboxList = items;
  lightboxIndex = index || 0;
  updateLightbox();
  openModal('lightbox');
}
function initTestimonials() {
  if (!$('#tQuote')) return;
  $('#tDots').innerHTML = TESTIMONIALS.map((item, index) =>
    '<button type="button" aria-label="Testimoni ' + (index + 1) + '"' + (index === 0 ? ' class="active"' : '') + '></button>'
  ).join('');
  $$('#tDots button').forEach((dot, index) => dot.addEventListener('click', () => {
    setTestimonial(index);
    restartTestimonialTimer();
  }));
  const move = step => { setTestimonial((testimonialIndex + step + TESTIMONIALS.length) % TESTIMONIALS.length); restartTestimonialTimer(); };
  $('#tPrev').addEventListener('click', () => move(-1));
  $('#tNext').addEventListener('click', () => move(1));
  setTestimonial(0);
  restartTestimonialTimer();
}
function setTestimonial(index) {
  testimonialIndex = index;
  const item = TESTIMONIALS[index];
  $('#tQuote').textContent = item.quote;
  $('#tAvatar').textContent = item.ini;
  $('#tName').textContent = item.name;
  $('#tRole').textContent = item.role;
  $$('#tDots button').forEach((dot, i) => dot.classList.toggle('active', i === index));
}
function restartTestimonialTimer() {
  clearInterval(testimonialTimer);
  testimonialTimer = setInterval(() => {
    if (document.hidden) return;
    setTestimonial((testimonialIndex + 1) % TESTIMONIALS.length);
  }, 7000);
}
function initReveal() {
  const items = $$('.reveal');
  if (!('IntersectionObserver' in window)) { items.forEach(el => el.classList.add('in')); return; }
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -30px 0px' });
  items.forEach(el => observer.observe(el));
}

/* ---------- global event wiring ---------- */
function handleAct(act, button, e) {
  const id = button.dataset.id;
  const kind = button.dataset.kind;
  switch (act) {
    case 'venue-select': {
      const item = VENUE_COLLECTION.find(row => row.id === id);
      if (!item) break;
      data.event.venue = item.name;
      data.event.hall = item.hall;
      data.event.venueType = item.type;
      data.event.city = item.city;
      saveWorkspace();
      render('venue');
      toast(item.name + ' · ' + item.hall + ' tersimpan di detail acara.', 'success');
      break;
    }
    case 'service-toggle': {
      const item = SERVICE_CATALOG.find(row => row.id === id);
      if (!item) break;
      data.event.addons = Array.isArray(data.event.addons) ? data.event.addons : [];
      data.event.addons = data.event.addons.includes(id) ? data.event.addons.filter(x => x !== id) : data.event.addons.concat(id);
      saveWorkspace();
      render('services');
      toast(data.event.addons.includes(id) ? item.name + ' ditambahkan.' : item.name + ' dihapus dari pilihan.', 'success');
      break;
    }
    case 'studio-pick': {
      const group = button.dataset.group;
      const fromWorkspace = button.closest('#workspace');
      if (!user || !data) { openAuth('login', 'studio', null, { group, item: id }); break; }
      selectStudio(group, id, Boolean(fromWorkspace));
      if (fromWorkspace) {
        expandedStudioGroups.clear();
        $$('#viewContent .studio-more[open]').forEach(details => expandedStudioGroups.add(details.dataset.studioGroup));
        refresh('[data-act="studio-pick"][data-id="' + id + '"]');
      } else {
        enterWorkspace('studio');
      }
      break;
    }
    case 'add-task': openEntity('task'); break;
    case 'add-guest': openEntity('guest'); break;
    case 'add-expense': openEntity('expense'); break;
    case 'add-vendor': openEntity('vendor'); break;
    case 'add-rundown': openEntity('rundown'); break;
    case 'add-seat': openEntity('seat'); break;
    case 'add-mood': openEntity('mood'); break;
    case 'edit': openEntity(kind, id); break;
    case 'del': deleteItem(kind, id); break;
    case 'event': openEntity('event'); break;
    case 'budget': openEntity('budget'); break;
    case 'profile': openEntity('profile'); break;
    case 'go':
      if (button.dataset.view && VIEWS[button.dataset.view]) render(button.dataset.view);
      break;
    case 'print-report': printReport(activeView); break;
    case 'print-invite': printInvite(); break;
    case 'export-guests': exportGuests(); break;
    case 'import-guests': importGuestsCSV(); break;
    case 'export-json': exportBackup(); break;
    case 'import-json': importBackup(); break;
    case 'reset': resetWorkspace(); break;
    case 'logout': confirmLogout(); break;
    case 'upgrade': openUpgrade(); break;
    case 'copy-invite':
      copyText(inviteLink()).then(ok => toast(ok ? 'Tautan undangan disalin.' : 'Gagal menyalin. Salin manual dari kolom browser.', ok ? '' : 'error'));
      break;
    case 'share-wa':
      window.open('https://wa.me/' + (waNumber(data.event.phone) ? waNumber(data.event.phone) : '') + '?text=' + encodeURIComponent(inviteMessage()), '_blank', 'noopener');
      break;
    case 'preview-invite': showInvitePage(invitePayload(), 'workspace'); break;
    case 'download-ics': downloadICS(); break;
    case 'receipt': openReceipt(id); break;
    case 'copy-hex':
      copyText(button.dataset.hex).then(ok => toast(ok ? 'Warna ' + button.dataset.hex + ' disalin.' : 'Gagal menyalin warna.', ok ? '' : 'error'));
      break;
    case 'save-mood': {
      const preset = PRESET_MOODS[Number(button.dataset.index)];
      if (!preset) break;
      if (data.mood.some(m => m.img === preset.img)) { toast('Inspirasi ini sudah ada di moodboard.', 'info'); break; }
      data.mood.unshift({ id: uid('mood'), title: preset.title, note: preset.note, img: preset.img });
      saveWorkspace();
      refresh();
      toast('Inspirasi ditambahkan ke moodboard.');
      break;
    }
    case 'mood-open': {
      let img = '';
      let title = '';
      if (id) {
        const mood = data.mood.find(m => m.id === id);
        if (mood) { img = safeImg(mood.img); title = mood.title; }
      } else {
        const preset = PRESET_MOODS[Number(button.dataset.index)];
        if (preset) { img = preset.img; title = preset.title; }
      }
      if (img) openLightbox([{ src: img, title }], 0);
      else toast('Catatan ini belum memiliki gambar.', 'info');
      break;
    }
    case 'assign': assignSeat(id); break;
    case 'unassign': {
      const guest = data.guests.find(g => g.id === id);
      if (guest) { guest.seatId = ''; saveWorkspace(); refresh(); toast(guest.name + ' dikeluarkan dari meja.', 'info'); }
      break;
    }
    case 'theme': applyTheme(button.dataset.themeValue); break;
    case 'rsvp-again': {
      const holder = $('#invRsvp');
      if (holder) { holder.innerHTML = rsvpFormHTML(); const input = $('#rsvpName'); if (input) input.focus(); }
      break;
    }
    case 'invite-calendar': downloadICS(); break;
    case 'invite-home':
      inviteCtx = null;
      clearInterval(invTimer);
      $('#invitePage').classList.add('hidden');
      $('#inviteContent').innerHTML = '';
      showPublic();
      jumpTo(0);
      try { history.replaceState({}, '', location.pathname); } catch (err) { /* abaikan */ }
      break;
    default: break;
  }
}
function bindGlobal() {
  document.addEventListener('click', e => {
    const action = e.target.closest('[data-act]');
    if (action && !action.disabled) {
      e.preventDefault();
      handleAct(action.dataset.act, action, e);
    }
    const closer = e.target.closest('[data-close]');
    if (closer) closeModal(closer.dataset.close);
    if (e.target.classList && e.target.classList.contains('modal-backdrop')) closeModal(e.target.id);
    if (!e.target.closest('#notifPanel') && !e.target.closest('#bellBtn')) hideNotif();
    if (!e.target.closest('.search-box')) {
      hideSearch();
      const box = $('.search-box');
      if (box) box.classList.remove('expanded');
    }
    if (window.innerWidth <= 780 && !e.target.closest('#mainNav') && !e.target.closest('#menuToggle')) closeMenu();
    if (window.innerWidth <= 960 && !e.target.closest('#sidebar') && !e.target.closest('#sideToggle')) closeSidebar();
  });

  document.addEventListener('submit', e => {
    const form = e.target;
    if (!form || !form.id) return;
    if (form.id === 'authForm') handleAuthSubmit(e);
    else if (form.id === 'entityForm') handleEntitySubmit(e);
    else if (form.id === 'paymentForm') handlePaymentSubmit(e);
    else if (form.id === 'fittingForm' && data) {
      e.preventDefault();
      data.studio.fitting = $('#fittingDate').value;
      data.studio.notes = $('#fittingNotes').value.trim().slice(0, 500);
      saveWorkspace();
      renderNotifications();
      toast('Jadwal fitting disimpan.');
    }
    else if (form.id === 'contactForm') {
      e.preventDefault();
      const name = $('#cName').value.trim();
      const email = $('#cEmail').value.trim();
      const message = $('#cMessage').value.trim();
      if (name.length < 2 || !validEmail(email) || message.length < 5) {
        toast('Lengkapi nama, email valid, dan pesanmu.', 'error');
        return;
      }
      const inbox = readJSON(STORE.inbox, []);
      inbox.unshift({ name, email, topic: $('#cTopic').value, message, at: new Date().toISOString() });
      writeJSON(STORE.inbox, inbox);
      form.reset();
      toast('Pesanmu tersimpan di browser ini. Terima kasih!');
    } else if (form.id === 'newsletterForm') {
      e.preventDefault();
      const input = form.querySelector('input[type=email]');
      const email = input.value.trim();
      if (!validEmail(email)) { toast('Masukkan email yang valid untuk berlangganan.', 'error'); return; }
      const list = readJSON(STORE.newsletter, []);
      if (!list.some(item => item.email === email)) list.unshift({ email, at: new Date().toISOString() });
      writeJSON(STORE.newsletter, list);
      form.reset();
      toast('Kamu berlangganan surat cinta Birawa. ✦');
    } else if (form.id === 'expenseForm') {
      e.preventDefault();
      const name = form.querySelector('[name=name]').value.trim();
      const amount = Number(form.querySelector('[name=amount]').value) || 0;
      const cat = form.querySelector('[name=cat]').value;
      if (!name || amount <= 0) { toast('Isi nama pengeluaran dan nominal yang valid.', 'error'); return; }
      data.expenses.unshift({ id: uid('exp'), name, cat, amount, date: todayISO(), note: '' });
      saveWorkspace();
      render('budget');
      toast('Pengeluaran berhasil dicatat.');
    } else if (form.id === 'rsvpForm') {
      handleRSVP(e);
    }
  });

  document.addEventListener('change', e => {
    const target = e.target;
    if (target && target.id === 'venueTypeFilter') {
      const type = target.value;
      $$('#venueDashboardGrid .venue-dashboard-card').forEach(card => {
        card.hidden = type !== 'all' && card.dataset.type !== type;
      });
    }
    if (!target) return;
    if (target.matches('[data-filter]')) {
      const path = target.dataset.filter.split('.');
      if (filters[path[0]]) {
        filters[path[0]][path[1]] = target.value;
        refresh('[data-filter="' + target.dataset.filter + '"]');
      }
    }
  });
  document.addEventListener('input', e => {
    const target = e.target;
    if (target && target.id === 'venueSearch') {
      const q = target.value.trim().toLowerCase();
      const type = $('#venueTypeFilter') ? $('#venueTypeFilter').value : 'all';
      $$('#venueDashboardGrid .venue-dashboard-card').forEach(card => {
        card.hidden = !(card.dataset.search.includes(q) && (type === 'all' || card.dataset.type === type));
      });
      return;
    }
    if (!target || !target.matches || !target.matches('[data-filter]')) return;
    const path = target.dataset.filter.split('.');
    if (filters[path[0]] && target.tagName === 'INPUT') {
      filters[path[0]][path[1]] = target.value;
      refresh('[data-filter="' + target.dataset.filter + '"]');
    }
  });

  const viewContent = $('#viewContent');
  viewContent.addEventListener('change', e => {
    const target = e.target;
    if (target.matches('[data-task-check]')) {
      const task = data.tasks.find(t => t.id === target.dataset.taskCheck);
      if (task) {
        task.done = target.checked;
        saveWorkspace();
        refresh();
        toast(task.done ? 'Tugas selesai. Satu langkah lebih dekat ✦' : 'Tugas dibuka kembali.', task.done ? '' : 'info');
      }
    } else if (target.matches('[data-guest-status]')) {
      const guest = data.guests.find(g => g.id === target.dataset.guestStatus);
      if (guest) {
        guest.status = target.value;
        saveWorkspace();
        refresh();
        toast('Status RSVP ' + guest.name + ' diperbarui.');
      }
    } else if (target.matches('[data-guest-seat]')) {
      const guest = data.guests.find(g => g.id === target.dataset.guestSeat);
      const seat = data.seats.find(s => s.id === target.value);
      if (guest) {
        if (seat) {
          const count = data.guests.filter(g => g.seatId === seat.id).length;
          if (count >= seat.capacity && guest.seatId !== seat.id) {
            toast('Meja ' + seat.name + ' sudah penuh.', 'error');
            refresh();
            return;
          }
        }
        guest.seatId = target.value;
        saveWorkspace();
        refresh();
        toast(seat ? guest.name + ' ditempatkan di ' + seat.name + '.' : 'Penempatan meja ' + guest.name + ' dikosongkan.', 'info');
      }
    }
  });
}

function bindWorkspaceEvents() {
  $$('.side-link[data-view]').forEach(btn => btn.addEventListener('click', () => {
    render(btn.dataset.view);
    if (window.innerWidth <= 960) closeSidebar();
  }));
  $('#sideToggle').addEventListener('click', () => {
    const sidebar = $('#sidebar');
    const open = !sidebar.classList.contains('open');
    sidebar.classList.toggle('open', open);
    $('#sideToggle').setAttribute('aria-expanded', String(open));
  });
  $('#sidebarClose').addEventListener('click', closeSidebar);
  $('#backToSite').addEventListener('click', leaveWorkspace);
  $('#logout').addEventListener('click', confirmLogout);
  $('#sidePlanBtn').addEventListener('click', openUpgrade);
  $('#printBtn').addEventListener('click', () => printReport(activeView));
  $('#helpBtn').addEventListener('click', () => openModal('helpModal'));
  $('#profileAvatar').addEventListener('click', () => render('settings'));
  $('.top-user').addEventListener('click', () => render('settings'));
  $('#receiptPrint').addEventListener('click', () => {
    const tx = data && data.transactions.find(t => t.id === receiptTxId);
    if (!tx) { toast('Tidak ada transaksi untuk dicetak.', 'error'); return; }
    printHTML(docHeader('Bukti Transaksi', tx.ref) + receiptHTML(tx) + docFooter());
  });
  $('#bellBtn').addEventListener('click', () => {
    const panel = $('#notifPanel');
    const open = panel.classList.contains('hidden');
    if (open) renderNotifications();
    panel.classList.toggle('hidden', !open);
    $('#bellBtn').setAttribute('aria-expanded', String(open));
  });
  $('#notifList').addEventListener('click', e => {
    const item = e.target.closest('[data-notif-view]');
    if (!item) return;
    render(item.dataset.notifView);
    hideNotif();
  });
  $('#searchResults').addEventListener('click', e => {
    const hit = e.target.closest('[data-search-view]');
    if (!hit) return;
    render(hit.dataset.searchView);
    hideSearch();
    $('#globalSearch').value = '';
    const box = $('.search-box');
    if (box) box.classList.remove('expanded');
  });
  const search = $('#globalSearch');
  search.addEventListener('input', () => renderSearch(search.value));
  search.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      const first = $('#searchResults .search-hit');
      if (first) first.click();
    }
    if (e.key === 'Escape') { hideSearch(); search.blur(); }
  });
  search.addEventListener('focus', () => { if (search.value.trim()) renderSearch(search.value); });
  $('.search-box').addEventListener('click', () => {
    if (window.innerWidth <= 780) {
      $('.search-box').classList.add('expanded');
      search.focus();
    }
  });
}
function bindModals() {
  $$('[data-close]').forEach(btn => btn.addEventListener('click', () => closeModal(btn.dataset.close)));
  $('#loginTab').addEventListener('click', () => setAuthMode('login'));
  $('#registerTab').addEventListener('click', () => setAuthMode('register'));
  $('#authDemo').addEventListener('click', demoLogin);
  $('#authModal').addEventListener('keydown', e => {
    if (e.key !== 'Tab') return;
    const controls = $$('button:not([disabled]), input:not([disabled])', e.currentTarget)
      .filter(control => !control.closest('.hidden'));
    const first = controls[0];
    const last = controls[controls.length - 1];
    if ((e.shiftKey && document.activeElement === first) || (!e.shiftKey && document.activeElement === last)) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    }
  });
  $('#passToggle').addEventListener('click', () => {
    const input = $('#authPassword');
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    $('#passToggle').setAttribute('aria-label', show ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi');
  });
  $('#confirmYes').addEventListener('click', () => {
    const callback = confirmCb;
    confirmCb = null;
    closeModal('confirmModal');
    if (callback) callback();
  });
  $('#confirmNo').addEventListener('click', () => { confirmCb = null; closeModal('confirmModal'); });
  $('#lbPrev').addEventListener('click', () => {
    if (!lightboxList.length) return;
    lightboxIndex = (lightboxIndex - 1 + lightboxList.length) % lightboxList.length;
    updateLightbox();
  });
  $('#lbNext').addEventListener('click', () => {
    if (!lightboxList.length) return;
    lightboxIndex = (lightboxIndex + 1) % lightboxList.length;
    updateLightbox();
  });
  $('#inviteBack').addEventListener('click', closeInvitePage);
}
function bindKeyboard() {
  document.addEventListener('keydown', e => {
    const key = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && key === 'k') {
      if ($('#workspace') && !$('#workspace').classList.contains('hidden')) {
        e.preventDefault();
        $('.search-box').classList.add('expanded');
        const search = $('#globalSearch');
        search.focus();
        search.select();
      }
    }
    if (e.key === 'Escape') {
      const open = $$('.modal-backdrop.open');
      if (open.length) { closeModal(open[open.length - 1].id); return; }
      hideNotif();
      hideSearch();
      closeMenu();
      closeSidebar();
    }
  });
}

/* ---------- boot ---------- */
function init() {
  document.documentElement.classList.add('js');
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  const storedTheme = readJSON(STORE.theme, readStorage('localStorage', STORE.theme));
  applyTheme(storedTheme || 'light', false);
  ensureDemoUser();
  migrateLegacy();
  bindModals();
  bindGlobal();
  bindWorkspaceEvents();
  bindKeyboard();
  initLoaderSequence();
  initHeroSlider();
  initPublic();
  recallLogin();

  const param = new URLSearchParams(location.search).get('i');
  if (param) {
    try {
      const payload = JSON.parse(b64decode(param));
      if (!payload || (!payload.b && !payload.d && !payload.v)) throw new Error('invalid');
      showInvitePage(payload, 'public');
    } catch (err) {
      showInviteError('Tautan undangan tidak valid atau sudah rusak.');
    }
  }
}
function hideLoader() {
  const loader = $('#loader');
  if (loader) loader.classList.add('done');
}
try {
  init();
} catch (err) {
  console.error('Birawa gagal diinisialisasi:', err);
  $$('.reveal').forEach(el => el.classList.add('in'));
  toast('Terjadi kesalahan saat memuat halaman. Coba muat ulang.', 'error');
}
setTimeout(hideLoader, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 2600);
