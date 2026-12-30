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

- Anyone can start a business from the sign-in page and becomes its **owner**. The owner adds the business's **admins** (**Admins** in the menu). Each business has its own name, logo and colours, set by the owner or an admin (Settings). The owner can also delete the business there. One owner can have several businesses: the sidebar switcher has **+ Add another business**.
- In the standalone demo a role switcher in the sidebar lets you try owner, admin and employee.
- Every table has filters for past data: a date range (Today, Last 7 days, This month, any two dates…) or a month, search, shift and status, sorting, and paging. **View** opens an employee; names are plain text.

## Connecting the backend

`VITE_USE_BACKEND=true` in `.env` turns it on (restart `npm run dev` after changing it). Start the backend from `../backend`
(see its README; `npm run seed-demo` fills an empty database with two businesses). Then sign in:

| Email | Role | Password |
|---|---|---|
| super@demo.test | owner of Demo Restaurant | Demo1234 |
| admin@demo.test | admin of Demo Restaurant | Demo1234 |
| bilal@demo.test | employee of Demo Restaurant | Demo1234 |
| sara@demo.test | owner of Second Business | Demo1234 |

Everyone sees only their own business. The owner also gets **Admins** in the menu. In connected mode profile pictures stay
in the browser (the backend has no field for them yet) and people cannot rename themselves.

## Screens by role

| | Employee | Admin | Owner |
|---|---|---|---|
| Own attendance and salary slip | yes | | |
| Today, Attendance, Employees, Payroll, slips | | yes | yes |
| Mark paid leave, edit or remove employees | | yes | yes |
| Sync the machine | | yes | yes |
| Accounts: employee logins | | yes | yes |
| Name, logo and colours of the business | | yes | yes |
| Admins (add, reset, turn off) and deleting the business | | | yes |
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
