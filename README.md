# Staff attendance (frontend)

Admin UI for a restaurant that uses a ZKTeco attendance machine. It runs on demo data for now.

```bash
npm install
npm run dev      # open the address it prints
npm test         # attendance and pay rules
npm run build
```

## Where things are

- `src/types.ts`: the data the backend will need to provide
- `src/data/mock.ts`: demo data, to be replaced by API calls
- `src/lib/attendance.ts`: late, absent, leave and salary rules
- `src/store.tsx`: loads and saves employees and settings (browser storage for now)
- `src/pages/`: one file per screen; `Slips.tsx` is the print and PDF page

## For the backend

- The machine sends a user ID and punch times. Name, shift, salary and day off are entered by admin.
- A punch belongs to the day its shift began, so an evening check-out at 1 AM counts for the day before.
- Shift changes are stored with a start date. Salary and settings changes are not, so they also change past months. Store closed months before using this for real pay.
- There is no login yet. Leaves and removals are recorded as done by "Admin". The backend must set and check the real role (admin or super admin).
- Removing an employee keeps their records and sets a last working day. Their fingerprint must also be deleted on the machine.
