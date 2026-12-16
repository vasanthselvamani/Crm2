/**
 * Reusable Modal Dialog Renderers: Customer CRUD, Calling + Feedback, WhatsApp Composer,
 * Appointment Form, Template Form, Follow-up Scheduler, Archive Confirm, and iOS Guide.
 */
import { escapeHTML, nowTimeHHMM, todayISO } from '../utility.js';

export function renderCustomerFormModal({ customer = null, config, duplicateMatch = null }) {
  const isEdit = Boolean(customer);
  const val = (key, fallback = '') => escapeHTML(customer && customer[key] !== undefined ? customer[key] : fallback);

  const selectOpts = (items, current) =>
    (items || [])
      .map((item) => `<option value="${escapeHTML(item)}" ${current === item ? 'selected' : ''}>${escapeHTML(item)}</option>`)
      .join('');

  return `
    <div class="modal-dialog">
      <div class="modal-header">
        <h2 class="modal-title">${isEdit ? `Edit Customer (${escapeHTML(customer.id)})` : 'Add New Customer'}</h2>
        <button type="button" class="btn btn-sm" data-close-modal aria-label="Close modal">&times;</button>
      </div>
      <form id="customer-form" data-customer-id="${isEdit ? escapeHTML(customer.id) : ''}" novalidate>
        <div class="modal-body">
          <div id="duplicate-warning-box" class="duplicate-banner ${duplicateMatch ? '' : 'hidden'}">
            <span id="duplicate-warning-text">
              ${duplicateMatch ? `Duplicate mobile matches ${escapeHTML(duplicateMatch.name)} (${escapeHTML(duplicateMatch.id)}).` : ''}
            </span>
            <label style="display: flex; align-items: center; gap: 6px; white-space: nowrap;">
              <input type="checkbox" name="allowDuplicate" id="allow-duplicate-checkbox" />
              <span>Save anyway</span>
            </label>
          </div>

          <div class="form-grid">
            <div class="form-field">
              <label for="cust-name" class="form-label">Customer Name <span class="required-star">*</span></label>
              <input id="cust-name" name="name" type="text" class="form-input" value="${val('name')}" required />
              <span class="form-error" id="err-name"></span>
            </div>

            <div class="form-field">
              <label for="cust-business-name" class="form-label">Business Name</label>
              <input id="cust-business-name" name="businessName" type="text" class="form-input" value="${val('businessName')}" placeholder="Company or organization name" />
            </div>

            <div class="form-field">
              <label for="cust-mobile" class="form-label">Mobile Number <span class="required-star">*</span></label>
              <input id="cust-mobile" name="mobile" type="tel" class="form-input mono" value="${val('mobile')}" placeholder="+919876543210" required />
              <span class="form-error" id="err-mobile"></span>
            </div>

            <div class="form-field">
              <label for="cust-whatsapp" class="form-label">WhatsApp Number</label>
              <input id="cust-whatsapp" name="whatsapp" type="tel" class="form-input mono" value="${val('whatsapp')}" placeholder="Same as mobile if blank" />
              <span class="form-error" id="err-whatsapp"></span>
            </div>

            <div class="form-field">
              <label for="cust-email" class="form-label">Email</label>
              <input id="cust-email" name="email" type="email" class="form-input" value="${val('email')}" placeholder="name@example.com" />
              <span class="form-error" id="err-email"></span>
            </div>

            <div class="form-field">
              <label for="cust-type" class="form-label">Customer Type</label>
              <select id="cust-type" name="customerType" class="form-select">
                ${selectOpts(config.customerTypes, customer?.customerType || 'Individual')}
              </select>
            </div>

            <div class="form-field">
              <label for="cust-source" class="form-label">Enquiry Source</label>
              <select id="cust-source" name="enquirySource" class="form-select">
                ${selectOpts(config.enquirySources, customer?.enquirySource || 'Website')}
              </select>
            </div>

            <div class="form-field">
              <label for="cust-enquiry-date" class="form-label">Enquiry Date</label>
              <input id="cust-enquiry-date" name="enquiryDate" type="date" class="form-input mono" value="${val('enquiryDate', todayISO())}" />
            </div>

            <div class="form-field">
              <label for="cust-status" class="form-label">Customer Status</label>
              <select id="cust-status" name="status" class="form-select">
                ${selectOpts(config.customerStatuses, customer?.status || 'New')}
              </select>
            </div>

            <div class="form-field">
              <label for="cust-assigned" class="form-label">Assigned Person</label>
              <input id="cust-assigned" name="assignedPerson" type="text" class="form-input" value="${val('assignedPerson')}" placeholder="Optional contact owner" />
            </div>

            <div class="form-field">
              <label for="cust-followup" class="form-label">Next Follow-up Date</label>
              <input id="cust-followup" name="nextFollowupDate" type="date" class="form-input mono" value="${val('nextFollowupDate')}" />
            </div>

            <div class="form-field">
              <label for="cust-address" class="form-label">Address</label>
              <input id="cust-address" name="address" type="text" class="form-input" value="${val('address')}" />
            </div>

            <div class="form-field full-width">
              <label for="cust-remarks" class="form-label">Remarks</label>
              <textarea id="cust-remarks" name="remarks" class="form-textarea">${val('remarks')}</textarea>
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn" data-close-modal>Cancel</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Create Customer'}</button>
        </div>
      </form>
    </div>
  `;
}

export function renderCallFeedbackModal({ customer, telUri, config, channel = 'Call' }) {
  const outcomes = (config.feedbackOutcomes || [])
    .map((o) => `<option value="${escapeHTML(o)}">${escapeHTML(o)}</option>`)
    .join('');

  return `
    <div class="modal-dialog">
      <div class="modal-header">
        <h2 class="modal-title">${channel === 'Call' ? `Call & Feedback — ${escapeHTML(customer.name)}` : `Log Feedback — ${escapeHTML(customer.name)}`}</h2>
        <button type="button" class="btn btn-sm" data-close-modal aria-label="Close modal">&times;</button>
      </div>
      <form id="feedback-form" data-customer-id="${escapeHTML(customer.id)}" data-channel="${escapeHTML(channel)}">
        <div class="modal-body">
          ${
            channel === 'Call'
              ? `<div class="duplicate-banner" style="background: var(--accent-soft); border-color: var(--accent); margin-bottom: 16px;">
                  <div>
                    <strong>Device Dialer Ready</strong>
                    <div class="feed-desc">Click Open Dialer to launch your phone app for <span class="mono">${escapeHTML(customer.mobile)}</span>, then return here to record the call outcome.</div>
                  </div>
                  <a href="${escapeHTML(telUri)}" class="btn btn-sm btn-primary" id="launch-tel-link" data-tel-uri="${escapeHTML(telUri)}">Open Dialer</a>
                </div>`
              : ''
          }

          <div class="form-grid">
            <div class="form-field">
              <label for="fb-outcome" class="form-label">Feedback Outcome <span class="required-star">*</span></label>
              <select id="fb-outcome" name="outcome" class="form-select" required>
                <option value="">Select outcome...</option>
                ${outcomes}
              </select>
            </div>

            <div class="form-field">
              <label for="fb-next-action" class="form-label">Next Action</label>
              <input id="fb-next-action" name="nextAction" type="text" class="form-input" placeholder="e.g., Send proposal, Callback" />
            </div>

            <div class="form-field">
              <label for="fb-date" class="form-label">Feedback Date</label>
              <input id="fb-date" name="feedbackDate" type="date" class="form-input mono" value="${todayISO()}" required />
            </div>

            <div class="form-field">
              <label for="fb-time" class="form-label">Feedback Time</label>
              <input id="fb-time" name="feedbackTime" type="time" class="form-input mono" value="${nowTimeHHMM()}" required />
            </div>

            <div class="form-field">
              <label for="fb-next-date" class="form-label">Next Follow-up Date</label>
              <input id="fb-next-date" name="nextFollowupDate" type="date" class="form-input mono" />
            </div>

            <div class="form-field">
              <label for="fb-next-time" class="form-label">Next Follow-up Time</label>
              <input id="fb-next-time" name="nextFollowupTime" type="time" class="form-input mono" value="10:00" />
            </div>

            <div class="form-field full-width">
              <label for="fb-remarks" class="form-label">Detailed Remarks</label>
              <textarea id="fb-remarks" name="remarks" class="form-textarea" placeholder="Summarize what the customer shared..."></textarea>
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn" data-close-modal>Cancel</button>
          <button type="submit" class="btn btn-primary">Save Feedback</button>
        </div>
      </form>
    </div>
  `;
}

export function renderWhatsAppModal({ customer, templates, selectedTemplateId, previewText, waUrl }) {
  const optionsHtml = templates
    .map(
      (t) => `<option value="${escapeHTML(t.id)}" ${t.id === selectedTemplateId ? 'selected' : ''}>${escapeHTML(t.name)} (${escapeHTML(t.category || 'Custom')})</option>`
    )
    .join('');

  return `
    <div class="modal-dialog">
      <div class="modal-header">
        <h2 class="modal-title">WhatsApp Click-to-Chat — ${escapeHTML(customer.name)}</h2>
        <button type="button" class="btn btn-sm" data-close-modal aria-label="Close modal">&times;</button>
      </div>
      <div class="modal-body">
        <div class="form-grid">
          <div class="form-field">
            <label for="wa-template-select" class="form-label">Message Template</label>
            <select id="wa-template-select" class="form-select">
              ${optionsHtml}
              <option value="custom" ${selectedTemplateId === 'custom' ? 'selected' : ''}>Custom Message</option>
            </select>
          </div>
          <div class="form-field">
            <label class="form-label">Recipient WhatsApp Number</label>
            <input type="text" class="form-input mono" value="${escapeHTML(customer.whatsapp || customer.mobile)}" readonly />
          </div>
          <div class="form-field full-width">
            <label for="wa-message-preview" class="form-label">Message Preview (Editable)</label>
            <textarea id="wa-message-preview" class="form-textarea" rows="5">${escapeHTML(previewText)}</textarea>
            <span class="section-subtitle">Opening WhatsApp launches Click-to-Chat; you must press Send inside WhatsApp.</span>
          </div>
        </div>
      </div>
      <div class="modal-footer" style="justify-content: space-between; flex-wrap: wrap;">
        <button type="button" class="btn" data-close-modal>Close</button>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          <a href="${escapeHTML(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary" id="open-wa-link-btn" data-customer-id="${escapeHTML(customer.id)}">
            Open WhatsApp
          </a>
          <button type="button" class="btn btn-success" id="confirm-wa-sent-btn" data-customer-id="${escapeHTML(customer.id)}">
            Confirm Message Sent
          </button>
        </div>
      </div>
    </div>
  `;
}

export function renderAppointmentModal({ appointment = null, customers = [], preselectedCustomerId = '', config }) {
  const isEdit = Boolean(appointment);
  const activeCustomers = customers.filter((c) => !c.archived);
  const selectedCust = appointment?.customerId || preselectedCustomerId || (activeCustomers[0]?.id || '');

  const custOptions = activeCustomers
    .map(
      (c) => `<option value="${escapeHTML(c.id)}" ${c.id === selectedCust ? 'selected' : ''}>${escapeHTML(c.name)} (${escapeHTML(c.mobile)})</option>`
    )
    .join('');

  const statusOptions = (config.appointmentStatuses || ['Scheduled', 'Completed', 'Cancelled', 'Rescheduled'])
    .map((s) => `<option value="${escapeHTML(s)}" ${(appointment?.status || 'Scheduled') === s ? 'selected' : ''}>${escapeHTML(s)}</option>`)
    .join('');

  return `
    <div class="modal-dialog">
      <div class="modal-header">
        <h2 class="modal-title">${isEdit ? 'Edit Appointment' : 'Book Appointment'}</h2>
        <button type="button" class="btn btn-sm" data-close-modal aria-label="Close modal">&times;</button>
      </div>
      <form id="appointment-form" data-appointment-id="${isEdit ? escapeHTML(appointment.id) : ''}">
        <div class="modal-body">
          <div class="form-grid">
            <div class="form-field full-width">
              <label for="apt-customer" class="form-label">Customer <span class="required-star">*</span></label>
              <select id="apt-customer" name="customerId" class="form-select" required>
                <option value="">Select customer...</option>
                ${custOptions}
              </select>
            </div>
            <div class="form-field">
              <label for="apt-date" class="form-label">Appointment Date <span class="required-star">*</span></label>
              <input id="apt-date" name="date" type="date" class="form-input mono" value="${escapeHTML(appointment?.date || todayISO())}" required />
            </div>
            <div class="form-field">
              <label for="apt-time" class="form-label">Appointment Time <span class="required-star">*</span></label>
              <input id="apt-time" name="time" type="time" class="form-input mono" value="${escapeHTML(appointment?.time || '11:00')}" required />
            </div>
            <div class="form-field">
              <label for="apt-location" class="form-label">Meeting Location</label>
              <input id="apt-location" name="location" type="text" class="form-input" value="${escapeHTML(appointment?.location || '')}" placeholder="Office, Video Call, Client Site" />
            </div>
            <div class="form-field">
              <label for="apt-status" class="form-label">Status</label>
              <select id="apt-status" name="status" class="form-select">${statusOptions}</select>
            </div>
            <div class="form-field full-width">
              <label for="apt-purpose" class="form-label">Meeting Purpose <span class="required-star">*</span></label>
              <input id="apt-purpose" name="purpose" type="text" class="form-input" value="${escapeHTML(appointment?.purpose || '')}" placeholder="Consultation, Product Demo, Contract Review" required />
            </div>
            <div class="form-field full-width">
              <label for="apt-notes" class="form-label">Appointment Notes</label>
              <textarea id="apt-notes" name="notes" class="form-textarea">${escapeHTML(appointment?.notes || '')}</textarea>
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn" data-close-modal>Cancel</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save Appointment' : 'Book Appointment'}</button>
        </div>
      </form>
    </div>
  `;
}

export function renderTemplateModal({ template = null }) {
  const isEdit = Boolean(template);
  const categories = ['Greeting', 'Enquiry', 'Follow-up', 'Appointment', 'Reminder', 'Thank You', 'Custom'];
  const catOpts = categories
    .map((c) => `<option value="${c}" ${(template?.category || 'Custom') === c ? 'selected' : ''}>${c}</option>`)
    .join('');

  return `
    <div class="modal-dialog">
      <div class="modal-header">
        <h2 class="modal-title">${isEdit ? 'Edit Message Template' : 'New Message Template'}</h2>
        <button type="button" class="btn btn-sm" data-close-modal aria-label="Close modal">&times;</button>
      </div>
      <form id="template-form" data-template-id="${isEdit ? escapeHTML(template.id) : ''}">
        <div class="modal-body">
          <div class="form-grid">
            <div class="form-field">
              <label for="tpl-name" class="form-label">Template Name <span class="required-star">*</span></label>
              <input id="tpl-name" name="name" type="text" class="form-input" value="${escapeHTML(template?.name || '')}" required />
            </div>
            <div class="form-field">
              <label for="tpl-cat" class="form-label">Category</label>
              <select id="tpl-cat" name="category" class="form-select">${catOpts}</select>
            </div>
            <div class="form-field full-width">
              <label for="tpl-body" class="form-label">Message Body <span class="required-star">*</span></label>
              <textarea id="tpl-body" name="body" class="form-textarea" rows="5" required>${escapeHTML(template?.body || '')}</textarea>
              <span class="section-subtitle">Placeholders: {Name}, {Mobile}, {Date}, {AppointmentDate}, {BusinessName}</span>
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn" data-close-modal>Cancel</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save Template' : 'Create Template'}</button>
        </div>
      </form>
    </div>
  `;
}

export function renderScheduleFollowupModal({ customers = [] }) {
  const active = customers.filter((c) => !c.archived);
  const options = active
    .map((c) => `<option value="${escapeHTML(c.id)}">${escapeHTML(c.name)} (${escapeHTML(c.mobile)})</option>`)
    .join('');

  return `
    <div class="modal-dialog modal-sm">
      <div class="modal-header">
        <h2 class="modal-title">Schedule Follow-up</h2>
        <button type="button" class="btn btn-sm" data-close-modal aria-label="Close modal">&times;</button>
      </div>
      <form id="schedule-followup-form">
        <div class="modal-body">
          <div class="form-grid">
            <div class="form-field full-width">
              <label for="fup-customer" class="form-label">Customer <span class="required-star">*</span></label>
              <select id="fup-customer" name="customerId" class="form-select" required>
                <option value="">Select customer...</option>
                ${options}
              </select>
            </div>
            <div class="form-field">
              <label for="fup-date" class="form-label">Due Date <span class="required-star">*</span></label>
              <input id="fup-date" name="dueDate" type="date" class="form-input mono" value="${todayISO()}" required />
            </div>
            <div class="form-field">
              <label for="fup-time" class="form-label">Time</label>
              <input id="fup-time" name="dueTime" type="time" class="form-input mono" value="10:00" />
            </div>
            <div class="form-field full-width">
              <label for="fup-action" class="form-label">Action</label>
              <input id="fup-action" name="action" type="text" class="form-input" value="Follow-up Call" required />
            </div>
            <div class="form-field full-width">
              <label for="fup-notes" class="form-label">Notes</label>
              <textarea id="fup-notes" name="notes" class="form-textarea"></textarea>
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn" data-close-modal>Cancel</button>
          <button type="submit" class="btn btn-primary">Schedule</button>
        </div>
      </form>
    </div>
  `;
}

export function renderConfirmModal({ title, message, confirmLabel = 'Confirm', confirmTone = 'btn-danger', actionId, targetId }) {
  return `
    <div class="modal-dialog modal-sm">
      <div class="modal-header">
        <h2 class="modal-title">${escapeHTML(title)}</h2>
        <button type="button" class="btn btn-sm" data-close-modal aria-label="Close modal">&times;</button>
      </div>
      <div class="modal-body">
        <p>${escapeHTML(message)}</p>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn" data-close-modal>Cancel</button>
        <button type="button" class="btn ${confirmTone}" id="confirm-modal-action-btn" data-confirm-action="${escapeHTML(actionId)}" data-target-id="${escapeHTML(targetId)}">${escapeHTML(confirmLabel)}</button>
      </div>
    </div>
  `;
}

export function renderIOSInstallModal() {
  return `
    <div class="modal-dialog modal-sm">
      <div class="modal-header">
        <h2 class="modal-title">Install on iPhone or iPad</h2>
        <button type="button" class="btn btn-sm" data-close-modal aria-label="Close modal">&times;</button>
      </div>
      <div class="modal-body">
        <p style="margin-bottom: 10px;">To install ClientPulse CRM as an offline home-screen app in Safari:</p>
        <ol style="padding-left: 20px; margin: 0; display: flex; flex-direction: column; gap: 6px;">
          <li>Tap the <strong>Share</strong> icon in the Safari toolbar.</li>
          <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
          <li>Tap <strong>Add</strong> in the top-right corner.</li>
        </ol>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-primary" data-close-modal>Got It</button>
      </div>
    </div>
  `;
}
