# Bot Reminder Absen MagangHub (`bot-mhub`)

Bot WhatsApp otomatis untuk mengirim pengingat absen **MagangHub** ke grup WhatsApp dengan **tag `@all`** (mention seluruh anggota grup) — berjalan **100% gratis tanpa kartu kredit**.

---

## Fitur Utama
- **Broadcast rapi & profesional:** format pesan bersih khas bot, lengkap dengan tanggal & jam WIB.
- **Otomatis menyesuaikan sesi:**
  - `< 17:00 WIB` → **Pengingat Siang**
  - `>= 17:00 WIB` → **Pengingat Malam**
- **Hidden tag `@all`:** seluruh anggota grup mendapat notifikasi tanpa mengotori isi pesan.
- **Sesi persisten di MongoDB Atlas:** tidak perlu scan QR ulang setiap kali bot dijalankan.
- **Tepat waktu:** jadwal dikendalikan penuh oleh `cron-job.org` (timezone `Asia/Jakarta`).

---

## Arsitektur
```text
cron-job.org (14:00 & 19:30 WIB, Senin–Jumat)
        │  POST /actions/workflows/remind.yml/dispatches
        ▼
GitHub Actions (workflow_dispatch → npm run remind)
        │
        ├──▶ MongoDB Atlas (baca & simpan sesi WA Baileys)
        └──▶ WhatsApp Group (kirim broadcast + tag @all)
```

---

## Jadwal Aktif (`cron-job.org` — `Asia/Jakarta`)
| Cronjob | Jadwal | Crontab Expression |
| :--- | :--- | :--- |
| `reminder-mhub-noon` | Senin–Jumat, 14:00 WIB | `0 14 * * 1-5` |
| `cron-mhub-night` | Senin–Jumat, 19:30 WIB | `30 19 * * 1-5` |

**Konfigurasi HTTP di `cron-job.org`:**
- **Method:** `POST`
- **URL:** `https://api.github.com/repos/BenedictoGeraldo/bot-mhub/actions/workflows/remind.yml/dispatches`
- **Headers:**
  - `Authorization`: `Bearer <GITHUB_FINE_GRAINED_PAT>` *(permission: Actions Read & Write)*
  - `Accept`: `application/vnd.github+json`
  - `Content-Type`: `application/json`
  - `User-Agent`: `cron-job`
- **Body:** `{"ref":"main"}`

---

## Struktur Proyek
```text
.
├── .github/workflows/remind.yml   # Workflow GitHub Actions (workflow_dispatch)
├── src/
│   ├── sendOnce.js                # Script utama: konek WA, kirim broadcast, keluar bersih
│   ├── messages.js                # Template pesan broadcast (otomatis Siang/Malam WIB)
│   ├── mongoAuthState.js          # Adapter penyimpanan sesi Baileys ke MongoDB Atlas
│   └── login.js                   # Script login QR sekali jalan & cetak daftar GROUP_JID
├── .env.example                   # Contoh environment variables
└── package.json
```

---

## GitHub Repository Secrets
Disimpan di **Settings → Secrets and variables → Actions**:
- `MONGODB_URI` — Connection string MongoDB Atlas (dengan IP Access List `0.0.0.0/0`).
- `GROUP_JID` — ID grup WhatsApp target (`120363xxxxxxxxxx@g.us`).

---

## Maintenance & Troubleshooting

### Login Ulang (jika sesi WhatsApp logout)
Jalankan sekali melalui **GitHub Codespaces** atau lokal (Node.js 20+):
```bash
npm install
export MONGODB_URI="mongodb+srv://..."
npm run login
```
Scan QR Code yang muncul di terminal melalui **WhatsApp → Perangkat Tertaut**. Sesi otomatis tersimpan kembali ke MongoDB Atlas sekaligus menampilkan daftar `GROUP_JID`.

### Perpanjangan Token GitHub
Jika token Fine-grained PAT sudah kedaluwarsa (`401 Unauthorized` di `cron-job.org`), buat token baru dengan permission **Actions: Read and write** pada repo ini lalu perbarui header `Authorization: Bearer <TOKEN_BARU>` di kedua cronjob.
