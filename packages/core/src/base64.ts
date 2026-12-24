const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const R = new Uint8Array(128);
for (let i = 0; i < 64; i++) R[A.charCodeAt(i)] = i;
export function base64ToBytes(s: string): Uint8Array {
  const pad = s.endsWith('==') ? 2 : s.endsWith('=') ? 1 : 0;
  const n = (s.length >> 2) * 3 - pad, out = new Uint8Array(Math.max(0, n));
  for (let i = 0, p = 0; p < n; i += 4) {
    const v = (R[s.charCodeAt(i)]! << 18) | (R[s.charCodeAt(i + 1)]! << 12) | (R[s.charCodeAt(i + 2)]! << 6) | R[s.charCodeAt(i + 3)]!;
    out[p++] = v >> 16;
    if (p < n) out[p++] = (v >> 8) & 255;
    if (p < n) out[p++] = v & 255;
  }
  return out;
}
