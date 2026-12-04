/**
 * Banco Central do Brasil — Standard EMVCo PIX BR Code generator & parser.
 * Generates a dynamic-amount static PIX QR payload (Copia e Cola) with CRC16-CCITT,
 * accepted by every Brazilian banking app with the exact order amount pre-filled.
 */

export interface PixPayloadParams {
  pixKey: string;
  merchantName?: string;
  merchantCity?: string;
  amount?: number;
  txId?: string;
}

export interface ParsedPixBrCode {
  pixKey: string;
  merchantName?: string;
  merchantCity?: string;
}

function stripDiacriticsAscii(input: string, maxLen: number): string {
  const cleaned = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, '')
    .trim();
  return cleaned.slice(0, maxLen);
}

function tlv(id: string, value: string): string {
  const len = String(value.length).padStart(2, '0');
  return `${id}${len}${value}`;
}

function computeCrc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function sanitizePixKey(raw?: string): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';

  // If user pasted an entire EMVCo PIX BR Code, extract the actual PIX key from field 26 -> 01
  const parsed = extractPixFromBrCode(trimmed);
  if (parsed?.pixKey) {
    return parsed.pixKey;
  }

  return trimmed;
}

/**
 * Generates a valid Banco Central PIX EMVCo BR Code string.
 */
export function buildPixBrCode({
  pixKey,
  merchantName,
  merchantCity,
  amount,
  txId,
}: PixPayloadParams): string {
  const cleanKey = sanitizePixKey(pixKey);
  if (!cleanKey) return '';

  const safeName = stripDiacriticsAscii(merchantName || 'EASY KIOSKI', 25) || 'EASY KIOSKI';
  const safeCity = stripDiacriticsAscii(merchantCity || 'SAO PAULO', 15) || 'SAO PAULO';
  const safeTxId =
    (txId || '***')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9]/g, '')
      .slice(0, 25) || '***';

  const merchantAccountInfo = tlv('00', 'br.gov.bcb.pix') + tlv('01', cleanKey);
  const additionalDataField = tlv('05', safeTxId);

  let payload = '';
  payload += tlv('00', '01'); // Payload Format Indicator
  payload += tlv('26', merchantAccountInfo); // Merchant Account Information (PIX)
  payload += tlv('52', '0000'); // Merchant Category Code
  payload += tlv('53', '986'); // Transaction Currency (BRL = 986)

  if (typeof amount === 'number' && !isNaN(amount) && amount > 0) {
    payload += tlv('54', amount.toFixed(2));
  }

  payload += tlv('58', 'BR'); // Country Code
  payload += tlv('59', safeName); // Merchant Name
  payload += tlv('60', safeCity); // Merchant City
  payload += tlv('62', additionalDataField); // Additional Data Field (TxID)
  payload += '6304'; // CRC16 header

  const crc = computeCrc16Ccitt(payload);
  return `${payload}${crc}`;
}

function parseTlvMap(raw: string): Record<string, string> {
  const map: Record<string, string> = {};
  let idx = 0;
  while (idx + 4 <= raw.length) {
    const id = raw.slice(idx, idx + 2);
    const len = parseInt(raw.slice(idx + 2, idx + 4), 10);
    if (isNaN(len) || len < 0 || idx + 4 + len > raw.length) break;
    map[id] = raw.slice(idx + 4, idx + 4 + len);
    idx += 4 + len;
  }
  return map;
}

/**
 * Extracts PIX key, merchant name, and city from a scanned/pasted EMVCo PIX BR Code.
 */
export function extractPixFromBrCode(rawPayload: string): ParsedPixBrCode | null {
  const trimmed = rawPayload.trim();
  if (!trimmed.startsWith('000201')) return null;

  const root = parseTlvMap(trimmed);
  const field26 = root['26'];
  if (!field26) return null;

  const sub26 = parseTlvMap(field26);
  const gui = (sub26['00'] || '').toLowerCase();
  if (!gui.includes('br.gov.bcb.pix')) return null;

  const pixKey = (sub26['01'] || '').trim();
  if (!pixKey) return null;

  return {
    pixKey,
    merchantName: (root['59'] || '').trim() || undefined,
    merchantCity: (root['60'] || '').trim() || undefined,
  };
}
