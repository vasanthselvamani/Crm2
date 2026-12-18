/**
 * Utility module: HTML escaping, phone normalization, date helpers, IDs, debounce.
 */

export function escapeHTML(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function normalizePhone(raw) {
  if (!raw) return '';
  const str = String(raw).trim();
  const hasPlus = str.startsWith('+');
  const digits = str.replace(/\D/g, '');
  if (!digits) return '';
  return hasPlus ? `+${digits}` : digits;
}

export function phoneDigitsOnly(raw, defaultCountryCode = '91') {
  const normalized = normalizePhone(raw);
  const digits = normalized.replace(/\D/g, '');
  if (!digits) return '';
  if (normalized.startsWith('+')) return digits;
  if (digits.length === 10) {
    return `${defaultCountryCode.replace(/\D/g, '')}${digits}`;
  }
  return digits;
}

export function phoneCompareKey(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length >= 10) {
    return digits.slice(-10);
  }
  return digits;
}

export function validatePhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

export function validateEmail(raw) {
  if (!raw || !String(raw).trim()) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(raw).trim());
}

export function formatTelUri(raw, defaultCountryCode = '+91') {
  const normalized = normalizePhone(raw);
  if (!normalized) return '';
  if (normalized.startsWith('+')) return `tel:${normalized}`;
  const digits = normalized.replace(/\D/g, '');
  if (digits.length === 10 && defaultCountryCode) {
    const code = defaultCountryCode.startsWith('+') ? defaultCountryCode : `+${defaultCountryCode}`;
    return `tel:${code}${digits}`;
  }
  return `tel:+${digits}`;
}

export function todayISO(dateObj = new Date()) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(baseISO, days) {
  const [y, m, d] = (baseISO || todayISO()).split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return todayISO(dt);
}

export function nowTimeHHMM(dateObj = new Date()) {
  const h = String(dateObj.getHours()).padStart(2, '0');
  const m = String(dateObj.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function formatDisplayDate(iso) {
  if (!iso) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso));
  if (!match) return String(iso);
  const dt = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDisplayDateTime(isoOrTimestamp) {
  if (!isoOrTimestamp) return '—';
  const dt = new Date(isoOrTimestamp);
  if (Number.isNaN(dt.getTime())) return String(isoOrTimestamp);
  return dt.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function generateUniqueId(prefix = 'ID') {
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${rand}`;
}

export function generateNextCustomerId(existingCustomers = [], prefix = 'CUS', pad = 4) {
  let maxNum = 0;
  const regex = new RegExp(`^${prefix}(\\d+)$`, 'i');
  for (const c of existingCustomers) {
    const match = regex.exec(String(c.id || '').trim());
    if (match) {
      const n = parseInt(match[1], 10);
      if (!Number.isNaN(n) && n > maxNum) maxNum = n;
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(pad, '0')}`;
}

export function debounce(fn, waitMs = 220) {
  let timer = null;
  return (...args) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => fn(...args), waitMs);
  };
}

export function sanitizeCsvCell(val) {
  const str = val === null || val === undefined ? '' : String(val);
  // Prevent CSV spreadsheet formula injection on export
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

export function getStatusCssToken(status) {
  const s = String(status || '').toLowerCase();
  if (s === 'converted' || s === 'completed') return 'success';
  if (s === 'interested' || s === 'scheduled') return 'info';
  if (s === 'pending' || s === 'rescheduled' || s === 'call later' || s === 'call back' || s === 'meeting required' || s === 'visit cus') return 'warning';
  if (s === 'rejected' || s === 'cancelled' || s === 'not interested' || s === 'overdue') return 'danger';
  return 'neutral';
}
