# Bot Reminder Absen MagangHub (`bot-mhub`)

Bot WhatsApp ringan untuk mengirim broadcast reminder absen MagangHub ke grup WhatsApp secara otomatis dengan **tag `@all`**, 100% gratis tanpa kartu kredit.

## Arsitektur
- **cron-job.org:** Pengatur jadwal tepat waktu (WIB) yang memanggil GitHub API `workflow_dispatch`.
- **GitHub Actions (`remind.yml`):** Menjalankan `npm run remind` saat dipicu oleh `cron-job.org` (atau manual lewat tombol *Run workflow*).
- **MongoDB Atlas (Free):** Menyimpan sesi login WhatsApp Baileys.

## Struktur File
- `src/sendOnce.js` — Script pengirim broadcast sekali jalan.
- `src/messages.js` — Format pesan broadcast (otomatis menyesuaikan sesi siang/malam WIB).
- `src/mongoAuthState.js` — Adapter sesi Baileys ke MongoDB Atlas.
- `src/login.js` — Script login QR (dipakai sekali saja atau saat sesi logout) + cetak daftar `GROUP_JID`.
- `.github/workflows/remind.yml` — Workflow `workflow_dispatch` yang dipicu oleh `cron-job.org`.

## Login Ulang (Jika Sesi WA Logout)
Jalankan sekali di GitHub Codespaces atau lokal (Node.js 20+):
```bash
npm install
export MONGODB_URI="mongodb+srv://..."
npm run login
```
Lalu scan QR Code yang muncul di terminal.
