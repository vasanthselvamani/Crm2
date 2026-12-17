/**
 * Appointments View Renderer: Monthly Calendar + Today's/Tomorrow's/Upcoming/Past Agenda.
 */
import { escapeHTML, formatDisplayDate, getStatusCssToken, todayISO } from '../utility.js';
import { generateCalendarMatrix } from '../appointment-manager.js';
import { ICONS } from '../ui-icons.js';

export function renderAppointmentsView({
  buckets,
  activeTab = 'scheduled',
  calendarYear,
  calendarMonth,
  selectedDate = null,
}) {
  const today = todayISO();
  const cells = generateCalendarMatrix(calendarYear, calendarMonth);
  const monthLabel = new Date(calendarYear, calendarMonth, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const countByDate = new Map();
  for (const apt of buckets.all) {
    if (apt.status === 'Cancelled') continue;
    countByDate.set(apt.date, (countByDate.get(apt.date) || 0) + 1);
  }

  const calendarCellsHtml = cells
    .map((cell) => {
      if (!cell.inMonth) {
        return `<div class="calendar-cell muted" aria-hidden="true"></div>`;
      }
      const count = countByDate.get(cell.date) || 0;
      const isToday = cell.date === today;
      const isSelected = cell.date === selectedDate;
      return `
        <button type="button" class="calendar-cell ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''}" data-calendar-date="${cell.date}">
          <span class="mono">${cell.day}</span>
          ${count > 0 ? `<span class="calendar-count">${count} apt</span>` : ''}
        </button>`;
    })
    .join('');

  const tabs = [
    { key: 'scheduled', label: 'Scheduled', count: (buckets.scheduled || []).length },
    { key: 'completed', label: 'Completed', count: (buckets.completed || []).length },
    { key: 'cancelled', label: 'Cancelled', count: (buckets.cancelled || []).length },
    { key: 'rescheduled', label: 'Rescheduled', count: (buckets.rescheduled || []).length },
  ];

  const currentTab = tabs.some((t) => t.key === activeTab) ? activeTab : 'scheduled';

  const list = selectedDate
    ? buckets.all.filter((a) => a.date === selectedDate)
    : buckets[currentTab] || [];

  const listTitle = selectedDate
    ? `Appointments on ${formatDisplayDate(selectedDate)}`
    : `${tabs.find((t) => t.key === currentTab)?.label || 'Scheduled'} Appointments`;

  const agendaHtml =
    list.length > 0
      ? `<div class="feed-list">
          ${list
            .map(
              (apt) => `
            <div class="feed-row" style="flex-direction: column; align-items: stretch;">
              <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 10px;">
                <div>
                  <button type="button" class="table-link-btn" data-open-profile="${escapeHTML(apt.customerId)}">${escapeHTML(apt.customerName)}</button>
                  <div class="meta-line">
                    <span class="mono">${escapeHTML(formatDisplayDate(apt.date))} · ${escapeHTML(apt.time)}</span>
                    ${apt.location ? `<span aria-hidden="true">·</span><span>${escapeHTML(apt.location)}</span>` : ''}
                  </div>
                </div>
                <span class="status-label status-${getStatusCssToken(apt.status)}">${escapeHTML(apt.status)}</span>
              </div>
              <p class="feed-desc">${escapeHTML(apt.purpose)}${apt.notes ? ` — ${escapeHTML(apt.notes)}` : ''}</p>
              <div class="customer-card-actions">
                <button type="button" class="btn btn-sm" data-edit-appointment="${escapeHTML(apt.id)}">Edit</button>
                ${
                  apt.status === 'Scheduled' || apt.status === 'Rescheduled'
                    ? `<button type="button" class="btn btn-sm btn-primary" data-complete-appointment="${escapeHTML(apt.id)}">Complete</button>
                       <button type="button" class="btn btn-sm btn-danger" data-cancel-appointment="${escapeHTML(apt.id)}">Cancel</button>`
                    : ''
                }
              </div>
            </div>`
            )
            .join('')}
        </div>`
      : `<div class="empty-state">
          <h3>No appointments found</h3>
          <p>Book a customer consultation or select another date on the calendar.</p>
          <button type="button" class="btn btn-primary" data-book-appointment="">Book Appointment</button>
        </div>`;

  return `
    <div class="section-header">
      <div>
        <h2 class="section-title">Appointments &amp; Calendar</h2>
        <p class="section-subtitle">Schedule customer meetings, track attendance, and trigger local reminders</p>
      </div>
      <div class="profile-actions">
        <button type="button" class="btn btn-sm" id="enable-reminders-btn">Enable Reminders</button>
        <button type="button" class="btn btn-sm btn-primary" data-book-appointment="">
          ${ICONS.plus}
          <span>Book Appointment</span>
        </button>
      </div>
    </div>

    <div class="appointments-layout">
      <section class="surface-card">
        <div class="calendar-header">
          <button type="button" class="btn btn-sm" id="cal-prev-month" aria-label="Previous month">&larr;</button>
          <h3>${escapeHTML(monthLabel)}</h3>
          <button type="button" class="btn btn-sm" id="cal-next-month" aria-label="Next month">&rarr;</button>
        </div>
        <div class="calendar-weekdays" aria-hidden="true">
          <span class="calendar-weekday">Sun</span>
          <span class="calendar-weekday">Mon</span>
          <span class="calendar-weekday">Tue</span>
          <span class="calendar-weekday">Wed</span>
          <span class="calendar-weekday">Thu</span>
          <span class="calendar-weekday">Fri</span>
          <span class="calendar-weekday">Sat</span>
        </div>
        <div class="calendar-grid">${calendarCellsHtml}</div>
        ${selectedDate ? `<div style="margin-top: 12px;"><button type="button" class="btn btn-sm" id="cal-clear-date">Clear Selected Date</button></div>` : ''}
      </section>

      <section class="surface-card">
        <div class="section-header">
          <h3 class="section-title">${escapeHTML(listTitle)}</h3>
        </div>
        ${
          !selectedDate
            ? `<div class="segmented-bar" style="margin-bottom: 16px;">
                ${tabs
                  .map(
                    (t) => `<button type="button" class="segmented-btn ${currentTab === t.key ? 'active' : ''}" data-appointment-tab="${t.key}">${escapeHTML(t.label)} (${t.count})</button>`
                  )
                  .join('')}
              </div>`
            : ''
        }
        ${agendaHtml}
      </section>
    </div>
  `;
}
