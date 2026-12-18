/**
 * Customer Manager: pure validation, duplicate detection, search/filter/sort/pagination,
 * and IndexedDB persistence for customer records.
 */
import { db, STORES } from './database.js';
import { activityManager, ACTIVITY_TYPES } from './activity-manager.js';
import {
  CUSTOMER_CSV_HEADERS,
  serializeToCsv,
  saveTextFile,
  parseCsv,
  validateCustomerCsvImport,
} from './csv-manager.js';
import {
  generateNextCustomerId,
  normalizePhone,
  phoneCompareKey,
  todayISO,
  validateEmail,
  validatePhone,
} from './utility.js';

export function validateCustomerInput(data) {
  const errors = {};
  const name = String(data.name || '').trim();
  const mobile = String(data.mobile || '').trim();
  const whatsapp = String(data.whatsapp || '').trim();
  const email = String(data.email || '').trim();

  if (!name) {
    errors.name = 'Customer name is required.';
  } else if (name.length < 2) {
    errors.name = 'Customer name must be at least 2 characters.';
  }

  if (!mobile) {
    errors.mobile = 'Mobile number is required.';
  } else if (!validatePhone(mobile)) {
    errors.mobile = 'Enter a valid mobile number (7 to 15 digits).';
  }

  if (whatsapp && !validatePhone(whatsapp)) {
    errors.whatsapp = 'Enter a valid WhatsApp number (7 to 15 digits).';
  }

  if (email && !validateEmail(email)) {
    errors.email = 'Enter a valid email address.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function findDuplicateMobile(customers = [], mobile, excludeCustomerId = null) {
  const targetKey = phoneCompareKey(mobile);
  if (!targetKey || targetKey.length < 7) return null;
  return (
    customers.find((c) => {
      if (excludeCustomerId && c.id === excludeCustomerId) return false;
      return phoneCompareKey(c.mobile) === targetKey;
    }) || null
  );
}

export function filterAndSortCustomers(customers = [], options = {}) {
  const {
    search = '',
    status = 'all',
    source = 'all',
    customerType = 'all',
    dialStatus = 'all',
    activities = [],
    showArchived = false,
    sortBy = 'createdAt',
    sortDir = 'desc',
  } = options;

  const q = String(search || '').trim().toLowerCase();

  let dialedCustomerIds = null;
  if (dialStatus === 'dialed' || dialStatus === 'non_dial') {
    dialedCustomerIds = new Set();
    for (const act of activities) {
      if (act && (act.type === 'call' || (act.type === 'feedback' && act.meta?.channel === 'Call'))) {
        dialedCustomerIds.add(act.customerId);
      }
    }
  }

  const filtered = customers.filter((c) => {
    const isArchived = Boolean(c.archived);
    if (showArchived ? !isArchived : isArchived) return false;
    if (status !== 'all' && c.status !== status) return false;
    if (source !== 'all' && c.enquirySource !== source) return false;
    if (customerType !== 'all' && c.customerType !== customerType) return false;
    if (dialedCustomerIds) {
      const isDialed = Boolean(c.dialed) || dialedCustomerIds.has(c.id);
      if (dialStatus === 'dialed' && !isDialed) return false;
      if (dialStatus === 'non_dial' && isDialed) return false;
    }

    if (q) {
      const haystack = [
        c.id,
        c.name,
        c.businessName,
        c.mobile,
        c.whatsapp,
        c.email,
        c.address,
        c.assignedPerson,
        c.enquirySource,
        c.customerType,
        c.remarks,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  filtered.sort((a, b) => {
    const valA = String(a[sortBy] || '').toLowerCase();
    const valB = String(b[sortBy] || '').toLowerCase();
    if (valA < valB) return sortDir === 'asc' ? -1 : 1;
    if (valA > valB) return sortDir === 'asc' ? 1 : -1;
    return 0;
  });

  return filtered;
}

export function paginateItems(items = [], page = 1, pageSize = 10) {
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    total,
    page: safePage,
    pageSize,
    totalPages,
  };
}

export class CustomerManager {
  async getAllCustomers() {
    return db.getAll(STORES.CUSTOMERS);
  }

  async getCustomerById(id) {
    return db.getById(STORES.CUSTOMERS, id);
  }

  async createCustomer(input, config = {}) {
    const validation = validateCustomerInput(input);
    if (!validation.valid) {
      const err = new Error('Validation failed');
      err.validationErrors = validation.errors;
      throw err;
    }

    const existing = await this.getAllCustomers();
    const duplicate = findDuplicateMobile(existing, input.mobile);
    if (duplicate && !input.allowDuplicate) {
      const err = new Error(`Duplicate mobile number matches ${duplicate.name} (${duplicate.id}).`);
      err.duplicateCustomer = duplicate;
      throw err;
    }

    const now = new Date().toISOString();
    const id = generateNextCustomerId(
      existing,
      config.customerIdPrefix || 'CUS',
      config.customerIdPad || 4
    );

    const record = {
      id,
      name: String(input.name).trim(),
      businessName: String(input.businessName || '').trim(),
      mobile: normalizePhone(input.mobile),
      whatsapp: normalizePhone(input.whatsapp || input.mobile),
      email: String(input.email || '').trim(),
      address: String(input.address || '').trim(),
      customerType: input.customerType || 'Business',
      enquirySource: input.enquirySource || 'Branch',
      enquiryDate: input.enquiryDate || todayISO(),
      status: input.status || 'New',
      assignedPerson: String(input.assignedPerson || '').trim(),
      nextFollowupDate: input.nextFollowupDate || '',
      remarks: String(input.remarks || '').trim(),
      archived: false,
      createdAt: now,
      updatedAt: now,
    };

    await db.put(STORES.CUSTOMERS, record);

    await activityManager.logActivity({
      customerId: record.id,
      type: ACTIVITY_TYPES.CUSTOMER_CREATED,
      title: 'Customer record created',
      description: `Added via ${record.enquirySource} (${record.customerType})`,
      outcome: record.status,
      timestamp: now,
    });

    if (record.nextFollowupDate) {
      await db.put(STORES.FOLLOWUPS, {
        id: `FUP-${Date.now().toString(36).toUpperCase()}`,
        customerId: record.id,
        dueDate: record.nextFollowupDate,
        dueTime: '10:00',
        action: 'Initial Follow-up',
        notes: record.remarks || 'Follow up on initial enquiry.',
        status: 'Pending',
        lastFeedback: '',
        completedAt: '',
        createdAt: now,
      });
    }

    return record;
  }

  async updateCustomer(id, patch) {
    const current = await this.getCustomerById(id);
    if (!current) throw new Error('Customer not found.');

    const merged = { ...current, ...patch };
    const validation = validateCustomerInput(merged);
    if (!validation.valid) {
      const err = new Error('Validation failed');
      err.validationErrors = validation.errors;
      throw err;
    }

    const existing = await this.getAllCustomers();
    const duplicate = findDuplicateMobile(existing, merged.mobile, id);
    if (duplicate && !patch.allowDuplicate) {
      const err = new Error(`Duplicate mobile number matches ${duplicate.name} (${duplicate.id}).`);
      err.duplicateCustomer = duplicate;
      throw err;
    }

    const now = new Date().toISOString();
    const updated = {
      ...merged,
      name: String(merged.name).trim(),
      businessName: String(merged.businessName || '').trim(),
      mobile: normalizePhone(merged.mobile),
      whatsapp: normalizePhone(merged.whatsapp || merged.mobile),
      email: String(merged.email || '').trim(),
      address: String(merged.address || '').trim(),
      assignedPerson: String(merged.assignedPerson || '').trim(),
      remarks: String(merged.remarks || '').trim(),
      updatedAt: now,
    };

    await db.put(STORES.CUSTOMERS, updated);

    const statusChanged = current.status !== updated.status;
    await activityManager.logActivity({
      customerId: updated.id,
      type: ACTIVITY_TYPES.CUSTOMER_UPDATED,
      title: statusChanged ? `Status changed to ${updated.status}` : 'Customer details updated',
      description: updated.remarks || 'Profile fields updated.',
      outcome: updated.status,
      timestamp: now,
    });

    return updated;
  }

  async archiveCustomer(id) {
    const current = await this.getCustomerById(id);
    if (!current) throw new Error('Customer not found.');
    const now = new Date().toISOString();
    const updated = { ...current, archived: true, updatedAt: now };
    await db.put(STORES.CUSTOMERS, updated);
    await activityManager.logActivity({
      customerId: id,
      type: ACTIVITY_TYPES.CUSTOMER_ARCHIVED,
      title: 'Customer archived',
      description: 'Moved to archived records.',
      outcome: current.status,
      timestamp: now,
    });
    return updated;
  }

  async restoreCustomer(id) {
    const current = await this.getCustomerById(id);
    if (!current) throw new Error('Customer not found.');
    const now = new Date().toISOString();
    const updated = { ...current, archived: false, updatedAt: now };
    await db.put(STORES.CUSTOMERS, updated);
    await activityManager.logActivity({
      customerId: id,
      type: ACTIVITY_TYPES.CUSTOMER_RESTORED,
      title: 'Customer restored',
      description: 'Restored from archive to active list.',
      outcome: current.status,
      timestamp: now,
    });
    return updated;
  }

  async exportCustomersCsv(customersOverride = null) {
    const rows = customersOverride || (await this.getAllCustomers());
    const csv = serializeToCsv(CUSTOMER_CSV_HEADERS, rows);
    const filename = `customers-${todayISO()}.csv`;
    return saveTextFile(filename, csv, 'text/csv;charset=utf-8');
  }

  async importCustomersCsv(csvText, config = {}) {
    const parsed = parseCsv(csvText);
    const validation = validateCustomerCsvImport(parsed);
    if (!validation.valid && validation.records.length === 0) {
      return { imported: 0, skipped: 0, errors: validation.errors };
    }

    const existing = await this.getAllCustomers();
    const working = [...existing];
    let imported = 0;
    let skipped = 0;
    const errors = [...validation.errors];

    for (const rec of validation.records) {
      const dup = findDuplicateMobile(working, rec.mobile);
      if (dup) {
        skipped++;
        errors.push(`Skipped "${rec.name}": mobile ${rec.mobile} already exists (${dup.id}).`);
        continue;
      }

      const id =
        rec.id && !working.some((c) => c.id === rec.id)
          ? rec.id
          : generateNextCustomerId(
              working,
              config.customerIdPrefix || 'CUS',
              config.customerIdPad || 4
            );

      const cleanRecord = {
        ...rec,
        id,
        mobile: normalizePhone(rec.mobile),
        whatsapp: normalizePhone(rec.whatsapp || rec.mobile),
      };

      await db.put(STORES.CUSTOMERS, cleanRecord);
      working.push(cleanRecord);
      imported++;

      await activityManager.logActivity({
        customerId: id,
        type: ACTIVITY_TYPES.CUSTOMER_CREATED,
        title: 'Imported via CSV',
        description: `Source: ${cleanRecord.enquirySource}`,
        outcome: cleanRecord.status,
      });
    }

    return { imported, skipped, errors };
  }
}

export const customerManager = new CustomerManager();
