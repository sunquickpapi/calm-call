<p align="center">
  <img src="docs/hero.png" alt="Calm Call: reminds you to call your family, and helps you know what to say" />
</p>

<p align="center">
  <b>React Native · Expo SDK 58 · TypeScript · Supabase · Cloudflare Workers AI</b>
</p>

---

## A quick tour

<table>
  <tr>
    <td align="center" width="33%">
      <img src="docs/screen-home.png" width="240" alt="Home screen" /><br/>
      <b>Who to call next</b><br/>
      <sub>The most overdue person sits on top, with a hint when they're usually free.</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screen-person.png" width="240" alt="Person page" /><br/>
      <b>Before you call</b><br/>
      <sub>Talking points from your saved news, follow-ups and dates. One tap to call or WhatsApp.</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screen-history.png" width="240" alt="History screen" /><br/>
      <b>Keep the streak alive 🔥</b><br/>
      <sub>Weekly streak, calls this month and a calendar of every call.</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%">
      <img src="docs/screen-dates.png" width="240" alt="Dates screen" /><br/>
      <b>Never miss the big days</b><br/>
      <sub>Birthdays, anniversaries, Hari Raya, Mother's and Father's Day, with a countdown.</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screen-add.png" width="240" alt="Add person" /><br/>
      <b>Make it yours</b><br/>
      <sub>Phone or WhatsApp, emoji or initials, and how often you want to be reminded.</sub>
    </td>
  </tr>
</table>

## Why I built it

I kept forgetting to call my parents. It started as a Python Telegram bot, became an iOS Shortcut,
and grew into this app: a calm, friendly nudge to stay in touch with the people who matter,
built around how families in Malaysia actually talk (Malay–English notes, Maghrib timing, Hari Raya).

## Features

**Staying in touch**
- **Your people:** parents, grandparents, siblings, each with their own "remind me after N days". Pick them straight from Contacts. The most overdue person is always at the top, in a ring that fills as the days pass.
- **One-tap calling:** phone or WhatsApp. When you come back, *"How was the call?"* lets you tick off topics, save a note and set a follow-up. If they didn't pick up, *"Didn't get through"* takes the call back, so your countdown and streak stay honest.
- **Things to tell them, things to ask them:** save news as it happens, and questions to ask, so you never run out of things to say.
- **Follow-ups:** "Ask how the clinic visit went" comes back on the day you choose.
- **Important dates:** birthdays and anniversaries, plus Hari Raya, Mother's Day and Father's Day worked out automatically every year, with ages ("Mak turns 60"), a heads-up before and a reminder on the day, with **Send wishes**: WhatsApp (or Messages) opens with a wish already typed.
- **History:** calls this month, weeks in a row 🔥, a monthly calendar, notes from past calls, and per-person stats (how often you usually call, longest gap). Tap any call to fix who it was with.

**Smart timing**
- **Best time to call:** set when each person is usually free, or let the app learn it from your call history ("You usually reach Mak around 8:30–10:30 PM").
- **Avoid Maghrib:** reminders that land during Maghrib move to just after it (prayer times calculated on-device, matched to JAKIM).
- **Reminders that say why:** *"Ask: how the clinic visit went"* or *"Longer than usual. You normally call every 5 days."*
- **Gentle when you're late:** a nudge every evening for the first week, then every other evening, in a calm tone.
- **Buttons on reminders:** *Call now*, *Remind me in 1 hour* or *Already called*, straight from the notification.
- **Sunday check-in:** *"This week: 3 calls. Tok has been 12 days. Mum's birthday is on Friday."*

**AI note helper** (free)
- **Before you call:** talking points from your follow-ups, saved news, upcoming dates and last call (plain code, works offline).
- **Tidy up with AI:** say your note with the keyboard mic, and the AI turns it into a clean note plus follow-ups and dates you can accept or untick. Understands Malay–English mix and relative dates like *"Jumaat depan"*.

<p align="center">
  <img src="docs/ai.png" alt="AI note helper: say it messy, get it tidy" />
</p>

**On the iPhone**
- **Home Screen and Lock Screen widget:** *Call who's due* and *They called me* in one tap.
- **Quick actions:** long-press the app icon to call whoever is most due.
- **Shortcuts app links:** `calmcall://call?who=Mum`, `calmcall://log?who=Dad`, `calmcall://incoming`, `calmcall://next`, for your own shortcuts, automations or the Action Button.

**Also:** backup and restore to Files or iCloud Drive (with a monthly reminder), a view of every reminder queued on the phone, emoji or initials avatars, light and dark mode with a switch on Home, opening animation that respects Reduce Motion.

## How it works

```
iPhone (Expo app)
 ├─ AsyncStorage ............ your people, calls, notes, dates (stays on the phone)
 ├─ expo-notifications ...... every reminder planned ahead (iOS allows 64 pending)
 ├─ adhan ................... Maghrib times on-device
 ├─ WidgetKit (targets/) .... button-only widget, built by @bacons/apple-targets
 ├─ modules/calm-call-native  Home Screen quick actions (Swift)
 └─ Supabase
     ├─ Anonymous auth ...... no sign-up needed, each phone gets a silent account
     └─ Edge Function ....... tidy-note → Cloudflare Workers AI (Llama 3.3 70B)
```

- **Reminders are pure functions.** `src/plan.ts` works out every reminder that should exist from the data alone, so it's fully testable; `src/reminders.ts` only hands that plan to iOS.
- **The AI key never touches the phone.** The app calls a Supabase Edge Function, which calls Cloudflare with a server-side token. Only the note and the person's name are sent, nothing is stored, and the app re-checks every field the AI returns before using it.

## Run it

1. Install [Node.js](https://nodejs.org) (LTS) and **Expo Go** from the App Store.
2. Clone and start:
   ```bash
   git clone https://github.com/sunquickpapi/calm-call.git
   cd calm-call
   npm install
   npx expo start
   ```
3. Scan the QR code with your iPhone camera.

### Run it as a real app on your iPhone (Xcode, free Apple ID)
Its own icon, its own notifications, and no Expo Go needed. Needs a Mac with Xcode and CocoaPods (`brew install cocoapods`).
```bash
npx expo prebuild -p ios     # generates the Xcode project in ios/
open ios/CalmCall.xcworkspace
```
Set `ios.appleTeamId` in `app.json` to your own Team ID (or pick your Apple ID under **Signing & Capabilities → Team** for both the app and the widget), set **Product → Scheme → Edit Scheme → Run → Build Configuration** to **Release**, choose your iPhone and press **Run**. Or, after signing once, just run `npm run iphone`. With a free Apple ID the app has to be re-run from Xcode every 7 days (your data stays).

### Your own backend (optional)
The app works fully offline without it; only the AI helper needs this.

1. **Supabase:** create a project, turn on **Anonymous sign-ins**, and put your Project URL and **publishable** key in `src/config.ts` (never the secret key).
2. **AI helper:** deploy `supabase/functions/tidy-note`, then in Cloudflare open **AI → Workers AI → Use REST API**, create a token, and add `CF_ACCOUNT_ID` and `CF_API_TOKEN` as Edge Function secrets in Supabase. Cloudflare's free plan includes a daily allowance and simply pauses when it runs out, so it costs nothing.

### Publish an update to Expo Go
```bash
npm run publish   # EAS Update, channel "main"
```

## Project structure

| Path | What's there |
| --- | --- |
| `App.tsx` | App shell, tabs, opening animation |
| `src/screens/` | Home, History, Dates, Profile |
| `src/sheets/` | Person page, after-call, edit person, dates, things to tell |
| `src/tiles.tsx` | The big-number tiles shared by Home, History and Dates |
| `src/storage.ts` | Data model, saving, date maths |
| `src/plan.ts` · `src/reminders.ts` | Reminder planning (pure) and scheduling |
| `src/smart.ts` | Talking points, learned best time, reminder reasons |
| `src/ai.ts` · `src/aiParse.ts` | AI helper client and output checks |
| `src/prayer.ts` | Maghrib times per city |
| `src/IosBridge.tsx` · `src/links.ts` | Reminder buttons, quick actions, `calmcall://` links |
| `targets/widget/` | The widget (SwiftUI) |
| `src/Intro.tsx` · `src/logo.tsx` | Opening animation and logo |
| `supabase/functions/` | The AI helper's Edge Function |

## Roadmap
- A widget that shows who's due (needs a paid Apple Developer account for App Groups)
- A Family Circle for siblings to share one call log
- A "Rindu" button so parents can nudge their children
- On-device AI with Apple's Foundation Models

## Credits
Phone glyph from [Ionicons](https://ionic.io/ionicons) (MIT). Prayer times by [adhan-js](https://github.com/batoulapps/adhan-js).

Made by **Muhammad Naufal** · [fvlnzm.my](https://fvlnzm.my)
