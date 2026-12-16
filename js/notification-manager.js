/**
 * Notification Manager: accessible toast alerts and optional local browser reminders.
 */
import { escapeHTML } from './utility.js';

export class NotificationManager {
  constructor() {
    this.container = null;
  }

  getContainer() {
    if (!this.container) {
      this.container = document.getElementById('toast-container');
    }
    return this.container;
  }

  showToast(message, type = 'info', durationMs = 3600) {
    const container = this.getContainer();
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');

    const text = document.createElement('span');
    text.textContent = message;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'toast-close';
    closeBtn.setAttribute('aria-label', 'Dismiss notification');
    closeBtn.innerHTML = '&times;';
    closeBtn.addEventListener('click', () => toast.remove());

    toast.appendChild(text);
    toast.appendChild(closeBtn);
    container.appendChild(toast);

    requestAnimationFrame(() => toast.classList.add('toast-visible'));

    if (durationMs > 0) {
      setTimeout(() => {
        toast.classList.remove('toast-visible');
        setTimeout(() => toast.remove(), 220);
      }, durationMs);
    }
  }

  supportsBrowserNotifications() {
    return typeof window !== 'undefined' && 'Notification' in window;
  }

  async requestReminderPermission() {
    if (!this.supportsBrowserNotifications()) return 'unsupported';
    if (Notification.permission === 'granted') return 'granted';
    return Notification.requestPermission();
  }

  sendLocalReminder(title, body) {
    if (!this.supportsBrowserNotifications() || Notification.permission !== 'granted') {
      this.showToast(`${escapeHTML(title)}: ${escapeHTML(body)}`, 'info', 4500);
      return false;
    }
    new Notification(title, {
      body,
      icon: '/assets/icons/pwa-192x192.png',
    });
    return true;
  }
}

export const notificationManager = new NotificationManager();
