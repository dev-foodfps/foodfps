const CLASS_CODE_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

/** Rejection sampling avoids bias while preserving existing six-character codes. */
export function generateClassJoinCode(random: Pick<Crypto, 'getRandomValues'> = crypto): string {
  let code = '';
  const bytes = new Uint8Array(16);
  const limit = 256 - (256 % CLASS_CODE_ALPHABET.length);
  while (code.length < 6) {
    random.getRandomValues(bytes);
    for (const byte of bytes) {
      if (byte >= limit) continue;
      code += CLASS_CODE_ALPHABET[byte % CLASS_CODE_ALPHABET.length];
      if (code.length === 6) break;
    }
  }
  return code;
}