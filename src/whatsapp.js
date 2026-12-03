import makeWASocket, {
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
} from '@whiskeysockets/baileys';
import { MongoClient } from 'mongodb';
import pino from 'pino';
import qrcodeTerminal from 'qrcode-terminal';
import { useMongoAuthState } from './mongoAuthState.js';
import { buildReminderMessage } from './messages.js';

const logger = pino({ level: process.env.LOG_LEVEL || 'warn' });

let sock = null;
let mongoClient = null;
let connectionStatus = 'disconnected'; // disconnected | connecting | qr_ready | connected
let latestQr = null;
let storageMode = 'local';
let reconnectTimer = null;

export function getStatus() {
  return {
    status: connectionStatus,
    storage: storageMode,
    hasQr: Boolean(latestQr),
    user: sock?.user?.id || null,
  };
}

export function getLatestQr() {
  return latestQr;
}

async function getAuthState() {
  const mongoUri = process.env.MONGODB_URI?.trim();

  if (mongoUri) {
    if (!mongoClient) {
      mongoClient = new MongoClient(mongoUri);
      await mongoClient.connect();
      console.log('[MongoDB] Terhubung ke MongoDB Atlas.');
    }
    const dbName = process.env.MONGODB_DB_NAME || 'bot_mhub';
    const sessionId = process.env.WA_SESSION_ID || 'mhub-bot';
    const collection = mongoClient.db(dbName).collection('wa_auth');
    storageMode = 'mongodb';
    return useMongoAuthState(collection, sessionId);
  }

  storageMode = 'local';
  console.log('[Auth] MONGODB_URI kosong, menggunakan folder lokal ./auth_info');
  return useMultiFileAuthState('auth_info');
}

export async function connectWhatsApp() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  connectionStatus = 'connecting';
  const { state, saveCreds } = await getAuthState();
  const { version } = await fetchLatestBaileysVersion();

  sock = makeWASocket({
    version,
    auth: state,
    logger,
    browser: ['Bot MagangHub', 'Chrome', '1.0.0'],
    syncFullHistory: false,
    markOnlineOnConnect: false,
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      latestQr = qr;
      connectionStatus = 'qr_ready';
      console.log('\n[WhatsApp] Scan QR Code ini dari WhatsApp (Perangkat Tertaut):');
      qrcodeTerminal.generate(qr, { small: true });
      console.log('[WhatsApp] Atau buka /qr?secret=API_SECRET_KAMU di browser.\n');
    }

    if (connection === 'open') {
      latestQr = null;
      connectionStatus = 'connected';
      console.log(`[WhatsApp] Terhubung sebagai ${sock.user?.id || 'bot'}`);
    }

    if (connection === 'close') {
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      const isLoggedOut = statusCode === DisconnectReason.loggedOut;

      connectionStatus = 'disconnected';
      console.log(`[WhatsApp] Koneksi terputus (code: ${statusCode ?? 'unknown'}).`);

      if (isLoggedOut) {
        console.error(
          '[WhatsApp] Sesi logout! Hapus sesi lama (collection wa_auth / folder auth_info) lalu scan QR ulang.'
        );
      } else {
        console.log('[WhatsApp] Mencoba reconnect dalam 3 detik...');
        reconnectTimer = setTimeout(() => {
          connectWhatsApp().catch((err) => {
            console.error('[WhatsApp] Gagal reconnect:', err.message);
          });
        }, 3000);
      }
    }
  });

  return sock;
}

/**
 * Menunggu sampai bot benar-benar terhubung (berguna saat Render baru bangun dari sleep).
 */
export async function waitUntilConnected(timeoutMs = 45000) {
  if (connectionStatus === 'connected' && sock) return true;

  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (connectionStatus === 'connected' && sock) return true;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  return false;
}

/**
 * Mengambil daftar grup WA yang diikuti bot.
 */
export async function listGroups() {
  const ready = await waitUntilConnected(30000);
  if (!ready) {
    throw new Error(`WhatsApp belum terhubung (status: ${connectionStatus}).`);
  }

  const groups = await sock.groupFetchAllParticipating();
  return Object.values(groups)
    .map((g) => ({
      id: g.id,
      subject: g.subject,
      participantsCount: g.participants?.length || 0,
    }))
    .sort((a, b) => a.subject.localeCompare(b.subject));
}

/**
 * Mengirim reminder absen MagangHub ke grup WA dengan opsi mention semua anggota (@all).
 */
export async function sendGroupReminder({
  groupJid,
  type = 'default',
  mentionAll = true,
  customText = '',
  absenUrl = '',
}) {
  if (!groupJid) {
    throw new Error('GROUP_JID belum diisi di environment variable atau parameter.');
  }

  const ready = await waitUntilConnected(45000);
  if (!ready) {
    throw new Error(`WhatsApp belum terhubung setelah menunggu (status: ${connectionStatus}).`);
  }

  let mentions = [];
  let groupName = groupJid;

  if (mentionAll) {
    const metadata = await sock.groupMetadata(groupJid);
    groupName = metadata.subject || groupJid;
    mentions = (metadata.participants || []).map((p) => p.id);
  }

  const text = customText?.trim() || buildReminderMessage(type, absenUrl);

  const sent = await sock.sendMessage(groupJid, {
    text,
    mentions,
  });

  return {
    messageId: sent?.key?.id || null,
    groupJid,
    groupName,
    mentionedCount: mentions.length,
    type,
  };
}
