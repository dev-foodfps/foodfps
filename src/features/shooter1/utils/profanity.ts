// Centralized profanity filter helpers used across chats.

const SWEAR_WORDS = new Set([
  "arse", "arsehead", "arsehole", "ass", "asshole",
  "bastard", "bitch", "bloody", "bollocks", "brotherfucker", "bugger", "bullshit",
  "childfucker", "cock", "cocksucker", "crap", "cunt",
  "dammit", "damn", "damned", "dick", "dickhead", "dumbass", "dyke",
  "fag", "faggot", "fatherfucker", "fuck", "fucked", "fucker", "fucking",
  "goddammit", "goddamn", "goddamned", "goddamnit", "godsdamn",
  "hell", "horseshit",
  "jackarse", "jackass",
  "kike",
  "motherfucker",
  "nigga", "nigra",
  "pigfucker", "piss", "prick", "pussy",
  "shit", "shite", "sisterfuck", "sisterfucker", "slut", "spastic",
  "tranny", "twat",
  "wanker",
]);

const normalizeWord = (raw: string) => raw.toLowerCase().replace(/[^a-z]/g, "");

export function containsProfanity(message: string): boolean {
  for (const token of message.split(/\s+/)) {
    const w = normalizeWord(token);
    if (w && SWEAR_WORDS.has(w)) return true;
  }
  return false;
}

export function filterProfanity(message: string): string {
  // Preserve spaces and punctuation while censoring words (e.g. "fuck!" -> "#####")
  return message
    .split(/(\s+)/)
    .map((segment) => {
      if (/^\s+$/.test(segment)) return segment;
      const w = normalizeWord(segment);
      return w && SWEAR_WORDS.has(w) ? "#####" : segment;
    })
    .join("");
}
