# 🔐 Security Policy — Portal EAC

## Versi yang Didukung

Berikut versi Portal EAC yang saat ini aktif menerima patch keamanan:

| Versi | Status | Didukung |
|-------|--------|----------|
| 1.x (current) | Stable | ✅ Ya |
| < 1.0 | Legacy | ❌ Tidak |

---

## 📌 Ruang Lingkup

Security policy ini berlaku untuk seluruh komponen yang berada di dalam repositori ini, termasuk:

- `index.html` — Halaman utama Portal EAC
- `style.css` — Stylesheet portal
- `script.js` — Logika dan interaksi portal
- `components/` — Halaman registrasi dan sub-komponen
- `pages/` — Halaman informasi dan admin
- `src/` — Tools (kalkulator ilmiah, dll.)

Hal-hal yang **tidak** termasuk dalam ruang lingkup:

- Layanan pihak ketiga (NASA APOD API, Mixkit Audio, Vercel CDN)
- Konten yang dihasilkan oleh API eksternal
- Kerentanan pada browser pengguna itu sendiri

---

## 🚨 Melaporkan Kerentanan

Jika kamu menemukan celah keamanan, potensi penyalahgunaan, atau bug kritis yang berkaitan dengan keamanan data pengguna portal ini, **jangan buat GitHub Issue publik**. Laporkan secara privat melalui:

### 📱 WhatsApp Admin
**[+62 838-6525-5697](https://wa.me/6283865255697?text=Halo%20Admin%20EAC%2C%20saya%20menemukan%20potensi%20celah%20keamanan%20di%20Portal%20EAC.%20Berikut%20detailnya%3A)**

Sertakan informasi berikut dalam laporan:

```
[SECURITY REPORT]
Komponen yang terdampak : (contoh: script.js, halaman admin)
Jenis kerentanan        : (contoh: XSS, data exposure, broken auth)
Langkah reproduksi      : (step-by-step)
Dampak yang mungkin     : (contoh: akses tidak sah, kebocoran data)
Bukti / Screenshot      : (jika ada)
```

### ⏱️ Waktu Respons

| Tahap | Target Waktu |
|-------|-------------|
| Konfirmasi penerimaan laporan | 1 × 24 jam |
| Investigasi awal | 3 hari kerja |
| Patch / mitigasi | 7 hari kerja |
| Notifikasi ke pelapor | Setelah patch dirilis |

---

## 🛡️ Praktik Keamanan yang Diterapkan

### Client-Side
- Tidak ada penyimpanan data sensitif di `localStorage` atau `sessionStorage`
- Tidak ada pengiriman data formulir ke server tanpa validasi
- Input pencarian (`searchMenu`) diproses murni di sisi klien tanpa injeksi DOM berbahaya
- Semua konten eksternal (NASA API, audio) dimuat via HTTPS

### API Key
- NASA API key yang digunakan adalah **Demo Key** dengan rate limit publik
- Tidak ada API key sensitif yang di-hardcode untuk layanan berbayar atau privat

### Autentikasi
- Panel Admin dilindungi di sisi halaman tujuan (`pages/admin.html`)
- Tidak ada mekanisme login yang menyimpan kredensial di sisi klien

---

## ⚠️ Hal yang Perlu Diperhatikan Pengguna

1. **Jangan bagikan session atau URL admin** kepada pihak yang tidak berwenang
2. **Laporkan segera** jika menemukan konten yang tidak semestinya muncul di portal
3. **Gunakan browser terbaru** untuk memastikan fitur keamanan bawaan browser aktif
4. Portal ini **tidak mengumpulkan data pribadi** pengguna secara langsung

---

## 🏅 Penghargaan

Kami menghargai setiap kontribusi dalam menjaga keamanan Portal EAC. Pelapor yang bertanggung jawab akan:

- Disebutkan namanya di bagian **Hall of Thanks** (atas persetujuan pelapor)
- Mendapatkan akses prioritas ke fitur beta EAC berikutnya

---

## 📄 Lisensi & Tanggung Jawab

Portal EAC adalah proyek komunitas astronomi non-komersial. Tim EAC tidak bertanggung jawab atas penyalahgunaan informasi yang dipublikasikan secara terbuka di repositori ini. Penggunaan portal sepenuhnya menjadi tanggung jawab pengguna.

---

*Dokumen ini terakhir diperbarui: Mei 2026*
*Dikelola oleh: Tim EAC Pusat Informasi*