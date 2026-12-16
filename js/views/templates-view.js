/**
 * Message Templates View Renderer
 */
import { escapeHTML } from '../utility.js';
import { ICONS } from '../ui-icons.js';

export function renderTemplatesView({ templates, config }) {
  const cardsHtml =
    templates.length > 0
      ? `<div class="templates-grid">
          ${templates
            .map(
              (tpl) => `
            <article class="template-card">
              <div class="customer-card-top">
                <div>
                  <div class="meta-line">
                    <span class="mono">${escapeHTML(tpl.id)}</span>
                    <span aria-hidden="true">·</span>
                    <span>${escapeHTML(tpl.category || 'Custom')}</span>
                  </div>
                  <h3 style="margin-top: 4px; font-size: 16px;">${escapeHTML(tpl.name)}</h3>
                </div>
                <div class="row-actions">
                  <button type="button" class="btn btn-sm" data-edit-template="${escapeHTML(tpl.id)}">Edit</button>
                  <button type="button" class="btn btn-sm btn-danger" data-delete-template="${escapeHTML(tpl.id)}">Delete</button>
                </div>
              </div>
              <div class="template-body-preview">${escapeHTML(tpl.body)}</div>
            </article>`
            )
            .join('')}
        </div>`
      : `<div class="surface-card empty-state">
          <h3>No message templates available</h3>
          <p>Create reusable WhatsApp message templates with dynamic customer placeholders.</p>
          <button type="button" class="btn btn-primary" id="new-template-btn">Add Template</button>
        </div>`;

  return `
    <section class="surface-card" style="margin-bottom: 20px;">
      <div class="section-header">
        <div>
          <h2 class="section-title">WhatsApp Message Templates</h2>
          <p class="section-subtitle">
            Supported placeholders: <span class="mono">{Name}</span>, <span class="mono">{Mobile}</span>, <span class="mono">{Date}</span>, <span class="mono">{AppointmentDate}</span>, <span class="mono">{BusinessName}</span>
          </p>
        </div>
        <button type="button" class="btn btn-sm btn-primary" id="new-template-btn">
          ${ICONS.plus}
          <span>New Template</span>
        </button>
      </div>

      <form id="business-settings-form" class="toolbar-row" style="margin-bottom: 0;">
        <div class="form-field" style="flex: 1; max-width: 340px;">
          <label for="business-name-input" class="form-label">Business Name ({BusinessName})</label>
          <input id="business-name-input" name="businessName" type="text" class="form-input" value="${escapeHTML(config.businessName || '')}" required />
        </div>
        <div class="form-field" style="width: 140px;">
          <label for="country-code-input" class="form-label">Default Country Code</label>
          <input id="country-code-input" name="defaultCountryCode" type="text" class="form-input mono" value="${escapeHTML(config.defaultCountryCode || '+91')}" required />
        </div>
        <button type="submit" class="btn btn-sm" style="align-self: flex-end;">Save Business Settings</button>
      </form>
    </section>

    ${cardsHtml}
  `;
}
