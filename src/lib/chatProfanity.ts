const BANNED_WORDS = [
  "fuck", "fck", "phuck", "fuk", "fucker", "fucking", "motherfucker", "mothafucker", "muthafucker",
  "shit", "shyt", "shithead", "bullshit", "horseshit", "dipshit",
  "bitch", "biatch",
  "ass", "asshole", "asshat", "jackass", "dumbass", "azz",
  "bastard", "basterd",
  "damn", "goddamn", "goddammit",
  "hell",
  "dick", "dickhead",
  "prick",
  "pussy",
  "crap", "craphead",
  "douche", "douchebag",
  "scumbag",
  "wanker",
  "bugger",
  "bollocks",
  "arse", "arsehole",
  "git",
  "tosser",
  "knob",
  "cunt",
  "cock", "cocksucker",
  "twat",
  "slut",
  "fag", "faggot",
  "nigga", "nigger",
  "kike",
  "tranny",
  "spastic",
  "piss",
  "nitwit",
  "dumbfuck",
  "tool",
  "sodoff",
];

const LEET_MAP: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b", "@": "a", "$": "s" };
const banned = new Set(BANNED_WORDS);
export function containsProfanity(text: string): boolean {
  // Preserve word boundaries: "hello", "class" and "assessment" are not offenses.
  const normalized = text.toLowerCase().replace(/[0134578@$]/g, ch => LEET_MAP[ch] ?? ch);
  const tokens = normalized.match(/[a-z]+/g) ?? [];
  const matches = (word: string) => banned.has(word) || BANNED_WORDS.some(b => word.replace(/(.)\1+/g, "$1") === b.replace(/(.)\1+/g, "$1"));
  if (tokens.some(matches)) return true;
  // Catch punctuation-obfuscated words without joining separate ordinary words.
  return normalized.split(/\s+/).some(chunk => matches(chunk.replace(/[^a-z]/g, "")));
}
