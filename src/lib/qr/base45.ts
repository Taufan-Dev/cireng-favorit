/**
 * Implementasi deterministik Base45 Encoder & Decoder (RFC 9285).
 * Catatan PRD 5.7: Base45 adalah encoding (bukan enkripsi); keamanan payload
 * dijamin oleh signature HMAC-SHA256.
 */

const BASE45_ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:";
const CHAR_TO_VALUE = new Map<string, number>(
  Array.from(BASE45_ALPHABET).map((ch, idx) => [ch, idx])
);

export function encodeBase45Bytes(bytes: Uint8Array): string {
  let output = "";

  for (let i = 0; i < bytes.length; i += 2) {
    if (i + 1 < bytes.length) {
      const value = (bytes[i] << 8) + bytes[i + 1];
      const c = value % 45;
      const d = Math.floor(value / 45) % 45;
      const e = Math.floor(value / (45 * 45));
      output += BASE45_ALPHABET[c] + BASE45_ALPHABET[d] + BASE45_ALPHABET[e];
    } else {
      const value = bytes[i];
      const c = value % 45;
      const d = Math.floor(value / 45);
      output += BASE45_ALPHABET[c] + BASE45_ALPHABET[d];
    }
  }

  return output;
}

export function decodeBase45Bytes(encoded: string): Uint8Array {
  if (typeof encoded !== "string" || encoded.length === 0) {
    throw new Error("Payload Base45 tidak boleh kosong.");
  }

  if (encoded.length % 3 === 1) {
    throw new Error("Panjang string Base45 tidak valid.");
  }

  const result: number[] = [];

  for (let i = 0; i < encoded.length; i += 3) {
    const remaining = encoded.length - i;

    if (remaining >= 3) {
      const c = CHAR_TO_VALUE.get(encoded[i]);
      const d = CHAR_TO_VALUE.get(encoded[i + 1]);
      const e = CHAR_TO_VALUE.get(encoded[i + 2]);

      if (c === undefined || d === undefined || e === undefined) {
        throw new Error("Karakter Base45 tidak dikenali.");
      }

      const value = c + d * 45 + e * 45 * 45;
      if (value > 65535) {
        throw new Error("Nilai blok Base45 melebihi batas 16-bit.");
      }

      result.push((value >> 8) & 0xff, value & 0xff);
    } else {
      const c = CHAR_TO_VALUE.get(encoded[i]);
      const d = CHAR_TO_VALUE.get(encoded[i + 1]);

      if (c === undefined || d === undefined) {
        throw new Error("Karakter Base45 tidak dikenali.");
      }

      const value = c + d * 45;
      if (value > 255) {
        throw new Error("Nilai pasangan Base45 melebihi batas 8-bit.");
      }

      result.push(value);
    }
  }

  return Uint8Array.from(result);
}

export function encodeBase45Text(text: string): string {
  const bytes = new TextEncoder().encode(text);
  return encodeBase45Bytes(bytes);
}

export function decodeBase45Text(encoded: string): string {
  const bytes = decodeBase45Bytes(encoded);
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}
