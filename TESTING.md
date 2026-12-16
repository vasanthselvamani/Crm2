# Testing Documentation — ClientPulse CRM

## 1. Automated Unit Tests

Run the decoupled pure-logic test suite (`tests/core.test.js`) using Node's built-in test runner:

```bash
npx --yes tsx --test tests/core.test.js
```

### Covered Modules
- `utility.js`: Sequential `CUS0001` ID generation, phone validation/normalization, `tel:` URI formatting, CSV formula-injection escaping.
- `csv-manager.js`: RFC-4180 CSV serialization & multi-line quoted parsing, required column & row validation.
- `customer-manager.js`: Input validation, duplicate mobile detection, search/filter/sort, and pagination.
- `calling-manager.js`: `tel:` URI builder and validation.
- `whatsapp-manager.js`: Placeholder interpolation (`{Name}`, `{Mobile}`, `{Date}`, `{AppointmentDate}`, `{BusinessName}`) and encoded Click-to-Chat URL builder.
- `feedback-manager.js`: Outcome-to-customer-status mapping.
- `followup-manager.js` & `appointment-manager.js`: Date bucket categorization (`today`, `overdue`, `upcoming`, `tomorrow`, `past`, `completed`) and monthly calendar matrix generation.
- `dashboard-manager.js` & `report-manager.js`: KPI counts, 6-month acquisition series, and all 9 report definitions.

## 2. End-to-End Browser Verification Checklist

1. **Dashboard & Persistence**: Add a customer, verify KPI counts & acquisition chart update, reload the page, and verify IndexedDB retains the record.
2. **Duplicate Detection**: Attempt to add another customer with the same mobile number and verify the duplicate warning banner blocks accidental duplicates unless explicitly overridden.
3. **Profile, Calling & Feedback**: Open customer profile, trigger Call (`tel:`), submit Call Feedback ("Interested" + next follow-up date), and confirm timeline & status update.
4. **WhatsApp Templates**: Open WhatsApp composer, verify placeholder substitution, edit template in Templates view, and confirm manual sent status logs to timeline.
5. **Appointments & Follow-ups**: Book an appointment via modal/calendar, complete it, and verify follow-up queue tabs (`Today's`, `Overdue`, `Upcoming`, `Pending`, `Completed`).
6. **CSV & JSON Backup/Restore**: Export Customers CSV, Export/Print a Report, download JSON backup, and test dark mode + mobile (`390x844`) responsive bottom navigation and customer cards.
