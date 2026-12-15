const REDEEM_CODE_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const REDEEM_CODE_LENGTH = 8;

/** Reward codes grant currency, so they come from the secure generator with rejection sampling (no bias). */
export function generateRedeemCode(random: Pick<Crypto, 'getRandomValues'> = crypto): string {
  let code = '';
  const bytes = new Uint8Array(16);
  const limit = 256 - (256 % REDEEM_CODE_ALPHABET.length);
  while (code.length < REDEEM_CODE_LENGTH) {
    random.getRandomValues(bytes);
    for (const byte of bytes) {
      if (byte >= limit) continue;
      code += REDEEM_CODE_ALPHABET[byte % REDEEM_CODE_ALPHABET.length];
      if (code.length === REDEEM_CODE_LENGTH) break;
    }
  }
  return code;
}
