/**
 * Dashboard View Renderer
 */
import { escapeHTML, formatDisplayDateTime, getStatusCssToken } from '../utility.js';
import { ICONS } from '../ui-icons.js';

export function renderDashboardView(metrics) {
  const { counts, recentActivities, monthlyAcquisition, todayFollowupList, overdueFollowupList, todayAppointmentList } = metrics;
  const maxBar = Math.max(1, ...monthlyAcquisition.map((m) => m.total));

  const pipelineKpis = [
    { label: 'Total Customers', value: counts.totalCustomers, foot: `${counts.archivedCustomers} archived`, nav: 'customers', filter: 'all', tone: '' },
    { label: 'New Customers', value: counts.newCustomers, foot: 'Fresh enquiries', nav: 'customers', filter: 'New', tone: 'kpi-value-info' },
    { label: 'Interested', value: counts.interestedCustomers, foot: 'Warm pipeline', nav: 'customers', filter: 'Interested', tone: 'kpi-value-info' },
    { label: 'Call Back', value: counts.pendingCustomers, foot: 'Follow-up call needed', nav: 'customers', filter: 'Call Back', tone: 'kpi-value-warning' },
    { label: 'Converted', value: counts.convertedCustomers, foot: 'Closed won', nav: 'customers', filter: 'Converted', tone: 'kpi-value-success' },
    { label: 'Not Interested', value: counts.rejectedCustomers, foot: 'Closed lost', nav: 'customers', filter: 'Not Interested', tone: 'kpi-value-danger' },
  ];

  const actionKpis = [
    { label: "Today's Follow-ups", value: counts.todayFollowups, foot: 'Due today', nav: 'followups', filter: 'today', tone: 'kpi-value-info' },
    { label: 'Overdue Follow-ups', value: counts.overdueFollowups, foot: 'Needs attention', nav: 'followups', filter: 'overdue', tone: counts.overdueFollowups > 0 ? 'kpi-value-danger' : '' },
    { label: "Today's Appointments", value: counts.todayAppointments, foot: 'Scheduled today', nav: 'appointments', filter: 'today', tone: 'kpi-value-success' },
  ];

  const renderKpiCard = (k) => `
      <button type="button" class="kpi-card" data-kpi-nav="${k.nav}" data-kpi-filter="${k.filter}">
        <span class="kpi-label">${escapeHTML(k.label)}</span>
        <span class="kpi-value ${k.tone}">${k.value}</span>
        <span class="kpi-foot">${escapeHTML(k.foot)}</span>
      </button>`;

  const pipelineKpiHtml = pipelineKpis.map(renderKpiCard).join('');
  const actionKpiHtml = actionKpis.map(renderKpiCard).join('');

  const barsHtml = monthlyAcquisition
    .map((m) => {
      const totalH = Math.round((m.total / maxBar) * 140);
      const convH = Math.round((m.converted / maxBar) * 140);
      const noun = m.total === 1 ? 'enquiry' : 'enquiries';
      return `
        <div class="chart-col">
          <span class="chart-bar-count">${m.total}</span>
          <div class="chart-bar-wrap">
            <div class="chart-bar-total ${m.total === 0 ? 'chart-bar-empty' : ''}" style="height: ${m.total === 0 ? 4 : Math.max(8, totalH)}px" title="${escapeHTML(m.label)}: ${m.total} ${noun}"></div>
            ${m.converted > 0 ? `<div class="chart-bar-converted" style="height: ${Math.max(8, convH)}px" title="${escapeHTML(m.label)}: ${m.converted} converted"></div>` : ''}
          </div>
          <span class="chart-bar-label">${escapeHTML(m.label)}</span>
        </div>`;
    })
    .join('');

  const activitiesHtml =
    recentActivities.length > 0
      ? `<div class="feed-list">
          ${recentActivities
            .map(
              (a) => `
            <div class="feed-row">
              <div class="feed-main">
                <div class="feed-title">
                  <button type="button" class="table-link-btn" data-open-profile="${escapeHTML(a.customerId)}">${escapeHTML(a.customerName)}</button>
                  <span aria-hidden="true"> · </span>
                  <span>${escapeHTML(a.title)}</span>
                </div>
                <div class="feed-desc">${escapeHTML(a.description || a.outcome || '')}</div>
              </div>
              <span class="feed-time">${escapeHTML(formatDisplayDateTime(a.timestamp))}</span>
            </div>`
            )
            .join('')}
        </div>`
      : `<div class="empty-state">
          <div class="empty-state-icon">${ICONS.plus}</div>
          <h3>No customer activity yet</h3>
          <p>Add your first customer or import a CSV spreadsheet to begin tracking interactions, calls, and follow-ups.</p>
          <div class="empty-state-actions">
            <button type="button" class="btn btn-primary" data-action="quick-add">Add Customer</button>
            <button type="button" class="btn" data-action="import-csv">Import CSV</button>
          </div>
        </div>`;

  const urgentFollowups = [...overdueFollowupList, ...todayFollowupList].slice(0, 5);
  const followupsHtml =
    urgentFollowups.length > 0
      ? `<div class="feed-list">
          ${urgentFollowups
            .map(
              (f) => `
            <div class="feed-row">
              <div class="feed-main">
                <div class="feed-title">
                  <button type="button" class="table-link-btn" data-open-profile="${escapeHTML(f.customerId)}">${escapeHTML(f.customerName)}</button>
                  <span class="status-label status-${f.bucket === 'overdue' ? 'danger' : 'info'}">${f.bucket === 'overdue' ? 'Overdue' : 'Today'}</span>
                </div>
                <div class="feed-desc">${escapeHTML(f.action)} · Due ${escapeHTML(f.dueDate)} ${escapeHTML(f.dueTime || '')}</div>
              </div>
              <button type="button" class="btn btn-sm" data-complete-followup="${escapeHTML(f.id)}">Done</button>
            </div>`
            )
            .join('')}
        </div>`
      : `<p class="section-subtitle">No overdue or due-today follow-ups pending.</p>`;

  const appointmentsHtml =
    todayAppointmentList.length > 0
      ? `<div class="feed-list">
          ${todayAppointmentList
            .map(
              (apt) => `
            <div class="feed-row">
              <div class="feed-main">
                <div class="feed-title">
                  <button type="button" class="table-link-btn" data-open-profile="${escapeHTML(apt.customerId)}">${escapeHTML(apt.customerName)}</button>
                  <span class="status-label status-${getStatusCssToken(apt.status)}">${escapeHTML(apt.status)}</span>
                </div>
                <div class="feed-desc">${escapeHTML(apt.purpose)} · ${escapeHTML(apt.time)}${apt.location ? ` @ ${escapeHTML(apt.location)}` : ''}</div>
              </div>
              <button type="button" class="btn btn-sm" data-complete-appointment="${escapeHTML(apt.id)}">Complete</button>
            </div>`
            )
            .join('')}
        </div>`
      : `<p class="section-subtitle">No appointments scheduled for today.</p>`;

  return `
    <section aria-label="Customer Metrics Overview">
      <div class="kpi-grid">${pipelineKpiHtml}</div>
      <div class="kpi-grid-actions">${actionKpiHtml}</div>
    </section>

    <section class="dashboard-main-grid">
      <article class="surface-card">
        <div class="section-header">
          <div>
            <h2 class="section-title">Monthly Customer Acquisition</h2>
            <p class="section-subtitle">Enquiries vs. converted customers across the last 6 months</p>
          </div>
          <button type="button" class="btn btn-sm btn-primary" data-action="quick-add">
            ${ICONS.plus}
            <span>Quick Add Customer</span>
          </button>
        </div>
        <div class="chart-container">
          <div class="chart-bars" role="img" aria-label="Monthly customer acquisition bar chart">${barsHtml}</div>
          <div class="chart-legend">
            <span class="legend-item"><span class="legend-swatch swatch-accent"></span>Total Enquiries</span>
            <span class="legend-item"><span class="legend-swatch swatch-success"></span>Converted</span>
          </div>
        </div>
      </article>

      <article class="surface-card">
        <div class="section-header">
          <div>
            <h2 class="section-title">Recent Activities</h2>
            <p class="section-subtitle">Chronological updates across all customers</p>
          </div>
          <button type="button" class="btn btn-sm" data-nav-go="reports">View Log</button>
        </div>
        ${activitiesHtml}
      </article>
    </section>

    <section class="dashboard-secondary-grid">
      <article class="surface-card">
        <div class="section-header">
          <div>
            <h2 class="section-title">Priority Follow-ups</h2>
            <p class="section-subtitle">Overdue and scheduled for today</p>
          </div>
          <button type="button" class="btn btn-sm" data-nav-go="followups">All Follow-ups</button>
        </div>
        ${followupsHtml}
      </article>

      <article class="surface-card">
        <div class="section-header">
          <div>
            <h2 class="section-title">Today's Appointments</h2>
            <p class="section-subtitle">Scheduled meetings and consultations</p>
          </div>
          <button type="button" class="btn btn-sm" data-nav-go="appointments">Open Calendar</button>
        </div>
        ${appointmentsHtml}
      </article>
    </section>
  `;
}
