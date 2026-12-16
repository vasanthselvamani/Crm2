/**
 * Calling Manager: validates phone numbers, builds tel: URIs, opens device dialer,
 * and records call initiation + user-reported call feedback (never claims automatic call completion).
 */
import { activityManager, ACTIVITY_TYPES } from './activity-manager.js';
import { formatTelUri, validatePhone } from './utility.js';

export function buildCallAction(mobile, defaultCountryCode = '+91') {
  if (!validatePhone(mobile)) {
    return { valid: false, error: 'Phone number must contain 7 to 15 digits.', uri: '' };
  }
  const uri = formatTelUri(mobile, defaultCountryCode);
  return { valid: true, error: '', uri };
}

export class CallingManager {
  initiateDialer(customer, defaultCountryCode = '+91') {
    const action = buildCallAction(customer.mobile, defaultCountryCode);
    if (!action.valid) {
      throw new Error(action.error);
    }

    // Trigger native tel: URI via anchor click without window.open
    const link = document.createElement('a');
    link.href = action.uri;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    return action.uri;
  }

  async logCallInitiated(customer, uri) {
    return activityManager.logActivity({
      customerId: customer.id,
      type: ACTIVITY_TYPES.CALL,
      title: 'Device dialer opened',
      description: `Dialer launched for ${customer.mobile}. Awaiting manual call feedback.`,
      outcome: 'Dialer Opened',
      meta: { telUri: uri },
    });
  }
}

export const callingManager = new CallingManager();
