import 'dotenv/config';
import makeWASocket, {
  DisconnectReason,
  fetchLatestBaileysVersion,
} from '@whiskeysockets/baileys';
import { MongoClient } from 'mongodb';
import pino from 'pino';
import { useMongoAuthState } from './mongoAuthState.js';
import { buildReminderMessage } from './messages.js';

const logger = pino({ level: 'silent' });
const CONNECT_TIMEOUT_MS = 60000;

async function main() {
  const mongoUri = process.env.MONGODB_URI?.trim();
  const groupJid = process.env.GROUP_JID?.trim();
  const mentionAll = (process.env.MENTION_ALL ?? 'true').toLowerCase() !== 'false';

  if (!mongoUri) {
    console.error('❌ Secret MONGODB_URI belum diisi.');
    process.exit(1);
  }
  if (!groupJid) {
    console.error('❌ Secret GROUP_JID belum diisi.');
    process.exit(1);
  }

  const dbName = process.env.MONGODB_DB_NAME || 'bot_mhub';
  const sessionId = process.env.WA_SESSION_ID || 'mhub-bot';

  const mongoClient = new MongoClient(mongoUri);
  await mongoClient.connect();
  console.log('[MongoDB] Terhubung.');

  const collection = mongoClient.db(dbName).collection('wa_auth');
  const { state, saveCreds } = await useMongoAuthState(collection, sessionId);
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    auth: state,
    logger,
    browser: ['Bot MagangHub', 'Chrome', '1.0.0'],
    syncFullHistory: false,
    markOnlineOnConnect: false,
  });

  sock.ev.on('creds.update', saveCreds);

  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error('Timeout menunggu koneksi WhatsApp (60 detik).'));
    }, CONNECT_TIMEOUT_MS);

    sock.ev.on('connection.update', (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        clearTimeout(timer);
        reject(
          new Error(
            'Belum login WhatsApp! Jalankan `npm run login` sekali di GitHub Codespaces untuk scan QR.'
          )
        );
      }

      if (connection === 'open') {
        clearTimeout(timer);
        console.log(`[WhatsApp] Terhubung sebagai ${sock.user?.id || 'bot'}`);
        resolve();
      }

      if (connection === 'close') {
        const statusCode = lastDisconnect?.error?.output?.statusCode;
        if (statusCode === DisconnectReason.loggedOut) {
          clearTimeout(timer);
          reject(new Error('Sesi WhatsApp logout. Silakan login ulang dengan `npm run login`.'));
        }
      }
    });
  });

  let mentions = [];
  let groupName = groupJid;

  if (mentionAll) {
    const metadata = await sock.groupMetadata(groupJid);
    groupName = metadata.subject || groupJid;
    mentions = (metadata.participants || []).map((p) => p.id);
  }

  const text = buildReminderMessage();
  await sock.sendMessage(groupJid, { text, mentions });

  console.log(
    `✅ Reminder berhasil dikirim ke "${groupName}" (tag ${mentions.length} member).`
  );

  // Tunggu 4 detik agar sync session keys ke MongoDB selesai sebelum exit
  await new Promise((r) => setTimeout(r, 4000));
  sock.end(undefined);
  await mongoClient.close();
  process.exit(0);
}

main().catch((err) => {
  console.error('❌ Gagal mengirim reminder:', err.message);
  process.exit(1);
});
