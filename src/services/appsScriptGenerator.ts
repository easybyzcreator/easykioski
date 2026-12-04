import { Settings } from '../types';
import { buildPixBrCode, sanitizePixKey } from '../utils/pixPayload';

export type TotemQrOnlyMethod = 'venmo' | 'paypal' | 'cashapp' | 'pix';
export type TotemQrWalletMethod = TotemQrOnlyMethod | 'counter';
export type MobileWalletMethod = 'venmo' | 'paypal' | 'cashapp' | 'pix' | 'zelle';

export const DEFAULT_DEMO_VENMO = 'easykioski-demo';
export const DEFAULT_DEMO_PAYPAL = 'easykioskidemo';
export const DEFAULT_DEMO_CASHAPP = 'easykioskidemo';

export function sanitizeVenmoUsername(raw?: string): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';

  // Handle venmo:// deep links (e.g. venmo://paycharge?txn=pay&recipients=User)
  const recipientsMatch = trimmed.match(/[?&]recipients=([^&#]+)/i);
  if (recipientsMatch?.[1]) {
    try {
      return decodeURIComponent(recipientsMatch[1]).replace(/^@+/, '').trim();
    } catch {
      return recipientsMatch[1].replace(/^@+/, '').trim();
    }
  }

  // Opaque Venmo QR links like https://venmo.com/code?user_id=... do not contain a username
  if (/venmo\.com\/code(?:[/?#]|$)/i.test(trimmed)) {
    return '';
  }

  return trimmed
    .replace(/^https?:\/\/(?:www\.|account\.)?venmo\.com\/(?:u\/)?/i, '')
    .replace(/^(?:www\.|account\.)?venmo\.com\/(?:u\/)?/i, '')
    .replace(/^u\//i, '')
    .replace(/^@+/, '')
    .replace(/[/?#].*$/, '')
    .trim();
}

export function isPaypalBizProfileUrl(raw?: string): boolean {
  if (!raw) return false;
  return /(?:^https?:\/\/)?(?:www\.)?paypal\.com\/biz\/profile\/[^/?#\s]+/i.test(raw.trim());
}

export function sanitizePaypalUsername(raw?: string): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';

  // Preserve full PayPal Business Profile URLs (normalized without trailing /amount or query params)
  const bizMatch = trimmed.match(/(?:^https?:\/\/)?(?:www\.)?paypal\.com\/biz\/profile\/([^/?#\s]+)/i);
  if (bizMatch?.[1]) {
    return `https://www.paypal.com/biz/profile/${bizMatch[1].trim()}`;
  }

  // Opaque PayPal managed QR links like paypal.com/qrcodes/... do not contain a PayPal.me handle
  if (/paypal\.com\/(?:qrcodes|myaccount|webapps|cgi-bin)\//i.test(trimmed)) {
    return '';
  }

  return trimmed
    .replace(/^https?:\/\/(?:www\.)?(?:paypal\.me|paypal\.com\/paypalme)\//i, '')
    .replace(/^(?:www\.)?(?:paypal\.me|paypal\.com\/paypalme)\//i, '')
    .replace(/^@+/, '')
    .replace(/[/?#].*$/, '')
    .trim();
}

export function formatPaypalDisplayLabel(raw?: string): string {
  const cleaned = sanitizePaypalUsername(raw);
  if (!cleaned) return '';
  if (isPaypalBizProfileUrl(cleaned)) {
    return cleaned.replace(/^https?:\/\/(?:www\.)?/i, '');
  }
  return `paypal.me/${cleaned}`;
}

export function sanitizeCashAppTag(raw?: string): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';

  // Opaque Cash App QR links like cash.app/qr/... do not contain a $Cashtag
  if (/cash\.(?:app|me)\/qr\//i.test(trimmed)) {
    return '';
  }

  return trimmed
    .replace(/^https?:\/\/(?:www\.)?cash\.(?:app|me)\//i, '')
    .replace(/^(?:www\.)?cash\.(?:app|me)\//i, '')
    .replace(/^\$+/, '')
    .replace(/[/?#].*$/, '')
    .trim();
}

export function generateSecureWebhookSecret(length: number = 32): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const array = new Uint8Array(length);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(array);
  } else {
    for (let i = 0; i < length; i++) {
      array[i] = Math.floor(Math.random() * 256);
    }
  }
  let token = 'ek_';
  for (let i = 0; i < length; i++) {
    token += alphabet[array[i] % alphabet.length];
  }
  return token;
}

export function buildTotemQrPaymentUrl(
  method: TotemQrOnlyMethod,
  settings: Settings,
  total: number,
  orderNumber: number
): string {
  const safeTotal = Math.max(0.01, Number(total) || 0).toFixed(2);
  if (method === 'pix') {
    const cleanPix = sanitizePixKey(settings.pixKey);
    return buildPixBrCode({
      pixKey: cleanPix,
      merchantName: settings.pixMerchantName || settings.brandName || 'EASY KIOSKI',
      merchantCity: settings.pixMerchantCity || 'SAO PAULO',
      amount: Math.max(0.01, Number(total) || 0),
      txId: `ORDER${orderNumber}`,
    });
  }
  if (method === 'venmo') {
    const venmoUser = sanitizeVenmoUsername(settings.venmoUsername) || DEFAULT_DEMO_VENMO;
    return `https://venmo.com/u/${encodeURIComponent(venmoUser)}?txn=pay&amount=${safeTotal}&note=Order%20%23${encodeURIComponent(String(orderNumber))}`;
  }
  if (method === 'paypal') {
    const paypalValue = sanitizePaypalUsername(settings.paypalMeUsername) || DEFAULT_DEMO_PAYPAL;
    if (isPaypalBizProfileUrl(paypalValue)) {
      return paypalValue;
    }
    return `https://www.paypal.com/paypalme/${encodeURIComponent(paypalValue)}/${safeTotal}`;
  }
  const cashTag = sanitizeCashAppTag(settings.cashAppTag) || DEFAULT_DEMO_CASHAPP;
  return `https://cash.app/$${encodeURIComponent(cashTag)}/${safeTotal}`;
}

export function buildTotemQrTestUrl(
  method: TotemQrOnlyMethod,
  rawIdentifier?: string,
  sampleAmount: number = 1,
  sampleOrderNumber: number = 101
): string | null {
  if (method === 'pix') return null;
  const safeTotal = Math.max(0.01, Number(sampleAmount) || 1).toFixed(2);
  if (method === 'venmo') {
    const user = sanitizeVenmoUsername(rawIdentifier);
    if (!user) return null;
    return `https://venmo.com/u/${encodeURIComponent(user)}?txn=pay&amount=${safeTotal}&note=Order%20%23${encodeURIComponent(String(sampleOrderNumber))}`;
  }
  if (method === 'paypal') {
    const value = sanitizePaypalUsername(rawIdentifier);
    if (!value) return null;
    if (isPaypalBizProfileUrl(value)) {
      return value;
    }
    return `https://www.paypal.com/paypalme/${encodeURIComponent(value)}/${safeTotal}`;
  }
  const tag = sanitizeCashAppTag(rawIdentifier);
  if (!tag) return null;
  return `https://cash.app/$${encodeURIComponent(tag)}/${safeTotal}`;
}

export function getAvailableTotemQrWallets(settings: Settings): TotemQrOnlyMethod[] {
  const wallets: TotemQrOnlyMethod[] = [];
  if (sanitizeVenmoUsername(settings.venmoUsername)) wallets.push('venmo');
  if (sanitizePaypalUsername(settings.paypalMeUsername)) wallets.push('paypal');
  if (sanitizeCashAppTag(settings.cashAppTag)) wallets.push('cashapp');
  if (sanitizePixKey(settings.pixKey)) wallets.push('pix');
  if (wallets.length === 0) {
    return ['venmo', 'paypal', 'cashapp'];
  }
  return wallets;
}

export function getAvailableTotemPaymentMethods(settings: Settings): TotemQrWalletMethod[] {
  const methods: TotemQrWalletMethod[] = [...getAvailableTotemQrWallets(settings)];
  if (settings.allowPayAtCounter !== false) methods.push('counter');
  return methods;
}

export function getAvailableMobilePaymentMethods(settings: Settings): MobileWalletMethod[] {
  const methods: MobileWalletMethod[] = [...getAvailableTotemQrWallets(settings)];
  if ((settings.zelleIdentifier || '').trim()) methods.push('zelle');
  return methods;
}

export function generateGoogleAppsScriptCode(params: {
  projectId: string;
  webhookSecret: string;
}): string {
  const safeProjectId = (params.projectId || 'app-toten-ebc').trim();
  const safeSecret = (params.webhookSecret || 'CONFIGURE_NO_PAINEL_ADMIN').trim();

  return `/**
 * ============================================================================
 * EASY KIOSKI — CONFIRMAÇÃO AUTOMÁTICA DE PAGAMENTO VIA GMAIL
 * Suporta Totem na Loja e Mobile Pickup (/order): VENMO · PAYPAL · CASH APP · ZELLE
 * ============================================================================
 * Projeto Firebase : ${safeProjectId}
 * Label Gmail      : EasyKioski-Processed
 * Frequência       : Executar a cada 1 minuto via Acionador (Trigger) de Tempo
 * ============================================================================
 */

var FIREBASE_PROJECT_ID = '${safeProjectId}';
var WEBHOOK_SECRET = '${safeSecret}';
var PROCESSED_LABEL_NAME = 'EasyKioski-Processed';
var EMAIL_LOOKBACK_MINUTES = 10;
var ORDER_LOOKBACK_MINUTES = 15;

/**
 * Função principal — configure o Acionador (Trigger) para rodar esta função a cada 1 minuto.
 */
function processEasyKioskiPayments() {
  var processedLabel = getOrCreateLabel_(PROCESSED_LABEL_NAME);
  var nowMs = Date.now();
  var emailCutoffMs = nowMs - EMAIL_LOOKBACK_MINUTES * 60 * 1000;

  // Busca e-mails não lidos de Venmo, PayPal, Cash App ou Zelle que ainda não foram processados
  var searchQuery =
    'is:unread -label:' + PROCESSED_LABEL_NAME + ' newer_than:1d ' +
    '(from:venmo@venmo.com OR from:service@paypal.com OR from:cash@square.com OR from:zellepay.com OR subject:Zelle OR "sent you money with Zelle")';

  var threads = GmailApp.search(searchQuery, 0, 20);
  if (!threads || threads.length === 0) {
    Logger.log('[EasyKioski] Nenhum e-mail novo de pagamento não lido encontrado.');
    return;
  }

  // Consulta no Firestore os pedidos pendentes ou em verificação manual dos últimos 15 minutos
  var pendingOrders = fetchPendingKioskOrders_(ORDER_LOOKBACK_MINUTES);
  Logger.log('[EasyKioski] E-mails encontrados: ' + threads.length + ' | Pedidos aguardando confirmação: ' + pendingOrders.length);
  if (!pendingOrders || pendingOrders.length === 0) {
    return;
  }

  for (var i = 0; i < threads.length; i++) {
    var thread = threads[i];
    var messages = thread.getMessages();

    for (var j = 0; j < messages.length; j++) {
      var msg = messages[j];
      if (!msg.isUnread()) continue;

      var msgDateMs = msg.getDate().getTime();
      if (msgDateMs < emailCutoffMs) continue;

      var from = (msg.getFrom() || '').toLowerCase();
      var subject = msg.getSubject() || '';
      var plainBody = msg.getPlainBody() || '';
      var combinedText = subject + '\\n' + plainBody;

      // Confirma se é um e-mail de pagamento recebido
      if (!isPaymentReceiptEmail_(combinedText)) {
        continue;
      }

      var provider = detectProvider_(from, combinedText);
      var paidAmount = extractDollarAmount_(combinedText);
      var parsedOrderNumber = extractOrderNumber_(combinedText);

      if (paidAmount === null && parsedOrderNumber === null) {
        Logger.log('[EasyKioski] E-mail ignorado (sem valor $ ou #pedido): ' + subject);
        continue;
      }

      // Faz match prioritário pelo orderNumber OU pelo valor exato do pedido mais recente
      var matchedOrder = findMatchingOrder_(pendingOrders, parsedOrderNumber, paidAmount);
      if (!matchedOrder) {
        Logger.log(
          '[EasyKioski] Sem pedido correspondente para ' + provider.toUpperCase() +
          ' | Pedido lido: ' + (parsedOrderNumber !== null ? '#' + parsedOrderNumber : 'N/A') +
          ' | Valor lido: ' + (paidAmount !== null ? '$' + paidAmount.toFixed(2) : 'N/A')
        );
        continue;
      }

      var updated = markOrderAsPaidInFirestore_(matchedOrder.docPath, provider);
      if (updated) {
        msg.markRead();
        thread.addLabel(processedLabel);

        // Remove da lista local para evitar duplo match na mesma execução
        pendingOrders = pendingOrders.filter(function(o) {
          return o.docPath !== matchedOrder.docPath;
        });

        Logger.log(
          '[EasyKioski] Pedido #' + matchedOrder.orderNumber +
          ' confirmado via ' + provider.toUpperCase() +
          ' ($' + (paidAmount !== null ? paidAmount.toFixed(2) : matchedOrder.total.toFixed(2)) + ')'
        );
      }
    }
  }
}

/**
 * Helper opcional: rode 1 única vez no editor para criar o Trigger automático de 1 minuto.
 */
function setupOneMinuteTrigger() {
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === 'processEasyKioskiPayments') {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }
  ScriptApp.newTrigger('processEasyKioskiPayments')
    .timeBased()
    .everyMinutes(1)
    .create();
  Logger.log('[EasyKioski] Trigger de 1 minuto criado com sucesso!');
}

function isPaymentReceiptEmail_(text) {
  return /(paid you|sent you|payment received|received a payment|you received|deposited into|money with zelle|zelle payment)/i.test(text);
}

function detectProvider_(from, text) {
  if (from.indexOf('venmo.com') !== -1 || /venmo/i.test(text)) return 'venmo';
  if (from.indexOf('paypal.com') !== -1 || /paypal/i.test(text)) return 'paypal';
  if (from.indexOf('cash@square.com') !== -1 || /cash app/i.test(text)) return 'cashapp';
  if (from.indexOf('zellepay.com') !== -1 || /zelle/i.test(text)) return 'zelle';
  return 'venmo';
}

function extractDollarAmount_(text) {
  // Captura valores no formato $24.50 ou $1,250.00
  var match = text.match(/\\$\\s*([0-9]{1,3}(?:,[0-9]{3})*(?:\\.[0-9]{2})|[0-9]+\\.[0-9]{2})/);
  if (!match || !match[1]) return null;
  var numeric = parseFloat(match[1].replace(/,/g, ''));
  return isNaN(numeric) ? null : Math.round(numeric * 100) / 100;
}

function extractOrderNumber_(text) {
  // Procura padrões como "Order #104", "Order 104" ou "#104"
  var match = text.match(/(?:order\\s*#?\\s*|#)(\\d{1,5})\\b/i);
  if (!match || !match[1]) return null;
  var parsed = parseInt(match[1], 10);
  return isNaN(parsed) ? null : parsed;
}

function fetchPendingKioskOrders_(lookbackMinutes) {
  var url =
    'https://firestore.googleapis.com/v1/projects/' +
    FIREBASE_PROJECT_ID +
    '/databases/(default)/documents:runQuery';

  var payload = {
    structuredQuery: {
      from: [{ collectionId: 'pedidos' }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'paymentStatus' },
          op: 'IN',
          value: {
            arrayValue: {
              values: [
                { stringValue: 'awaiting_payment' },
                { stringValue: 'manual_verification' }
              ]
            }
          }
        }
      }
    }
  };

  var response = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });

  if (response.getResponseCode() < 200 || response.getResponseCode() >= 300) {
    Logger.log('[EasyKioski] Erro ao consultar Firestore: ' + response.getContentText());
    return [];
  }

  var rows = JSON.parse(response.getContentText());
  var cutoffMs = Date.now() - lookbackMinutes * 60 * 1000;
  var orders = [];

  for (var i = 0; i < rows.length; i++) {
    var doc = rows[i].document;
    if (!doc || !doc.fields) continue;

    var fields = doc.fields;
    var createdMs = parseFirestoreTimestampMs_(fields.createdAt);
    if (createdMs && createdMs < cutoffMs) continue;

    var orderNum = parseFirestoreNumber_(fields.orderNumber);
    var totalVal = parseFirestoreNumber_(fields.total);

    orders.push({
      docPath: doc.name,
      orderNumber: orderNum,
      total: totalVal !== null ? Math.round(totalVal * 100) / 100 : null,
      createdMs: createdMs || 0
    });
  }

  // Mais recentes primeiro
  orders.sort(function(a, b) {
    return b.createdMs - a.createdMs;
  });

  return orders;
}

function findMatchingOrder_(pendingOrders, orderNumber, paidAmount) {
  // 1) Prioridade máxima: match pelo número do pedido (#104)
  if (orderNumber !== null) {
    for (var i = 0; i < pendingOrders.length; i++) {
      if (pendingOrders[i].orderNumber === orderNumber) {
        if (paidAmount === null || pendingOrders[i].total === null || Math.abs(pendingOrders[i].total - paidAmount) < 0.02) {
          return pendingOrders[i];
        }
      }
    }
  }

  // 2) Fallback: match pelo valor exato ($XX.XX) no pedido pendente mais recente
  if (paidAmount !== null) {
    for (var j = 0; j < pendingOrders.length; j++) {
      if (pendingOrders[j].total !== null && Math.abs(pendingOrders[j].total - paidAmount) < 0.01) {
        return pendingOrders[j];
      }
    }
  }

  return null;
}

function markOrderAsPaidInFirestore_(docFullName, provider) {
  var url =
    'https://firestore.googleapis.com/v1/' +
    docFullName +
    '?updateMask.fieldPaths=paymentStatus' +
    '&updateMask.fieldPaths=paymentConfirmedAt' +
    '&updateMask.fieldPaths=paymentProvider' +
    '&updateMask.fieldPaths=webhookSecretVerified';

  var payload = {
    fields: {
      paymentStatus: { stringValue: 'paid' },
      paymentConfirmedAt: { timestampValue: new Date().toISOString() },
      paymentProvider: { stringValue: provider },
      webhookSecretVerified: { stringValue: WEBHOOK_SECRET }
    }
  };

  var response = UrlFetchApp.fetch(url, {
    method: 'patch',
    contentType: 'application/json',
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });

  var code = response.getResponseCode();
  if (code < 200 || code >= 300) {
    Logger.log('[EasyKioski] Erro no PATCH Firestore (' + code + '): ' + response.getContentText());
    return false;
  }
  return true;
}

function parseFirestoreNumber_(fieldObj) {
  if (!fieldObj) return null;
  if (fieldObj.integerValue !== undefined) return parseFloat(fieldObj.integerValue);
  if (fieldObj.doubleValue !== undefined) return parseFloat(fieldObj.doubleValue);
  if (fieldObj.stringValue !== undefined) {
    var v = parseFloat(fieldObj.stringValue);
    return isNaN(v) ? null : v;
  }
  return null;
}

function parseFirestoreTimestampMs_(fieldObj) {
  if (!fieldObj) return null;
  if (fieldObj.timestampValue) {
    var ms = Date.parse(fieldObj.timestampValue);
    return isNaN(ms) ? null : ms;
  }
  if (fieldObj.stringValue) {
    var msStr = Date.parse(fieldObj.stringValue);
    return isNaN(msStr) ? null : msStr;
  }
  return null;
}

function getOrCreateLabel_(name) {
  var label = GmailApp.getUserLabelByName(name);
  if (!label) {
    label = GmailApp.createLabel(name);
  }
  return label;
}
`;
}
