/**
 * Follow-ups View Renderer: Today's, Overdue, Upcoming, Completed, Pending queues.
 */
import { escapeHTML, formatDisplayDate, getStatusCssToken } from '../utility.js';
import { ICONS } from '../ui-icons.js';

export function renderFollowupsView({ buckets, activeTab = 'interested' }) {
  const tabs = [
    { key: 'interested', label: 'Interested', count: (buckets.interested || []).length },
    { key: 'not_interested', label: 'Not Interested', count: (buckets.not_interested || []).length },
    { key: 'call_back', label: 'Call Back', count: (buckets.call_back || []).length },
    { key: 'no_answer', label: 'No Answer', count: (buckets.no_answer || []).length },
    { key: 'visit_cus', label: 'Visit Cus', count: (buckets.visit_cus || []).length },
    { key: 'converted', label: 'Converted', count: (buckets.converted || []).length },
  ];

  const currentTab = tabs.some((t) => t.key === activeTab) ? activeTab : 'interested';
  const activeLabel = tabs.find((t) => t.key === currentTab)?.label || 'Interested';
  const list = buckets[currentTab] || [];

  const tabsHtml = tabs
    .map(
      (t) => `
      <button type="button" class="segmented-btn ${currentTab === t.key ? 'active' : ''}" data-followup-tab="${t.key}">
        ${escapeHTML(t.label)} <span class="mono">(${t.count})</span>
      </button>`
    )
    .join('');

  const tableRows = list
    .map((f) => {
      const displayStatus = f.status === 'Pending' || !f.status ? 'Scheduled' : f.status;
      const isOpen = displayStatus === 'Scheduled' || displayStatus === 'Rescheduled';
      return `
      <tr>
        <td>
          <button type="button" class="table-link-btn" data-open-profile="${escapeHTML(f.customerId)}">${escapeHTML(f.customerName)}</button>
          <div class="meta-line">
            <span class="mono">${escapeHTML(f.mobile || '—')}</span>
            <span aria-hidden="true">·</span>
            <span>${escapeHTML(f.action)}</span>
          </div>
        </td>
        <td>
          <div>${escapeHTML(f.lastFeedback)}</div>
          <div class="feed-desc">${escapeHTML(f.previousInteraction)}</div>
        </td>
        <td class="mono">${escapeHTML(formatDisplayDate(f.dueDate))} ${escapeHTML(f.dueTime || '')}</td>
        <td>
          <span class="status-label status-${getStatusCssToken(displayStatus)}">
            ${escapeHTML(displayStatus)}
          </span>
        </td>
        <td>
          <div class="row-actions">
            <button type="button" class="btn btn-sm" data-call-customer="${escapeHTML(f.customerId)}">
              ${ICONS.phone}
              <span>Call</span>
            </button>
            <button type="button" class="btn btn-sm" data-whatsapp-customer="${escapeHTML(f.customerId)}">
              ${ICONS.whatsapp}
              <span>WhatsApp</span>
            </button>
            ${
              isOpen
                ? `<button type="button" class="btn btn-sm btn-primary" data-complete-followup="${escapeHTML(f.id)}">
                    ${ICONS.check}
                    <span>Complete</span>
                  </button>
                  <button type="button" class="btn btn-sm btn-danger" data-cancel-followup="${escapeHTML(f.id)}">Cancel</button>`
                : ''
            }
          </div>
        </td>
      </tr>`;
    })
    .join('');

  const mobileCards = list
    .map((f) => {
      const displayStatus = f.status === 'Pending' || !f.status ? 'Scheduled' : f.status;
      const isOpen = displayStatus === 'Scheduled' || displayStatus === 'Rescheduled';
      return `
      <article class="customer-mobile-card">
        <div class="customer-card-top">
          <div>
            <button type="button" class="table-link-btn" data-open-profile="${escapeHTML(f.customerId)}">${escapeHTML(f.customerName)}</button>
            <div class="meta-line">
              <span class="mono">${escapeHTML(f.mobile || '—')}</span>
              <span aria-hidden="true">·</span>
              <span>Due ${escapeHTML(formatDisplayDate(f.dueDate))}</span>
            </div>
          </div>
          <span class="status-label status-${getStatusCssToken(displayStatus)}">
            ${escapeHTML(displayStatus)}
          </span>
        </div>
        <p class="feed-desc">Last feedback: ${escapeHTML(f.lastFeedback)} · ${escapeHTML(f.previousInteraction)}</p>
        <div class="customer-card-actions">
          <button type="button" class="btn btn-sm" data-call-customer="${escapeHTML(f.customerId)}">${ICONS.phone}<span>Call</span></button>
          <button type="button" class="btn btn-sm" data-whatsapp-customer="${escapeHTML(f.customerId)}">${ICONS.whatsapp}<span>WhatsApp</span></button>
          ${
            isOpen
              ? `<button type="button" class="btn btn-sm btn-primary" data-complete-followup="${escapeHTML(f.id)}">${ICONS.check}<span>Complete</span></button>
                 <button type="button" class="btn btn-sm btn-danger" data-cancel-followup="${escapeHTML(f.id)}">Cancel</button>`
              : ''
          }
        </div>
      </article>`;
    })
    .join('');

  const body =
    list.length > 0
      ? `
      <div class="desktop-table-wrap table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>Customer &amp; Action</th>
              <th>Last Feedback &amp; Interaction</th>
              <th>Next Follow-up</th>
              <th>Status</th>
              <th style="text-align: right;">Quick Actions</th>
            </tr>
          </thead>
          <tbody>${tableRows}</tbody>
        </table>
      </div>
      <div class="mobile-cards-list">${mobileCards}</div>`
      : `<div class="empty-state">
          <h3>No ${escapeHTML(activeLabel.toLowerCase())} follow-ups</h3>
          <p>Schedule a follow-up for any customer or log call feedback with a next follow-up date.</p>
          <button type="button" class="btn btn-primary" id="open-schedule-followup-btn">Schedule Follow-up</button>
        </div>`;

  return `
    <section class="surface-card">
      <div class="section-header">
        <div>
          <h2 class="section-title">Follow-up Queue</h2>
          <p class="section-subtitle">Track customer follow-ups by outcome and interest stage</p>
        </div>
        <button type="button" class="btn btn-sm btn-primary" id="open-schedule-followup-btn">
          ${ICONS.plus}
          <span>Schedule Follow-up</span>
        </button>
      </div>

      <div class="segmented-bar" role="tablist" aria-label="Follow-up categories" style="margin-bottom: 18px;">
        ${tabsHtml}
      </div>

      ${body}
    </section>
  `;
}
