// The Debug Panel password is never shipped to the browser: only this salted, slow hash is.
// A check on a server is the complete version; until then nobody can read the password from the app.
const SALT_HEX = '595f2db7c99b52eac41e23cd224ab877';
const HASH_HEX = 'df65890a983889d85e6c42e6512dd3c50fe7f39ad610c44a8838f9cb35445829';
const ITERATIONS = 600000;

const fromHex = (hex: string) => new Uint8Array(hex.match(/../g)!.map(pair => parseInt(pair, 16)));
const toHex = (buffer: ArrayBuffer) => [...new Uint8Array(buffer)].map(byte => byte.toString(16).padStart(2, '0')).join('');

/** True only when the entered text hashes to the stored value. */
export async function isDebugPassword(entered: string, subtle: SubtleCrypto = crypto.subtle): Promise<boolean> {
  if (typeof entered !== 'string' || entered.length === 0 || entered.length > 200) return false;
  const key = await subtle.importKey('raw', new TextEncoder().encode(entered), 'PBKDF2', false, ['deriveBits']);
  const bits = await subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: fromHex(SALT_HEX), iterations: ITERATIONS }, key, 256);
  return toHex(bits) === HASH_HEX;
}
