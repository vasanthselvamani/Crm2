import test from 'node:test';
import assert from 'node:assert/strict';

import {
  formatTelUri,
  generateNextCustomerId,
  normalizePhone,
  phoneCompareKey,
  sanitizeCsvCell,
  validatePhone,
} from '../js/utility.js';
import {
  CUSTOMER_CSV_HEADERS,
  parseCsv,
  serializeToCsv,
  validateCustomerCsvImport,
} from '../js/csv-manager.js';
import {
  filterAndSortCustomers,
  findDuplicateMobile,
  paginateItems,
  validateCustomerInput,
} from '../js/customer-manager.js';
import { buildCallAction } from '../js/calling-manager.js';
import {
  buildWhatsAppUrl,
  interpolateMessageTemplate,
} from '../js/whatsapp-manager.js';
import { mapFeedbackToCustomerStatus, validateFeedbackInput } from '../js/feedback-manager.js';
import {
  buildFollowupBuckets,
  categorizeFollowup,
} from '../js/followup-manager.js';
import {
  buildAppointmentBuckets,
  categorizeAppointment,
  generateCalendarMatrix,
} from '../js/appointment-manager.js';
import { computeDashboardMetrics } from '../js/dashboard-manager.js';
import { generateReportData, REPORT_TYPES } from '../js/report-manager.js';
import { DEFAULT_CONFIG } from '../js/json-manager.js';

test('Customer ID generation creates zero-padded sequential IDs', () => {
  assert.equal(generateNextCustomerId([]), 'CUS0001');
  assert.equal(
    generateNextCustomerId([{ id: 'CUS0001' }, { id: 'CUS0009' }]),
    'CUS0010'
  );
});

test('Phone validation, normalization, tel URI, and duplicate detection work accurately', () => {
  assert.equal(validatePhone('+91 98765 43210'), true);
  assert.equal(validatePhone('12345'), false);
  assert.equal(normalizePhone('+91 98765-43210'), '+919876543210');
  assert.equal(phoneCompareKey('9876543210'), phoneCompareKey('+91 98765 43210'));
  assert.equal(formatTelUri('9876543210', '+91'), 'tel:+919876543210');

  const call = buildCallAction('9876543210', '+91');
  assert.equal(call.valid, true);
  assert.equal(call.uri, 'tel:+919876543210');

  const existing = [{ id: 'CUS0001', name: 'Asha', mobile: '+919876543210' }];
  const dup = findDuplicateMobile(existing, '9876543210');
  assert.equal(dup?.id, 'CUS0001');
  assert.equal(findDuplicateMobile(existing, '9876543210', 'CUS0001'), null);
});

test('Customer input validation enforces required fields and email format', () => {
  const invalid = validateCustomerInput({ name: '', mobile: '123', email: 'bad' });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.name);
  assert.ok(invalid.errors.mobile);
  assert.ok(invalid.errors.email);

  const valid = validateCustomerInput({
    name: 'Rohan Mehta',
    mobile: '+919876543210',
    email: 'rohan@example.com',
  });
  assert.equal(valid.valid, true);
});

test('CSV serialization, parsing, formula protection, and import validation', () => {
  assert.equal(sanitizeCsvCell('=CMD()'), "'=CMD()");
  const rows = [
    {
      id: 'CUS0001',
      name: 'Meera, "Lead"',
      businessName: 'Meera Exports Pvt Ltd',
      mobile: '+919876543210',
      whatsapp: '+919876543210',
      email: 'meera@example.com',
      address: 'Line 1\nLine 2',
      customerType: 'Business',
      enquirySource: 'Branch',
      enquiryDate: '2026-12-16',
      status: 'New',
      assignedPerson: 'Priya',
      nextFollowupDate: '2026-12-18',
      remarks: 'Asked for quote',
      archived: false,
      createdAt: '2026-12-16T08:00:00Z',
      updatedAt: '2026-12-16T08:00:00Z',
    },
  ];
  const csv = serializeToCsv(CUSTOMER_CSV_HEADERS, rows);
  const parsed = parseCsv(csv);
  assert.equal(parsed.rows.length, 1);
  assert.equal(parsed.rows[0].name, 'Meera, "Lead"');
  assert.equal(parsed.rows[0].businessName, 'Meera Exports Pvt Ltd');
  assert.equal(parsed.rows[0].enquirySource, 'Branch');
  assert.equal(parsed.rows[0].address, 'Line 1\nLine 2');

  const check = validateCustomerCsvImport(parsed);
  assert.equal(check.valid, true);
  assert.equal(check.records.length, 1);

  const defaultCheck = validateCustomerCsvImport({
    headers: ['name', 'mobile'],
    rows: [{ name: 'Default Source', mobile: '+919800000099' }],
  });
  assert.equal(defaultCheck.records[0].customerType, 'Business');
  assert.equal(defaultCheck.records[0].enquirySource, 'Branch');
});

test('WhatsApp template interpolation and Click-to-Chat URL encoding', () => {
  const body =
    'Hi {Name}, welcome to {BusinessName} on {Date}. Appt: {AppointmentDate}. Reach: {Mobile}.';
  const rendered = interpolateMessageTemplate(
    body,
    { name: 'Karan', mobile: '+919811122233' },
    { businessName: 'Northstar Advisory', date: '2026-12-16', appointmentDate: '2026-12-18' }
  );
  assert.ok(rendered.includes('Hi Karan'));
  assert.ok(rendered.includes('Northstar Advisory'));
  assert.ok(rendered.includes('+919811122233'));

  const wa = buildWhatsAppUrl('9811122233', rendered, '91');
  assert.equal(wa.valid, true);
  assert.ok(wa.url.startsWith('https://wa.me/919811122233?text='));
});

test('Feedback status mapping, required remarks, follow-up buckets, and appointment calendar matrix', () => {
  assert.equal(mapFeedbackToCustomerStatus('Interested', 'New'), 'Interested');
  assert.equal(mapFeedbackToCustomerStatus('Not Interested', 'New'), 'Not Interested');
  assert.equal(mapFeedbackToCustomerStatus('Call Back', 'New'), 'Call Back');
  assert.equal(mapFeedbackToCustomerStatus('No Answer', 'New'), 'No Answer');
  assert.equal(mapFeedbackToCustomerStatus('Visit Cus', 'New'), 'Visit Cus');
  assert.equal(mapFeedbackToCustomerStatus('Meeting Required', 'New'), 'Visit Cus');
  assert.equal(mapFeedbackToCustomerStatus('Converted', 'Interested'), 'Converted');
  assert.equal(mapFeedbackToCustomerStatus('Rejected', 'Call Back'), 'Not Interested');

  const missingOutcome = validateFeedbackInput({ outcome: '', remarks: '' });
  assert.equal(missingOutcome.valid, false);
  assert.ok(missingOutcome.errors.outcome);
  assert.equal(validateFeedbackInput({ outcome: 'Call Back', remarks: '   ' }).valid, true);
  assert.equal(validateFeedbackInput({ outcome: 'Not Interested', remarks: 'Already using another provider' }).valid, true);

  assert.equal(categorizeFollowup({ dueDate: '2026-12-15', status: 'Pending' }, '2026-12-16'), 'overdue');
  assert.equal(categorizeFollowup({ dueDate: '2026-12-16', status: 'Pending' }, '2026-12-16'), 'today');
  assert.equal(categorizeFollowup({ dueDate: '2026-12-20', status: 'Pending' }, '2026-12-16'), 'upcoming');
  assert.equal(categorizeFollowup({ dueDate: '2026-12-15', status: 'Completed' }, '2026-12-16'), 'completed');

  assert.equal(categorizeAppointment({ date: '2026-12-16', status: 'Scheduled' }, '2026-12-16'), 'today');
  assert.equal(categorizeAppointment({ date: '2026-12-17', status: 'Scheduled' }, '2026-12-16'), 'tomorrow');

  const matrix = generateCalendarMatrix(2026, 11); // December 2026
  const inMonthDays = matrix.filter((c) => c.inMonth);
  assert.equal(inMonthDays.length, 31);
});

test('Dashboard metrics, filtering/pagination, and all 9 report types', () => {
  const customers = [
    { id: 'CUS0001', name: 'Asha', mobile: '+919800000001', status: 'New', enquirySource: 'Branch', customerType: 'Business', enquiryDate: '2026-12-16', archived: false },
    { id: 'CUS0002', name: 'Vikram', mobile: '+919800000002', status: 'Call Back', enquirySource: 'Own Source', customerType: 'Salary', enquiryDate: '2026-12-16', archived: false },
    { id: 'CUS0003', name: 'Meera', mobile: '+919800000004', status: 'Not Interested', enquirySource: 'Branch', customerType: 'Business', enquiryDate: '2026-12-16', archived: false },
    { id: 'CUS0004', name: 'Old', mobile: '+919800000003', status: 'Rejected', enquirySource: 'Branch', customerType: 'Business', enquiryDate: '2026-11-01', archived: true },
  ];
  assert.deepEqual(DEFAULT_CONFIG.customerTypes, ['Business', 'Salary']);
  assert.deepEqual(DEFAULT_CONFIG.enquirySources, ['Branch', 'Own Source']);
  assert.deepEqual(DEFAULT_CONFIG.customerStatuses, [
    'Interested',
    'Not Interested',
    'Call Back',
    'No Answer',
    'Visit Cus',
    'Converted',
  ]);

  const followups = [
    { id: 'F1', customerId: 'CUS0001', dueDate: '2026-12-15', dueTime: '10:00', action: 'Call', status: 'Pending' },
    { id: 'F2', customerId: 'CUS0002', dueDate: '2026-12-16', dueTime: '11:00', action: 'Demo', status: 'Pending' },
  ];
  const appointments = [
    { id: 'A1', customerId: 'CUS0001', date: '2026-12-16', time: '14:00', purpose: 'Consult', status: 'Scheduled' },
  ];

  const metrics = computeDashboardMetrics({ customers, activities: [], appointments, followups, referenceDate: '2026-12-16' });
  assert.equal(metrics.counts.totalCustomers, 3);
  assert.equal(metrics.counts.newCustomers, 1);
  assert.equal(metrics.counts.pendingCustomers, 1);
  assert.equal(metrics.counts.rejectedCustomers, 1);
  assert.equal(metrics.counts.overdueFollowups, 1);
  assert.equal(metrics.counts.todayFollowups, 1);
  assert.equal(metrics.counts.todayAppointments, 1);

  const filtered = filterAndSortCustomers(customers, { search: 'asha', showArchived: false });
  assert.equal(filtered.length, 1);
  const byOwnSource = filterAndSortCustomers(customers, { source: 'Own Source', showArchived: false });
  assert.equal(byOwnSource.length, 1);
  assert.equal(byOwnSource[0].id, 'CUS0002');
  const dialActivities = [{ customerId: 'CUS0001', type: 'call' }];
  const dialedOnly = filterAndSortCustomers(customers, { dialStatus: 'dialed', activities: dialActivities, showArchived: false });
  assert.equal(dialedOnly.length, 1);
  assert.equal(dialedOnly[0].id, 'CUS0001');
  const nonDialOnly = filterAndSortCustomers(customers, { dialStatus: 'non_dial', activities: dialActivities, showArchived: false });
  assert.equal(nonDialOnly.length, 2);
  assert.equal(nonDialOnly.some((c) => c.id === 'CUS0001'), false);
  const page = paginateItems(filtered, 1, 10);
  assert.equal(page.totalPages, 1);

  assert.deepEqual(DEFAULT_CONFIG.followupStatuses, [
    'Scheduled',
    'Completed',
    'Cancelled',
    'Rescheduled',
  ]);

  const buckets = buildFollowupBuckets(
    [
      ...followups,
      { id: 'F3', customerId: 'CUS0001', dueDate: '2026-12-17', dueTime: '09:00', action: 'Meet', status: 'Completed', lastFeedback: 'Interested' },
      { id: 'F4', customerId: 'CUS0002', dueDate: '2026-12-18', dueTime: '12:00', action: 'Call', status: 'Cancelled' },
      { id: 'F5', customerId: 'CUS0003', dueDate: '2026-12-19', dueTime: '15:00', action: 'Call', status: 'Rescheduled' },
    ],
    customers,
    [],
    '2026-12-16'
  );
  assert.equal(buckets.overdue.length, 1);
  assert.equal(buckets.scheduled.length, 2);
  assert.equal(buckets.completed.length, 1);
  assert.equal(buckets.cancelled.length, 1);
  assert.equal(buckets.rescheduled.length, 1);
  assert.equal(buckets.interested.length, 1);
  assert.equal(buckets.call_back.length, 2);
  assert.equal(buckets.not_interested.length, 1);

  const aptBuckets = buildAppointmentBuckets(
    [
      ...appointments,
      { id: 'A2', customerId: 'CUS0002', date: '2026-12-17', time: '10:00', purpose: 'Follow-up', status: 'Completed' },
      { id: 'A3', customerId: 'CUS0002', date: '2026-12-18', time: '11:00', purpose: 'Demo', status: 'Cancelled' },
      { id: 'A4', customerId: 'CUS0002', date: '2026-12-19', time: '15:00', purpose: 'Review', status: 'Rescheduled' },
    ],
    customers,
    '2026-12-16'
  );
  assert.equal(aptBuckets.scheduled.length, 1);
  assert.equal(aptBuckets.completed.length, 1);
  assert.equal(aptBuckets.cancelled.length, 1);
  assert.equal(aptBuckets.rescheduled.length, 1);

  const totalReport = generateReportData(
    'total',
    {
      customers: [{ ...customers[0], remarks: 'Initial remark' }, customers[1]],
      activities: [
        { customerId: 'CUS0002', type: 'feedback', outcome: 'Call Back', description: 'Call at 5 PM', timestamp: '2026-12-16T10:00:00Z' },
      ],
      appointments,
      followups,
    },
    '2026-12-16'
  );
  assert.equal(totalReport.headers[6], 'feedback');
  assert.equal(totalReport.headers.includes('enquiryDate'), false);
  assert.equal(totalReport.headers.includes('assignedPerson'), false);
  assert.equal(totalReport.rows[0].feedback, 'Initial remark');
  assert.equal(totalReport.rows[1].feedback, 'Call Back: Call at 5 PM');

  for (const r of REPORT_TYPES) {
    const data = generateReportData(r.id, { customers, activities: [], appointments, followups }, '2026-12-16');
    assert.ok(data.title);
    assert.ok(Array.isArray(data.headers));
    assert.ok(Array.isArray(data.rows));
  }
});
