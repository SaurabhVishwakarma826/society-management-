# Supabase free-plan feasibility and private joining

All pages were read on 28 December 2026 unless another date is given. Most vendor pages show no "last updated" date, so the read date is the "as of" date. Pages were read through an automated extraction tool. The NPCI PDF was read directly. "Inference" means my own reasoning or arithmetic, not a sourced fact.

## 1. What are the Supabase free plan limits, how many societies fit, and what is the first paid tier?

### Takeaway
The free plan is enough for a pilot of roughly 15 to 40 societies (estimate). Data transfer and photo storage run out long before the user limit does. The real risks are no backups and pausing after a quiet week. The first paid tier is Pro, from $25 a month, which removes both.

### Cited Findings
| Limit | Free ($0) | Pro (from $25/month) |
|---|---|---|
| Database | 500 MB, shared CPU, 500 MB RAM | 8 GB disk per project, then $0.125/GB |
| File storage | 1 GB, 50 MB max file | 100 GB, then $0.0213/GB |
| Egress | 5 GB, plus 5 GB cached | 250 GB, plus 250 GB cached, then $0.09 / $0.03 per GB |
| Monthly active users | 50,000 | 100,000, then $0.00325 each |
| Edge function calls | 500,000 | 2 million, then $2 per million |
| Realtime | 200 peak connections, 2 million messages/month | 500 connections, 5 million messages/month |
| Inactivity pause | After 1 week | Never |
| Backups | None | Daily, kept 7 days |
| Projects | 2 active | First included, extra from $10/month |
| Logs | 1 day | 7 days |

Source for the whole table — [Supabase pricing](https://supabase.com/pricing)

- Pausing is based on low user database activity over the past week. A few user requests to the database each day are usually enough to stay active. A warning email comes about one week before. — [Supabase project pausing](https://supabase.com/docs/guides/platform/free-project-pausing)
- A paused project can be restored for up to 1 year, per the current docs. — [Supabase project pausing](https://supabase.com/docs/guides/platform/free-project-pausing); an older changelog says 90 days — [Supabase changelog](https://supabase.com/changelog/27497-paused-free-plan-projects-are-restorable-for-90-days). Treat 90 days as the safe figure.
- The 500 MB quota is summed across all projects in the organization. Exceeding it can lead to a restriction where requests return `402`. It does not itself cause read-only mode; that happens at 95% of the fixed 2 GB disk. — [Supabase database size](https://supabase.com/docs/guides/platform/database-size)
- Supabase tells free projects to export data regularly with the CLI `db dump` command and keep off-site copies. Database backups never include Storage files (such as receipt photos). — [Supabase backups](https://supabase.com/docs/guides/platform/backups)

### Inferences
Capacity estimate for a typical society of 100 flats and 200 app users. Every input is an assumption to replace with pilot data.

| Resource | Assumption | Use per society | Societies that fit |
|---|---|---|---|
| Egress | 200 users x 30 opens x 50 KB | about 300 MB/month | about 17 |
| Egress, lean app | same, 20 KB per open with local caching | about 120 MB/month | about 41 |
| Storage | 20 receipt photos/month at 150 KB | about 36 MB/year | about 28 for one year |
| Database | 200 ledger rows/month at 2 KB with indexes and audit copy | about 5 MB/year | about 90 for one year |
| Users | 200 | 200 | 250 |

- Storage and database use accumulate each year; egress resets each month.
- Compress receipt photos on the phone, page all lists, and avoid Realtime. Push plus pull-to-refresh is enough.
- A scheduled daily export (for example from a CI job) can cover both the missing backup and the activity requirement. The export contains personal and financial data, so it must be encrypted and kept private.
- Move to Pro before real societies depend on the app for their accounts. Shared across 25 societies, $25 is $1 each per month.

### Gaps
- No official "societies per plan" figure exists; the capacity table is arithmetic on assumptions.
- The pricing page does not say what happens past each free limit other than database size.
- I did not verify whether an automated query is always counted as "user database activity".

## 2. How can login work in India cheaply?

### Takeaway
SMS OTP is not included with Supabase. It needs an outside provider and Indian sender (DLT) registration. The near-zero-cost choice is Google sign-in, with identity inside the society proven by a personal invite code. WhatsApp OTP is the cheapest verified-phone option to add later.

### Cited Findings
**Supabase side**
- Phone login needs your own account with a provider: MessageBird, Twilio, Vonage or TextLocal (community-supported). WhatsApp works only through Twilio. The page mentions no free messages, and names India's TRAI DLT rules as an example of special regulation. — [Supabase phone login](https://supabase.com/docs/guides/auth/phone-login)
- The Send SMS hook lets you use your own SMS service; the page names MSG91 as an example for India and lists WhatsApp as a use case. — [Supabase Send SMS hook](https://supabase.com/docs/guides/auth/auth-hooks/send-sms-hook)
- That hook, Send Email, Custom Access Token and Before User Created are available on the Free plan. — [Supabase auth hooks](https://supabase.com/docs/guides/auth/auth-hooks)
- Default limits: 2 emails per hour with the built-in email service on every plan, 30 SMS per hour, one code per user per 60 seconds, and 150 password/token requests per 5 minutes per IP address. The email limit can be raised with custom SMTP. — [Supabase auth rate limits](https://supabase.com/docs/guides/auth/rate-limits)
- Google sign-in in an Expo app can be native, with no browser redirect: the app gets a Google ID token and passes it to `signInWithIdToken`. Android needs the SHA-1 fingerprints of both debug and production builds. — [Supabase Google login](https://supabase.com/docs/guides/auth/social-login/auth-google)

**Prices**
| Channel | Price in India | Source and quality |
|---|---|---|
| SMS via Twilio | $0.0832 per segment (listed); discounts via sales | [Twilio](https://www.twilio.com/en-us/sms/pricing/in), primary |
| SMS via Indian providers | Rs 0.15 to 0.25 per OTP at small volume; MSG91 Rs 0.15 to 0.25 | [Productgrowth](https://productgrowth.in/numbers/sms-otp-cost-india/), checked 28 Nov 2026, secondary; one of its sources is a competitor |
| Firebase phone login | $0.07 per SMS | [Productgrowth](https://productgrowth.in/numbers/sms-otp-cost-india/), secondary |
| WhatsApp OTP, business registered in India | Rs 0.115 per delivered message, plus 18% GST and provider fees | [Whautomate](https://whautomate.com/whatsapp-business-api-pricing-india), Meta card effective 1 Oct 2026, secondary |
| WhatsApp OTP, business registered abroad | Rs 2.4971 | [Whautomate](https://whautomate.com/whatsapp-business-api-pricing-india), secondary |

- AiSensy lists Rs 0.145 for WhatsApp authentication, in a post about January 2026 pricing. This conflicts with Rs 0.115 and may be outdated. — [AiSensy](https://m.aisensy.com/blog/whatsapp-api-new-pricing/) (seen in search results only)
- Meta charges per delivered message. Its page lists no India authentication change on 1 October 2026, and no change to the rupee rate card for India on 1 January 2027. Eligible Indian businesses must move accounts to INR by 31 December 2026 or messages stop. — [Meta WhatsApp pricing](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing)

**DLT registration**
- Senders use registered headers of at most 11 characters and register content templates with the operator. — [TRAI advice to senders](https://trai.gov.in/advice-to-senders) (seen in search results only)
- Tata Teleservices' code of practice says only legal entities or organizations can register as an entity. — [Tata Teleservices PDF](https://www.tatatelebusiness.com/pdf/dlt/ttl-cop-tm-entities-ver-dated-25-06-2021.pdf) (2021, search results only)
- One vendor guide puts Jio's fee at Rs 5,900 including GST. — [SMSGatewayHub](https://crm.smsgatewayhub.com/knowledge-base/article/dlt-registration-charges-cost-breakdown-in-india) (single commercial source, search results only)

### Inferences
| Method | Running cost | Ease for low-literacy users | Proves the phone number? | Verdict |
|---|---|---|---|---|
| SMS OTP | Rs 0.18 to 0.30 with GST, plus DLT work | Familiar, easiest | Yes | Later, if funded |
| WhatsApp OTP | About Rs 0.14 with GST, plus provider fee | Familiar | Yes | Best paid upgrade |
| Google sign-in | No per-login charge found | One tap where the phone already has a Google account | No | Default for launch |
| Email OTP | Free, but 2 per hour without own SMTP | Hard | No | Avoid |
| Phone plus PIN | Free | Easy | No | Fallback only |

- 200 members each verifying once by Indian SMS costs about Rs 60 (200 x Rs 0.25 x 1.18). The hurdle is DLT registration, not message cost.
- Sessions persist, so an OTP is needed only at first login or on a new phone. This keeps cost low.
- An individual developer may not be able to register for DLT without a legal entity. This is a strong reason not to launch on SMS.
- Phone plus PIN needs a per-account lockout: Supabase's limit is per IP address, so it does not by itself protect a short PIN from guessing across many addresses. Forgotten PINs would need an admin reset.

### Gaps
- MSG91's own rate card and Meta's INR rate file were not read directly.
- DLT fees for Airtel, Vi and BSNL, and eligibility of sole proprietors, are unverified.
- The pages read do not state a price for Google sign-in.

## 3. Which joining design is safest and simplest?

### Takeaway
Recommended: the society ID only finds the society. Entry needs a personal, one-time code tied to one person on the chairman's member list. The chairman sends it to that member's own WhatsApp from inside the app. The society ID alone must never grant access.

### Cited Findings
- Disconnected Indian mobile numbers can be given to a new subscriber after 90 days. — [LiveLaw on TRAI's statement to the Supreme Court](https://livelaw.in/top-stories/once-a-mobile-number-is-deactivated-it-is-not-assigned-to-a-new-user-for-90-days-trai-to-supreme-court-241506) (seen in search results only)
- Users can edit `user_metadata`, so authorization data must not be kept there. — [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)
- Any role, including anonymous, can run a database function by default, so execute rights must be revoked and re-granted. Privileged functions must check the caller inside the function body. — [Supabase functions](https://supabase.com/docs/guides/database/functions)

### Inferences
**Comparison**
| Design | Stops outsiders? | Effort for member | Main weakness |
|---|---|---|---|
| Society ID alone | No | Lowest | One forwarded message lets anyone in |
| Phone list, number not verified | No | Low | Anyone who knows a neighbour's number can claim that seat |
| Phone list plus OTP | Yes | Low | Cost, DLT, shared or changed numbers |
| Personal one-time code or link | Yes, unless forwarded before use | Low | Code can be forwarded |
| Admin approval of each request | Yes, if admin checks | Low, but waiting | Admin work and careless approvals |

**Recommended flow**
1. Chairman creates the society and adds members: name, phone, flat, post.
2. The app creates one code per member and opens WhatsApp with a ready message to that member's number. The chairman presses send, so there is no messaging charge.
3. The member taps the link or types the code, then signs in with Google. The app shows "You are Ramesh, Flat 203?" and the member confirms.
4. A single database function checks the code and links the login to that member row. The code is then dead.
5. The chairman sees "Ramesh joined" with a one-tap "Not this person" button that removes access.

**Code rules:** random, at least 8 characters, stored only as a hash, valid 7 days, single use, locked after about 5 wrong tries, and re-issuing cancels the old code. Use the same error for "wrong code" and "no such society". Never show the member list before joining. Clients never insert membership rows directly.

Sending the code to the listed WhatsApp number gives reasonable, but not formal, proof that the person holds that phone. Store the phone as "listed by chairman, not verified".

**Failure cases**
| Case | Handling |
|---|---|
| Society ID leaks | Harmless; it opens nothing |
| Personal code forwarded before use | First user takes the seat; the real member then fails, tells the chairman, who removes and re-issues. For chairman, secretary and treasurer posts, require a second approval before powers start |
| Member not on the list | "Ask to join" request with name and flat; an admin approves after checking. Limit requests per account |
| Changed number | Membership is tied to the login, not the phone, so access continues. Admin edits the number |
| Lost phone | Sign in with the same Google account; otherwise admin revokes and re-issues |
| Recycled number | No effect if the number is never a login key; risk returns if phone OTP becomes the login |
| No smartphone | Admin keeps the member as "offline", marks payments, and prints or shares the statement. A family member may be linked |
| One phone per family | Make the flat the billing unit; allow several members under one login or one login for the flat |
| Moved-out tenant | Set an end date; access stops at once, but ledger history stays |
| One person with flats in two societies | One login with several memberships and a society switcher |
| Chairman leaves or loses access | Require at least two admins; a handover needs the second admin |

**If the phone is not verified:** never auto-join by matching a typed phone number. Treat the number as contact detail only.

### Gaps
- I found no independent study comparing these joining designs for housing societies. The recommendation is security reasoning, not a tested result.
- Universal links and WhatsApp prefilled links were not checked against vendor documents.

## 4. How should Row Level Security be structured?

### Takeaway
Put `society_id` on every private table and check it against active membership through one small helper function in a private schema. Publish cross-society events through a separate table holding only public fields, so no policy ever opens member or money tables to outsiders.

### Cited Findings
- With RLS on and no policy, no rows are visible or changeable. Whole-table operations such as `TRUNCATE` are not covered by RLS. Several permissive policies combine with OR. Unique and foreign key checks bypass RLS and can leak that a row exists. — [PostgreSQL row security](https://www.postgresql.org/docs/current/ddl-rowsecurity.html)
- Index policy columns, wrap helper calls in `select`, and always name the role with `to authenticated`. Never put a security-definer function in an exposed schema, and set `search_path = ''`. — [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)
- Views bypass RLS by default; use `security_invoker = true` on Postgres 15+. Secret keys bypass RLS and must never be in the app. — [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)
- Supabase-hosted test figures, before to after (units appear to be milliseconds): index 171 to under 0.1; wrapping `auth.uid()` 179 to 9; wrapping a security-definer role check 178,000 to 12; rewriting a join 9,000 to 20. — [Supabase GitHub discussion 14576](https://github.com/orgs/supabase/discussions/14576)

### Inferences
**Tables:** `societies`, `flats`, `members` (one row per person per society, with role, status and optional login), `invites`, `events`, `public_events`, `event_charges`, `ledger_entries`, `audit_log`.

**Sketch (untested)**
```sql
create function private.my_society_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select society_id from public.members
  where user_id = (select auth.uid()) and status = 'active'
$$;

create policy "members read own ledger" on public.ledger_entries
for select to authenticated
using (society_id in (select private.my_society_ids()));
```
- Add a similar `private.has_role(society, roles[])` helper for writes. Index `members(user_id, society_id)` and `society_id` on every table.
- Read roles from the `members` table, not the login token, so a removed secretary loses power immediately.
- Use composite foreign keys (`society_id`, `id`) so a payment in one society cannot point at an event in another.
- Members must not be able to update their own `role`, `society_id` or `status`. Change these only through functions.

**Shared events**
- `public_events` holds title, date, place, organizing society name, price for guests and an approved contact. It has no foreign access to the member list, collection totals or who has paid.
- Outside guests register in a separate `event_guests` table: each guest sees only their own row; the organizers see all rows for their event.
- Do not widen the `events` policy with "or is public". RLS filters rows, not columns, so it would expose every column.
- Use a private storage bucket for receipts, with the society ID as the first folder and matching policies.
- Write automated tests with two societies and each role, checking that every cross-society read and write fails.

### Gaps
- Test figures come from a community guide, not from this app's data.
- Storage policies were not checked against the Supabase Storage docs.

## 5. What makes a ledger tamper-evident?

### Takeaway
Never edit or delete a money entry. Correct it with a linked reversal, record who did it and when, and let every member see it. On this stack the ledger is tamper-evident to members, but not tamper-proof against whoever controls the database.

### Cited Findings
- Supabase's published audit trigger stores the operation, time, table, and full old and new row for each insert, update or delete. Overhead is typically negligible below about 1,000 writes per second. The basic script does not capture `TRUNCATE`. — [Supabase Postgres audit](https://supabase.com/blog/postgres-audit)
- pgAudit writes to logs, not to a protected table. — [Supabase pgAudit](https://supabase.com/docs/guides/database/extensions/pgaudit) (seen in search results only). Free-plan logs last 1 day — [Supabase pricing](https://supabase.com/pricing), so pgAudit alone cannot serve as history.

### Inferences
**Rules to build in**
1. Append-only: revoke `insert`, `update`, `delete` and `truncate` on the ledger from app roles. Writes go only through functions such as `record_payment` and `reverse_entry`.
2. A mistake creates an opposite entry linked to the original, with a required reason. Both stay visible.
3. The server fills in who recorded it and when. The phone never supplies these.
4. Each entry holds amount in paise (integer), direction, category, method (cash, UPI, bank, cheque), flat or event, UPI reference number, and receipt photo.
5. Totals are calculated from entries, never typed in.
6. Each entry carries a per-society running number, so gaps show.
7. A request ID prevents a double tap from recording twice.
8. The payer gets a notification: "Rs 500 marked paid by Secretary. Not correct? Tap here." This is the simplest check on false marking.
9. Expenses above a limit set by the society need a second person to approve. The person who entered it cannot approve it. Small expenses do not, to keep the app simple.
10. Excluding a member from an event is a recorded action with a reason, visible to all, not a deletion.
11. Monthly closing: opening balance, income, expenses, closing balance, compared with the bank balance and cash in hand, and shared as a PDF.

- Chaining each entry to a hash of the previous one is optional. It helps only if the latest hash is also shared outside the database, for example in the monthly PDF.
- "Everyone sees everything" may expose who has not paid. Consider showing totals and expenses to all, and leaving the display of names of unpaid flats to a society setting. The stated requirement is full visibility, so confirm this with the product owner.

### Gaps
- I did not research legal bookkeeping or audit rules for cooperative societies in Maharashtra or other states. The app should not be presented as a statutory account book.

## 6. UPI without a gateway, push notifications, and store rules

### Takeaway
A `upi://pay` link or QR can open the member's UPI app with the amount filled in, at no gateway cost. It cannot reliably confirm that money arrived, so a treasurer must still check the bank and mark it paid. Expo push is free. Store costs are $25 once for Google and $99 a year for Apple.

### Cited Findings
**UPI**
- NPCI's linking specification defines `upi://pay` with `pa` (UPI ID) and `pn` (name) mandatory. `am` is the amount, which stays editable if left out; `tn` is a note; `tr` is a reference, mandatory for merchant transactions; INR is the only currency. — [NPCI UPI Linking Specifications 1.6, draft, November 2017 (mirror copy)](https://www.labnol.org/files/linking.pdf)
- It lists SUBMITTED, SUCCESS and FAILURE as return values, and says "merchant app must check the final status with their server/PSP server". Unsigned links should trigger a warning that the source could not be verified. — [NPCI specification, mirror](https://www.labnol.org/files/linking.pdf)
- Google Pay also says a Submitted or Succeeded response must be checked with your payment provider, to prevent fraud. — [Google Pay India](https://developers.google.com/pay/india/api/android/in-app-payments)
- Person-to-person "collect" requests were to stop from 1 October 2025. — [Business Today](https://www.businesstoday.in/personal-finance/banking/story/npci-to-tighten-upi-rules-peer-to-peer-collect-feature-to-end-in-october-489244-2025-08-13) (August 2025, search results only)

**Google Play payments**
- Google Play billing must not be used for physical goods, physical services, credit card or utility bills, or peer-to-peer payments and tax-exempt donations. — [Google Play payments policy](https://support.google.com/googleplay/android-developer/answer/9858738)

**Push**
- Expo's push service is free, with a limit of 600 notifications per second per project. Delivery is best effort; receipts show only whether Google or Apple accepted it. Production needs FCM V1 credentials on Android and a push key on iOS. Expo Go cannot test push from SDK 53. — [Expo push FAQ](https://docs.expo.dev/push-notifications/faq/)
- Expo's free plan includes up to 15 Android and 15 iOS builds, and over-the-air updates for 1,000 monthly active users. — [Expo pricing](https://expo.dev/pricing); allowances reset monthly — [Expo plans](https://docs.expo.dev/billing/plans/)

**Stores**
- Google Play: US$25, one time. — [Google Play Console](https://support.google.com/googleplay/android-developer/answer/6112435)
- New personal accounts need at least 12 testers opted in for 14 days in a row before production access. — [Google Play testing rules](https://support.google.com/googleplay/android-developer/answer/14151465)
- Apple: US$99 per year; eligible nonprofits, schools and government bodies can ask for a waiver. — [Apple Developer Program](https://developer.apple.com/programs/whats-included/)
- Google requires both an in-app way to delete the account and a web link for deletion requests. Some data may be kept for reasons such as security, fraud prevention or regulatory compliance, if disclosed. — [Google account deletion](https://support.google.com/googleplay/android-developer/answer/13327111)
- Apple requires deletion to start inside the app; deactivation alone is not enough. Data may be kept where the law requires it, if the user is told. — [Apple account deletion](https://developer.apple.com/support/offering-account-deletion-in-your-app/)

### Inferences
- Suggested payment flow: member taps "Pay by UPI", pays in their own app, returns and taps "I have paid" with an optional reference number or screenshot. The entry shows as "Waiting for check" until the treasurer confirms. Only confirmed entries count in the total. Screenshots can be faked.
- Use the society's own bank UPI ID, never a secretary's personal one. Changing it should need two admins and notify everyone, because this is the easiest way to divert money.
- Always offer the QR and a copyable UPI ID next to the button, in case an app rejects the link.
- Society dues and event contributions look like physical services or person-to-person payments, so Google Play billing should not apply. The policy does not name housing-society dues.
- The app only opens another app and never holds money. This lowers regulatory exposure, but is not legal advice.
- Account deletion and the ledger can coexist: remove login, phone and photo, and keep the money entry as "Former member, Flat 203". Whether the flat and amount may be kept needs a legal check, especially under Apple's narrower wording.
- Start with Android only: first-year store cost is $25 instead of $124.

**Near-zero launch budget**
| Item | Cost |
|---|---|
| Supabase Free, Expo free plan, Expo push | $0 |
| Google sign-in plus personal codes over WhatsApp | No charge found |
| Google Play | $25 once |
| Apple (later) | $99/year |
| Supabase Pro (before relying on it for real accounts) | from $25/month |

### Gaps
- The NPCI specification read is a 2017 draft on a third-party mirror. I did not find a newer official version.
- I could not confirm reports that some UPI apps block or cap link payments to personal, non-merchant UPI IDs. Test with the society's real UPI ID on Google Pay, PhonePe, Paytm and BHIM before promising the button.
- NPCI rules on whether a society account counts as a merchant were not found.
- Current Indian data protection (DPDP) duties were not researched here.
