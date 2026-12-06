# Private desk

Open /desk/ from the ◈ beside the portfolio copyright and enter the desk
password. The ledger stays in the current browser profile on this device.

## Bringing over earlier hours

Before recording a new shift, sign in to GitHub and download the original
`vault.json` from the private shift-ledger-data repository. Choose **Import
previous hours** on the empty workbench, or **Settings → Restore backup**.
Select the file and enter its original password once. Confirm to replace the
browser copy. The private repository is unchanged. New backups use the current
desk password. Restore replaces the whole ledger, so back up first.

## Monthly entry

Open **Monthly entry** for the previous calendar month or choose another month.
Mondays use iFixandRepair. Other workdays use Dayton Wireless. The usual shift
is 10 am–8 pm, except Wednesdays (10 am–2 pm) and Sundays (11 am–5 pm).
Tuesdays and Thursdays are off. Adjust the shop, times and unpaid break before
saving. Use **+ Add shift** on an off day or **Off** on a suggested shift.

Use **+** and **−** beside each category as you read receipts, or type the count directly.
Enter the daily sales total once for the shop bonus. Press Enter in a daily
field to move to the next workday. **Save edits** only saves changed dates.
**Save all** includes every remaining suggested shift, even days without sales.
The desk leaves paid, active, overnight, and split shifts out of bulk edits.
Sync after saving. The Commission Log stores daily lab drop-offs in N and
pickups in O. They count toward time pay only.

## Daily workflow

- Clock in; log item counts and the total day's sales; press **Save entry**.
- Clock out and enter unpaid break minutes.
- Under **Soldering lab trips**, add each **Lab drop-off** or **Lab pickup**
  on the date it happened, then save the entry. Each trip adds 30 paid minutes
  at that day's hourly rate ($5 at $10/hour). Trips can be corrected in
  **Edit hours & details** and can be logged on different dates.
- Use **Enter hours** beside the clock to add time manually. For older work,
  choose its **Work date**, then **Add a shift**.
- Use **Edit hours & details** for missed shifts, wrong dates, notes, counts,
  or the pay rate for that day. Times use the current device's time zone.
- Select completed days in **Unpaid**. Create a report to copy, download as CSV,
  or print/save as PDF. Choose **Mark hours paid** when only hourly wages and lab
  pay were received, **Mark commissions paid** for commissions and bonuses,
  or **Mark all paid** for all remaining pay. Each button shows the amount before
  saving. The unpaid balance excludes previously paid amounts.
- Reopen a paid report to make a correction. The original snapshot remains
  marked reopened. Only that report's payment components become unpaid again;
  the other payment stays recorded. Reopen all saved payments for a workday
  before changing its hours, counts, or rates.
- Settings changes apply to new days; old days retain their own rates.
- Download encrypted backups regularly. Restore requires the backup password
  and explicit confirmation and replaces the current ledger.

No reports are automatically sent to anyone. Paid history is retained. All pay
figures are gross before any deductions.

## One-tap commission spreadsheet sync

**Sync to sheet** is always visible in the unlocked header. Before a connection
exists it opens the one-time setup, with a downloadable `commission-sync.gs`
script. Settings also includes **Connect your sheet** and **Edit sheet connection**.

The tracker connection is already deployed. Its URL is prefilled in the desk.
Choose the shop and **Save connection** first. The next screen keeps the saved
key and guides the Google setup: **Copy connection key**, open **Sheet connection
settings**, choose **Edit script properties**, and save the key as `DESK_KEY`.
Return to the desk and press **Sync to sheet**. A rejected Google key reopens this
setup with the existing saved key, so retrying does not create a different key.
The key must match in both places before the first sync.

To reinstall, open the existing **Individual Employee Commission Tracker-Ron**
spreadsheet, choose **Extensions → Apps Script**, paste the downloaded script and run
`setupPrivateDesk`. In **Project Settings → Script properties**, add `DESK_KEY`
and paste the connection key using **Copy connection key** in the dashboard.
Setup runs from the script editor without opening spreadsheet dialogs. Deploy as
a web app, executing as **Me**, with access **Anyone**, then save its `/exec` URL
and the shop in the desk. The endpoint requires that random key in a POST body;
it never appears in a URL or the public repository. The key and endpoint are
saved in the encrypted vault; the script stores the key in Script Properties.
The spreadsheet's sharing permissions do not change.

Once connected, the button sends all saved commission counts, daily sales,
historical item rates, bonuses, lab trip counts and actual commission payments. Hours,
lab pay, company borrowing, daily notes, passwords and backup files are excluded.
Hourly-only payments never enter the sheet's **Payments** tab. Commission
payments covering several work months are split into one row per month.

Sync updates the existing **Commission Log** and **Payments** tabs. Stable IDs
in the Notes/reference columns prevent duplicate workdays or payments on
repeated taps. Matching older rows can be adopted; differing manual rows stop
the sync for review. Deleted or reopened records clear only previously marked
sync rows. Unrelated manual rows, validation, formatting, and other tabs stay
in place. Historical rate formulas are set only on rows owned by this sync.
The existing tracker is limited to 1,000 daily rows and 1,000 payment rows.

Workday dates, commission months and payment dates are written as Apps Script
`Date` values at midnight in the spreadsheet's timezone. This makes the timezone
conversion explicit and preserves the selected calendar day even when the script
or browser uses a different timezone.

Spreadsheet validation rules remain in place. A date-related validation error can
come from a rule copied into the wrong column: the **Shop** column must accept a
shop name, not require a date. Before writing either table, the sync checks its
planned rows for date-only rules outside the date columns. The error identifies
the affected cell, such as **Commission Log!B10**, so its intended validation can
be restored before retrying. The check does not change rules or inspect unrelated
rows; other validation failures are still reported by Google Sheets.

Unsaved drafts must be saved first. Success is shown only after the spreadsheet
acknowledges the request; a timeout says **Sync not confirmed**. After a failure,
check the sheet before retrying: a partial write may have reached it, and another
sync updates the same IDs. Saves and syncs are serialized.

## The company money note

The small yellow sticky note starts beside the work date and opens a separate
company borrowing notebook. Drag it with a mouse, finger or stylus to place it
anywhere in the viewport; its position is remembered on this browser and kept
within reach after a resize. Tap to edit. Keyboard users can focus the note and
move it with arrow keys (Shift for larger steps), or press Home to reset it.
The note stays out of the monthly entry grid. Its position is stored separately from the encrypted local ledger.

Use **I paid for company** for cash lent or costs put on
your own card. Use **They paid me back** for each full or partial repayment.
Choose the date, method and amount, and add an optional reminder. An existing
balance can be entered with the note “Previous balance”.

The sticky shows total money given minus repayments. An overpayment is shown
as **Company credit**, so discrepancies remain visible. Each record has **Edit**;
the edit form also offers **Delete**, with confirmation. **Copy summary** creates
a separate message you can paste yourself. Save any daily draft before opening
the notebook.

This balance never contributes to wages, commissions, sales bonuses or payday
reports. Marking work paid or reopening a payment does not change it. Notebook
entries live in the same encrypted vault and backups; older vaults with no
notebook open normally, with a zero balance. Entry dates are independent of
the selected work date.

## Motion and a small secret

The workbench uses top navigation and a full-width overview: live daily earnings,
shift controls, and the saved unpaid balance. The earnings ring shows shift pay,
lab credit, commissions, and the sales bonus. The 7-day strip shows saved earnings
ending on the selected date (running shift hours excluded); tap a day to open it.
Commission tiles, lab counters, and sales milestones share one daily form and a
save bar. Changing dates or views still checks for unsaved edits.

**Back to portfolio** is visible in the header and on the locked screen.
The orbit, panel entrances, and pointer sparks are presentation only. Motion
is enabled automatically, with no toggle or saved off setting. The device's
reduced-motion preference takes priority. effects.mjs persists nothing.

Tap the **◈** logo three times to open the Pocket Lab repair mini-game. Keyboard
users can focus the logo and press Enter. Choose a 20-second round or **Untimed
mode**. Closing the game, hiding the tab, or locking the desk ends the round.
The game never reads or writes work records and makes no network requests.
The independent effects module has no access to the app's private ledger state.

A soft cursor light follows mouse or touch movement and lights the card beneath
it. The single **Make it rain tech** button beside dashboard navigation launches
a short shower of phones, tablets, and laptops. The shift card's devices are decorative.
Rain is capped, makes no sound, and never blocks controls. It stops when motion
is disabled, the tab is hidden, or the desk locks. Reduced-motion settings take
priority. The ambience module never accesses credentials or work records.

## Calculation rules

- Hourly default: $10. Count completed whole minutes per shift, deduct unpaid
  breaks, round hourly pay to the nearest cent for each day.
- Phone repair: $0.50; case: $1; other item: $0.50; device sale: $3;
  laptop/console repair: $5, counted separately from phone repairs.
- Highest daily sales bonus only. Dayton Wireless: strictly over $700 → $5;
  over $1,000 → $10; over $1,200 → $20. iFixandRepair: at least $1,000 → $5;
  at least $1,200 → $10; at least $1,500 → $20.
- Each workday saves its shop bonus rule. The default applies only to new
  workdays. Older entries without a saved rule retain their previous
  $500 / $1,000 / $1,500 calculation, preserving paid report snapshots until
  the applicable historical rule is explicitly corrected. Dayton’s current
  tiers apply from September 20, 2026. On opening or refreshing the desk,
  older unpaid days use the dated rule; paid commission snapshots are untouched.
  A shop already recorded in the sheet takes precedence over an inferred default
  when syncing older days, and that shop’s rule is saved back to the desk.
- An overnight shift belongs to its recorded work date.
- Running shifts show a live estimate but cannot be marked paid.
- Each soldering lab drop-off and pickup adds 30 minutes of extra paid time.
  Lab salary is rounded to cents once per day and shown separately from shift
  salary and commissions. The clock continues to show actual shift time;
  paid-time totals include lab credit. Reports, CSV, and Print/PDF include the
  trip counts, extra time, and extra salary.
- Old records without lab counts keep their original pay, including saved
  payment snapshots and older encrypted backups.

## Storage and backups

The login checks a fixed password digest in the browser. This is a convenience
lock. Anyone with the page code can test password guesses offline. Web Crypto
encrypts the local ledger and exported backups with AES-256-GCM and a random IV
per save. PBKDF2-SHA256 derives the key with a random salt and 600,000 iterations.

Clearing site data, using a private window or switching browsers can leave you
without your hours. Keep regular encrypted backups. Work hours do not sync
between devices. Optional Google Sheets sync sends commission data and lab trip counts.
Use a single up-to-date copy for sheet sync to avoid replacing entries with
an incomplete history.

Writes check the last saved value and use Web Locks where available to prevent
concurrent tabs from overwriting changes. Use **Refresh** to load the latest
browser copy. Locking or reloading requires the password again. Saved shifts
survive a reload. Unsaved edits do not.

## Checks

Run with Node 22+:

    node --test desk/month-tests.mjs desk/tests.mjs desk/payment-sync-tests.mjs desk/ui-tests.mjs
    node --check desk/app.mjs

Tests cover bonus boundaries, time/break accounting, overnight shifts, rate
snapshots, selection on reopening payments, CSV formula escaping, encryption
round trips, wrong passwords, tampering, browser storage errors, and
conflicting writes.
Company notebook checks cover exact-cent balances, repayments, corrections,
deletions, overpayments, old-vault compatibility, encrypted backup round trips,
and independence from payroll totals and payment snapshots.
Separate-payment checks cover legacy vault compatibility, both payment orders,
component-only reopening, remaining-balance reports, duplicate payment refusal,
and paid-work validation. Sync checks cover private-data projection, month
allocation, endpoint validation, acknowledged success, failures/timeouts, and
idempotent spreadsheet row planning. Real spreadsheet sync additionally needs
the one-time Google Apps Script deployment and a live connection test.
