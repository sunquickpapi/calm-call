/** Pure reminder planning: no phone APIs here, so it can be tested anywhere. */
import {
  AppData,
  Person,
  addDays,
  keyToDate,
  lastCallKey,
  nextOccurrence,
  openTopics,
  yearsLabel,
  todayKey,
} from './storage';
import { avoidMaghrib } from './prayer';
import { reminderReason } from './smart';

export const MAX_PENDING = 60; // iOS keeps at most 64 pending local notifications
/** Days late (0 = the day they're due) that get a nudge: every evening for the first week, then every other one. */
export const NUDGE_OFFSETS = [0, 1, 2, 3, 4, 5, 6, 8, 10, 12, 14, 16, 18, 20];
export const BACKUP_EVERY_DAYS = 30; // a gentle "save a backup" nudge this often until you do

export type PlannedReminder = { at: Date; title: string; body: string; kind: string };

export function nudgeMessage(person: Person, days: number, topicCount: number, reason?: string | null) {
  const extra = reason
    ? ` ${reason}`
    : topicCount > 0
      ? ` You have ${topicCount} thing${topicCount > 1 ? 's' : ''} to tell them.`
      : '';
  const late = days - person.everyDays;
  if (late < 2)
    return {
      title: /^[A-Za-z0-9 .]*$/.test(person.emoji) ? `Call ${person.name}` : `Call ${person.name} ${person.emoji}`,
      body: `It's been ${days} days since you last called. Maybe tonight?${extra}`,
    };
  if (late < 5)
    return {
      title: `${person.name} would love to hear from you 💛`,
      body: `${days} days without a call. A quick ring today?${extra}`,
    };
  return {
    title: `It's been ${days} days since you called ${person.name}`,
    body: `No pressure. Even a 2-minute call counts.${extra}`,
  };
}

/** Pure function: works out every reminder that should exist. Easy to test. */
export function planReminders(data: AppData, now = new Date()): PlannedReminder[] {
  const { hour, minute, city } = data.settings;
  const shift = (d: Date) => (data.settings.avoidMaghrib ? avoidMaghrib(d, city) : d);
  const at = (dateKey: string, h = hour, m = minute) => {
    const d = keyToDate(dateKey);
    return shift(new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m));
  };
  const today = todayKey(now);
  const plan: PlannedReminder[] = [];

  // 1. "You haven't called X" nudges, one per evening once overdue
  for (const p of data.people) {
    const from = lastCallKey(data.calls, p.id) ?? today; // never called → from today
    const topics = openTopics(data.topics, p.id).length;
    for (const i of NUDGE_OFFSETS) {
      const days = p.everyDays + i;
      const msg = nudgeMessage(p, days, topics, reminderReason(data, p.id, days));
      const { title, body } = msg;
      // remind at the start of their free window, or the usual evening time
      const h = p.window ? Math.floor(p.window.start / 60) : hour;
      const m = p.window ? p.window.start % 60 : minute;
      plan.push({ at: at(addDays(from, days), h, m), title, body, kind: `nudge:${p.id}` });
    }
  }

  // 1b. "Remind me in 1 hour" (from a reminder's buttons), while that person is still due
  for (const z of data.settings.snoozes ?? []) {
    const p = data.people.find((x) => x.id === z.personId);
    if (!p || z.at <= now.getTime()) continue;
    const last = lastCallKey(data.calls, p.id);
    const days = last ? daysBetween(last, today) : p.everyDays;
    if (last && days < p.everyDays) continue; // called since: no need
    const msg = nudgeMessage(p, days, openTopics(data.topics, p.id).length);
    plan.push({ at: new Date(z.at), title: msg.title, body: msg.body, kind: `nudge:${p.id}` });
  }

  // 2. Important dates: a heads-up before, and a morning nudge on the day
  for (const d of data.dates) {
    const on = nextOccurrence(d, now);
    if (!on) continue;
    const who = data.people.find((p) => p.id === d.personId);
    const years = yearsLabel(d, on);
    const tag = years ? ` (${years})` : '';
    if (d.remindDaysBefore > 0) {
      const n = d.remindDaysBefore;
      plan.push({
        at: at(addDays(on, -n)),
        title: `📅 ${d.title} in ${n} day${n > 1 ? 's' : ''}${tag}`,
        body: who ? `Plan something for ${who.name}?` : 'Time to plan ahead.',
        kind: `date:${d.id}`,
      });
    }
    plan.push({
      at: at(on, 9, 0),
      title: `🎉 Today: ${d.title}${tag}`,
      body: who
        ? who.phone
          ? `Call ${who.name} today, or hold this to send wishes.`
          : `Don't forget to call ${who.name} today!`
        : "Don't forget to give them a call today!",
      kind: `day:${d.id}`, // on the day: the reminder gets a "Send wishes" button
    });
  }

  // 3. Follow-ups ("ask how the checkup went")
  for (const t of data.topics) {
    if (t.done || !t.dueDate) continue;
    const who = data.people.find((p) => p.id === t.personId);
    plan.push({
      at: at(t.dueDate),
      title: who ? `Follow up with ${who.name}` : 'Follow up',
      body: t.text,
      kind: `topic:${t.id}`,
    });
  }

  // 4. Sunday check-in: one look at the week, at the usual reminder time
  if (data.settings.weeklyCheckIn !== false && data.people.length > 0) {
    let sunday = nextSunday(now);
    if (at(todayKey(sunday)).getTime() <= now.getTime()) sunday = keyToDate(addDays(todayKey(sunday), 7)); // already sent today
    plan.push({ at: at(todayKey(sunday)), title: '🗓️ Your week in calls', body: weeklySummary(data, sunday), kind: 'weekly' });
  }

  // 5. A gentle backup nudge every month or so until you save one
  const backupFrom = data.settings.lastBackup ?? firstCallKey(data);
  if (backupFrom) {
    let due = addDays(backupFrom, BACKUP_EVERY_DAYS);
    while (at(due).getTime() <= now.getTime()) due = addDays(due, BACKUP_EVERY_DAYS);
    plan.push({
      at: at(due),
      title: '💾 Time for a backup',
      body: data.settings.lastBackup
        ? `It's been a while since your last one. Tap to save a copy of your calls and notes.`
        : `Your calls and notes are only on this phone. Tap to save a copy to Files or iCloud Drive.`,
      kind: 'backup',
    });
  }

  return mergeSameTime(
    plan.filter((r) => r.at.getTime() > now.getTime()).sort((a, b) => a.at.getTime() - b.at.getTime()),
  ).slice(0, MAX_PENDING);
}

/** Whole days from one YYYY-MM-DD to another. */
function daysBetween(from: string, to: string): number {
  return Math.round((keyToDate(to).getTime() - keyToDate(from).getTime()) / 86400000);
}

/** Several reminders at the same minute become one notification instead of a pile. */
function mergeSameTime(sorted: PlannedReminder[]): PlannedReminder[] {
  const out: PlannedReminder[] = [];
  for (const r of sorted) {
    const prev = out[out.length - 1];
    if (prev && prev.at.getTime() === r.at.getTime()) {
      const parts = prev.kind.includes('+') ? prev.body.split('\n') : [`${prev.title}: ${prev.body}`];
      out[out.length - 1] = {
        at: prev.at,
        title: `You have ${parts.length + 1} reminders`,
        body: [...parts, `${r.title}: ${r.body}`].join('\n'),
        kind: `${prev.kind}+${r.kind}`,
      };
    } else out.push(r);
  }
  return out;
}


/** This Sunday: today if it's Sunday, otherwise the coming one (midnight). */
export function nextSunday(now: Date): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + ((7 - now.getDay()) % 7));
}

function firstCallKey(data: AppData): string | null {
  return data.calls.reduce<string | null>((min, c) => (!min || c.date < min ? c.date : min), null);
}

/**
 * "This week: 3 calls. Tok has been 12 days. Mum's birthday is on Friday."
 * Worked out for the given Sunday from what's logged so far.
 */
export function weeklySummary(data: AppData, sunday: Date): string {
  const day = todayKey(sunday);
  const weekStart = addDays(day, -6);
  const n = data.calls.filter((c) => c.date >= weekStart && c.date <= day).length;
  const parts = [n === 0 ? 'No calls logged this week yet.' : `This week: ${n} call${n === 1 ? '' : 's'}.`];

  // who's waited longest past their time
  let worst: { name: string; days: number; late: number } | null = null;
  for (const p of data.people) {
    const last = lastCallKey(data.calls, p.id);
    if (!last) continue;
    const days = daysBetween(last, day);
    const late = days - p.everyDays;
    if (late >= 0 && (!worst || late > worst.late)) worst = { name: p.name, days, late };
  }
  if (worst) parts.push(`${worst.name} has been ${worst.days} days.`);
  else if (n > 0) parts.push("Everyone's up to date 💚");

  // a date in the week ahead
  const soon = data.dates
    .map((d) => ({ d, on: nextOccurrence(d, sunday) }))
    .filter((x): x is { d: (typeof data.dates)[number]; on: string } => !!x.on && x.on <= addDays(day, 7))
    .sort((a, b) => a.on.localeCompare(b.on))[0];
  if (soon) {
    const weekday = keyToDate(soon.on).toLocaleDateString('en-GB', { weekday: 'long' });
    parts.push(soon.on === day ? `${soon.d.title} is today!` : `${soon.d.title} is on ${weekday}.`);
  }
  return parts.join(' ');
}
