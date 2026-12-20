import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { ReminderItem } from '../types/app';

const REMINDER_ID_MAP: Record<ReminderItem['id'], number> = {
  dinner: 1001,
  sleep: 1002,
  wake: 1003,
  water: 1004,
};

export async function scheduleLocalReminders(reminders: ReminderItem[]): Promise<{ ok: boolean; mode: string; message: string }> {
  if (Capacitor.isNativePlatform()) {
    try {
      const perm = await LocalNotifications.requestPermissions();
      if (perm.display !== 'granted') {
        return { ok: false, mode: 'android', message: 'Izin notifikasi ditolak di pengaturan HP.' };
      }

      await LocalNotifications.cancel({
        notifications: Object.values(REMINDER_ID_MAP).map((id) => ({ id })),
      });

      const active = reminders
        .filter((r) => r.enabled)
        .map((r) => {
          const [hour, minute] = r.time.split(':').map(Number);
          return {
            id: REMINDER_ID_MAP[r.id],
            title: `Satu Persen • ${r.label}`,
            body: r.description,
            schedule: {
              on: { hour: Number.isNaN(hour) ? 9 : hour, minute: Number.isNaN(minute) ? 0 : minute },
              repeats: true,
              allowWhileIdle: true,
            },
          };
        });

      if (active.length > 0) {
        await LocalNotifications.schedule({ notifications: active });
      }
      return { ok: true, mode: 'android', message: `${active.length} pengingat harian Android aktif!` };
    } catch (err) {
      return { ok: false, mode: 'android', message: err instanceof Error ? err.message : 'Gagal menjadwalkan notifikasi.' };
    }
  }

  // Web / Desktop PWA fallback
  if (typeof Notification === 'undefined') {
    return { ok: true, mode: 'web', message: 'Jadwal tersimpan (browser tidak mendukung notifikasi).' };
  }

  let permission = Notification.permission;
  if (permission === 'default') {
    permission = await Notification.requestPermission();
  }
  if (permission !== 'granted') {
    return { ok: false, mode: 'web', message: 'Izinkan notifikasi browser agar pengingat tampil di laptop.' };
  }
  return { ok: true, mode: 'web', message: 'Notifikasi web aktif selama Satu Persen terbuka.' };
}
