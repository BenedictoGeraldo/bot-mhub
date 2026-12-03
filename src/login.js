import 'dotenv/config';
import makeWASocket, {
  DisconnectReason,
  fetchLatestBaileysVersion,
} from '@whiskeysockets/baileys';
import { MongoClient } from 'mongodb';
import pino from 'pino';
import qrcodeTerminal from 'qrcode-terminal';
import { useMongoAuthState } from './mongoAuthState.js';

const logger = pino({ level: 'silent' });

async function main() {
  const mongoUri = process.env.MONGODB_URI?.trim();
  if (!mongoUri) {
    console.error('❌ MONGODB_URI belum diset! Jalankan dengan:');
    console.error('   MONGODB_URI="mongodb+srv://..." npm run login');
    process.exit(1);
  }

  const dbName = process.env.MONGODB_DB_NAME || 'bot_mhub';
  const sessionId = process.env.WA_SESSION_ID || 'mhub-bot';

  const mongoClient = new MongoClient(mongoUri);
  await mongoClient.connect();
  console.log('✅ Terhubung ke MongoDB Atlas.');

  const collection = mongoClient.db(dbName).collection('wa_auth');
  const { state, saveCreds } = await useMongoAuthState(collection, sessionId);
  const { version } = await fetchLatestBaileysVersion();

  async function startSocket() {
    const sock = makeWASocket({
      version,
      auth: state,
      logger,
      browser: ['Bot MagangHub', 'Chrome', '1.0.0'],
      syncFullHistory: false,
      markOnlineOnConnect: false,
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        console.log('\n📱 Scan QR Code ini dari WhatsApp → Perangkat Tertaut:\n');
        qrcodeTerminal.generate(qr, { small: true });
      }

      if (connection === 'open') {
        console.log(`\n✅ WhatsApp berhasil terhubung sebagai ${sock.user?.id || 'bot'}!`);
        console.log('💾 Sesi login sudah tersimpan otomatis di MongoDB Atlas.');
        console.log('\n⏳ Mengambil daftar grup WhatsApp...\n');

        // Tunggu sebentar agar semua credential tersimpan rapi
        await new Promise((r) => setTimeout(r, 3000));

        try {
          const groups = await sock.groupFetchAllParticipating();
          const list = Object.values(groups).sort((a, b) =>
            a.subject.localeCompare(b.subject)
          );

          console.log('=== DAFTAR GRUP WHATSAPP ===');
          for (const g of list) {
            console.log(`• ${g.subject}`);
            console.log(`  GROUP_JID: ${g.id}  (${g.participants?.length || 0} member)\n`);
          }
          console.log('============================');
          console.log('👉 Salin GROUP_JID grup MagangHub kamu ke GitHub Secrets!');
        } catch (err) {
          console.error('⚠️ Gagal mengambil daftar grup:', err.message);
        }

        await new Promise((r) => setTimeout(r, 2000));
        await mongoClient.close();
        process.exit(0);
      }

      if (connection === 'close') {
        const statusCode = lastDisconnect?.error?.output?.statusCode;
        if (statusCode === DisconnectReason.loggedOut) {
          console.error('❌ Sesi logout. Hapus collection wa_auth di MongoDB lalu coba lagi.');
          await mongoClient.close();
          process.exit(1);
        } else {
          console.log('🔄 Koneksi restart setelah pairing, menyambungkan ulang...');
          startSocket();
        }
      }
    });
  }

  await startSocket();
}

main().catch((err) => {
  console.error('❌ Error:', err);
  process.exit(1);
});
