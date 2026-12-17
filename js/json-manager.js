/**
 * JSON Manager: loads app config & message_templates.json, persists customizations in IndexedDB,
 * and handles full-system JSON backup and validated restore.
 */
import { db, STORES } from './database.js';
import { saveTextFile } from './csv-manager.js';

export const DEFAULT_CONFIG = {
  appName: 'ClientPulse CRM',
  businessName: 'Northstar Advisory',
  defaultCountryCode: '+91',
  schemaVersion: 1,
  customerIdPrefix: 'CUS',
  customerIdPad: 4,
  pageSize: 10,
  dateFormat: 'YYYY-MM-DD',
  theme: 'light',
  customerTypes: ['Business', 'Salary'],
  enquirySources: ['Branch', 'Own Source'],
  customerStatuses: ['Interested', 'Not Interested', 'Call Back', 'No Answer', 'Meeting Required', 'Converted'],
  feedbackOutcomes: ['Interested', 'Not Interested', 'Call Back', 'No Answer', 'Meeting Required', 'Converted'],
  appointmentStatuses: ['Scheduled', 'Completed', 'Cancelled', 'Rescheduled'],
  followupStatuses: ['Scheduled', 'Completed', 'Cancelled', 'Rescheduled'],
};

export class JsonManager {
  async loadConfig() {
    let remoteConfig = {};
    try {
      const res = await fetch('/config/config.json');
      if (res.ok) remoteConfig = await res.json();
    } catch {
      // Offline or fetch fallback handled cleanly
    }

    const stored = await db.getById(STORES.SETTINGS, 'appConfig');
    const merged = {
      ...DEFAULT_CONFIG,
      ...remoteConfig,
      ...(stored && stored.value ? stored.value : {}),
      customerTypes: ['Business', 'Salary'],
      enquirySources: ['Branch', 'Own Source'],
      customerStatuses: ['Interested', 'Not Interested', 'Call Back', 'No Answer', 'Meeting Required', 'Converted'],
      feedbackOutcomes: ['Interested', 'Not Interested', 'Call Back', 'No Answer', 'Meeting Required', 'Converted'],
      followupStatuses: ['Scheduled', 'Completed', 'Cancelled', 'Rescheduled'],
    };
    return merged;
  }

  async saveConfig(nextConfig) {
    await db.put(STORES.SETTINGS, {
      key: 'appConfig',
      value: nextConfig,
      updatedAt: new Date().toISOString(),
    });
    return nextConfig;
  }

  async loadTemplates() {
    const existing = await db.getAll(STORES.TEMPLATES);
    if (existing.length > 0) {
      return existing;
    }

    let defaults = [];
    try {
      const res = await fetch('/config/message_templates.json');
      if (res.ok) {
        defaults = await res.json();
      }
    } catch {
      // Fallback empty if offline before cache
    }

    if (Array.isArray(defaults) && defaults.length > 0) {
      await db.putMany(STORES.TEMPLATES, defaults);
      return defaults;
    }
    return [];
  }

  async saveTemplate(template) {
    await db.put(STORES.TEMPLATES, template);
    return template;
  }

  async deleteTemplate(id) {
    return db.delete(STORES.TEMPLATES, id);
  }

  async exportFullBackup(config) {
    const [customers, activities, appointments, followups, templates] = await Promise.all([
      db.getAll(STORES.CUSTOMERS),
      db.getAll(STORES.ACTIVITIES),
      db.getAll(STORES.APPOINTMENTS),
      db.getAll(STORES.FOLLOWUPS),
      db.getAll(STORES.TEMPLATES),
    ]);

    const payload = {
      schemaVersion: config.schemaVersion || 1,
      exportedAt: new Date().toISOString(),
      appName: config.appName,
      config,
      data: {
        customers,
        activities,
        appointments,
        followups,
        templates,
      },
    };

    const filename = `clientpulse-backup-${new Date().toISOString().slice(0, 10)}.json`;
    return saveTextFile(filename, JSON.stringify(payload, null, 2), 'application/json');
  }

  validateBackupPayload(rawText) {
    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      return { valid: false, error: 'Invalid JSON file format.' };
    }

    if (!parsed || typeof parsed !== 'object' || !parsed.data) {
      return { valid: false, error: 'Backup file is missing required "data" structure.' };
    }

    const { customers, activities, appointments, followups, templates } = parsed.data;
    if (!Array.isArray(customers)) {
      return { valid: false, error: 'Backup file "data.customers" must be an array.' };
    }

    return {
      valid: true,
      payload: {
        config: parsed.config || null,
        customers,
        activities: Array.isArray(activities) ? activities : [],
        appointments: Array.isArray(appointments) ? appointments : [],
        followups: Array.isArray(followups) ? followups : [],
        templates: Array.isArray(templates) ? templates : [],
      },
    };
  }

  async restoreFullBackup(validatedPayload) {
    await Promise.all([
      db.putMany(STORES.CUSTOMERS, validatedPayload.customers, true),
      db.putMany(STORES.ACTIVITIES, validatedPayload.activities, true),
      db.putMany(STORES.APPOINTMENTS, validatedPayload.appointments, true),
      db.putMany(STORES.FOLLOWUPS, validatedPayload.followups, true),
      validatedPayload.templates.length > 0
        ? db.putMany(STORES.TEMPLATES, validatedPayload.templates, true)
        : Promise.resolve(0),
    ]);

    if (validatedPayload.config) {
      await this.saveConfig(validatedPayload.config);
    }
    return true;
  }
}

export const jsonManager = new JsonManager();
