/**
 * Appointment Manager: CRUD for appointments, Today/Tomorrow/Upcoming/Past grouping,
 * and monthly calendar grid generation.
 */
import { db, STORES } from './database.js';
import { activityManager, ACTIVITY_TYPES } from './activity-manager.js';
import { addDaysISO, generateUniqueId, todayISO } from './utility.js';

export function categorizeAppointment(appointment, referenceDate = todayISO()) {
  const tomorrow = addDaysISO(referenceDate, 1);
  if (!appointment || !appointment.date) return 'upcoming';
  if (appointment.date < referenceDate || appointment.status === 'Completed' || appointment.status === 'Cancelled') {
    return 'past';
  }
  if (appointment.date === referenceDate) return 'today';
  if (appointment.date === tomorrow) return 'tomorrow';
  return 'upcoming';
}

export function buildAppointmentBuckets(appointments = [], customers = [], referenceDate = todayISO()) {
  const customerMap = new Map(customers.map((c) => [c.id, c]));
  const enriched = appointments
    .map((a) => {
      const customer = customerMap.get(a.customerId) || null;
      return {
        ...a,
        bucket: categorizeAppointment(a, referenceDate),
        customer,
        customerName: customer ? customer.name : a.customerId,
        mobile: customer ? customer.mobile : '',
      };
    })
    .sort((a, b) => `${a.date} ${a.time || '00:00'}`.localeCompare(`${b.date} ${b.time || '00:00'}`));

  return {
    all: enriched,
    today: enriched.filter((a) => a.bucket === 'today' && a.status !== 'Cancelled' && a.status !== 'Completed'),
    tomorrow: enriched.filter((a) => a.bucket === 'tomorrow' && a.status !== 'Cancelled' && a.status !== 'Completed'),
    upcoming: enriched.filter((a) => (a.bucket === 'upcoming' || a.bucket === 'tomorrow') && a.status !== 'Cancelled' && a.status !== 'Completed'),
    past: enriched.filter((a) => a.bucket === 'past'),
    scheduled: enriched.filter((a) => (a.status || 'Scheduled') === 'Scheduled'),
    completed: enriched.filter((a) => a.status === 'Completed'),
    cancelled: enriched.filter((a) => a.status === 'Cancelled'),
    rescheduled: enriched.filter((a) => a.status === 'Rescheduled'),
  };
}

export function generateCalendarMatrix(year, monthIndex) {
  // monthIndex: 0-11
  const firstDay = new Date(year, monthIndex, 1);
  const startWeekday = firstDay.getDay(); // 0=Sun
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  const cells = [];
  for (let i = 0; i < startWeekday; i++) {
    cells.push({ date: null, day: null, inMonth: false });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    cells.push({ date: iso, day: d, inMonth: true });
  }
  while (cells.length % 7 !== 0) {
    cells.push({ date: null, day: null, inMonth: false });
  }
  return cells;
}

export class AppointmentManager {
  async getAllAppointments() {
    return db.getAll(STORES.APPOINTMENTS);
  }

  async saveAppointment(input) {
    if (!input.customerId) throw new Error('Customer is required.');
    if (!input.date) throw new Error('Appointment date is required.');
    if (!input.time) throw new Error('Appointment time is required.');
    if (!String(input.purpose || '').trim()) throw new Error('Meeting purpose is required.');

    const now = new Date().toISOString();
    const isEdit = Boolean(input.id);
    const existing = isEdit ? await db.getById(STORES.APPOINTMENTS, input.id) : null;

    const record = {
      id: isEdit ? input.id : generateUniqueId('APT'),
      customerId: input.customerId,
      date: input.date,
      time: input.time,
      location: String(input.location || '').trim(),
      purpose: String(input.purpose || '').trim(),
      notes: String(input.notes || '').trim(),
      status: input.status || (existing ? existing.status : 'Scheduled'),
      createdAt: existing ? existing.createdAt : now,
      updatedAt: now,
    };

    await db.put(STORES.APPOINTMENTS, record);

    await activityManager.logActivity({
      customerId: record.customerId,
      type: ACTIVITY_TYPES.APPOINTMENT,
      title: isEdit ? `Appointment updated (${record.date})` : `Appointment booked (${record.date} ${record.time})`,
      description: `${record.purpose}${record.location ? ` @ ${record.location}` : ''}`,
      outcome: record.status,
      timestamp: now,
    });

    return record;
  }

  async updateStatus(id, status) {
    const current = await db.getById(STORES.APPOINTMENTS, id);
    if (!current) throw new Error('Appointment not found.');
    const now = new Date().toISOString();
    const updated = { ...current, status, updatedAt: now };
    await db.put(STORES.APPOINTMENTS, updated);

    await activityManager.logActivity({
      customerId: current.customerId,
      type: ACTIVITY_TYPES.APPOINTMENT,
      title: `Appointment ${status.toLowerCase()}`,
      description: `${current.purpose} (${current.date} ${current.time})`,
      outcome: status,
      timestamp: now,
    });

    return updated;
  }
}

export const appointmentManager = new AppointmentManager();
