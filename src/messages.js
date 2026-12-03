/**
 * Membuat teks pesan reminder MagangHub.
 * Tag @all tetap berjalan otomatis melalui parameter `mentions` di whatsapp.js.
 */
export function buildReminderMessage() {
  return [
    '🚨🚨 *ABSEN MAGANGHUB* 🚨🚨',
    '🚨🚨 *ABSEN MAGANGHUB* 🚨🚨',
    '🚨🚨 *ABSEN MAGANGHUB* 🚨🚨',
    '🚨🚨 *ABSEN MAGANGHUB* 🚨🚨',
    '',
    'from: Geral ganteng',
  ].join('\n');
}
