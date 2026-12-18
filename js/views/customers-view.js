/**
 * Customers View Renderer: Desktop data table + mobile customer cards,
 * search, filters, archive/restore toggle, pagination, and CSV actions.
 */
import { escapeHTML, formatDisplayDate, getStatusCssToken } from '../utility.js';
import { ICONS } from '../ui-icons.js';

export function renderCustomersView({ paginated, filters, config }) {
  const { items, total, page, totalPages } = paginated;

  const statusOptions = (config.customerStatuses || [])
    .map((s) => `<option value="${escapeHTML(s)}" ${filters.status === s ? 'selected' : ''}>${escapeHTML(s)}</option>`)
    .join('');

  const sourceOptions = (config.enquirySources || [])
    .map((s) => `<option value="${escapeHTML(s)}" ${filters.source === s ? 'selected' : ''}>${escapeHTML(s)}</option>`)
    .join('');

  const typeOptions = (config.customerTypes || [])
    .map((t) => `<option value="${escapeHTML(t)}" ${filters.customerType === t ? 'selected' : ''}>${escapeHTML(t)}</option>`)
    .join('');

  const desktopRows = items
    .map(
      (c) => `
      <tr>
        <td class="mono">${escapeHTML(c.id)}</td>
        <td>
          <button type="button" class="table-link-btn" data-open-profile="${escapeHTML(c.id)}">${escapeHTML(c.name)}</button>
          <div class="meta-line">
            ${c.businessName ? `<span>${escapeHTML(c.businessName)}</span><span aria-hidden="true">·</span>` : ''}
            <span>${escapeHTML(c.customerType)}</span>
            <span aria-hidden="true">·</span>
            <span>${escapeHTML(c.enquirySource)}</span>
          </div>
          ${c.remarks ? `<div class="feed-desc" title="${escapeHTML(c.remarks)}">${escapeHTML(c.remarks)}</div>` : ''}
        </td>
        <td class="mono">${escapeHTML(c.mobile)}</td>
        <td><span class="status-label status-${getStatusCssToken(c.status)}">${escapeHTML(c.status)}</span></td>
        <td class="mono">${c.nextFollowupDate ? escapeHTML(formatDisplayDate(c.nextFollowupDate)) : '—'}</td>
        <td>${escapeHTML(c.assignedPerson || '—')}</td>
        <td>
          <div class="row-actions">
            <button type="button" class="btn btn-sm" data-call-customer="${escapeHTML(c.id)}" aria-label="Call ${escapeHTML(c.name)}">
              ${ICONS.phone}
              <span>Call</span>
            </button>
            <button type="button" class="btn btn-sm" data-whatsapp-customer="${escapeHTML(c.id)}" aria-label="WhatsApp ${escapeHTML(c.name)}">
              ${ICONS.whatsapp}
              <span>WhatsApp</span>
            </button>
            <button type="button" class="btn btn-sm" data-book-appointment="${escapeHTML(c.id)}" aria-label="Book appointment for ${escapeHTML(c.name)}">
              ${ICONS.calendar}
              <span>Appointment</span>
            </button>
            <button type="button" class="btn btn-sm" data-edit-customer="${escapeHTML(c.id)}" aria-label="Edit ${escapeHTML(c.name)}">
              ${ICONS.edit}
            </button>
            ${
              c.archived
                ? `<button type="button" class="btn btn-sm" data-restore-customer="${escapeHTML(c.id)}">Restore</button>`
                : `<button type="button" class="btn btn-sm btn-danger" data-archive-customer="${escapeHTML(c.id)}" aria-label="Archive ${escapeHTML(c.name)}">${ICONS.archive}</button>`
            }
          </div>
        </td>
      </tr>`
    )
    .join('');

  const mobileCards = items
    .map(
      (c) => `
      <article class="customer-mobile-card">
        <div class="customer-card-top">
          <div>
            <div class="meta-line">
              <span class="mono">${escapeHTML(c.id)}</span>
              <span aria-hidden="true">·</span>
              <span>${escapeHTML(c.enquirySource)}</span>
            </div>
            <h3 style="margin-top: 2px;">
              <button type="button" class="table-link-btn" data-open-profile="${escapeHTML(c.id)}">${escapeHTML(c.name)}</button>
            </h3>
            ${c.businessName ? `<div class="feed-desc">${escapeHTML(c.businessName)}</div>` : ''}
            ${c.remarks ? `<div class="feed-desc">${escapeHTML(c.remarks)}</div>` : ''}
          </div>
          <span class="status-label status-${getStatusCssToken(c.status)}">${escapeHTML(c.status)}</span>
        </div>

        <div class="meta-line">
          <span class="mono">${escapeHTML(c.mobile)}</span>
          ${c.nextFollowupDate ? `<span aria-hidden="true">·</span><span>Follow-up: ${escapeHTML(formatDisplayDate(c.nextFollowupDate))}</span>` : ''}
        </div>

        <div class="customer-card-actions">
          <button type="button" class="btn btn-sm" data-call-customer="${escapeHTML(c.id)}">
            ${ICONS.phone}
            <span>Call</span>
          </button>
          <button type="button" class="btn btn-sm" data-whatsapp-customer="${escapeHTML(c.id)}">
            ${ICONS.whatsapp}
            <span>WhatsApp</span>
          </button>
          <button type="button" class="btn btn-sm" data-book-appointment="${escapeHTML(c.id)}">
            ${ICONS.calendar}
            <span>Appointment</span>
          </button>
          <button type="button" class="btn btn-sm" data-open-profile="${escapeHTML(c.id)}">Profile</button>
          <button type="button" class="btn btn-sm" data-edit-customer="${escapeHTML(c.id)}">Edit</button>
          ${
            c.archived
              ? `<button type="button" class="btn btn-sm" data-restore-customer="${escapeHTML(c.id)}">Restore</button>`
              : `<button type="button" class="btn btn-sm btn-danger" data-archive-customer="${escapeHTML(c.id)}">Archive</button>`
          }
        </div>
      </article>`
    )
    .join('');

  const contentBody =
    items.length > 0
      ? `
      <div class="desktop-table-wrap table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Customer</th>
              <th>Mobile</th>
              <th>Status</th>
              <th>Next Follow-up</th>
              <th>Assigned</th>
              <th style="text-align: right;">Actions</th>
            </tr>
          </thead>
          <tbody>${desktopRows}</tbody>
        </table>
      </div>
      <div class="mobile-cards-list">${mobileCards}</div>
      <div class="pagination-bar">
        <span class="tabular-nums">Showing page ${page} of ${totalPages} (${total} total)</span>
        <div class="pagination-controls">
          <button type="button" class="btn btn-sm" data-page="${page - 1}" ${page <= 1 ? 'disabled' : ''}>Previous</button>
          <button type="button" class="btn btn-sm" data-page="${page + 1}" ${page >= totalPages ? 'disabled' : ''}>Next</button>
        </div>
      </div>`
      : `<div class="empty-state">
          <div class="empty-state-icon">${ICONS.search}</div>
          <h3>${filters.showArchived ? 'No archived customers' : 'No matching customers found'}</h3>
          <p>${filters.search || filters.status !== 'all' || filters.source !== 'all' || filters.customerType !== 'all' || (filters.dialStatus && filters.dialStatus !== 'all') ? 'Try adjusting your search query or clearing active filters.' : 'Add your first customer record or import a CSV spreadsheet to populate this directory.'}</p>
          <div class="empty-state-actions">
            ${
              filters.search || filters.status !== 'all' || filters.source !== 'all' || filters.customerType !== 'all' || (filters.dialStatus && filters.dialStatus !== 'all')
                ? `<button type="button" class="btn" id="clear-customer-filters-btn">Clear Filters</button>`
                : `<button type="button" class="btn btn-primary" data-action="quick-add">Add Customer</button>
                   <button type="button" class="btn" data-action="import-csv">Import CSV</button>`
            }
          </div>
        </div>`;

  return `
    <section class="surface-card">
      <div class="section-header">
        <div>
          <h2 class="section-title">Customer Directory</h2>
          <p class="section-subtitle">Manage enquiries, duplicate checks, statuses, and portable CSV exports</p>
        </div>
        <div class="profile-actions">
          <div class="segmented-bar" role="tablist" aria-label="Archive visibility">
            <button type="button" class="segmented-btn ${!filters.showArchived ? 'active' : ''}" data-archive-tab="active">Active</button>
            <button type="button" class="segmented-btn ${filters.showArchived ? 'active' : ''}" data-archive-tab="archived">Archived</button>
          </div>
          <button type="button" class="btn btn-sm" data-action="import-csv">
            ${ICONS.upload}
            <span>Import CSV</span>
          </button>
          <button type="button" class="btn btn-sm" data-action="export-customers-csv">
            ${ICONS.download}
            <span>Export CSV</span>
          </button>
          <button type="button" class="btn btn-sm btn-primary" data-action="quick-add">
            ${ICONS.plus}
            <span>Add Customer</span>
          </button>
        </div>
      </div>

      <div class="toolbar-row">
        <div class="toolbar-filters">
          <div class="search-input-wrap">
            ${ICONS.search}
            <label for="customer-search-input" class="sr-only">Search customers</label>
            <input id="customer-search-input" type="search" class="form-input" placeholder="Search name, business, ID, mobile, email..." value="${escapeHTML(filters.search)}" />
          </div>

          <label for="customer-status-filter" class="sr-only">Filter by status</label>
          <select id="customer-status-filter" class="form-select filter-select">
            <option value="all">All Statuses</option>
            ${statusOptions}
          </select>

          <label for="customer-source-filter" class="sr-only">Filter by enquiry source</label>
          <select id="customer-source-filter" class="form-select filter-select">
            <option value="all">All Sources</option>
            ${sourceOptions}
          </select>

          <label for="customer-type-filter" class="sr-only">Filter by customer type</label>
          <select id="customer-type-filter" class="form-select filter-select">
            <option value="all">All Types</option>
            ${typeOptions}
          </select>

          <label for="customer-dial-filter" class="sr-only">Filter by dial status</label>
          <select id="customer-dial-filter" class="form-select filter-select">
            <option value="all" ${!filters.dialStatus || filters.dialStatus === 'all' ? 'selected' : ''}>All Dial / Non-Dial</option>
            <option value="dialed" ${filters.dialStatus === 'dialed' ? 'selected' : ''}>Dial Customer</option>
            <option value="non_dial" ${filters.dialStatus === 'non_dial' ? 'selected' : ''}>Non Dial Customer</option>
          </select>
        </div>
      </div>

      ${contentBody}
    </section>
  `;
}
