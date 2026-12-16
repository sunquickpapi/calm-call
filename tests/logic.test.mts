// Logic tests: AI function (with a fake Cloudflare), AI output checks, talking points, learned times, reminders.
// Run with: npm test
import assert from 'node:assert/strict';
const P = new URL('../', import.meta.url).pathname;
// ---- edge function with mocked Deno + fetch ----
let handler: any; const env: Record<string,string> = {};
(globalThis as any).Deno = { env: { get: (k: string) => env[k] }, serve: (h: any) => { handler = h; } };
let lastFetch: any = null; let cfReply: any = null; let cfStatus = 200;
(globalThis as any).fetch = async (url: string, init: any) => { lastFetch = { url, body: JSON.parse(init.body), auth: init.headers.Authorization };
  return new Response(typeof cfReply === 'string' ? cfReply : JSON.stringify(cfReply), { status: cfStatus }); };
await import(P + 'supabase/functions/tidy-note/index.ts');
const call = async (b: any) => (await handler(new Request('http://x', { method: 'POST', body: JSON.stringify(b) }))).json();
assert.deepEqual(await call({ note: 'hello there' }), { error: 'not_configured' });
env.CF_ACCOUNT_ID = 'acc'; env.CF_API_TOKEN = 'tok';
cfReply = { result: { response: 'Sure! {"note":"Mak ke Penang Jumaat depan.","followUps":[{"text":"Ask Mak how Penang went","date":"2026-11-07"}],"dates":[]} thanks' }, success: true };
const r = await call({ note: 'mak g penang jumaat depan', personName: 'Mak', today: '2026-10-28' });
assert.equal(r.note, 'Mak ke Penang Jumaat depan.');
assert.ok(lastFetch.url.endsWith('/accounts/acc/ai/run/@cf/meta/llama-3.3-70b-instruct-fp8-fast'));
assert.equal(lastFetch.auth, 'Bearer tok');
assert.ok(lastFetch.body.messages[0].content.includes('2026-10-28 (Wednesday)'));
assert.ok(lastFetch.body.messages[0].content.includes('with Mak'));
cfStatus = 429; cfReply = 'too many'; assert.deepEqual(await call({ note: 'something here' }), { error: 'limit' });
cfStatus = 400; cfReply = '{"errors":[{"message":"you have used up your daily free allocation of 10,000 neurons"}]}'; assert.deepEqual(await call({ note: 'something here' }), { error: 'limit' });
cfStatus = 500; cfReply = 'boom'; assert.deepEqual(await call({ note: 'something here' }), { error: 'ai_failed' });
cfStatus = 200; cfReply = { result: { response: 'no json here' } }; assert.deepEqual(await call({ note: 'something here' }), { error: 'ai_failed' });
cfReply = { result: { response: { note: 'obj', followUps: [], dates: [] } } }; assert.equal((await call({ note: 'something here' })).note, 'obj');
assert.equal((await handler(new Request('http://x', { method: 'POST', body: '{"note":"a"}' }))).status, 400);
console.log('edge function: ok');

// ---- sanitize ----
const { sanitizeSuggestion } = await import(P + 'src/aiParse.ts');
const s = sanitizeSuggestion({ note: '  Mak   ok ', followUps: [{ text: 'Ask', date: '2026-02-30' }, { text: 'B', date: '2026-11-01' }, { text: '' }, { text: 'C', date: '2026-11-02' }, { text: 'D', date: '2026-11-03' }],
  dates: [{ title: 'Past', date: '2026-10-01' }, { title: 'Bday', date: '2027-03-04', yearly: true }, { title: 'Far', date: '2030-01-01' }, { title: 'x', date: 'soon' }] }, '2026-10-28');
assert.equal(s.note, 'Mak ok');
assert.deepEqual(s.followUps.map((f: any) => [f.text, f.date]), [['Ask', '2026-10-31'], ['B', '2026-11-01'], ['C', '2026-11-02']]);
assert.deepEqual(s.dates, [{ title: 'Bday', date: '2027-03-04', yearly: true }]);
assert.equal(sanitizeSuggestion({ note: '' }, '2026-10-28'), null);
assert.equal(sanitizeSuggestion('nope', '2026-10-28'), null);
console.log('sanitize: ok');

// ---- smart ----
const smart = await import(P + 'src/smart.ts');
const { DEFAULT_DATA } = await import(P + 'src/storage.ts');
const now = new Date(2026, 9, 28, 18, 0);
const data = { ...DEFAULT_DATA,
  calls: [
    { id: '1', date: '2026-10-01', personId: 'mum', time: 21 * 60 + 10 },
    { id: '2', date: '2026-10-06', personId: 'mum', time: 21 * 60 + 40 },
    { id: '3', date: '2026-10-11', personId: 'mum', time: 9 * 60 },
    { id: '4', date: '2026-10-16', personId: 'mum', time: 22 * 60 + 5, note: 'Mak has a cough' },
    { id: '5', date: '2026-10-20', personId: 'dad' },
  ],
  topics: [
    { id: 'a', personId: 'mum', text: 'Ask how the clinic visit went', done: false, createdAt: '2026-10-16', dueDate: '2026-10-27' },
    { id: 'b', personId: null, text: 'Got the internship', done: false, createdAt: '2026-10-20' },
    { id: 'c', personId: 'mum', text: 'Done thing', done: true, createdAt: '2026-10-20' },
    { id: 'e', personId: 'mum', text: 'Later follow-up', done: false, createdAt: '2026-10-20', dueDate: '2026-11-20' },
  ],
  dates: [
    { id: 'd1', title: "Tok's birthday", personId: null, date: '1950-11-03', yearly: true, remindDaysBefore: 3 },
    { id: 'd2', title: "Dad's thing", personId: 'dad', date: '2026-11-01', yearly: false, remindDaysBefore: 1 },
  ],
};
const pts = smart.talkingPoints(data, 'mum', now);
assert.deepEqual(pts.map((p: any) => p.text), ['Ask how the clinic visit went', 'Tell them: Got the internship', "Tok's birthday is in 6 days", 'Last time: Mak has a cough']);
const lt = smart.learnedTime(data.calls, 'mum', now);
assert.equal(lt.hits, 3); assert.equal(lt.total, 4); assert.equal(lt.start, 20 * 60 + 30); console.log('learned:', lt.label);
assert.equal(smart.learnedTime(data.calls, 'dad', now), null);
assert.equal(smart.usualGap(data.calls, 'mum'), 5);
assert.equal(smart.reminderReason(data, 'mum', 12), 'Ask how the clinic visit went');
assert.equal(smart.reminderReason(data, 'dad', 12), "You haven't told them yet: Got the internship");
assert.equal(smart.reminderReason({ ...data, topics: [] }, 'mum', 9), 'Longer than usual. You normally call every 5 days.');
assert.equal(smart.reminderReason({ ...data, topics: [] }, 'mum', 6), null);
// wraps past midnight
const late = [23 * 60 + 30, 0, 30].map((t, i) => ({ id: String(i), date: '2026-10-2' + i, personId: 'x', time: t }));
assert.equal(smart.learnedTime(late, 'x', now).hits, 3);
console.log('smart: ok');

// ---- plan uses the reason ----
const { planReminders } = await import(P + 'src/plan.ts');
const plan = planReminders(data, now);
const mumNudge = plan.find((r: any) => r.kind.includes('nudge:mum'));
assert.ok(mumNudge.body.includes('Ask how the clinic visit went'), mumNudge.body);
console.log('plan:', mumNudge.title, '|', mumNudge.body);
// removing someone leaves no reminders for them
const removed = { ...data, people: data.people.filter((p: any) => p.id !== 'mum') };
const left = planReminders(removed, now);
assert.ok(!left.some((r: any) => r.kind.includes('nudge:mum')), 'removed person still has reminders');
assert.ok(left.some((r: any) => r.kind.includes('nudge:dad')));
// every planned reminder is in the future, at most 60
assert.ok(plan.every((r: any) => r.at.getTime() > now.getTime()) && plan.length <= 60);
console.log('removed person: ok');
// ---- Tell vs Ask ----
const st = await import(P + 'src/storage.ts');
assert.equal(st.isAsk({ text: 'ask her about appointment with her doctor' }), true);
assert.equal(st.isAsk({ text: 'Tanya Abah pasal kereta' }), true);
assert.equal(st.isAsk({ text: 'Got the internship' }), false);
assert.equal(st.isAsk({ text: 'Asking price went up', kind: 'tell' }), false); // an explicit choice wins
assert.equal(st.isAsk({ text: 'Trip', dueDate: '2026-11-21' }), true);
const askData = { ...DEFAULT_DATA, topics: [
  { id: 'q', personId: 'mum', text: 'ask her about appointment with her doctor', done: false, createdAt: '2026-11-01' },
  { id: 'n', personId: 'mum', text: 'Got the internship', done: false, createdAt: '2026-11-01' },
] };
assert.deepEqual(smart.talkingPoints(askData, 'mum', now).map((p: any) => p.text),
  ['Ask her about appointment with her doctor', 'Tell them: Got the internship']);
console.log('tell vs ask: ok');

// ---- dates the app works out itself ----
assert.equal(st.ruleDate('mothers-day', 2027), '2027-05-09');
assert.equal(st.ruleDate('fathers-day', 2027), '2027-06-20');
assert.equal(st.ruleDate('mothers-day', 2026), '2026-05-10');
assert.equal(st.ruleDate('fathers-day', 2026), '2026-06-21');
assert.equal(st.ruleDate('hari-raya', 2027), '2027-03-10');
assert.equal(st.ruleDate('hari-raya', 2035), null);
const raya = { id: 'r', title: 'Hari Raya', personId: null, date: '2026-01-01', yearly: true, remindDaysBefore: 3, rule: 'hari-raya' };
assert.equal(st.nextOccurrence(raya, new Date(2026, 10, 20)), '2027-03-10');
assert.equal(st.nextOccurrence(raya, new Date(2027, 2, 10)), '2027-03-10'); // on the day itself
assert.equal(st.nextOccurrence(raya, new Date(2027, 2, 11)), '2028-02-27');
assert.equal(st.isEstimate(raya, '2027-03-10'), false);
assert.equal(st.isEstimate(raya, '2028-02-27'), true);
const mday = { ...raya, id: 'm', rule: 'mothers-day' };
assert.equal(st.nextOccurrence(mday, new Date(2026, 10, 20)), '2027-05-09');
// reminders get planned for rule dates
const ruleplan = planReminders({ ...DEFAULT_DATA, dates: [mday] }, new Date(2027, 4, 1));
assert.ok(ruleplan.some((r: any) => r.kind === 'day:m' && r.at.getDate() === 9 && r.at.getMonth() === 4));
console.log('auto dates: ok');

// ---- backup ----
const text = st.makeBackup(data, new Date('2026-11-20T08:00:00Z'));
const back = st.parseBackup(text);
assert.deepEqual(back.data.people, data.people);
assert.equal(back.data.calls.length, data.calls.length);
assert.equal(back.exportedAt, '2026-11-20T08:00:00.000Z');
assert.equal(st.parseBackup('not json'), null);
assert.equal(st.parseBackup(JSON.stringify({ app: 'other', data })), null);
assert.equal(st.parseBackup(JSON.stringify({ app: 'calm-call', data: { people: [], calls: [] } })), null);
const partial = st.parseBackup(JSON.stringify({ app: 'calm-call', data: { people: [{ id: 'a', name: 'Mak' }], calls: [] } }));
assert.deepEqual(partial.data.topics, []); assert.equal(partial.data.settings.hour, 20);
console.log('backup: ok');
// ---- per-person stats (History) ----
const stats = await import(P + 'src/stats.ts');
const sc = ['2026-10-01', '2026-10-04', '2026-10-07', '2026-10-17', '2026-10-20'].map((d, i) => ({ id: 'c' + i, date: d, personId: 'mum' }));
const ps = stats.personStats([...sc, { id: 'x', date: '2026-10-05', personId: 'dad' }, { id: 'dup', date: '2026-10-20', personId: 'mum' }], 'mum', new Date(2026, 9, 25));
assert.equal(ps.total, 5);            // same-day duplicates count once
assert.equal(ps.usualGap, 3);         // gaps 3,3,10,3 -> median 3
assert.equal(ps.longestGap, 10);
assert.equal(ps.sinceLast, 5);
const ps2 = stats.personStats(sc, 'mum', new Date(2026, 10, 20)); // 31 days since the last call
assert.equal(ps2.longestGap, 31);     // the current stretch counts when it's the longest
assert.deepEqual(stats.personStats(sc, 'dad', new Date(2026, 9, 25)), { total: 0, thisYear: 0, usualGap: null, longestGap: null, sinceLast: null });
console.log('person stats: ok');

// ---- ages on birthdays ----
const bday = { id: 'b', title: "Mak's birthday", personId: 'mum', date: '1966-12-01', yearly: true, remindDaysBefore: 3, yearKnown: true };
assert.equal(st.yearsLabel(bday, '2026-12-01'), 'turns 60');
assert.equal(st.yearsLabel({ ...bday, title: "Parents' anniversary", date: '1996-06-01' }, '2027-06-01'), '31 years');
assert.equal(st.yearsLabel({ ...bday, yearKnown: undefined }, '2026-12-01'), null); // year not confirmed: no age
assert.equal(st.yearsLabel({ ...bday, date: '2026-12-01' }, '2026-12-01'), null);
const agePlan = planReminders({ ...DEFAULT_DATA, dates: [bday] }, new Date(2026, 10, 20));
assert.ok(agePlan.some((r: any) => r.title === "🎉 Today: Mak's birthday (turns 60)"), agePlan.map((r: any) => r.title).join(' | '));
console.log('ages: ok');

// ---- "Remind me in 1 hour" ----
{
  const t0 = new Date(2026, 11, 14, 21, 0);
  const people = [{ id: 'mum', name: 'Mum', phone: '1', everyDays: 5, emoji: '👩' }];
  const calls = [{ id: 'c', date: '2026-12-01', personId: 'mum' }];
  const at = t0.getTime() + 3600000;
  const snoozed = { ...DEFAULT_DATA, people, calls, settings: { ...DEFAULT_DATA.settings, avoidMaghrib: false, snoozes: [{ personId: 'mum', at }] } };
  const sp = planReminders(snoozed, t0);
  const z = sp.find((r: any) => r.at.getTime() === at);
  assert.ok(z && z.kind === 'nudge:mum', 'snooze reminder missing');
  assert.ok(z.title.includes('13 days'), z.title);
  // called since → the snooze goes quiet
  const calledToday = { ...snoozed, calls: [...calls, { id: 'd', date: '2026-12-14', personId: 'mum' }] };
  assert.ok(!planReminders(calledToday, t0).some((r: any) => r.at.getTime() === at));
  // an old snooze is ignored
  assert.ok(!planReminders(snoozed, new Date(at + 1)).some((r: any) => r.at.getTime() === at));
  console.log('snooze: ok');
}

// ---- Shortcuts app links ----
{
  const L = await import(P + 'src/links.ts');
  assert.deepEqual(L.parseAppLink('calmcall://call?who=Mum'), { action: 'call', who: 'Mum', id: null });
  assert.deepEqual(L.parseAppLink('calmcall:///log?who=Mak%20Su'), { action: 'log', who: 'Mak Su', id: null });
  assert.deepEqual(L.parseAppLink('calmcall://log?who=Mak+Su'), { action: 'log', who: 'Mak Su', id: null });
  assert.deepEqual(L.parseAppLink('exp://192.168.1.2:8081/--/call?who=Dad'), { action: 'call', who: 'Dad', id: null });
  assert.deepEqual(L.parseAppLink('calmcall://incoming'), { action: 'incoming', who: null, id: null });
  assert.equal(L.parseAppLink('calmcall://call?id=abc')?.id, 'abc');
  assert.equal(L.parseAppLink('calmcall://settings'), null);
  assert.equal(L.parseAppLink('hello'), null);
  const ppl = [{ id: '1', name: 'Mum ' }, { id: '2', name: 'Dad' }];
  assert.equal(L.findLinkPerson(ppl, { action: 'call', who: 'mum', id: null })?.id, '1');
  assert.equal(L.findLinkPerson(ppl, { action: 'call', who: null, id: '2' })?.id, '2');
  assert.equal(L.findLinkPerson(ppl, { action: 'call', who: 'Abah', id: null }), null);
  assert.equal(L.appLink('call', ' Mak Su '), 'calmcall://call?who=Mak%20Su');
  console.log('links: ok');
}

// ---- gentler, spaced-out overdue nudges ----
{
  const t0 = new Date(2026, 11, 16, 12, 0);
  const people = [{ id: 'mum', name: 'Mum', phone: '1', everyDays: 5, emoji: '👩' }];
  const d0 = { ...DEFAULT_DATA, people, calls: [{ id: 'c', date: '2026-12-16', personId: 'mum' }], settings: { ...DEFAULT_DATA.settings, avoidMaghrib: false, weeklyCheckIn: false } };
  const nudges = planReminders(d0, t0).filter((r: any) => r.kind === 'nudge:mum');
  const lateDays = nudges.map((r: any) => Math.round((r.at.getTime() - new Date(2026, 11, 21, 20, 30).getTime()) / 86400000));
  assert.deepEqual(lateDays.slice(0, 9), [0, 1, 2, 3, 4, 5, 6, 8, 10], lateDays.join(','));
  assert.ok(!nudges.some((r: any) => /🚨|seriously/.test(r.title + r.body)), 'harsh wording is gone');
  console.log('nudges: ok');
}

// ---- Sunday check-in ----
{
  const P2 = await import(P + 'src/plan.ts');
  assert.equal(st.todayKey(P2.nextSunday(new Date(2026, 11, 16))), '2026-12-20'); // Wed → Sun
  assert.equal(st.todayKey(P2.nextSunday(new Date(2026, 11, 20, 9))), '2026-12-20'); // Sunday → today
  const people = [
    { id: 'mum', name: 'Mum', phone: '1', everyDays: 5, emoji: '👩' },
    { id: 'tok', name: 'Tok', phone: '2', everyDays: 7, emoji: '👵' },
  ];
  const calls = [
    { id: 'a', date: '2026-12-15', personId: 'mum' },
    { id: 'b', date: '2026-12-16', personId: 'mum' },
    { id: 'c', date: '2026-12-08', personId: 'tok' },
  ];
  const dates = [{ id: 'd', title: "Mum's birthday", personId: 'mum', date: '1966-12-25', yearly: true, remindDaysBefore: 3 }];
  const wk = { ...DEFAULT_DATA, people, calls, dates, settings: { ...DEFAULT_DATA.settings, avoidMaghrib: false } };
  assert.equal(P2.weeklySummary(wk, new Date(2026, 11, 20)), "This week: 2 calls. Tok has been 12 days. Mum's birthday is on Friday.");
  const w = planReminders(wk, new Date(2026, 11, 16, 12)).find((r: any) => r.kind === 'weekly' || r.kind.includes('weekly'));
  assert.ok(w, 'weekly check-in missing');
  assert.equal(w.at.getDay(), 0);
  // Sunday evening after it went out → next Sunday's
  const late = planReminders(wk, new Date(2026, 11, 20, 21)).filter((r: any) => r.kind.includes('weekly'));
  assert.equal(late[0].at.getDate(), 27);
  // turned off
  assert.ok(!planReminders({ ...wk, settings: { ...wk.settings, weeklyCheckIn: false } }, new Date(2026, 11, 16, 12)).some((r: any) => r.kind.includes('weekly')));
  console.log('weekly: ok');
}

// ---- backup nudge ----
{
  const people = [{ id: 'mum', name: 'Mum', phone: '1', everyDays: 5, emoji: '👩' }];
  const base = { ...DEFAULT_DATA, people, calls: [{ id: 'a', date: '2026-11-01', personId: 'mum' }], settings: { ...DEFAULT_DATA.settings, avoidMaghrib: false, weeklyCheckIn: false } };
  const never = planReminders(base, new Date(2026, 11, 16, 12)).find((r: any) => r.kind.includes('backup'));
  assert.ok(never, 'backup nudge missing');
  assert.equal(st.todayKey(never.at), '2026-12-31'); // Nov 1 + 30 → Dec 1 (past) → Dec 31
  const saved = planReminders({ ...base, settings: { ...base.settings, lastBackup: '2026-12-10' } }, new Date(2026, 11, 16, 12)).find((r: any) => r.kind.includes('backup'));
  assert.equal(st.todayKey(saved.at), '2027-01-09');
  assert.ok(!planReminders({ ...DEFAULT_DATA }, new Date(2026, 11, 16)).some((r: any) => r.kind.includes('backup')), 'no nudge before any data');
  console.log('backup nudge: ok');
}

// ---- wishes ----
{
  const W = await import(P + 'src/wishes.ts');
  assert.match(W.wishText("Mum's birthday", 'Mum'), /^Happy birthday, Mum!/);
  assert.match(W.wishText('Hari Raya', 'Abah'), /^Selamat Hari Raya Aidilfitri, Abah!/);
  assert.match(W.wishText("Parents' anniversary", 'Mum'), /anniversary/);
  assert.match(W.wishText('Graduation', 'Tok'), /Thinking of you/);
  const C = await import(P + 'src/contact.ts');
  assert.equal(C.messageUrl({ phone: '012-345 6789', via: 'whatsapp' }, 'Hi Mum!'), 'https://wa.me/60123456789?text=Hi%20Mum!');
  assert.equal(C.messageUrl({ phone: '012-345 6789' }, 'Hi'), 'sms:0123456789&body=Hi');
  console.log('wishes: ok');
}

// ---- "call who's due" ----
{
  const L = await import(P + 'src/links.ts');
  assert.equal(L.parseAppLink('calmcall://next')?.action, 'next');
  const ppl = [
    { id: 'a', name: 'A', phone: '1', everyDays: 7 },
    { id: 'b', name: 'B', phone: '2', everyDays: 3 },
    { id: 'c', name: 'C', everyDays: 1 },
  ];
  const calls = [{ personId: 'a', date: '2026-12-10' }, { personId: 'b', date: '2026-12-10' }];
  assert.equal(L.mostDue(ppl, calls, new Date(2026, 11, 16))?.id, 'b'); // 3 late vs -1; C has no number
  assert.equal(L.mostDue([...ppl, { id: 'n', name: 'N', phone: '3', everyDays: 30 }], calls, new Date(2026, 11, 16))?.id, 'n'); // never called comes first
  console.log('most due: ok');
}
console.log('ALL OK');
