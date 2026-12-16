/**
 * WhatsApp Manager: interpolates templates, previews messages, builds Click-to-Chat URLs,
 * records message attempts, and records manual user confirmation of sending.
 */
import { activityManager, ACTIVITY_TYPES } from './activity-manager.js';
import { formatDisplayDate, phoneDigitsOnly, todayISO, validatePhone } from './utility.js';

export function interpolateMessageTemplate(templateBody, customer = {}, context = {}) {
  const businessName = context.businessName || 'Our Business';
  const appointmentDate = context.appointmentDate
    ? formatDisplayDate(context.appointmentDate)
    : customer.nextFollowupDate
    ? formatDisplayDate(customer.nextFollowupDate)
    : 'the scheduled date';
  const todayFormatted = formatDisplayDate(context.date || todayISO());

  const replacements = {
    '{Name}': customer.name || 'Customer',
    '{Mobile}': customer.mobile || '',
    '{Date}': todayFormatted,
    '{AppointmentDate}': appointmentDate,
    '{BusinessName}': businessName,
  };

  let output = String(templateBody || '');
  for (const [token, value] of Object.entries(replacements)) {
    output = output.split(token).join(value);
  }
  return output;
}

export function buildWhatsAppUrl(phoneNumber, messageText, defaultCountryCode = '91') {
  if (!validatePhone(phoneNumber)) {
    return { valid: false, error: 'Enter a valid WhatsApp number (7 to 15 digits).', url: '' };
  }
  const digits = phoneDigitsOnly(phoneNumber, defaultCountryCode);
  const encoded = encodeURIComponent(String(messageText || '').trim());
  return {
    valid: true,
    error: '',
    url: `https://wa.me/${digits}?text=${encoded}`,
  };
}

export class WhatsAppManager {
  async recordAttempt(customer, messageText, templateName = 'Custom Message') {
    return activityManager.logActivity({
      customerId: customer.id,
      type: ACTIVITY_TYPES.WHATSAPP,
      title: `WhatsApp composer opened (${templateName})`,
      description: messageText,
      outcome: 'Attempted (User must press Send in WhatsApp)',
      meta: { templateName, confirmedSent: false },
    });
  }

  async confirmSent(customer, messageText, templateName = 'Custom Message') {
    return activityManager.logActivity({
      customerId: customer.id,
      type: ACTIVITY_TYPES.WHATSAPP,
      title: `WhatsApp message confirmed sent (${templateName})`,
      description: messageText,
      outcome: 'Sent (User Confirmed)',
      meta: { templateName, confirmedSent: true },
    });
  }
}

export const whatsappManager = new WhatsAppManager();
