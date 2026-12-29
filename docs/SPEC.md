# Society app: build contract

Audience: people in Indian housing societies, some of whom read little. Simple words, big buttons, member tasks within two taps.
Background and reasons: `reports/Simple society app features.md`. This file wins where they differ.

## Rules that must never break
1. Knowing the society ID, or typing a listed phone number, never gives access. Access comes only from an admin's approval. A personal one-time code only sends a request for the seat it was made for (`0002_approval_and_block.sql`); `my_waiting` shows the person its state.
2. No member of society A can read or change anything of society B. The only shared data is `public_events`.
3. Money entries are append-only. No update, delete or truncate by app roles. Corrections are linked reversal entries.
4. Totals are always calculated. Only officer-confirmed payments count.
5. Nobody confirms their own flat's payment or approves an expense they entered.
6. Excluding a flat lowers the expected total. It never changes anyone else's amount.
7. If `societies.show_unpaid_names` is false, ordinary members cannot find out from ANY table or function which flats paid or did not (own flat excepted).
8. Amounts are integer paise (`bigint`). Dates use Asia/Kolkata.

## Roles (`members.role`)
`chairman, co_chairman, secretary, low_secretary, treasurer, member`. `members.post_name` is an optional free-text title. App role is a permission, not a legal appointment.
- ADMIN = chairman, co_chairman: members, codes, join requests, roles, settings, unblocking.
- COMMITTEE = every approved post: `block_member` for ordinary members. Only ADMIN blocks someone with an approved post. A block is per login and society (`private.blocks`), frees the seat at once, and makes that society's codes and join requests useless for that login.
- NOTICE = ADMIN + secretary.
- EVENT = NOTICE + low_secretary. A low_secretary may edit or cancel only events they created.
- MONEY = ADMIN + secretary + treasurer. A low_secretary has MONEY rights only on collections and expenses of events they created.
- LARGE_EXPENSE approver = MONEY, and not the person who entered it.
A role counts only when `status='active'`, `user_id` is linked and `powers_approved=true`. When an admin approves the request for a non-`member` seat, `powers_approved` becomes false until another admin approves. The society creator starts approved. There must always be at least one linked, approved ADMIN: refuse to demote, remove or unlink the last one, and refuse account deletion for them unless they are the only linked person in the society.

## Tables (schema `public`, RLS on all)
- `profiles(user_id pk, lang 'mr'|'hi'|'en')`: own row only.
- `societies(id, join_id unique 8 chars, name, address, city, show_unpaid_names bool default false, second_person_limit_paise bigint default 500000, upi_id, created_at)`.
- `flats(id, society_id, label)` unique per society, case- and space-insensitive.
- `members(id, society_id, flat_id, user_id null, full_name, role, post_name, no_app, show_phone, status 'active'|'left', powers_approved, joined_at)`. One person may be linked to several rows.
- `member_phones(member_id pk, society_id, phone)`: readable by ADMIN, the person, or everyone in the society when `show_phone`.
- `invites(member_id, code_hash, expires_at, used_at, cancelled_at)`: no client reads at all.
- `join_requests(id, society_id, user_id, full_name, flat_label, phone, status 'waiting'|'approved'|'rejected')`: ADMIN and the requester.
- `events(id, society_id, title, details, place, starts_at, visibility 'society'|'open', status 'active'|'cancelled', created_by member id, leftover_note)`.
- `public_events(event_id pk, society_id, society_name, city, title, details, place, starts_at, status)`: any signed-in user. No money and no member data.
- `event_guests(id, event_id, user_id, guest_name, people_count, created_at)`: the guest, and EVENT officers of the host society. Unique per event and user.
- `collections(id, society_id, event_id null, title, amount_paise, due_on, created_by, status 'open'|'cancelled')`: event contribution, or maintenance when `event_id` is null.
- `charges(id, society_id, collection_id, flat_id, amount_paise, included bool, state 'due'|'waiting'|'paid', claimed_method, claimed_ref)`: own flat; officers; everyone when names are shown.
- `ledger_entries(id, society_id, entry_no per society, kind 'income'|'expense', amount_paise signed so a reversal is negative, event_id, collection_id, charge_id, flat_id, category, note, method 'cash'|'upi'|'bank'|'cheque', reference, photo_path, happened_on, recorded_by, approved_by, reverses_id unique, request_id, created_at)`. Direct reads by officers only; members use `list_money`.
- `expense_requests(id, society_id, event_id, amount_paise, category, note, method, photo_path, happened_on, entered_by, status 'waiting'|'approved'|'rejected', decided_by, request_id)`: visible to officers only.
- `month_checks(id, society_id, month, app_balance_paise, bank_paise, cash_paise, difference_paise, photo_path, checked_by, created_at)`: all members. Append-only.
- `notices(id, society_id, title, body, created_by, created_at)`.
- `notifications(id, user_id, society_id, type, params jsonb, read_at, created_at)`: own rows; client may only mark read through the RPC.
- `audit_log`: ADMIN reads. Records role changes, joins, unlinks, exclusions, amount changes and setting changes.
Private storage bucket `proofs`, path `<society_id>/<random>.jpg`: members of that society read, MONEY officers and low_secretary upload, nobody updates or deletes. Images only, max 2 MB. The app shrinks each photo to 1200 px wide WebP (about 70 KB) before upload; the name still ends in `.jpg`, because the database checks for it.

## Functions
Signatures and result shapes are in `src/lib/api.ts` and `src/lib/types.ts`: argument names must match exactly.
Privileged logic lives in `private.*` (`security definer`, `set search_path=''`); `public.*` holds thin `security invoker` wrappers. Revoke execute from `public` and `anon`, grant to `authenticated`.
Raise errors with `raise exception '<CODE>'` using only: `NOT_ALLOWED, BAD_CODE, TOO_MANY_TRIES, ALREADY_JOINED, LAST_ADMIN, OWN_PAYMENT, OWN_EXPENSE, NOT_FOUND, BAD_INPUT, ALREADY_DONE, DUPLICATE_FLAT, TOO_FEW_MEMBERS, HAS_PAYMENT`.
- Codes: 8 characters from an alphabet without 0/O/1/I/L, crypto-random, stored hashed, valid 7 days, single use, a new code cancels the old one. After 5 wrong tries in an hour a user gets TOO_MANY_TRIES. A failed try must still be counted (do not roll it back by raising: return `{ok:false,error}` for preview and claim). Wrong, expired and used codes give the same answer.
- `request_join` always gives the same reply whether or not the ID exists. At most 5 requests per user per day.
- An open event needs at least 3 linked members in the host society (TOO_FEW_MEMBERS), a small guard against fake societies.
- `confirm_payment`, `add_expense`, `add_income` take a `p_request_id` uuid, so a double tap records once.
- Excluding a flat whose charge is paid raises HAS_PAYMENT: reverse the payment first.
- Reversing a payment puts its charge back to `due`. A reversal cannot be reversed.
- `list_money` returns every expense in full. For income from charges, when names are hidden and the caller is not a MONEY officer, it returns one row per collection per day with count and sum and no flat, reference, recorder or note. Beware: a group of one can still reveal a flat by timing, so in that mode return one row per collection only, with totals and no dates of individual payments.
- Notifications are created in the database: new notice, new event, new due, payment confirmed / rejected / reversed, join request, someone joined, powers approval needed, expense waiting, payment disputed. Payment ones go only to that flat's people or officers.
- `delete_my_account` unlinks the person, removes phone numbers, profile, guests, requests and notifications, replaces the name with 'Deleted member', keeps money history, then deletes the auth user.

## Screens
Shared code (do not fork it): `src/ui` (all visual parts), `src/state/session.tsx` (`useSociety()`), `src/state/use-load.ts` (`useLoad`, `useAction`), `src/lib/{api,types,format,roles}.ts`.
Every visible string comes from i18n in en, hi and mr. Names and typed text stay as written. Money only through `rupees()` / `toPaise()`, dates only through `format.ts`.

Member screens, words in `src/i18n/member.ts`:
- `(joining)`: `/start` (I have a code / Ask to join / Create a society / Open events), `/join` (code, then "Are you X, Flat Y?", then result), `/ask-to-join`, `/create-society`, `/open-events`
- `(society)`: `/home`, `/dues`, `/receipt/[id]` (id = charge id), `/money` (optional `?event=<id>&title=`), `/events`, `/event/[id]`, `/notices`, `/members`, `/help`, `/notifications`, `/settings`

Officer screens, words in `src/i18n/officer.ts`, in `(society)/manage/`:
- `/manage`, `/manage/people`, `/manage/person` (`?id=` to edit, none to add), `/manage/requests`, `/manage/new-event`, `/manage/edit-event?id=`, `/manage/guests?id=`, `/manage/collections`, `/manage/collection/[id]`, `/manage/new-dues`, `/manage/add-expense` (`?event=`), `/manage/add-income` (`?event=`), `/manage/approvals`, `/manage/month-check`, `/manage/new-notice`, `/manage/society`

## Shared conventions
1. `p_category` is a fixed key, not text. Spending: `lift, water, electricity, cleaning, security, repair, garden, festival, salary, office, other`. Income: `opening_balance` (money the society already had when it started using the app; main pot only, and only while no other `opening_balance` entry stands unreversed, otherwise ALREADY_DONE), `hall_rent, parking, interest, donation, sponsor, other_income`. Words live in `officer.ts`: show `t('officer:category.' + row.category, { defaultValue: row.category })`. Free text goes in `p_note`. The database accepts only these keys.
2. `p_month` is `YYYY-MM-01`, and `MonthCheck.month` has the same form.
3. A second person is needed when the amount is MORE THAN `second_person_limit_paise`; exactly equal is saved directly.
4. "All homes" in `create_event` / `create_dues` means flats with at least one active member, so previews from `list_members` match.
5. For rows from `list_money`, `title` is the collection title for charge income, and the category key for other rows.
