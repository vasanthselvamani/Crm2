/**
 * Reports, CSV Portability, and JSON Backup/Restore View Renderer
 */
import { escapeHTML } from '../utility.js';
import { REPORT_TYPES } from '../report-manager.js';
import { supportsFileSystemAccess } from '../csv-manager.js';
import { ICONS } from '../ui-icons.js';

export function renderReportsView({ activeReportType, reportData }) {
  const menuHtml = REPORT_TYPES.map(
    (r) => `
    <button type="button" class="report-menu-btn ${activeReportType === r.id ? 'active' : ''}" data-report-type="${r.id}">
      ${escapeHTML(r.label)}
    </button>`
  ).join('');

  const headHtml = reportData.headers.map((h) => `<th>${escapeHTML(h)}</th>`).join('');
  const bodyHtml =
    reportData.rows.length > 0
      ? reportData.rows
          .map(
            (row) => `
          <tr>
            ${reportData.headers
              .map((h) => `<td>${escapeHTML(row[h] !== undefined && row[h] !== null && row[h] !== '' ? String(row[h]) : '—')}</td>`)
              .join('')}
          </tr>`
          )
          .join('')
      : `<tr><td colspan="${reportData.headers.length}" style="text-align: center; padding: 28px; color: var(--text-muted);">No records match this report.</td></tr>`;

  return `
    <div class="reports-layout">
      <aside class="surface-card no-print">
        <h2 class="section-title" style="margin-bottom: 12px;">Reports</h2>
        <div class="report-menu">${menuHtml}</div>
      </aside>

      <div>
        <section class="surface-card">
          <div class="section-header">
            <div>
              <h2 class="section-title">${escapeHTML(reportData.title)}</h2>
              <p class="section-subtitle">${escapeHTML(reportData.summary)}</p>
            </div>
            <div class="profile-actions no-print">
              <button type="button" class="btn btn-sm" id="export-report-csv-btn">
                ${ICONS.download}
                <span>Export Report CSV</span>
              </button>
              <button type="button" class="btn btn-sm" id="print-report-btn">
                ${ICONS.printer}
                <span>Print Report</span>
              </button>
            </div>
          </div>

          <div class="table-scroll">
            <table class="data-table">
              <thead><tr>${headHtml}</tr></thead>
              <tbody>${bodyHtml}</tbody>
            </table>
          </div>
        </section>

        <section class="backup-grid no-print">
          <article class="surface-card">
            <h3 class="section-title">Portable CSV Data</h3>
            <p class="section-subtitle" style="margin-bottom: 14px;">
              Export individual IndexedDB stores to CSV or import customer spreadsheets.
              ${supportsFileSystemAccess() ? 'File System Access API supported for direct file save/open.' : 'Standard browser download/upload active.'}
            </p>
            <div class="profile-actions">
              <button type="button" class="btn btn-sm" data-action="export-customers-csv">Customers CSV</button>
              <button type="button" class="btn btn-sm" data-action="export-activities-csv">Activities CSV</button>
              <button type="button" class="btn btn-sm" data-action="export-appointments-csv">Appointments CSV</button>
              <button type="button" class="btn btn-sm" data-action="export-followups-csv">Follow-ups CSV</button>
              <button type="button" class="btn btn-sm btn-primary" data-action="import-csv">Import Customers CSV</button>
            </div>
          </article>

          <article class="surface-card">
            <h3 class="section-title">Full System Backup &amp; Restore</h3>
            <p class="section-subtitle" style="margin-bottom: 14px;">
              Save a complete JSON snapshot of all customers, activities, appointments, follow-ups, templates, and settings.
            </p>
            <div class="profile-actions">
              <button type="button" class="btn btn-sm btn-primary" id="backup-json-btn">
                ${ICONS.download}
                <span>Download JSON Backup</span>
              </button>
              <button type="button" class="btn btn-sm" id="restore-json-btn">
                ${ICONS.upload}
                <span>Restore Backup</span>
              </button>
            </div>
          </article>
        </section>
      </div>
    </div>
  `;
}
