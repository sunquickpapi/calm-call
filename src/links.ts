/**
 * Calm Call links, for the Shortcuts app ("Open URLs"), quick actions and Siri:
 *   calmcall://call?who=Mum       call Mum (phone or WhatsApp, as set for her)
 *   calmcall://log?who=Dad        log today's call with Dad
 *   calmcall://incoming           "They called me": asks who, then logs it
 * `who` is matched to a person's name (any capitals); `id` works too.
 * Also reads Expo Go's form: exp://192.168.1.2:8081/--/call?who=Mum
 */
export type AppLink = { action: 'call' | 'log' | 'incoming'; who: string | null; id: string | null };

const ACTIONS = ['call', 'log', 'incoming'] as const;

export function parseAppLink(url: string | null | undefined): AppLink | null {
  if (!url) return null;
  const m = /^[a-z][a-z0-9+.-]*:\/\/([^?#]*)(?:\?([^#]*))?/i.exec(url.trim());
  if (!m) return null;
  // calmcall://call puts "call" where a web address has its host; Expo Go puts it after /--/
  const parts = m[1].split('/').map((s) => s.trim().toLowerCase()).filter(Boolean);
  const action = [...parts].reverse().find((s): s is AppLink['action'] => (ACTIONS as readonly string[]).includes(s));
  if (!action) return null;
  const params: Record<string, string> = {};
  for (const pair of (m[2] ?? '').split('&')) {
    if (!pair) continue;
    const i = pair.indexOf('=');
    const k = i < 0 ? pair : pair.slice(0, i);
    const v = i < 0 ? '' : pair.slice(i + 1);
    try {
      params[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' '));
    } catch {
      params[k] = v;
    }
  }
  const who = params.who?.trim() || params.name?.trim() || null;
  const id = params.id?.trim() || null;
  return { action, who, id };
}

/** Finds the person a link means: by id, else by name (ignoring capitals and spaces at the ends). */
export function findLinkPerson<P extends { id: string; name: string }>(people: P[], link: AppLink): P | null {
  if (link.id) {
    const byId = people.find((p) => p.id === link.id);
    if (byId) return byId;
  }
  if (link.who) {
    const want = link.who.toLowerCase();
    return people.find((p) => p.name.trim().toLowerCase() === want) ?? null;
  }
  return null;
}

/** The link for one person, e.g. calmcall://call?who=Mum */
export function appLink(action: 'call' | 'log', name: string): string {
  return `calmcall://${action}?who=${encodeURIComponent(name.trim())}`;
}
