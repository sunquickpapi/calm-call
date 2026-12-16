/** Ready-made wishes for the day itself, sent through WhatsApp (or a text message). Pure, so it's testable. */

/** A short wish that fits the occasion, e.g. "Happy birthday, Mum! 🎂 …". */
export function wishText(title: string, name: string): string {
  if (/hari raya|aidilfitri|eid/i.test(title)) return `Selamat Hari Raya Aidilfitri, ${name}! Maaf zahir dan batin 🤲`;
  if (/mother'?s day|hari ibu/i.test(title)) return `Happy Mother's Day, ${name}! 💐 Thank you for everything you do.`;
  if (/father'?s day|hari bapa/i.test(title)) return `Happy Father's Day, ${name}! Thank you for everything you do.`;
  if (/anniversary|ulang tahun perkahwinan/i.test(title)) return `Happy anniversary, ${name}! 💐 Wishing you many more happy years together.`;
  if (/birthday|hari jadi|harijadi|lahir/i.test(title)) return `Happy birthday, ${name}! 🎂 Hope you have a lovely day. Love you!`;
  return `Thinking of you today, ${name}! 💛`;
}
