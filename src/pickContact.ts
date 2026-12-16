/** Choose someone from the iPhone's Contacts. Uses the system picker, so no Contacts permission is asked for. */
import { Alert, Platform } from 'react-native';

export type Picked = { name: string; phone: string };

/** What to call them: nickname, else first name, else the full name. */
export function displayName(c: { nickname?: string; firstName?: string; name?: string }): string {
  return (c.nickname || c.firstName || c.name || '').trim();
}

/** Mobile numbers first, then the rest, without repeats. */
export function phoneChoices(numbers: { number?: string; label?: string }[]): { number: string; label: string }[] {
  const seen = new Set<string>();
  const out: { number: string; label: string }[] = [];
  const rank = (l: string) => (/mobile|iphone|cell|bimbit/i.test(l) ? 0 : /main|home/i.test(l) ? 1 : 2);
  for (const n of [...numbers].sort((a, b) => rank(a.label ?? '') - rank(b.label ?? ''))) {
    const num = n.number?.trim();
    const key = num?.replace(/[^\d+]/g, '');
    if (!num || !key || seen.has(key)) continue;
    seen.add(key);
    out.push({ number: num, label: (n.label ?? '').replace(/^_\$!<|>!\$_$/g, '') || 'phone' });
  }
  return out;
}

/** Opens the picker. Resolves to their name and chosen number, or null if cancelled or unavailable. */
export async function pickContact(): Promise<Picked | null> {
  if (Platform.OS === 'web') return null;
  let c: { nickname?: string; firstName?: string; name?: string; phoneNumbers?: { number?: string; label?: string }[] } | null;
  try {
    const Contacts = await import('expo-contacts/legacy');
    c = await Contacts.presentContactPickerAsync();
  } catch {
    Alert.alert("Can't open Contacts here", 'Type their name and number instead.');
    return null;
  }
  if (!c) return null;
  const name = displayName(c);
  const phones = phoneChoices(c.phoneNumbers ?? []);
  if (phones.length <= 1) return { name, phone: phones[0]?.number ?? '' };
  // several numbers: ask which one
  return new Promise((resolve) => {
    Alert.alert(`Which number for ${name}?`, undefined, [
      ...phones.slice(0, 5).map((p) => ({ text: `${p.label}: ${p.number}`, onPress: () => resolve({ name, phone: p.number }) })),
      { text: 'Cancel', style: 'cancel' as const, onPress: () => resolve(null) },
    ]);
  });
}
