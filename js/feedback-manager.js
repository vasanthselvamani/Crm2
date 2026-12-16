/**
 * Feedback Manager: logs call/message feedback, updates customer status,
 * and schedules next follow-up automatically when provided.
 */
import { db, STORES } from './database.js';
import { activityManager, ACTIVITY_TYPES } from './activity-manager.js';
import { generateUniqueId, nowTimeHHMM, todayISO } from './utility.js';

export function mapFeedbackToCustomerStatus(outcome, currentStatus) {
  switch (outcome) {
    case 'Interested':
    case 'Meeting Required':
      return 'Interested';
    case 'Call Later':
    case 'No Answer':
      return 'Pending';
    case 'Converted':
      return 'Converted';
    case 'Not Interested':
    case 'Rejected':
      return 'Rejected';
    default:
      return currentStatus || 'Pending';
  }
}

export class FeedbackManager {
  async submitFeedback({
    customerId,
    channel = 'Call',
    outcome,
    feedbackDate = todayISO(),
    feedbackTime = nowTimeHHMM(),
    remarks = '',
    nextFollowupDate = '',
    nextFollowupTime = '10:00',
    nextAction = '',
  }) {
    const customer = await db.getById(STORES.CUSTOMERS, customerId);
    if (!customer) throw new Error('Customer not found.');
    if (!outcome) throw new Error('Please select a feedback outcome.');

    const timestamp = new Date(`${feedbackDate}T${feedbackTime || '09:00'}:00`).toISOString();
    const nextStatus = mapFeedbackToCustomerStatus(outcome, customer.status);

    // 1. Log activity
    const activity = await activityManager.logActivity({
      customerId,
      type: ACTIVITY_TYPES.FEEDBACK,
      title: `${channel} Feedback: ${outcome}`,
      description: remarks || `Recorded ${channel.toLowerCase()} feedback.`,
      outcome,
      timestamp,
      meta: {
        channel,
        nextFollowupDate,
        nextFollowupTime,
        nextAction,
      },
    });

    // 2. Update customer record
    const updatedCustomer = {
      ...customer,
      status: nextStatus,
      nextFollowupDate: nextFollowupDate || customer.nextFollowupDate,
      remarks: remarks ? remarks : customer.remarks,
      updatedAt: new Date().toISOString(),
    };
    await db.put(STORES.CUSTOMERS, updatedCustomer);

    // 3. Create follow-up task if next follow-up date specified
    let followup = null;
    if (nextFollowupDate) {
      followup = {
        id: generateUniqueId('FUP'),
        customerId,
        dueDate: nextFollowupDate,
        dueTime: nextFollowupTime || '10:00',
        action: nextAction || 'Follow-up Call',
        notes: remarks || `Scheduled after ${outcome} feedback.`,
        status: 'Pending',
        lastFeedback: outcome,
        completedAt: '',
        createdAt: new Date().toISOString(),
      };
      await db.put(STORES.FOLLOWUPS, followup);

      await activityManager.logActivity({
        customerId,
        type: ACTIVITY_TYPES.FOLLOWUP,
        title: `Follow-up scheduled for ${nextFollowupDate}`,
        description: `${followup.action}${followup.dueTime ? ` at ${followup.dueTime}` : ''}`,
        outcome: 'Pending',
      });
    }

    return { activity, updatedCustomer, followup };
  }
}

export const feedbackManager = new FeedbackManager();
