# ClientPulse CRM — Customer Tracking Management System

An offline-first Customer Tracking Management System built strictly with **HTML5**, **CSS3**, and **Vanilla JavaScript (ES6+ Modules)**, using **IndexedDB** for local working storage, **CSV** as the portable data format, **JSON** for configuration and message templates, **Service Worker** for offline support, and the **File System Access API** where supported.

## Architecture & Directory Layout

- `index.html` — Semantic HTML5 application shell (desktop sidebar, top bar, mobile bottom navigation, modal & toast containers)
- `manifest.json` — Web App Manifest for installability on Windows, Android, and iOS
- `service-worker.js` — Offline app-shell caching and network-fallback strategy
- `css/` — Pure CSS3 modular stylesheets (`themes.css`, `style.css`, `dashboard.css`, `customers.css`, `responsive.css`)
- `js/` — Modular Vanilla ES6+ application logic (`app.js`, `router.js`, `database.js`, `csv-manager.js`, `json-manager.js`, `customer-manager.js`, `activity-manager.js`, `feedback-manager.js`, `appointment-manager.js`, `followup-manager.js`, `whatsapp-manager.js`, `calling-manager.js`, `dashboard-manager.js`, `report-manager.js`, `notification-manager.js`, `utility.js`, `ui-icons.js`, and `js/views/*`)
- `config/` — `config.json` and `message_templates.json`
- `data/` — Portable CSV templates (`customers.csv`, `activities.csv`, `appointments.csv`, `followups.csv`)
- `assets/icons/` — SVG and PNG PWA icons (`180x180`, `192x192`, `512x512`, `512x512 maskable`)

## Setup & Running Locally

1. Install dependencies (used only for the local static dev server / build tooling):
   ```bash
   npm install
   ```
2. Start the development server on port 3000:
   ```bash
   npm run dev
   ```
3. Build production static assets into `dist/`:
   ```bash
   npm run build
   ```
4. Serve `dist/` with any static HTTP server (or `npm run preview`) for offline PWA installation on Windows desktop, Android Chrome, or iOS Safari ("Share -> Add to Home Screen").

## Browser Compatibility & Notes

- **Calling (`tel:` URI)**: Launches the device dialer on mobile or paired desktop apps; users log the call outcome manually upon returning to the app.
- **WhatsApp Click-to-Chat (`https://wa.me/...`)**: Opens WhatsApp with pre-filled template placeholders (`{Name}`, `{Mobile}`, `{Date}`, `{AppointmentDate}`, `{BusinessName}`). Users must press Send in WhatsApp and can confirm sent status in the app.
- **File System Access API**: Used automatically on Chromium desktop browsers for direct CSV/JSON open and save dialogs, with automatic fallback to standard browser download/file-input on iOS Safari and Firefox.
