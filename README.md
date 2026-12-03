# Bot Reminder Absen MagangHub (`bot-mhub`)

Bot WhatsApp ringan untuk mengirim pengingat absen MagangHub ke grup WhatsApp secara otomatis dengan **tag `@all`** (mention semua anggota grup). Dirancang khusus agar bisa berjalan **100% gratis** di **Render (Web Service Free)** + **MongoDB Atlas (Free)** + **cron-job.org**.

## Fitur
- Header sirine `🚨🚨 ABSEN MAGANGHUB 🚨🚨` dengan variasi kalimat otomatis (sesi `masuk` & `pulang`).
- **Tag `@all`** — me-mention seluruh anggota grup agar notifikasi tetap masuk.
- **Sesi tersimpan di MongoDB Atlas** — aman walau Render *sleep* atau *restart*.
- Endpoint `/qr` di browser untuk scan QR langsung jika diperlukan.
- Endpoint `/groups` untuk melihat daftar `GROUP_JID` (`@g.us`) dengan mudah.

## Cara Jalankan di Lokal (Step 3)
1. Pastikan **Node.js v20+** sudah terpasang.
2. Copy `.env.example` menjadi `.env`, lalu isi `MONGODB_URI` dan `API_SECRET`.
3. Install dependency dan jalankan:
   ```bash
   npm install
   npm start
   ```
4. Scan QR Code yang muncul di terminal (atau buka `http://localhost:3000/qr?secret=API_SECRET_KAMU`).
5. Buka `http://localhost:3000/groups?secret=API_SECRET_KAMU` untuk menyalin `id` grup target (`120363xxxx@g.us`) ke `GROUP_JID`.
6. Tes kirim reminder:
   ```text
   http://localhost:3000/remind?secret=API_SECRET_KAMU&type=masuk
   ```

## Deploy ke Render (Step 5)
1. Push proyek ini ke GitHub (file `.env` otomatis diabaikan oleh `.gitignore`).
2. Di Render klik **+ New → Web Service** → pilih repo ini.
3. Setting:
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type:** `Free`
4. Tambahkan Environment Variables di Render:
   - `MONGODB_URI`
   - `GROUP_JID`
   - `API_SECRET`
   - `MENTION_ALL=true`
   - `ABSEN_URL` *(opsional)*

## Jadwal Otomatis di cron-job.org (Step 6)
Buat cron job (Timezone `Asia/Jakarta`, Senin–Jumat):
- **Warm-up (2 menit sebelum jam absen):** `GET https://<app-kamu>.onrender.com/health`
- **Absen Masuk:** `GET https://<app-kamu>.onrender.com/remind?secret=API_SECRET_KAMU&type=masuk`
- **Absen Pulang:** `GET https://<app-kamu>.onrender.com/remind?secret=API_SECRET_KAMU&type=pulang`
