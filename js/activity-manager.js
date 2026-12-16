/**
 * Activity Manager: records and queries chronological customer interactions.
 */
import { db, STORES } from './database.js';
import { generateUniqueId } from './utility.js';

export const ACTIVITY_TYPES = {
  CUSTOMER_CREATED: 'customer_created',
  CUSTOMER_UPDATED: 'customer_updated',
  CUSTOMER_ARCHIVED: 'customer_archived',
  CUSTOMER_RESTORED: 'customer_restored',
  CALL: 'call',
  WHATSAPP: 'whatsapp',
  FEEDBACK: 'feedback',
  APPOINTMENT: 'appointment',
  FOLLOWUP: 'followup',
  NOTE: 'note',
};

export function createActivityRecord({
  customerId,
  type,
  title,
  description = '',
  outcome = '',
  timestamp = new Date().toISOString(),
  meta = {},
}) {
  return {
    id: generateUniqueId('ACT'),
    customerId,
    type,
    title,
    description,
    outcome,
    timestamp,
    meta,
  };
}

export function sortActivitiesChronological(activities = [], descending = true) {
  return [...activities].sort((a, b) => {
    const tA = new Date(a.timestamp || 0).getTime();
    const tB = new Date(b.timestamp || 0).getTime();
    return descending ? tB - tA : tA - tB;
  });
}

export class ActivityManager {
  async logActivity(entry) {
    const record = createActivityRecord(entry);
    await db.put(STORES.ACTIVITIES, record);
    return record;
  }

  async getAllActivities() {
    const list = await db.getAll(STORES.ACTIVITIES);
    return sortActivitiesChronological(list, true);
  }

  async getCustomerActivities(customerId, filterType = 'all') {
    const list = await db.getByIndex(STORES.ACTIVITIES, 'customerId', customerId);
    const filtered =
      filterType && filterType !== 'all'
        ? list.filter((a) => a.type === filterType)
        : list;
    return sortActivitiesChronological(filtered, true);
  }
}

export const activityManager = new ActivityManager();
