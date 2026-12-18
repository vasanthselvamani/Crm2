/**
 * ClientPulse CRM Application Controller (Vanilla ES6+ Module)
 * Coordinates IndexedDB, Router, Event Delegation, PWA Install, Offline Banner, and all CRM views.
 */
import { db, STORES } from './database.js';
import { jsonManager } from './json-manager.js';
import {
  customerManager,
  filterAndSortCustomers,
  findDuplicateMobile,
  paginateItems,
  validateCustomerInput,
} from './customer-manager.js';
import { activityManager, ACTIVITY_TYPES } from './activity-manager.js';
import { buildCallAction, callingManager } from './calling-manager.js';
import {
  buildWhatsAppUrl,
  interpolateMessageTemplate,
  whatsappManager,
} from './whatsapp-manager.js';
import { feedbackManager, validateFeedbackInput } from './feedback-manager.js';
import { buildFollowupBuckets, followupManager } from './followup-manager.js';
import { appointmentManager, buildAppointmentBuckets } from './appointment-manager.js';
import { computeDashboardMetrics } from './dashboard-manager.js';
import { generateReportData, reportManager } from './report-manager.js';
import {
  ACTIVITY_CSV_HEADERS,
  APPOINTMENT_CSV_HEADERS,
  FOLLOWUP_CSV_HEADERS,
  openTextFile,
  saveTextFile,
  serializeToCsv,
} from './csv-manager.js';
import { notificationManager } from './notification-manager.js';
import { Router } from './router.js';
import { debounce, escapeHTML, generateUniqueId, todayISO } from './utility.js';

import { renderDashboardView } from './views/dashboard-view.js';
import { renderCustomersView } from './views/customers-view.js';
import { renderCustomerProfileView } from './views/profile-view.js';
import { renderFollowupsView } from './views/followups-view.js';
import { renderAppointmentsView } from './views/appointments-view.js';
import { renderTemplatesView } from './views/templates-view.js';
import { renderReportsView } from './views/reports-view.js';
import {
  renderAppointmentModal,
  renderCallFeedbackModal,
  renderConfirmModal,
  renderCustomerFormModal,
  renderIOSInstallModal,
  renderScheduleFollowupModal,
  renderTemplateModal,
  renderWhatsAppModal,
} from './views/modals-view.js';

class CustomerTrackingApp {
  constructor() {
    const now = new Date();
    this.state = {
      route: 'dashboard',
      routeParam: null,
      config: null,
      customers: [],
      activities: [],
      appointments: [],
      followups: [],
      templates: [],
      customerFilters: {
        search: '',
        status: 'all',
        source: 'all',
        customerType: 'all',
        dialStatus: 'all',
        showArchived: false,
        page: 1,
      },
      profileTimelineFilter: 'all',
      followupTab: 'interested',
      appointmentTab: 'scheduled',
      calendarYear: now.getFullYear(),
      calendarMonth: now.getMonth(),
      selectedCalendarDate: null,
      activeReportType: 'total',
      theme: 'light',
      deferredInstallPrompt: null,
      activeWhatsAppCustomer: null,
    };

    this.workspaceEl = document.getElementById('app-workspace');
    this.modalRootEl = document.getElementById('modal-root');
    this.topbarTitleEl = document.getElementById('topbar-page-title');
    this.router = new Router((route, param) => this.handleRouteChange(route, param));
  }

  async init() {
    window.addEventListener('unhandledrejection', (event) => {
      event.preventDefault();
      notificationManager.showToast(
        event.reason?.message || 'An unexpected error occurred.',
        'error'
      );
    });

    this.setupTheme();
    this.setupOfflineListener();
    this.setupPWA();
    this.bindGlobalEvents();

    try {
      await db.init();
      await this.loadAllData();
      this.router.init();
      this.checkTodayAppointmentReminders();
    } catch (err) {
      this.workspaceEl.innerHTML = `<div class="surface-card empty-state"><h3>Database Initialization Error</h3><p>${escapeHTML(err.message)}</p></div>`;
    }
  }

  async loadAllData() {
    const [config, templates, customers, activities, appointments, followups] = await Promise.all([
      jsonManager.loadConfig(),
      jsonManager.loadTemplates(),
      customerManager.getAllCustomers(),
      activityManager.getAllActivities(),
      appointmentManager.getAllAppointments(),
      followupManager.getAllFollowups(),
    ]);

    this.state.config = config;
    this.state.templates = templates;
    this.state.customers = customers;
    this.state.activities = activities;
    this.state.appointments = appointments;
    this.state.followups = followups;

    const brandEl = document.getElementById('brand-name-label');
    if (brandEl && config.appName) {
      brandEl.textContent = config.appName;
    }

    this.updateNavBadges();
  }

  updateNavBadges() {
    const activeCustomers = this.state.customers.filter((c) => !c.archived).length;
    const fupBuckets = buildFollowupBuckets(
      this.state.followups,
      this.state.customers,
      this.state.activities
    );
    const aptBuckets = buildAppointmentBuckets(this.state.appointments, this.state.customers);

    const custEl = document.getElementById('nav-count-customers');
    const fupEl = document.getElementById('nav-count-followups');
    const aptEl = document.getElementById('nav-count-appointments');
    if (custEl) custEl.textContent = String(activeCustomers);
    if (fupEl) fupEl.textContent = String(fupBuckets.overdue.length + fupBuckets.today.length);
    if (aptEl) aptEl.textContent = String(aptBuckets.today.length);
  }

  setupTheme() {
    const saved = localStorage.getItem('clientpulse_theme');
    const prefersDark =
      window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const theme = saved || (prefersDark ? 'dark' : 'light');
    this.applyTheme(theme);
  }

  applyTheme(theme) {
    this.state.theme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('clientpulse_theme', theme);
    const label = document.getElementById('theme-toggle-label');
    if (label) {
      label.textContent = theme === 'dark' ? 'Light Mode' : 'Dark Mode';
    }
  }

  toggleTheme() {
    this.applyTheme(this.state.theme === 'dark' ? 'light' : 'dark');
  }

  setupOfflineListener() {
    const banner = document.getElementById('offline-banner');
    const syncStatus = () => {
      if (!banner) return;
      if (navigator.onLine) {
        banner.classList.add('hidden');
      } else {
        banner.classList.remove('hidden');
      }
    };
    window.addEventListener('online', syncStatus);
    window.addEventListener('offline', syncStatus);
    syncStatus();
  }

  setupPWA() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/service-worker.js').catch(() => {
        // Ignore registration issues in restricted environments
      });
    }

    const installBtn = document.getElementById('pwa-install-btn');
    const installLabel = document.getElementById('pwa-install-label');
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true;

    if (isStandalone || !installBtn) return;

    const isIOS = /iphone|ipad|ipod/i.test(window.navigator.userAgent);
    if (isIOS) {
      installBtn.classList.remove('hidden');
      if (installLabel) installLabel.textContent = 'Install on iOS';
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.state.deferredInstallPrompt = e;
      installBtn.classList.remove('hidden');
      if (installLabel) installLabel.textContent = 'Install App';
    });

    window.addEventListener('appinstalled', () => {
      this.state.deferredInstallPrompt = null;
      installBtn.classList.add('hidden');
      notificationManager.showToast('ClientPulse CRM installed on device.', 'success');
    });

    installBtn.addEventListener('click', async () => {
      if (this.state.deferredInstallPrompt) {
        await this.state.deferredInstallPrompt.prompt();
        const choice = await this.state.deferredInstallPrompt.userChoice;
        if (choice.outcome === 'accepted') {
          installBtn.classList.add('hidden');
        }
        this.state.deferredInstallPrompt = null;
      } else if (isIOS) {
        this.openModal(renderIOSInstallModal());
      }
    });
  }

  checkTodayAppointmentReminders() {
    if (notificationManager.supportsBrowserNotifications() && Notification.permission === 'granted') {
      const today = todayISO();
      const todayApts = this.state.appointments.filter(
        (a) => a.date === today && a.status === 'Scheduled'
      );
      if (todayApts.length > 0) {
        notificationManager.sendLocalReminder(
          'Today Appointments',
          `You have ${todayApts.length} scheduled appointment(s) today.`
        );
      }
    }
  }

  handleRouteChange(route, param) {
    this.state.route = route;
    this.state.routeParam = param;
    this.syncActiveNav(route);
    this.renderCurrentView();
  }

  syncActiveNav(route) {
    const activeTarget = route === 'profile' ? 'customers' : route;
    document.querySelectorAll('[data-nav]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.nav === activeTarget);
    });
  }

  renderCurrentView() {
    const { route, routeParam } = this.state;
    const titles = {
      dashboard: 'Dashboard',
      customers: 'Customers',
      profile: 'Customer Profile',
      followups: 'Follow-ups',
      appointments: 'Appointments',
      templates: 'Message Templates',
      reports: 'Reports & Data',
    };
    if (this.topbarTitleEl) {
      this.topbarTitleEl.textContent = titles[route] || 'Dashboard';
    }

    if (route === 'dashboard') {
      const metrics = computeDashboardMetrics({
        customers: this.state.customers,
        activities: this.state.activities,
        appointments: this.state.appointments,
        followups: this.state.followups,
      });
      this.workspaceEl.innerHTML = renderDashboardView(metrics);
      return;
    }

    if (route === 'customers') {
      const filtered = filterAndSortCustomers(this.state.customers, {
        ...this.state.customerFilters,
        activities: this.state.activities,
      });
      const paginated = paginateItems(
        filtered,
        this.state.customerFilters.page,
        this.state.config?.pageSize || 10
      );
      this.workspaceEl.innerHTML = renderCustomersView({
        paginated,
        filters: this.state.customerFilters,
        config: this.state.config,
      });
      return;
    }

    if (route === 'profile') {
      const customer = this.state.customers.find((c) => c.id === routeParam) || null;
      const activities = customer
        ? this.state.activities.filter(
            (a) =>
              a.customerId === customer.id &&
              (this.state.profileTimelineFilter === 'all' ||
                a.type === this.state.profileTimelineFilter)
          )
        : [];
      if (customer && this.topbarTitleEl) {
        this.topbarTitleEl.textContent = `${customer.name} (${customer.id})`;
      }
      this.workspaceEl.innerHTML = renderCustomerProfileView({
        customer,
        activities,
        timelineFilter: this.state.profileTimelineFilter,
      });
      return;
    }

    if (route === 'followups') {
      const buckets = buildFollowupBuckets(
        this.state.followups,
        this.state.customers,
        this.state.activities
      );
      this.workspaceEl.innerHTML = renderFollowupsView({
        buckets,
        activeTab: this.state.followupTab,
      });
      return;
    }

    if (route === 'appointments') {
      const buckets = buildAppointmentBuckets(this.state.appointments, this.state.customers);
      this.workspaceEl.innerHTML = renderAppointmentsView({
        buckets,
        activeTab: this.state.appointmentTab,
        calendarYear: this.state.calendarYear,
        calendarMonth: this.state.calendarMonth,
        selectedDate: this.state.selectedCalendarDate,
      });
      return;
    }

    if (route === 'templates') {
      this.workspaceEl.innerHTML = renderTemplatesView({
        templates: this.state.templates,
        config: this.state.config,
      });
      return;
    }

    if (route === 'reports') {
      const reportData = generateReportData(this.state.activeReportType, {
        customers: this.state.customers,
        activities: this.state.activities,
        appointments: this.state.appointments,
        followups: this.state.followups,
      });
      this.workspaceEl.innerHTML = renderReportsView({
        activeReportType: this.state.activeReportType,
        reportData,
      });
    }
  }

  openModal(html) {
    this.modalRootEl.innerHTML = html;
    this.modalRootEl.classList.add('open');
    this.modalRootEl.setAttribute('aria-hidden', 'false');
    const firstInput = this.modalRootEl.querySelector('input, select, textarea, button');
    if (firstInput) firstInput.focus();
  }

  closeModal() {
    this.modalRootEl.classList.remove('open');
    this.modalRootEl.setAttribute('aria-hidden', 'true');
    this.modalRootEl.innerHTML = '';
    this.state.activeWhatsAppCustomer = null;
  }

  bindGlobalEvents() {
    // Sidebar & mobile bottom nav clicks
    document.addEventListener('click', (e) => {
      const navBtn = e.target.closest('[data-nav]');
      if (navBtn) {
        this.router.navigate(navBtn.dataset.nav);
        return;
      }

      const navGo = e.target.closest('[data-nav-go]');
      if (navGo) {
        this.router.navigate(navGo.dataset.navGo);
        return;
      }

      if (e.target.closest('#theme-toggle-btn') || e.target.closest('#mobile-theme-btn')) {
        this.toggleTheme();
        return;
      }

      if (e.target.closest('#topbar-quick-add-btn')) {
        this.openCustomerModal();
        return;
      }

      if (e.target.closest('[data-close-modal]') || e.target === this.modalRootEl) {
        this.closeModal();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.modalRootEl.classList.contains('open')) {
        this.closeModal();
      }
    });

    // Workspace event delegation
    this.workspaceEl.addEventListener('click', async (e) => {
      const kpiBtn = e.target.closest('[data-kpi-nav]');
      if (kpiBtn) {
        const nav = kpiBtn.dataset.kpiNav;
        const filter = kpiBtn.dataset.kpiFilter;
        if (nav === 'customers') {
          this.state.customerFilters.status = filter || 'all';
          this.state.customerFilters.showArchived = false;
          this.state.customerFilters.page = 1;
        } else if (nav === 'followups') {
          this.state.followupTab = ['interested', 'not_interested', 'call_back', 'no_answer', 'visit_cus', 'converted'].includes(filter)
            ? filter
            : 'interested';
        } else if (nav === 'appointments') {
          this.state.appointmentTab = ['scheduled', 'completed', 'cancelled', 'rescheduled'].includes(filter)
            ? filter
            : 'scheduled';
          this.state.selectedCalendarDate = null;
        }
        this.router.navigate(nav);
        return;
      }

      const profileBtn = e.target.closest('[data-open-profile]');
      if (profileBtn) {
        this.state.profileTimelineFilter = 'all';
        this.router.navigate('profile', profileBtn.dataset.openProfile);
        return;
      }

      const actionBtn = e.target.closest('[data-action]');
      if (actionBtn) {
        const action = actionBtn.dataset.action;
        if (action === 'quick-add') this.openCustomerModal();
        if (action === 'import-csv') await this.handleImportCustomersCsv();
        if (action === 'export-customers-csv') {
          await customerManager.exportCustomersCsv(this.state.customers);
          notificationManager.showToast('Customers exported to CSV.', 'success');
        }
        if (action === 'export-activities-csv') {
          const csv = serializeToCsv(ACTIVITY_CSV_HEADERS, this.state.activities);
          await saveTextFile(`activities-${todayISO()}.csv`, csv);
          notificationManager.showToast('Activities exported to CSV.', 'success');
        }
        if (action === 'export-appointments-csv') {
          const csv = serializeToCsv(APPOINTMENT_CSV_HEADERS, this.state.appointments);
          await saveTextFile(`appointments-${todayISO()}.csv`, csv);
          notificationManager.showToast('Appointments exported to CSV.', 'success');
        }
        if (action === 'export-followups-csv') {
          const csv = serializeToCsv(FOLLOWUP_CSV_HEADERS, this.state.followups);
          await saveTextFile(`followups-${todayISO()}.csv`, csv);
          notificationManager.showToast('Follow-ups exported to CSV.', 'success');
        }
        return;
      }

      const editCustBtn = e.target.closest('[data-edit-customer]');
      if (editCustBtn) {
        const cust = this.state.customers.find((c) => c.id === editCustBtn.dataset.editCustomer);
        if (cust) this.openCustomerModal(cust);
        return;
      }

      const archCustBtn = e.target.closest('[data-archive-customer]');
      if (archCustBtn) {
        const cust = this.state.customers.find((c) => c.id === archCustBtn.dataset.archiveCustomer);
        if (cust) {
          this.openModal(
            renderConfirmModal({
              title: 'Archive Customer',
              message: `Move ${cust.name} (${cust.id}) to archived records? You can restore them anytime.`,
              confirmLabel: 'Archive Customer',
              actionId: 'archive-customer',
              targetId: cust.id,
            })
          );
        }
        return;
      }

      const restoreCustBtn = e.target.closest('[data-restore-customer]');
      if (restoreCustBtn) {
        await customerManager.restoreCustomer(restoreCustBtn.dataset.restoreCustomer);
        await this.loadAllData();
        this.renderCurrentView();
        notificationManager.showToast('Customer restored to active directory.', 'success');
        return;
      }

      const callBtn = e.target.closest('[data-call-customer]');
      if (callBtn) {
        this.openCallFlow(callBtn.dataset.callCustomer);
        return;
      }

      const waBtn = e.target.closest('[data-whatsapp-customer]');
      if (waBtn) {
        this.openWhatsAppFlow(waBtn.dataset.whatsappCustomer);
        return;
      }

      const fbBtn = e.target.closest('[data-feedback-customer]');
      if (fbBtn) {
        const cust = this.state.customers.find((c) => c.id === fbBtn.dataset.feedbackCustomer);
        if (cust) {
          this.openModal(
            renderCallFeedbackModal({
              customer: cust,
              telUri: '',
              config: this.state.config,
              channel: 'Interaction',
            })
          );
        }
        return;
      }

      const bookAptBtn = e.target.closest('[data-book-appointment]');
      if (bookAptBtn) {
        this.openModal(
          renderAppointmentModal({
            customers: this.state.customers,
            preselectedCustomerId: bookAptBtn.dataset.bookAppointment,
            config: this.state.config,
          })
        );
        return;
      }

      const editAptBtn = e.target.closest('[data-edit-appointment]');
      if (editAptBtn) {
        const apt = this.state.appointments.find((a) => a.id === editAptBtn.dataset.editAppointment);
        if (apt) {
          this.openModal(
            renderAppointmentModal({
              appointment: apt,
              customers: this.state.customers,
              config: this.state.config,
            })
          );
        }
        return;
      }

      const completeAptBtn = e.target.closest('[data-complete-appointment]');
      if (completeAptBtn) {
        await appointmentManager.updateStatus(
          completeAptBtn.dataset.completeAppointment,
          'Completed'
        );
        await this.loadAllData();
        this.renderCurrentView();
        notificationManager.showToast('Appointment marked completed.', 'success');
        return;
      }

      const cancelAptBtn = e.target.closest('[data-cancel-appointment]');
      if (cancelAptBtn) {
        await appointmentManager.updateStatus(
          cancelAptBtn.dataset.cancelAppointment,
          'Cancelled'
        );
        await this.loadAllData();
        this.renderCurrentView();
        notificationManager.showToast('Appointment cancelled.', 'info');
        return;
      }

      const completeFupBtn = e.target.closest('[data-complete-followup]');
      if (completeFupBtn) {
        await followupManager.completeFollowup(completeFupBtn.dataset.completeFollowup);
        await this.loadAllData();
        this.renderCurrentView();
        notificationManager.showToast('Follow-up marked completed.', 'success');
        return;
      }

      const cancelFupBtn = e.target.closest('[data-cancel-followup]');
      if (cancelFupBtn) {
        await followupManager.updateStatus(cancelFupBtn.dataset.cancelFollowup, 'Cancelled');
        await this.loadAllData();
        this.renderCurrentView();
        notificationManager.showToast('Follow-up cancelled.', 'info');
        return;
      }

      if (e.target.closest('#open-schedule-followup-btn')) {
        this.openModal(renderScheduleFollowupModal({ customers: this.state.customers }));
        return;
      }

      const archiveTab = e.target.closest('[data-archive-tab]');
      if (archiveTab) {
        this.state.customerFilters.showArchived = archiveTab.dataset.archiveTab === 'archived';
        this.state.customerFilters.page = 1;
        this.renderCurrentView();
        return;
      }

      const pageBtn = e.target.closest('[data-page]');
      if (pageBtn && !pageBtn.disabled) {
        this.state.customerFilters.page = Number(pageBtn.dataset.page) || 1;
        this.renderCurrentView();
        return;
      }

      if (e.target.closest('#clear-customer-filters-btn')) {
        this.state.customerFilters = {
          ...this.state.customerFilters,
          search: '',
          status: 'all',
          source: 'all',
          customerType: 'all',
          dialStatus: 'all',
          page: 1,
        };
        this.renderCurrentView();
        return;
      }

      const timelineTab = e.target.closest('[data-timeline-filter]');
      if (timelineTab) {
        this.state.profileTimelineFilter = timelineTab.dataset.timelineFilter;
        this.renderCurrentView();
        return;
      }

      const fupTab = e.target.closest('[data-followup-tab]');
      if (fupTab) {
        this.state.followupTab = fupTab.dataset.followupTab;
        this.renderCurrentView();
        return;
      }

      const aptTab = e.target.closest('[data-appointment-tab]');
      if (aptTab) {
        this.state.appointmentTab = aptTab.dataset.appointmentTab;
        this.state.selectedCalendarDate = null;
        this.renderCurrentView();
        return;
      }

      const calDate = e.target.closest('[data-calendar-date]');
      if (calDate) {
        this.state.selectedCalendarDate = calDate.dataset.calendarDate;
        this.renderCurrentView();
        return;
      }

      if (e.target.closest('#cal-clear-date')) {
        this.state.selectedCalendarDate = null;
        this.renderCurrentView();
        return;
      }

      if (e.target.closest('#cal-prev-month')) {
        this.state.calendarMonth -= 1;
        if (this.state.calendarMonth < 0) {
          this.state.calendarMonth = 11;
          this.state.calendarYear -= 1;
        }
        this.renderCurrentView();
        return;
      }

      if (e.target.closest('#cal-next-month')) {
        this.state.calendarMonth += 1;
        if (this.state.calendarMonth > 11) {
          this.state.calendarMonth = 0;
          this.state.calendarYear += 1;
        }
        this.renderCurrentView();
        return;
      }

      if (e.target.closest('#enable-reminders-btn')) {
        const perm = await notificationManager.requestReminderPermission();
        notificationManager.showToast(
          perm === 'granted'
            ? 'Local browser appointment reminders enabled.'
            : 'Browser notifications unavailable or blocked; in-app alerts remain active.',
          perm === 'granted' ? 'success' : 'info'
        );
        return;
      }

      if (e.target.closest('#new-template-btn')) {
        this.openModal(renderTemplateModal({ template: null }));
        return;
      }

      const editTplBtn = e.target.closest('[data-edit-template]');
      if (editTplBtn) {
        const tpl = this.state.templates.find((t) => t.id === editTplBtn.dataset.editTemplate);
        if (tpl) this.openModal(renderTemplateModal({ template: tpl }));
        return;
      }

      const delTplBtn = e.target.closest('[data-delete-template]');
      if (delTplBtn) {
        const tpl = this.state.templates.find((t) => t.id === delTplBtn.dataset.deleteTemplate);
        if (tpl) {
          this.openModal(
            renderConfirmModal({
              title: 'Delete Template',
              message: `Delete template "${tpl.name}"?`,
              confirmLabel: 'Delete',
              actionId: 'delete-template',
              targetId: tpl.id,
            })
          );
        }
        return;
      }

      const reportBtn = e.target.closest('[data-report-type]');
      if (reportBtn) {
        this.state.activeReportType = reportBtn.dataset.reportType;
        this.renderCurrentView();
        return;
      }

      if (e.target.closest('#export-report-csv-btn')) {
        await reportManager.exportReportCsv(this.state.activeReportType, {
          customers: this.state.customers,
          activities: this.state.activities,
          appointments: this.state.appointments,
          followups: this.state.followups,
        });
        notificationManager.showToast('Report exported to CSV.', 'success');
        return;
      }

      if (e.target.closest('#print-report-btn')) {
        window.print();
        return;
      }

      if (e.target.closest('#backup-json-btn')) {
        await jsonManager.exportFullBackup(this.state.config);
        notificationManager.showToast('Full JSON backup saved.', 'success');
        return;
      }

      if (e.target.closest('#restore-json-btn')) {
        await this.handleRestoreBackup();
      }
    });

    // Workspace input/change delegation (debounced search + filters)
    const debouncedSearch = debounce((value) => {
      this.state.customerFilters.search = value;
      this.state.customerFilters.page = 1;
      this.renderCurrentView();
      const input = document.getElementById('customer-search-input');
      if (input) {
        input.focus();
        input.setSelectionRange(value.length, value.length);
      }
    }, 220);

    this.workspaceEl.addEventListener('input', (e) => {
      if (e.target.id === 'customer-search-input') {
        debouncedSearch(e.target.value);
      }
    });

    this.workspaceEl.addEventListener('change', (e) => {
      if (e.target.id === 'customer-status-filter') {
        this.state.customerFilters.status = e.target.value;
        this.state.customerFilters.page = 1;
        this.renderCurrentView();
      } else if (e.target.id === 'customer-source-filter') {
        this.state.customerFilters.source = e.target.value;
        this.state.customerFilters.page = 1;
        this.renderCurrentView();
      } else if (e.target.id === 'customer-type-filter') {
        this.state.customerFilters.customerType = e.target.value;
        this.state.customerFilters.page = 1;
        this.renderCurrentView();
      } else if (e.target.id === 'customer-dial-filter') {
        this.state.customerFilters.dialStatus = e.target.value;
        this.state.customerFilters.page = 1;
        this.renderCurrentView();
      }
    });

    // Workspace form submits (Quick note & Business settings)
    this.workspaceEl.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (e.target.id === 'quick-note-form') {
        const customerId = e.target.dataset.customerId;
        const note = e.target.elements.note.value.trim();
        if (!note) return;
        await activityManager.logActivity({
          customerId,
          type: ACTIVITY_TYPES.NOTE,
          title: 'Note added',
          description: note,
        });
        await this.loadAllData();
        this.renderCurrentView();
        notificationManager.showToast('Note saved to timeline.', 'success');
      } else if (e.target.id === 'business-settings-form') {
        const businessName = e.target.elements.businessName.value.trim();
        const defaultCountryCode = e.target.elements.defaultCountryCode.value.trim();
        if (!businessName) return;
        this.state.config = await jsonManager.saveConfig({
          ...this.state.config,
          businessName,
          defaultCountryCode: defaultCountryCode || '+91',
        });
        notificationManager.showToast('Business settings saved.', 'success');
      }
    });

    // Modal input & click & submit delegation
    this.modalRootEl.addEventListener('input', (e) => {
      if (e.target.id === 'cust-mobile') {
        const form = document.getElementById('customer-form');
        const editingId = form ? form.dataset.customerId : '';
        const dup = findDuplicateMobile(this.state.customers, e.target.value, editingId || null);
        const box = document.getElementById('duplicate-warning-box');
        const txt = document.getElementById('duplicate-warning-text');
        if (box && txt) {
          if (dup) {
            txt.textContent = `Duplicate mobile matches ${dup.name} (${dup.id}).`;
            box.classList.remove('hidden');
          } else {
            box.classList.add('hidden');
          }
        }
      } else if (e.target.id === 'wa-message-preview' && this.state.activeWhatsAppCustomer) {
        const urlRes = buildWhatsAppUrl(
          this.state.activeWhatsAppCustomer.whatsapp || this.state.activeWhatsAppCustomer.mobile,
          e.target.value,
          this.state.config?.defaultCountryCode || '91'
        );
        const link = document.getElementById('open-wa-link-btn');
        if (link && urlRes.valid) {
          link.href = urlRes.url;
        }
      }
    });

    this.modalRootEl.addEventListener('change', (e) => {
      if (e.target.id === 'wa-template-select' && this.state.activeWhatsAppCustomer) {
        const customer = this.state.activeWhatsAppCustomer;
        const tplId = e.target.value;
        const previewEl = document.getElementById('wa-message-preview');
        const tpl = this.state.templates.find((t) => t.id === tplId);
        const text = tpl
          ? interpolateMessageTemplate(tpl.body, customer, {
              businessName: this.state.config?.businessName,
              appointmentDate: this.getNextCustomerAppointmentDate(customer.id),
            })
          : `Hello ${customer.name}, `;
        if (previewEl) previewEl.value = text;
        const urlRes = buildWhatsAppUrl(
          customer.whatsapp || customer.mobile,
          text,
          this.state.config?.defaultCountryCode || '91'
        );
        const link = document.getElementById('open-wa-link-btn');
        if (link && urlRes.valid) link.href = urlRes.url;
      }
    });

    this.modalRootEl.addEventListener('click', async (e) => {
      const sourceBtn = e.target.closest('[data-source-option]');
      if (sourceBtn) {
        const val = sourceBtn.dataset.sourceOption;
        const form = sourceBtn.closest('#customer-form');
        const hiddenInput = form?.querySelector('input[name="enquirySource"]');
        if (hiddenInput) hiddenInput.value = val;
        form?.querySelectorAll('[data-source-option]').forEach((btn) => {
          const isSelected = btn.dataset.sourceOption === val;
          btn.classList.toggle('active', isSelected);
          btn.setAttribute('aria-checked', isSelected ? 'true' : 'false');
        });
        return;
      }

      const telLink = e.target.closest('#launch-tel-link');
      if (telLink) {
        const form = document.getElementById('feedback-form');
        const customer = this.state.customers.find((c) => c.id === form?.dataset.customerId);
        if (customer) {
          await callingManager.logCallInitiated(customer, telLink.dataset.telUri);
          await this.loadAllData();
          notificationManager.showToast('Device dialer opened. Record call feedback when finished.', 'info');
        }
        return;
      }

      const openWaBtn = e.target.closest('#open-wa-link-btn');
      if (openWaBtn) {
        const customer = this.state.customers.find((c) => c.id === openWaBtn.dataset.customerId);
        const msg = document.getElementById('wa-message-preview')?.value || '';
        const tplSelect = document.getElementById('wa-template-select');
        const tplName = tplSelect ? tplSelect.options[tplSelect.selectedIndex]?.text : 'Custom';
        if (customer) {
          await whatsappManager.recordAttempt(customer, msg, tplName);
          await this.loadAllData();
          this.renderCurrentView();
          notificationManager.showToast('WhatsApp opened. Confirm once you press Send in WhatsApp.', 'info');
        }
        return;
      }

      const confirmWaBtn = e.target.closest('#confirm-wa-sent-btn');
      if (confirmWaBtn) {
        const customer = this.state.customers.find((c) => c.id === confirmWaBtn.dataset.customerId);
        const msg = document.getElementById('wa-message-preview')?.value || '';
        const tplSelect = document.getElementById('wa-template-select');
        const tplName = tplSelect ? tplSelect.options[tplSelect.selectedIndex]?.text : 'Custom';
        if (customer) {
          await whatsappManager.confirmSent(customer, msg, tplName);
          await this.loadAllData();
          this.closeModal();
          this.renderCurrentView();
          notificationManager.showToast('WhatsApp message marked as sent in timeline.', 'success');
        }
        return;
      }

      const confirmBtn = e.target.closest('#confirm-modal-action-btn');
      if (confirmBtn) {
        const action = confirmBtn.dataset.confirmAction;
        const targetId = confirmBtn.dataset.targetId;
        if (action === 'archive-customer') {
          await customerManager.archiveCustomer(targetId);
          await this.loadAllData();
          this.closeModal();
          this.renderCurrentView();
          notificationManager.showToast('Customer archived.', 'info');
        } else if (action === 'delete-template') {
          await jsonManager.deleteTemplate(targetId);
          await this.loadAllData();
          this.closeModal();
          this.renderCurrentView();
          notificationManager.showToast('Template deleted.', 'info');
        }
      }
    });

    this.modalRootEl.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (e.target.id === 'customer-form') {
        await this.handleCustomerFormSubmit(e.target);
      } else if (e.target.id === 'feedback-form') {
        await this.handleFeedbackFormSubmit(e.target);
      } else if (e.target.id === 'appointment-form') {
        await this.handleAppointmentFormSubmit(e.target);
      } else if (e.target.id === 'template-form') {
        await this.handleTemplateFormSubmit(e.target);
      } else if (e.target.id === 'schedule-followup-form') {
        await this.handleScheduleFollowupSubmit(e.target);
      }
    });
  }

  openCustomerModal(customer = null) {
    this.openModal(renderCustomerFormModal({ customer, config: this.state.config }));
  }

  openCallFlow(customerId) {
    const customer = this.state.customers.find((c) => c.id === customerId);
    if (!customer) return;
    const defaultCode = this.state.config?.defaultCountryCode || '+91';
    const check = buildCallAction(customer.mobile, defaultCode);
    if (!check.valid) {
      notificationManager.showToast(check.error, 'error');
      return;
    }

    this.openModal(
      renderCallFeedbackModal({
        customer,
        telUri: check.uri,
        config: this.state.config,
        channel: 'Call',
      })
    );

    try {
      const uri = callingManager.initiateDialer(customer, defaultCode);
      callingManager.logCallInitiated(customer, uri).then(async () => {
        await this.loadAllData();
        this.renderCurrentView();
      });
    } catch (err) {
      notificationManager.showToast(err.message, 'error');
    }
  }

  getNextCustomerAppointmentDate(customerId) {
    const today = todayISO();
    const upcoming = this.state.appointments
      .filter((a) => a.customerId === customerId && a.date >= today && a.status !== 'Cancelled')
      .sort((a, b) => a.date.localeCompare(b.date));
    return upcoming[0]?.date || '';
  }

  openWhatsAppFlow(customerId) {
    const customer = this.state.customers.find((c) => c.id === customerId);
    if (!customer) return;
    this.state.activeWhatsAppCustomer = customer;
    const firstTpl = this.state.templates[0];
    const previewText = firstTpl
      ? interpolateMessageTemplate(firstTpl.body, customer, {
          businessName: this.state.config?.businessName,
          appointmentDate: this.getNextCustomerAppointmentDate(customer.id),
        })
      : `Hello ${customer.name}, `;
    const urlRes = buildWhatsAppUrl(
      customer.whatsapp || customer.mobile,
      previewText,
      this.state.config?.defaultCountryCode || '91'
    );
    if (!urlRes.valid) {
      notificationManager.showToast(urlRes.error, 'error');
      return;
    }

    this.openModal(
      renderWhatsAppModal({
        customer,
        templates: this.state.templates,
        selectedTemplateId: firstTpl ? firstTpl.id : 'custom',
        previewText,
        waUrl: urlRes.url,
      })
    );
  }

  async handleCustomerFormSubmit(form) {
    const fd = new FormData(form);
    const data = Object.fromEntries(fd.entries());
    data.allowDuplicate = Boolean(form.querySelector('#allow-duplicate-checkbox')?.checked);

    // Clear prior inline errors
    ['name', 'mobile', 'whatsapp', 'email'].forEach((field) => {
      const el = form.querySelector(`#err-${field}`);
      if (el) el.textContent = '';
    });

    const validation = validateCustomerInput(data);
    if (!validation.valid) {
      for (const [field, msg] of Object.entries(validation.errors)) {
        const el = form.querySelector(`#err-${field}`);
        if (el) el.textContent = msg;
      }
      return;
    }

    const editingId = form.dataset.customerId;
    try {
      if (editingId) {
        await customerManager.updateCustomer(editingId, data);
        notificationManager.showToast('Customer updated.', 'success');
      } else {
        const created = await customerManager.createCustomer(data, this.state.config);
        notificationManager.showToast(`Customer ${created.id} created.`, 'success');
      }
      await this.loadAllData();
      this.closeModal();
      this.renderCurrentView();
    } catch (err) {
      if (err.duplicateCustomer) {
        const box = form.querySelector('#duplicate-warning-box');
        const txt = form.querySelector('#duplicate-warning-text');
        if (box && txt) {
          txt.textContent = err.message;
          box.classList.remove('hidden');
        }
      } else {
        notificationManager.showToast(err.message, 'error');
      }
    }
  }

  async handleFeedbackFormSubmit(form) {
    const fd = new FormData(form);
    const data = Object.fromEntries(fd.entries());
    const errEl = form.querySelector('#err-fb-remarks');
    if (errEl) errEl.textContent = '';

    const validation = validateFeedbackInput({ outcome: data.outcome, remarks: data.remarks });
    if (!validation.valid) {
      if (validation.errors.remarks && errEl) {
        errEl.textContent = validation.errors.remarks;
        form.querySelector('#fb-remarks')?.focus();
      } else {
        notificationManager.showToast(validation.errors.outcome || 'Please complete required fields.', 'error');
      }
      return;
    }

    try {
      await feedbackManager.submitFeedback({
        customerId: form.dataset.customerId,
        channel: form.dataset.channel || 'Call',
        ...data,
      });
      await this.loadAllData();
      this.closeModal();
      this.renderCurrentView();
      notificationManager.showToast('Feedback recorded in customer timeline.', 'success');
    } catch (err) {
      notificationManager.showToast(err.message, 'error');
    }
  }

  async handleAppointmentFormSubmit(form) {
    const fd = new FormData(form);
    const data = Object.fromEntries(fd.entries());
    if (form.dataset.appointmentId) {
      data.id = form.dataset.appointmentId;
    }
    try {
      await appointmentManager.saveAppointment(data);
      await this.loadAllData();
      this.closeModal();
      this.renderCurrentView();
      notificationManager.showToast('Appointment saved.', 'success');
    } catch (err) {
      notificationManager.showToast(err.message, 'error');
    }
  }

  async handleTemplateFormSubmit(form) {
    const fd = new FormData(form);
    const name = String(fd.get('name') || '').trim();
    const category = String(fd.get('category') || 'Custom');
    const body = String(fd.get('body') || '').trim();
    if (!name || !body) {
      notificationManager.showToast('Template name and message body are required.', 'error');
      return;
    }
    const id = form.dataset.templateId || generateUniqueId('TPL');
    await jsonManager.saveTemplate({ id, name, category, body });
    await this.loadAllData();
    this.closeModal();
    this.renderCurrentView();
    notificationManager.showToast('Message template saved.', 'success');
  }

  async handleScheduleFollowupSubmit(form) {
    const fd = new FormData(form);
    const data = Object.fromEntries(fd.entries());
    try {
      await followupManager.createFollowup(data);
      await this.loadAllData();
      this.closeModal();
      this.renderCurrentView();
      notificationManager.showToast('Follow-up scheduled.', 'success');
    } catch (err) {
      notificationManager.showToast(err.message, 'error');
    }
  }

  async handleImportCustomersCsv() {
    const file = await openTextFile('.csv,text/csv');
    if (!file) return;
    const result = await customerManager.importCustomersCsv(file.text, this.state.config);
    await this.loadAllData();
    this.renderCurrentView();
    if (result.imported > 0) {
      notificationManager.showToast(
        `Imported ${result.imported} customer(s)${result.skipped ? `, skipped ${result.skipped} duplicate(s)` : ''}.`,
        'success'
      );
    } else {
      notificationManager.showToast(
        result.errors[0] || 'No valid customer records found in CSV.',
        'error'
      );
    }
  }

  async handleRestoreBackup() {
    const file = await openTextFile('.json,application/json');
    if (!file) return;
    const check = jsonManager.validateBackupPayload(file.text);
    if (!check.valid) {
      notificationManager.showToast(check.error, 'error');
      return;
    }
    await jsonManager.restoreFullBackup(check.payload);
    await this.loadAllData();
    this.renderCurrentView();
    notificationManager.showToast('Backup restored successfully.', 'success');
  }
}

const app = new CustomerTrackingApp();
app.init();
