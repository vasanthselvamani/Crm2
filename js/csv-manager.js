/**
 * CSV Manager: RFC-4180 CSV parser/serializer, validation, escaping, and File System Access API integration.
 */
import { sanitizeCsvCell, validateEmail, validatePhone } from './utility.js';

export const CUSTOMER_CSV_HEADERS = [
  'id',
  'name',
  'businessName',
  'mobile',
  'whatsapp',
  'email',
  'address',
  'customerType',
  'enquirySource',
  'enquiryDate',
  'status',
  'assignedPerson',
  'nextFollowupDate',
  'remarks',
  'archived',
  'createdAt',
  'updatedAt',
];

export const ACTIVITY_CSV_HEADERS = [
  'id',
  'customerId',
  'type',
  'title',
  'description',
  'outcome',
  'timestamp',
  'meta',
];

export const APPOINTMENT_CSV_HEADERS = [
  'id',
  'customerId',
  'date',
  'time',
  'location',
  'purpose',
  'notes',
  'status',
  'createdAt',
  'updatedAt',
];

export const FOLLOWUP_CSV_HEADERS = [
  'id',
  'customerId',
  'dueDate',
  'dueTime',
  'action',
  'notes',
  'status',
  'lastFeedback',
  'completedAt',
  'createdAt',
];

export function escapeCsvField(value) {
  const safe = sanitizeCsvCell(value);
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function serializeToCsv(headers, rows) {
  const lines = [headers.join(',')];
  for (const row of rows) {
    const line = headers.map((header) => {
      let val = row[header];
      if (typeof val === 'object' && val !== null) {
        val = JSON.stringify(val);
      }
      return escapeCsvField(val ?? '');
    });
    lines.push(line.join(','));
  }
  return lines.join('\r\n');
}

export function parseCsv(csvText) {
  const text = String(csvText || '').replace(/^\uFEFF/, '');
  if (!text.trim()) {
    return { headers: [], rows: [] };
  }

  const matrix = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(field);
        matrix.push(row);
        row = [];
        field = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(field);
        matrix.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    matrix.push(row);
  }

  const nonEmpty = matrix.filter((r) => r.some((cell) => cell.trim() !== ''));
  if (nonEmpty.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = nonEmpty[0].map((h) => h.trim());
  const rows = nonEmpty.slice(1).map((cols) => {
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = cols[idx] !== undefined ? cols[idx].trim() : '';
    });
    return obj;
  });

  return { headers, rows };
}

export function validateCustomerCsvImport(parsed) {
  const { headers, rows } = parsed;
  const required = ['name', 'mobile'];
  const missingCols = required.filter((col) => !headers.includes(col));
  if (missingCols.length > 0) {
    return {
      valid: false,
      errors: [`Missing required CSV column(s): ${missingCols.join(', ')}`],
      records: [],
    };
  }

  const errors = [];
  const records = [];

  rows.forEach((row, index) => {
    const rowNum = index + 2;
    if (!row.name) {
      errors.push(`Row ${rowNum}: Customer name is required.`);
      return;
    }
    if (!validatePhone(row.mobile)) {
      errors.push(`Row ${rowNum}: Invalid mobile number "${row.mobile}".`);
      return;
    }
    if (row.email && !validateEmail(row.email)) {
      errors.push(`Row ${rowNum}: Invalid email "${row.email}".`);
      return;
    }

    records.push({
      id: row.id || '',
      name: row.name,
      businessName: row.businessName || '',
      mobile: row.mobile,
      whatsapp: row.whatsapp || row.mobile,
      email: row.email || '',
      address: row.address || '',
      customerType: row.customerType || 'Individual',
      enquirySource: row.enquirySource || 'Website',
      enquiryDate: row.enquiryDate || new Date().toISOString().slice(0, 10),
      status: row.status || 'New',
      assignedPerson: row.assignedPerson || '',
      nextFollowupDate: row.nextFollowupDate || '',
      remarks: row.remarks || '',
      archived: String(row.archived).toLowerCase() === 'true',
      createdAt: row.createdAt || new Date().toISOString(),
      updatedAt: row.updatedAt || new Date().toISOString(),
    });
  });

  return {
    valid: errors.length === 0 || records.length > 0,
    errors,
    records,
  };
}

export function supportsFileSystemAccess() {
  return typeof window !== 'undefined' && ('showSaveFilePicker' in window || 'showOpenFilePicker' in window);
}

export async function saveTextFile(filename, content, mimeType = 'text/csv;charset=utf-8') {
  if (typeof window !== 'undefined' && 'showSaveFilePicker' in window) {
    try {
      const ext = filename.endsWith('.json') ? '.json' : '.csv';
      const handle = await window.showSaveFilePicker({
        suggestedName: filename,
        types: [
          {
            description: ext === '.json' ? 'JSON File' : 'CSV Spreadsheet',
            accept: { [mimeType.split(';')[0]]: [ext] },
          },
        ],
      });
      const writable = await handle.createWritable();
      await writable.write(content);
      await writable.close();
      return { method: 'fsa', saved: true };
    } catch (err) {
      if (err && err.name === 'AbortError') {
        return { method: 'fsa', saved: false, cancelled: true };
      }
      // Fall back to standard download if File System Access is blocked (e.g. iframe restriction)
    }
  }

  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { method: 'download', saved: true };
}

export async function openTextFile(accept = '.csv,text/csv') {
  if (typeof window !== 'undefined' && 'showOpenFilePicker' in window) {
    try {
      const isJson = accept.includes('json');
      const [handle] = await window.showOpenFilePicker({
        multiple: false,
        types: [
          {
            description: isJson ? 'JSON Files' : 'CSV Files',
            accept: isJson
              ? { 'application/json': ['.json'] }
              : { 'text/csv': ['.csv'] },
          },
        ],
      });
      const file = await handle.getFile();
      const text = await file.text();
      return { name: file.name, text };
    } catch (err) {
      if (err && err.name === 'AbortError') return null;
      // Fallback below
    }
  }

  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.onchange = async () => {
      const file = input.files && input.files[0];
      if (!file) {
        resolve(null);
        return;
      }
      const text = await file.text();
      resolve({ name: file.name, text });
    };
    input.click();
  });
}
