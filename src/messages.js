function getWibInfo() {
  const now = new Date();

  const dateText = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(now);

  const timeText = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(now);

  const hourWib = Number(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      hour12: false,
    }).format(now)
  );

  return { dateText, timeText, hourWib };
}

/**
 * Membuat broadcast reminder yang rapi, jelas berasal dari bot,
 * dan otomatis menyesuaikan sesi siang / malam (WIB).
 * Tag @all tetap berjalan otomatis melalui parameter `mentions`.
 */
export function buildReminderMessage() {
  const { dateText, timeText, hourWib } = getWibInfo();
  const isEvening = hourWib >= 17;

  const sessionLabel = isEvening ? 'Pengingat Malam' : 'Pengingat Siang';
  const body = isEvening
    ? 'Pengingat terakhir untuk hari ini — bagi yang belum *absen MagangHub*, silakan segera dilengkapi sebelum melewati batas waktu.'
    : 'Jangan lupa untuk melakukan *absen MagangHub* hari ini. Pastikan kehadiran sudah tercatat agar tidak terlewat.';

  return [
    '🤖 *MAGANGHUB REMINDER BOT*',
    '────────────────────',
    `📅 ${dateText}`,
    `⏰ ${timeText} WIB • ${sessionLabel}`,
    '',
    'Halo semuanya,',
    body,
    '',
    '────────────────────',
    '_Pesan otomatis dari bot • Tidak perlu dibalas_',
  ].join('\n');
}
