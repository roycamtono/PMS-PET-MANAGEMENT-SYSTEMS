import { fmtDateTime } from './format';

// Phone reminder the day before a visit (or 2 hours before if booked late).
// Local reminders work in Expo Go; nothing breaks if the person says no.
export async function scheduleVisitReminder({ startsAt, petName, clinicName }) {
  try {
    const Notifications = require('expo-notifications');
    const perm = await Notifications.requestPermissionsAsync();
    if (!perm.granted) return;

    const start = new Date(startsAt).getTime();
    const dayBefore = new Date(start - 24 * 3600 * 1000);
    const twoHours = new Date(start - 2 * 3600 * 1000);
    const fireAt = dayBefore > new Date() ? dayBefore : twoHours;
    if (fireAt <= new Date()) return;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: `Vet visit for ${petName}`,
        body: `${clinicName} · ${fmtDateTime(startsAt)}`,
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: fireAt },
    });
  } catch (e) {
    console.log('Reminder not scheduled:', e?.message);
  }
}
