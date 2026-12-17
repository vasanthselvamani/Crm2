/**
 * Report Manager: generates 9 operational CRM reports, CSV exports, and printable summaries.
 */
import { serializeToCsv, saveTextFile } from './csv-manager.js';
import { todayISO } from './utility.js';

export const REPORT_TYPES = [
  { id: 'total', label: 'Total Customer Report' },
  { id: 'daily', label: 'Daily Customer Report' },
  { id: 'monthly', label: 'Monthly Customer Report' },
  { id: 'status', label: 'Status-wise Report' },
  { id: 'source', label: 'Enquiry-source Report' },
  { id: 'converted', label: 'Converted Customer Report' },
  { id: 'followup', label: 'Follow-up Performance Report' },
  { id: 'appointment', label: 'Appointment Report' },
  { id: 'activity', label: 'Activity Report' },
];

export function generateReportData(reportType, { customers = [], activities = [], appointments = [], followups = [] }, referenceDate = todayISO()) {
  const active = customers.filter((c) => !c.archived);
  const customerMap = new Map(customers.map((c) => [c.id, c]));

  switch (reportType) {
    case 'total': {
      const latestFeedbackByCustomer = new Map();
      const sortedActivities = [...activities].sort(
        (a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime()
      );
      for (const act of sortedActivities) {
        if (act.type === 'feedback' && !latestFeedbackByCustomer.has(act.customerId)) {
          latestFeedbackByCustomer.set(act.customerId, act);
        }
      }
      const rows = active.map((c) => {
        const fb = latestFeedbackByCustomer.get(c.id);
        const feedback = fb
          ? `${fb.outcome || fb.title || ''}${fb.description ? `${fb.outcome ? ': ' : ''}${fb.description}` : ''}`
          : (c.remarks || '');
        return {
          ...c,
          feedback,
        };
      });
      return {
        title: 'Total Customer Report',
        headers: ['id', 'name', 'businessName', 'mobile', 'customerType', 'enquirySource', 'feedback', 'status'],
        rows,
        summary: `${active.length} active customer(s)`,
      };
    }
    case 'daily': {
      const rows = active.filter((c) => c.enquiryDate === referenceDate);
      return {
        title: `Daily Customer Report (${referenceDate})`,
        headers: ['id', 'name', 'mobile', 'enquirySource', 'status', 'assignedPerson', 'remarks'],
        rows,
        summary: `${rows.length} customer(s) recorded on ${referenceDate}`,
      };
    }
    case 'monthly': {
      const currentMonth = referenceDate.slice(0, 7);
      const byMonth = new Map();
      for (const c of active) {
        const month = (c.enquiryDate || c.createdAt?.slice(0, 10) || '').slice(0, 7) || 'Unknown';
        if (!byMonth.has(month)) {
          byMonth.set(month, { month, total: 0, newCount: 0, interested: 0, converted: 0, rejected: 0 });
        }
        const entry = byMonth.get(month);
        entry.total += 1;
        if (c.status === 'New') entry.newCount += 1;
        if (c.status === 'Interested') entry.interested += 1;
        if (c.status === 'Converted') entry.converted += 1;
        if (c.status === 'Rejected') entry.rejected += 1;
      }
      const rows = Array.from(byMonth.values()).sort((a, b) => b.month.localeCompare(a.month));
      return {
        title: 'Monthly Customer Report',
        headers: ['month', 'total', 'newCount', 'interested', 'converted', 'rejected'],
        rows,
        summary: `Current month (${currentMonth}): ${active.filter((c) => (c.enquiryDate || '').startsWith(currentMonth)).length} enquiries`,
      };
    }
    case 'status': {
      const map = new Map();
      for (const c of active) {
        const k = c.status || 'Unknown';
        map.set(k, (map.get(k) || 0) + 1);
      }
      const rows = Array.from(map.entries()).map(([status, count]) => ({
        status,
        count,
        share: active.length ? `${Math.round((count / active.length) * 100)}%` : '0%',
      }));
      return {
        title: 'Status-wise Customer Report',
        headers: ['status', 'count', 'share'],
        rows,
        summary: `Distribution across ${rows.length} statuses`,
      };
    }
    case 'source': {
      const map = new Map();
      for (const c of active) {
        const k = c.enquirySource || 'Unknown';
        if (!map.has(k)) map.set(k, { enquirySource: k, total: 0, converted: 0 });
        const item = map.get(k);
        item.total += 1;
        if (c.status === 'Converted') item.converted += 1;
      }
      const rows = Array.from(map.values()).map((r) => ({
        ...r,
        conversionRate: r.total ? `${Math.round((r.converted / r.total) * 100)}%` : '0%',
      }));
      return {
        title: 'Enquiry-source Report',
        headers: ['enquirySource', 'total', 'converted', 'conversionRate'],
        rows,
        summary: `Breakdown across ${rows.length} enquiry channels`,
      };
    }
    case 'converted': {
      const rows = active.filter((c) => c.status === 'Converted');
      return {
        title: 'Converted Customer Report',
        headers: ['id', 'name', 'mobile', 'customerType', 'enquirySource', 'enquiryDate', 'assignedPerson'],
        rows,
        summary: `${rows.length} converted customer(s)`,
      };
    }
    case 'followup': {
      const rows = followups.map((f) => ({
        id: f.id,
        customerName: customerMap.get(f.customerId)?.name || f.customerId,
        dueDate: f.dueDate,
        dueTime: f.dueTime,
        action: f.action,
        status: f.status,
        lastFeedback: f.lastFeedback || '—',
      }));
      const completed = followups.filter((f) => f.status === 'Completed').length;
      return {
        title: 'Follow-up Performance Report',
        headers: ['id', 'customerName', 'dueDate', 'dueTime', 'action', 'status', 'lastFeedback'],
        rows,
        summary: `${completed} of ${followups.length} follow-up(s) completed`,
      };
    }
    case 'appointment': {
      const rows = appointments.map((a) => ({
        id: a.id,
        customerName: customerMap.get(a.customerId)?.name || a.customerId,
        date: a.date,
        time: a.time,
        location: a.location || '—',
        purpose: a.purpose,
        status: a.status,
      }));
      return {
        title: 'Appointment Report',
        headers: ['id', 'customerName', 'date', 'time', 'location', 'purpose', 'status'],
        rows,
        summary: `${appointments.length} total appointment(s)`,
      };
    }
    case 'activity':
    default: {
      const rows = activities.map((a) => ({
        timestamp: a.timestamp ? a.timestamp.slice(0, 16).replace('T', ' ') : '—',
        customerName: customerMap.get(a.customerId)?.name || a.customerId,
        type: a.type,
        title: a.title,
        outcome: a.outcome || '—',
        description: a.description || '—',
      }));
      return {
        title: 'Customer Activity Report',
        headers: ['timestamp', 'customerName', 'type', 'title', 'outcome', 'description'],
        rows,
        summary: `${activities.length} logged interaction(s)`,
      };
    }
  }
}

export class ReportManager {
  async exportReportCsv(reportType, dataset) {
    const report = generateReportData(reportType, dataset);
    const csv = serializeToCsv(report.headers, report.rows);
    return saveTextFile(`report-${reportType}-${todayISO()}.csv`, csv, 'text/csv;charset=utf-8');
  }
}

export const reportManager = new ReportManager();
