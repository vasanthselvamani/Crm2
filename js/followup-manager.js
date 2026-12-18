/**
 * Follow-up Manager: categorizes Today's, Overdue, Upcoming, Completed, and Pending follow-ups,
 * enriches them with customer details + last feedback, and handles completion/creation.
 */
import { db, STORES } from './database.js';
import { activityManager, ACTIVITY_TYPES } from './activity-manager.js';
import { generateUniqueId, todayISO } from './utility.js';

export function categorizeFollowup(followup, referenceDate = todayISO()) {
  if (!followup) return 'pending';
  if (followup.status === 'Completed') return 'completed';
  if (followup.status === 'Cancelled') return 'cancelled';
  if (!followup.dueDate) return 'pending';
  if (followup.dueDate < referenceDate) return 'overdue';
  if (followup.dueDate === referenceDate) return 'today';
  return 'upcoming';
}

function normalizeFollowupCategory(value) {
  const v = String(value || '').trim();
  if (v === 'Meeting Required') return 'Visit Cus';
  if (v === 'Call Later') return 'Call Back';
  if (v === 'Rejected') return 'Not Interested';
  return v;
}

const FOLLOWUP_CATEGORY_NAMES = new Set([
  'Interested',
  'Not Interested',
  'Call Back',
  'No Answer',
  'Visit Cus',
  'Converted',
]);

export function buildFollowupBuckets(followups = [], customers = [], activities = [], referenceDate = todayISO()) {
  const customerMap = new Map(customers.map((c) => [c.id, c]));
  const latestActivityByCustomer = new Map();

  for (const act of activities) {
    if (!latestActivityByCustomer.has(act.customerId)) {
      latestActivityByCustomer.set(act.customerId, act);
    }
  }

  const enriched = followups
    .map((f) => {
      const customer = customerMap.get(f.customerId) || null;
      if (customer && customer.archived) return null;
      const lastAct = latestActivityByCustomer.get(f.customerId) || null;
      const bucket = categorizeFollowup(f, referenceDate);
      const custCat = normalizeFollowupCategory(customer ? customer.status : '');
      const fbCat = normalizeFollowupCategory(f.lastFeedback || (lastAct ? lastAct.outcome : ''));
      const category = FOLLOWUP_CATEGORY_NAMES.has(custCat)
        ? custCat
        : FOLLOWUP_CATEGORY_NAMES.has(fbCat)
        ? fbCat
        : '';
      return {
        ...f,
        bucket,
        category,
        customer,
        customerName: customer ? customer.name : f.customerId,
        mobile: customer ? customer.mobile : '',
        whatsapp: customer ? customer.whatsapp : '',
        lastFeedback: f.lastFeedback || (lastAct ? lastAct.outcome || lastAct.title : '—'),
        previousInteraction: lastAct ? `${lastAct.title}` : 'No prior interaction',
      };
    })
    .filter(Boolean);

  enriched.sort((a, b) => {
    const dA = `${a.dueDate || '9999-12-31'} ${a.dueTime || '23:59'}`;
    const dB = `${b.dueDate || '9999-12-31'} ${b.dueTime || '23:59'}`;
    return dA.localeCompare(dB);
  });

  return {
    all: enriched,
    today: enriched.filter((f) => f.bucket === 'today'),
    overdue: enriched.filter((f) => f.bucket === 'overdue'),
    upcoming: enriched.filter((f) => f.bucket === 'upcoming'),
    scheduled: enriched.filter((f) => f.status === 'Scheduled' || f.status === 'Pending' || !f.status),
    completed: enriched.filter((f) => f.status === 'Completed'),
    cancelled: enriched.filter((f) => f.status === 'Cancelled'),
    rescheduled: enriched.filter((f) => f.status === 'Rescheduled'),
    pending: enriched.filter((f) => f.status === 'Pending' || f.status === 'Scheduled'),
    interested: enriched.filter((f) => f.category === 'Interested'),
    not_interested: enriched.filter((f) => f.category === 'Not Interested'),
    call_back: enriched.filter((f) => f.category === 'Call Back'),
    no_answer: enriched.filter((f) => f.category === 'No Answer'),
    visit_cus: enriched.filter((f) => f.category === 'Visit Cus'),
    converted: enriched.filter((f) => f.category === 'Converted'),
  };
}

export class FollowupManager {
  async getAllFollowups() {
    return db.getAll(STORES.FOLLOWUPS);
  }

  async createFollowup({ customerId, dueDate, dueTime = '10:00', action = 'Follow-up Call', notes = '', status = 'Scheduled' }) {
    if (!customerId) throw new Error('Select a customer.');
    if (!dueDate) throw new Error('Select a due date.');

    const record = {
      id: generateUniqueId('FUP'),
      customerId,
      dueDate,
      dueTime,
      action,
      notes,
      status: status || 'Scheduled',
      lastFeedback: '',
      completedAt: '',
      createdAt: new Date().toISOString(),
    };
    await db.put(STORES.FOLLOWUPS, record);

    const customer = await db.getById(STORES.CUSTOMERS, customerId);
    if (customer) {
      await db.put(STORES.CUSTOMERS, {
        ...customer,
        nextFollowupDate: dueDate,
        updatedAt: new Date().toISOString(),
      });
    }

    await activityManager.logActivity({
      customerId,
      type: ACTIVITY_TYPES.FOLLOWUP,
      title: `Follow-up scheduled for ${dueDate}`,
      description: `${action}${notes ? ` — ${notes}` : ''}`,
      outcome: record.status,
    });

    return record;
  }

  async completeFollowup(followupId, completionNotes = '') {
    const current = await db.getById(STORES.FOLLOWUPS, followupId);
    if (!current) throw new Error('Follow-up not found.');

    const now = new Date().toISOString();
    const updated = {
      ...current,
      status: 'Completed',
      completedAt: now,
      notes: completionNotes || current.notes,
    };
    await db.put(STORES.FOLLOWUPS, updated);

    await activityManager.logActivity({
      customerId: current.customerId,
      type: ACTIVITY_TYPES.FOLLOWUP,
      title: `Follow-up completed (${current.action})`,
      description: completionNotes || current.notes || 'Marked complete.',
      outcome: 'Completed',
      timestamp: now,
    });

    return updated;
  }

  async updateStatus(followupId, status) {
    const current = await db.getById(STORES.FOLLOWUPS, followupId);
    if (!current) throw new Error('Follow-up not found.');

    const now = new Date().toISOString();
    const updated = {
      ...current,
      status,
      completedAt: status === 'Completed' ? now : current.completedAt,
    };
    await db.put(STORES.FOLLOWUPS, updated);

    await activityManager.logActivity({
      customerId: current.customerId,
      type: ACTIVITY_TYPES.FOLLOWUP,
      title: `Follow-up ${status.toLowerCase()} (${current.action})`,
      description: current.notes || `Marked ${status.toLowerCase()}.`,
      outcome: status,
      timestamp: now,
    });

    return updated;
  }
}

export const followupManager = new FollowupManager();
