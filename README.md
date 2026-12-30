# Staff attendance (frontend)

Web app for businesses that use a ZKTeco attendance machine. It runs on its own with sample data (kept in the browser), so the screens can be designed and tried without a backend. The backend lives on the separate git branch `backend` (folder `../backend`) and is not connected by default.

```bash
npm install
cp .env.example .env   # VITE_USE_BACKEND=false: standalone demo
npm run dev            # open the address it prints
npm test               # attendance and pay rules, plus screen tests
npm run build
```

## Businesses, admins and look

- The **super admin** (platform owner) adds businesses (**Businesses** in the menu), then adds one or more **admins** to each. Each business has its own name, logo and colours, set by the super admin or by that business's admin (Settings, or the business page).
- In the standalone demo a role switcher in the sidebar lets you try super admin, admin and employee.
- Every table has filters for past data: a date range (Today, Last 7 days, This month, any two dates…) or a month, search, shift and status, sorting, and paging. **View** opens an employee; names are plain text.

## Connecting the backend later

Set `VITE_USE_BACKEND=true` and `VITE_API_URL`, start the backend, and sign in (see `../backend/README.md` on the `backend` branch). The backend is still written for a single restaurant. Before connecting it needs: an organizations table with `org_id` on every table, many admins per organization, per-business name, logo, colours and machine settings, and an endpoint that lets admins save branding. Until then the connected app drops `theme` and `logo` when saving.

## Screens by role

| | Employee | Admin | Super admin |
|---|---|---|---|
| Own attendance and salary slip | yes | | |
| Today, Attendance, Employees, Payroll, slips | | yes | yes |
| Mark paid leave, edit or remove employees | | yes | yes |
| Sync the machine | | yes | yes |
| Accounts: employee logins | | yes | yes |
| Accounts: the one admin | | | yes |
| Change settings (shifts, pay rules, machine address) | | read only | yes |

## Where things are

- `src/api.ts`: the axios client. Adds the login token, renews it when it runs out, turns errors into readable messages
- `src/auth.tsx`, `src/pages/Login.tsx`, `src/pages/ChangePassword.tsx`: sign-in and the forced password change
- `src/store.tsx`: loads everything from `GET /api/data` (every minute and when the tab is shown) and saves changes
- `src/lib/attendance.ts`: late, absent, leave and salary rules (worked out here, from the data the API returns)
- `src/pages/`: one file per screen; `Slips.tsx` is the print and PDF page
- `src/app.integration.test.tsx`: drives the real screens against a running backend (skipped unless `E2E_API` is set)

## Things to know

- A punch belongs to the day its shift began, so an evening check-out at 1 AM counts for the day before.
- Shift changes are stored with a start date. Salary and settings changes are not, so they also change past months. Store closed months before using this for real pay.
- Removing an employee keeps their records and sets a last working day, and turns off their login. Their fingerprint must also be deleted on the machine.
