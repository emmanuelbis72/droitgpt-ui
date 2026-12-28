import { generationHeaders } from "../utils/generationClient.js";

const DEFAULT_API_BASE = "https://businessplan-v9yy.onrender.com";

function normalizeBase(apiBase) {
  return String(apiBase || import.meta.env.VITE_BP_API_BASE || import.meta.env.VITE_API_BASE || DEFAULT_API_BASE).replace(/\/$/, "");
}

async function readJsonResponse(response) {
  const text = await response.text().catch(() => "");
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }

  if (!response.ok) {
    const details = json?.details || json?.error || text || `HTTP ${response.status}`;
    throw new Error(details);
  }

  return json || {};
}

// Share simultaneous reads across service cards, never cache a completed quote.
const pendingCatalogues = new Map();
export function fetchPaymentConfig(apiBase) {
  const base = normalizeBase(apiBase);
  if (!pendingCatalogues.has(base)) {
    pendingCatalogues.set(base, fetch(`${base}/payments/config`, { cache: "no-store" })
      .then(readJsonResponse).finally(() => pendingCatalogues.delete(base)));
  }
  return pendingCatalogues.get(base);
}

export async function startMobileMoneyPayment(apiBase, payload) {
  const response = await fetch(`${normalizeBase(apiBase)}/payments/mobile-money`, {
    method: "POST",
    headers: generationHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload || {}),
  });
  return readJsonResponse(response);
}

export async function startCardPayment(apiBase, payload) {
  const response = await fetch(`${normalizeBase(apiBase)}/payments/card`, {
    method: "POST",
    headers: generationHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ documentType: payload.documentType, expectedAmount: payload.expectedAmount, expectedCurrency: payload.expectedCurrency }),
  });
  return readJsonResponse(response);
}

export function getCardPayment(reference) {
  try {
    const raw = localStorage.getItem(`droitgpt_card_${reference}`);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

export async function recoverPaymentByPhone(apiBase, payload) {
  const response = await fetch(`${normalizeBase(apiBase)}/payments/recover`, {
    method: "POST",
    headers: generationHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload || {}),
  });
  return readJsonResponse(response);
}

export async function fetchPaymentStatus(apiBase, orderNumber) {
  const response = await fetch(`${normalizeBase(apiBase)}/payments/status/${encodeURIComponent(orderNumber)}`, {
    headers: generationHeaders(),
  });
  return readJsonResponse(response);
}

export function paymentStorageKey(documentType) {
  return `droitgpt_payment_${documentType}`;
}

export function getStoredPayment(documentType) {
  try {
    const raw = localStorage.getItem(paymentStorageKey(documentType));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveStoredPayment(documentType, payment) {
  try {
    if (!payment?.orderNumber) return;
    localStorage.setItem(paymentStorageKey(documentType), JSON.stringify(payment));
    if (payment.method === "card" && payment.reference) {
      localStorage.setItem(`droitgpt_card_${payment.reference}`, JSON.stringify(payment));
    }
  } catch {
    // ignore storage failures
  }
}

export function clearStoredPayment(documentType) {
  try {
    localStorage.removeItem(paymentStorageKey(documentType));
  } catch {
    // ignore storage failures
  }
}
