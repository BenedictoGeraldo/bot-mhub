import 'dotenv/config';
import express from 'express';
import QRCode from 'qrcode';
import {
  connectWhatsApp,
  getLatestQr,
  getStatus,
  listGroups,
  sendGroupReminder,
} from './whatsapp.js';

const app = express();
app.use(express.json());

const PORT = Number(process.env.PORT) || 3000;
const API_SECRET = process.env.API_SECRET?.trim() || '';

function requireSecret(req, res, next) {
  if (!API_SECRET) {
    return next();
  }
  const provided =
    req.query.secret ||
    req.headers['x-api-secret'] ||
    req.body?.secret ||
    '';

  if (provided !== API_SECRET) {
    return res.status(401).json({ ok: false, error: 'Unauthorized: secret tidak valid.' });
  }
  return next();
}

app.get('/', (req, res) => {
  res.json({
    ok: true,
    service: 'bot-mhub',
    ...getStatus(),
    uptimeSeconds: Math.floor(process.uptime()),
  });
});

app.get('/health', (req, res) => {
  res.json({
    ok: true,
    ...getStatus(),
    uptimeSeconds: Math.floor(process.uptime()),
  });
});

/**
 * Menampilkan QR Code di browser (berguna saat login pertama kali atau re-login di Render).
 */
app.get('/qr', requireSecret, async (req, res) => {
  const status = getStatus();
  if (status.status === 'connected') {
    return res.send(
      '<h2>✅ WhatsApp sudah terhubung!</h2><p>Bot siap digunakan. Kamu bisa menutup halaman ini.</p>'
    );
  }

  const qr = getLatestQr();
  if (!qr) {
    return res.send(
      `<html><head><meta http-equiv="refresh" content="3"></head><body style="font-family:sans-serif;text-align:center;padding:40px">
        <h2>⏳ Menunggu QR Code...</h2>
        <p>Status saat ini: <b>${status.status}</b>. Halaman akan refresh otomatis.</p>
      </body></html>`
    );
  }

  try {
    const dataUrl = await QRCode.toDataURL(qr, { width: 320, margin: 2 });
    return res.send(
      `<html><head><meta http-equiv="refresh" content="15"></head><body style="font-family:sans-serif;text-align:center;padding:32px">
        <h2>📱 Scan QR WhatsApp Bot MagangHub</h2>
        <img src="${dataUrl}" alt="WhatsApp QR" style="border:1px solid #ddd;border-radius:12px" />
        <p>Buka WhatsApp → Perangkat Tertaut → Tautkan Perangkat.</p>
      </body></html>`
    );
  } catch (err) {
    return res.status(500).send(`Gagal membuat gambar QR: ${err.message}`);
  }
});

/**
 * Menampilkan daftar grup WA yang diikuti bot agar mudah menyalin GROUP_JID.
 */
app.get('/groups', requireSecret, async (req, res) => {
  try {
    const groups = await listGroups();
    res.json({ ok: true, count: groups.length, groups });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

/**
 * Endpoint utama untuk dipanggil oleh cron-job.org.
 * Contoh: GET /remind?secret=SECRET_KAMU&type=masuk
 *         GET /remind?secret=SECRET_KAMU&type=pulang
 */
async function handleRemind(req, res) {
  try {
    const type = req.query.type || req.body?.type || 'default';
    const groupJid = req.query.groupJid || req.body?.groupJid || process.env.GROUP_JID?.trim();
    const customText = req.body?.text || req.query.text || '';
    const mentionAllEnv = (process.env.MENTION_ALL ?? 'true').toLowerCase() !== 'false';
    const mentionAll =
      req.query.mentionAll !== undefined
        ? req.query.mentionAll !== 'false'
        : mentionAllEnv;

    const result = await sendGroupReminder({
      groupJid,
      type,
      mentionAll,
      customText,
      absenUrl: process.env.ABSEN_URL?.trim() || '',
    });

    console.log(
      `[Reminder] Terkirim ke "${result.groupName}" (type: ${result.type}, tag: ${result.mentionedCount} member)`
    );
    res.json({ ok: true, ...result });
  } catch (err) {
    console.error('[Reminder] Gagal mengirim:', err.message);
    res.status(500).json({ ok: false, error: err.message });
  }
}

app.get('/remind', requireSecret, handleRemind);
app.post('/remind', requireSecret, handleRemind);

app.listen(PORT, () => {
  console.log(`[Server] Bot MagangHub berjalan di port ${PORT}`);
  connectWhatsApp().catch((err) => {
    console.error('[WhatsApp] Gagal memulai koneksi:', err.message);
  });
});
