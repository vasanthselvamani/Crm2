/**
 * Customer Profile & Chronological Timeline View Renderer
 */
import { escapeHTML, formatDisplayDate, formatDisplayDateTime, getStatusCssToken } from '../utility.js';
import { ICONS } from '../ui-icons.js';

export function renderCustomerProfileView({ customer, activities, timelineFilter = 'all' }) {
  if (!customer) {
    return `
      <div class="surface-card empty-state">
        <h3>Customer not found</h3>
        <p>This record may have been removed or restored from a backup.</p>
        <button type="button" class="btn btn-primary" data-nav-go="customers">Back to Customers</button>
      </div>
    `;
  }

  const filterButtons = [
    { key: 'all', label: 'All History' },
    { key: 'call', label: 'Calls' },
    { key: 'whatsapp', label: 'WhatsApp' },
    { key: 'feedback', label: 'Feedback' },
    { key: 'appointment', label: 'Appointments' },
    { key: 'followup', label: 'Follow-ups' },
    { key: 'note', label: 'Notes' },
  ]
    .map(
      (tab) => `<button type="button" class="segmented-btn ${timelineFilter === tab.key ? 'active' : ''}" data-timeline-filter="${tab.key}">${tab.label}</button>`
    )
    .join('');

  const timelineHtml =
    activities.length > 0
      ? `<div class="timeline-list">
          ${activities
            .map(
              (a) => `
            <div class="timeline-entry">
              <div class="timeline-time">${escapeHTML(formatDisplayDateTime(a.timestamp))}</div>
              <div>
                <div class="timeline-title">
                  <span>${escapeHTML(a.title)}</span>
                  ${a.outcome ? `<span class="status-label status-${getStatusCssToken(a.outcome)}" style="margin-left: 8px;">${escapeHTML(a.outcome)}</span>` : ''}
                </div>
                ${a.description ? `<p class="timeline-desc">${escapeHTML(a.description)}</p>` : ''}
              </div>
            </div>`
            )
            .join('')}
        </div>`
      : `<div class="empty-state">
          <h3>No matching interactions recorded</h3>
          <p>Place a call, send a WhatsApp message, log feedback, or book an appointment to build this customer's timeline.</p>
        </div>`;

  return `
    <div style="margin-bottom: 14px;">
      <button type="button" class="btn btn-sm" data-nav-go="customers">
        ${ICONS.arrowLeft}
        <span>Back to Customers</span>
      </button>
    </div>

    <section class="surface-card profile-header-card">
      <div>
        <div class="meta-line">
          <span class="mono">${escapeHTML(customer.id)}</span>
          <span aria-hidden="true">·</span>
          <span>${escapeHTML(customer.customerType)}</span>
          <span aria-hidden="true">·</span>
          <span>Source: ${escapeHTML(customer.enquirySource)}</span>
          ${customer.archived ? `<span aria-hidden="true">·</span><span class="status-label status-warning">Archived</span>` : ''}
        </div>
        <h2 style="font-size: 22px; margin-top: 4px;">${escapeHTML(customer.name)}</h2>
        ${customer.businessName ? `<p class="section-subtitle" style="margin-top: 2px;">${escapeHTML(customer.businessName)}</p>` : ''}
        <div style="margin-top: 8px;">
          <span class="status-label status-${getStatusCssToken(customer.status)}">${escapeHTML(customer.status)}</span>
        </div>
      </div>

      <div class="profile-actions">
        <button type="button" class="btn btn-primary" data-call-customer="${escapeHTML(customer.id)}">
          ${ICONS.phone}
          <span>Call</span>
        </button>
        <button type="button" class="btn btn-success" data-whatsapp-customer="${escapeHTML(customer.id)}">
          ${ICONS.whatsapp}
          <span>WhatsApp</span>
        </button>
        <button type="button" class="btn" data-feedback-customer="${escapeHTML(customer.id)}">
          ${ICONS.check}
          <span>Log Feedback</span>
        </button>
        <button type="button" class="btn" data-book-appointment="${escapeHTML(customer.id)}">
          ${ICONS.calendar}
          <span>Book Appointment</span>
        </button>
        <button type="button" class="btn" data-edit-customer="${escapeHTML(customer.id)}">
          ${ICONS.edit}
          <span>Edit</span>
        </button>
        ${
          customer.archived
            ? `<button type="button" class="btn" data-restore-customer="${escapeHTML(customer.id)}">Restore</button>`
            : `<button type="button" class="btn btn-danger" data-archive-customer="${escapeHTML(customer.id)}">Archive</button>`
        }
      </div>
    </section>

    <div class="profile-layout">
      <aside class="surface-card">
        <div class="section-header">
          <h3 class="section-title">Customer Information</h3>
        </div>
        <div class="detail-list">
          <div class="detail-item">
            <span class="detail-label">Business Name</span>
            <span class="detail-value">${escapeHTML(customer.businessName || '—')}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">Mobile Number</span>
            <span class="detail-value mono">${escapeHTML(customer.mobile)}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">WhatsApp Number</span>
            <span class="detail-value mono">${escapeHTML(customer.whatsapp || customer.mobile)}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">Email</span>
            <span class="detail-value">${escapeHTML(customer.email || '—')}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">Address</span>
            <span class="detail-value">${escapeHTML(customer.address || '—')}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">Enquiry Date</span>
            <span class="detail-value mono">${escapeHTML(formatDisplayDate(customer.enquiryDate))}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">Next Follow-up Date</span>
            <span class="detail-value mono">${customer.nextFollowupDate ? escapeHTML(formatDisplayDate(customer.nextFollowupDate)) : 'Not scheduled'}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">Assigned Person</span>
            <span class="detail-value">${escapeHTML(customer.assignedPerson || 'Unassigned')}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">Notes &amp; Remarks</span>
            <span class="detail-value">${escapeHTML(customer.remarks || 'No remarks added.')}</span>
          </div>
        </div>

        <form id="quick-note-form" data-customer-id="${escapeHTML(customer.id)}" style="margin-top: 16px;">
          <div class="form-field">
            <label for="quick-note-input" class="form-label">Add Quick Note</label>
            <textarea id="quick-note-input" name="note" class="form-textarea" placeholder="Record a note or observation..." required></textarea>
          </div>
          <button type="submit" class="btn btn-sm" style="margin-top: 8px; width: 100%;">Save Note to Timeline</button>
        </form>
      </aside>

      <section class="surface-card">
        <div class="section-header">
          <div>
            <h3 class="section-title">Interaction Timeline</h3>
            <p class="section-subtitle">Chronological calls, WhatsApp messages, feedback, appointments, and follow-ups</p>
          </div>
        </div>
        <div class="segmented-bar" style="margin-bottom: 18px;">${filterButtons}</div>
        ${timelineHtml}
      </section>
    </div>
  `;
}
