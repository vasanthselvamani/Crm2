/**
 * Dashboard Manager: computes KPIs, monthly acquisition chart data, and recent activity feed.
 */
import { todayISO } from './utility.js';
import { buildFollowupBuckets } from './followup-manager.js';
import { buildAppointmentBuckets } from './appointment-manager.js';

export function computeMonthlyAcquisition(customers = [], monthsCount = 6, nowDate = new Date()) {
  const buckets = [];
  for (let i = monthsCount - 1; i >= 0; i--) {
    const d = new Date(nowDate.getFullYear(), nowDate.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
    buckets.push({ key, label, total: 0, converted: 0 });
  }

  const map = new Map(buckets.map((b) => [b.key, b]));
  for (const c of customers) {
    if (c.archived) continue;
    const dateStr = c.enquiryDate || (c.createdAt ? c.createdAt.slice(0, 10) : '');
    const key = dateStr.slice(0, 7);
    const bucket = map.get(key);
    if (bucket) {
      bucket.total += 1;
      if (c.status === 'Converted') bucket.converted += 1;
    }
  }
  return buckets;
}

export function computeDashboardMetrics({
  customers = [],
  activities = [],
  appointments = [],
  followups = [],
  referenceDate = todayISO(),
}) {
  const activeCustomers = customers.filter((c) => !c.archived);

  const followupBuckets = buildFollowupBuckets(followups, customers, activities, referenceDate);
  const appointmentBuckets = buildAppointmentBuckets(appointments, customers, referenceDate);

  const counts = {
    totalCustomers: activeCustomers.length,
    newCustomers: activeCustomers.filter((c) => c.status === 'New').length,
    interestedCustomers: activeCustomers.filter((c) => c.status === 'Interested').length,
    pendingCustomers: activeCustomers.filter((c) => c.status === 'Call Back' || c.status === 'Pending').length,
    convertedCustomers: activeCustomers.filter((c) => c.status === 'Converted').length,
    rejectedCustomers: activeCustomers.filter((c) => c.status === 'Not Interested' || c.status === 'Rejected').length,
    todayFollowups: followupBuckets.today.length,
    overdueFollowups: followupBuckets.overdue.length,
    todayAppointments: appointmentBuckets.today.length,
    archivedCustomers: customers.filter((c) => c.archived).length,
  };

  const customerMap = new Map(customers.map((c) => [c.id, c]));
  const recentActivities = activities.slice(0, 8).map((a) => ({
    ...a,
    customerName: customerMap.get(a.customerId)?.name || a.customerId,
  }));

  const monthlyAcquisition = computeMonthlyAcquisition(customers, 6);

  return {
    counts,
    recentActivities,
    monthlyAcquisition,
    todayFollowupList: followupBuckets.today.slice(0, 5),
    overdueFollowupList: followupBuckets.overdue.slice(0, 5),
    todayAppointmentList: appointmentBuckets.today.slice(0, 5),
  };
}
