# Build one trusted money book first

**Build a small app around one promise: every member can see how much the society collected, spent and has left.** Around that, the first version needs private joining, a member list with posts, events with contributions, notices, and three languages. For joining, do not let the society ID open anything. The chairman adds each member, the app makes a personal one-time code for that member, and the member uses it once with Google sign-in. This costs almost nothing and avoids the business registration that SMS codes need in India. Your plan works with three changes to consider: the app should *record* committee posts rather than grant them, open events should not collect money from outsiders at first, and members should see totals but not the names of homes that have not paid. Supabase's free plan suits a trial, but it has no backups, so move to the paid plan (from $25 a month) before any society relies on the app for real accounts.

**How to read this report.** Statements with a link are sourced facts. Anything marked "Suggestion", and every design table, is judgement by the research team or this report, not a proven result. No study we found tested a housing society app with less-educated Indian users. The legal points are not legal advice.

## Your plan mostly works, with three changes

| What you asked for | Recommendation |
|---|---|
| Chairman, co-chairman, secretary, lower secretary | Keep all four. Add an optional treasurer. Let the society show its own post names |
| Chairman creates the society, gets an ID, adds members, gives posts | Keep. Call the screen "Record committee". Require a second admin |
| All members visible | Show name, flat and post. Show phone numbers only if the person agrees |
| Private joining | Personal one-time code plus Google sign-in. The ID alone opens nothing |
| Society-only and open events | Keep both. Open events start with sign-up only, no money from outsiders |
| Contribution, total, exclude members | Fixed amount per home. Excluding a home lowers the total and never raises others' share |
| Payments, income and spending visible to all members | Show all totals, spending and bills. Unpaid names are your decision (see below) |
| Hindi, English, Marathi per person | Keep. Ask on the first screen |
| Simple to use | Six picture-and-word buttons, and member tasks within two taps |

### What to build, and what to leave alone

The problems below are ordered by judgement. No survey ranking society problems was found.

| When | Feature | Problem it solves |
|---|---|---|
| **Build first** | Society money: collected, spent, left, bill photos | Hidden accounts and misuse of money |
| | Dues, "I have paid", officer confirmation, receipt | Arguments about who paid |
| | Private joining and member list | Outsiders getting in |
| | Events with contribution and exclusions | Festival collection confusion |
| | Notices with ready-made templates | Important messages lost in WhatsApp |
| | Three languages, "Listen" button, Help button | Fear of using the app |
| | Members marked "No app" | Older people and homes without a smartphone |
| | Second admin, handover, monthly PDF | Records lost when the committee changes |
| **Add later** | Documents and meeting minutes (do this next) | Records refused to members |
| | Complaints with photo, status and "reopen" | Complaints ignored or closed unsolved |
| | Lift and repair contract reminders | Missed safety upkeep |
| | Meeting attendance and simple polls | Poor participation |
| | Parking list, water tanker costs | Parking and water disputes |
| | WhatsApp or SMS code login, iPhone app | Stronger phone proof, wider reach |
| **Leave out** | Gate and visitor system | Large apps already do this; it matters mainly where there is a guard |
| | Ads, marketplace, group chat | Clutter; people already use WhatsApp |
| | Holding money inside the app | Cost and regulatory risk |
| | Automatic late fees, public defaulter lists | Legal and dignity risk |
| | Aadhaar, PAN, birth dates, children's names | Private data you do not need |

**Why money comes first.** In a Pune case, police were told that about ₹32 lakh was withdrawn over nearly three years. The new committee found out only when it visited the bank ([Free Press Journal](https://www.freepressjournal.in/pune/pune-karve-nagar-housing-society-detects-32-lakh-embezzlement-ex-administrator-among-two-booked)). These are allegations.

Withheld records are also a real problem. The Bombay High Court dealt with two such matters in 2026. We checked, and **they are separate cases**: *Shashikant Ramane*, about minutes of 13 meetings ([LiveLaw, 4 July](https://www.livelaw.in/high-court/bombay-high-court/bombay-high-court-disqualification-cooperative-housing-society-managing-committee-members-539914)), and *Shahid Tamboli*, where a five-year bar was upheld ([TaxGuru, 23 October](https://taxguru.in/corporate-law/bombay-hc-upholds-year-disqualification-housing-society-committee-withholding-records.html)).

In a July 2026 survey, 46% of respondents said they or family had been trapped in a residential lift in the past year ([Business Today](https://www.businesstoday.in/amp/india/story/got-a-lift-in-your-apartment-survey-says-46-residents-were-trapped-at-least-once-last-year-546526-2026-07-31)).

**What existing apps teach.** User reviews show faults to avoid, though a few reviews do not show how common they are:

- Advertisements mixed with gate alerts ([MyGate](https://play.google.com/store/apps/details?id=com.mygate.user&hl=en_IN&gl=IN)).
- A payment that stays "pending" after the receipt is uploaded ([NoBrokerHood](https://play.google.com/store/apps/details?id=com.app.nobrokerhood&hl=en_IN&gl=IN)).

**Three languages will not make you unique.** [Apni Society](https://play.google.com/store/apps/details?id=com.apnisociety&hl=en_IN&gl=IN) and [Society Companion](https://play.google.com/store/apps/details?id=com.techmark.aaplisociety&hl=en_IN&gl=IN) already list all three. No store listing we read described excluding homes from a collection or sharing events between societies. That rests on listings, not on using the apps. Your likely advantage is the simple combination.

## A personal code keeps outsiders out

The research notes disagreed here. One proposed a personal code plus Google sign-in. The others proposed matching a phone number and checking it with an OTP (a code sent to the phone).

| | Personal code + Google (**launch choice**) | Listed phone + OTP |
|---|---|---|
| Cost | No charge found | About ₹0.15–0.25 per SMS ([Productgrowth](https://productgrowth.in/numbers/sms-otp-cost-india/), secondary source) |
| Setup | Google sign-in setup | An SMS provider plus sender registration; one operator's code says only legal entities can register ([Tata Teleservices, 2021](https://www.tatatelebusiness.com/pdf/dlt/ttl-cop-tm-entities-ver-dated-25-06-2021.pdf), seen in search results only) |
| Ease | One tap if the phone has a Google account | More familiar to most people |
| Proves the phone number | No | Yes |
| Main weakness | A code can be forwarded before use | Old numbers can pass to a new owner |

**The message price is not the obstacle.** Verifying 200 members once would cost roughly ₹60 with tax, by our arithmetic. The registration is the obstacle. The trade-off is that you give up formal proof of the phone number and some familiarity. Move to WhatsApp or SMS codes once you have a registered business, or sooner if trial users struggle with Google sign-in.

**One rule must never be broken: typing a phone number that is on the list must not give access.** Anyone can know a neighbour's number.

### Joining, step by step (suggestion)

1. The chairman creates the society and receives a society ID.
2. The chairman adds each person's name, flat, phone and post.
3. The app makes one code per person and opens WhatsApp with a ready message to that person's number. The chairman presses send.
4. The member picks a language, taps the link or types the code, and signs in with Google.
5. The app asks, "Are you Sunita Patil, Flat 203?" The member taps Yes.
6. The code stops working. The chairman sees "Sunita joined", with a "Not this person" button.

Each code should have at least 8 random characters, work once, expire in 7 days and lock after about 5 wrong tries. Do not show the member list to anyone before they join.

| If this happens | Then |
|---|---|
| Society ID leaks | Nothing opens. A person can only send a request |
| Code is forwarded and used by someone else | The real member reports it; the chairman removes that person and sends a new code |
| Someone uses a committee member's code | No powers start until a second admin approves |
| Person is not on the list | "Ask to join" with name and flat; an admin checks and approves |
| Phone number changes | Access continues, because login is not tied to the number |
| Phone is lost | Sign in with the same Google account, or get a new code |
| No smartphone | Stay on the list as "No app"; an officer records payments |
| Family shares one phone | Link several people or flats to one login |
| Tenant leaves | Access ends; money history stays |
| Person has flats in two societies | One login with a society switch |
| Chairman leaves | The second admin completes the handover |

## Clear roles and six buttons keep it simple

### Who can do what (suggestion)

| Action | Member | Lower secretary | Secretary | Treasurer (optional) | Co-chairman | Chairman |
|---|---|---|---|---|---|---|
| See totals, spending, bills, member list | Yes | Yes | Yes | Yes | Yes | Yes |
| See own dues and receipts | Yes | Yes | Yes | Yes | Yes | Yes |
| See every home's payment status | Society decides | Own events | Yes | Yes | Yes | Yes |
| Create events, exclude homes | No | Yes | Yes | No | Yes | Yes |
| Confirm payments | No | Own events | Yes | Yes | Yes | Yes |
| Add spending | No | Own events | Yes | Yes | Yes | Yes |
| Approve large spending added by someone else | No | No | Yes | Yes | Yes | Yes |
| Send notices | No | No | Yes | No | Yes | Yes |
| Add or remove members | No | No | No | No | As second admin | Yes |
| Record posts | No | No | No | No | As second admin | Yes |

Nobody should approve their own spending entry or confirm their own payment. Adding a member must never give admin powers by accident.

### Home screen

Put the personal answer at the top: **"You need to pay ₹500 by 5 January"** or **"No dues"**. Below it, show six large buttons, each with a picture and words: **My dues, Society money, Events, Notices, Members, Help**. Officers get one extra button, **Manage**.

This follows the available evidence, although much of it is old:

- In fieldwork from the keypad-phone period, 56 of 90 people could not at first use menus inside menus ([Medhi et al., 2011](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/ToCHI2711_Medhi.pdf)).
- In a 2022 study of 30 people in India, all used WhatsApp and 23 relied on someone else to get started ([Gupta et al.](https://www.microsoft.com/en-us/research/wp-content/uploads/2022/05/compass22-34-taps.pdf)).

So copy familiar WhatsApp habits, and let Help call a named person in the society. The limits of six buttons and two taps are our judgement.

### Language

Show **मराठी, हिन्दी and English** as three large buttons before login. Save the choice for each person, and keep a "भाषा / Language" button easy to find. Send each alert in that person's language. Translate buttons and notice templates, but leave names and freely typed text as written.

Use one money format everywhere, such as ₹1,00,000. In our computer test, default Marathi formatting grouped digits differently (₹१,२३४,५६७); it was not tested on phones. Use everyday words instead of "ledger" or "expenditure", and have native speakers check every translation.

Use large text, strong contrast and buttons at least 48dp high, which is Android's recommended minimum ([Google](https://support.google.com/accessibility/android/answer/7101858?hl=en)).

## Every rupee needs a visible, permanent record

### Event and contribution flow (suggestion)

1. The secretary enters the name, date and place, then picks **"Our society only"** or **"Open to other societies"**.
2. They set a fixed amount per home and say what will happen to leftover money.
3. The app lists all homes. The secretary marks unavailable homes "Not included", and a home can also choose this itself.
4. The app shows the new total before publishing.
5. Payments, spending and leftover money appear in a separate pot for that event.

| Example | Homes | Amount each | Expected total |
|---|---|---|---|
| Start | 50 | ₹500 | ₹25,000 |
| 4 homes not included | 46 | ₹500 | ₹23,000 |
| 40 have paid | 46 | ₹500 | ₹20,000 received, ₹3,000 to come |

If ₹25,000 is still needed, the app shows a ₹2,000 gap. The secretary may then find other money or openly change the amount, and everyone is told. **The app must never quietly raise other people's share.** If an excluded home has already paid, the officer must record a refund or keep the money as a voluntary gift. Do not show a reason for exclusion.

### Money flow (suggestion)

1. The member pays in cash, or by UPI to the society's own account, never to an officer's personal UPI ID.
2. The member taps "I have paid". The app shows **"Waiting for check"**, and the total does not change.
3. An officer checks the bank or cash and taps **"Received"**. The total changes and a receipt is made.
4. The payer gets a message: "₹500 marked received by Secretary. Not correct? Tap here."
5. Spending needs an amount, purpose, date and bill photo. Large amounts need a second person.
6. Each month an officer enters the bank balance and cash in hand, with a passbook photo. The app shows whether they match the app's balance.

The officer check in step 3 is necessary. Google Pay itself says a "success" reply must be verified with the payment provider ([Google Pay](https://developers.google.com/pay/india/api/android/in-app-payments)).

**Nothing is edited or deleted.** A mistake is fixed with a second, opposite entry that gives the reason, and both stay visible. Every entry shows who recorded it and when. Totals are always calculated, never typed.

This makes changes visible, but it cannot prove honesty. The app knows only what people enter, and whoever controls the database could still alter it. That is why the bank check matters most. The app also does not replace the society's official books or audit.

## Three choices need your decision

These legal points concern registered co-operative housing societies in Maharashtra. Other groups and states differ. The Act was read through a 2019 Bill and the 2026 rules through a reproduced copy, whose start date was unclear. **Ask a local lawyer before launch.**

| Choice | What the research says | Evidence strength | Suggestion |
|---|---|---|---|
| **1. Does the chairman give posts?** | Under the model bye-laws, the elected committee chooses the chairman, secretary and treasurer ([MySocietyClub](https://mysocietyclub.com/bye-laws/maharashtra-cooperative-housing-society-bye-laws/management-affairs)). The law's list includes "vice-chairperson" and "joint secretary", but not "co-chairman" ([2019 Bill](https://prsindia.org/files/bills_acts/bills_states/maharashtra/2019/Bill%2017%20of%202019%20MH.pdf)) | Fairly strong, but read from copies | Chairman records posts already decided. App permission is separate from legal post |
| **2. Can open events collect from outsiders?** | Anyone except a public trust needs prior permission to collect for religious or charitable purposes ([Act, section 41C](https://webfiles-sc1.blackbaud.com/files/support/helpfiles/npoconnect/content/resources/attachments/india-act-29-1950-maharashtra-public-trusts-act.pdf)) | Strong on the text. Unclear for a festival held only inside a society | Outsiders can view and sign up. Money comes only from the host society |
| **3. Do members see who has not paid?** | A member may inspect the parts of the books covering *his own* transactions ([2019 Bill](https://prsindia.org/files/bills_acts/bills_states/maharashtra/2019/Bill%2017%20of%202019%20MH.pdf)). A 2026 appellate court gave temporary protection against a "defaulter" label ([Medical Dialogues](https://medicaldialogues.in/news/health/doctors/mumbai-surgical-oncologist-gets-interim-protection-in-rs-142-lakh-housing-society-maintenance-dispute-180866)) | Moderate: one interim order from one press report, and no final ruling found | Show "42 of 50 homes paid" to all. Officers see names. A society may turn names on after a general body decision |

**The third choice changes your original idea, so consider it carefully.** Full visibility does create pressure to pay: one Gurugram society recovered ₹15 lakh in just over a month after putting up a board of names ([Business Today](https://www.businesstoday.in/india/story/gurugram-society-puts-up-board-with-name-of-defaulters-for-non-payment-of-maintenance-dues-recovers-rs-15-lakh-524177-2026-04-06)). One detail is easy to miss: if members can see the names of homes that *paid*, they can work out who did not. With names off, show income as a group total, such as "December maintenance: 42 homes, ₹42,000".

**Contributions should also be voluntary by default.** The 2026 rules describe the fund for social and cultural activities as voluntary ([TaxGuru](https://taxguru.in/corporate-law/maharashtra-co-operative-societies-amendment-rules-2026.html)). The same rules allow other charges approved by the general body, so this is not fully settled.

**Privacy duties are coming.** The main data protection duties, including notice, consent and security, start around 13–14 May 2027 ([Shardul Amarchand Mangaldas](https://www.amsshardul.com/insight/enforcement-of-the-dpdp-act-and-notification-of-the-dpdp-rules/)). Show a short privacy notice at first login, keep accounts for adults only, and record children at events only as a number.

## Supabase Free is for the trial, not real accounts

### Main data tables (suggestion)

| Table | Holds |
|---|---|
| `societies`, `flats` | Society details, ID and homes |
| `members` | Person, flat, post, app role, status, language |
| `invites` | Scrambled one-time codes and expiry dates |
| `events`, `event_charges` | Event details; each home's amount and "Not included" status |
| `public_events`, `event_guests` | Only the public details of open events; guest sign-ups |
| `ledger_entries` | Every payment, expense and correction |
| `month_checks` | Bank and cash balance checks |
| `notices`, `audit_log` | Messages; who changed what |

Every private table carries the society's ID, and database rules (Row Level Security) check that the user is an active member of that society. Three points matter most:

- **Keep open events in their own table.** These rules hide rows, not columns, so opening the main events table would expose private details.
- **If unpaid names are hidden, hide them in the database too.** Ordinary members should receive totals and their own entries, not every payment row. Hiding names only on the screen is not enough.
- **Test with two fake societies.** Every attempt to read or change the other society's data must fail.

### Limits and when to pay

| | Free | Pro, from $25 a month |
|---|---|---|
| Database | 500 MB | 8 GB, then extra |
| File storage | 1 GB | 100 GB, then extra |
| Data transfer | 5 GB, plus 5 GB cached | 250 GB, plus 250 GB cached |
| Monthly users | 50,000 | 100,000 |
| Backups | **None** | Daily, kept 7 days |
| Pauses when quiet | **After 1 week** | Never |

Source: [Supabase pricing](https://supabase.com/pricing), read 28 December 2026.

By our arithmetic, the free plan fits **roughly 15 to 40 societies** of 100 flats each. This is not a test result. Data transfer and bill photos run out long before the user limit, so shrink photos on the phone.

**Move to Pro before the first society depends on the app for real accounts**, whatever the number of societies. Shared by 25 societies, $25 is $1 each per month. During the trial, make a private, encrypted copy of the data every day. Even Pro's database backups do not include stored photos ([Supabase](https://supabase.com/docs/guides/platform/backups)).

Other launch costs are small. Google Play charges $25 once ([Google](https://support.google.com/googleplay/android-developer/answer/6112435)) and Apple $99 a year ([Apple](https://developer.apple.com/programs/whats-included/)), so start with Android. A new personal Google Play account must first run a test with at least 12 people for 14 days ([Google](https://support.google.com/googleplay/android-developer/answer/14151465)).

## Conclusion

**Your decisions before building:**

1. Are unpaid homes hidden from members by default, or shown?
2. Do outsiders only sign up for open events, or also pay?
3. Is the contribution counted per home (our suggestion) or per person?
4. Will you add a treasurer, and above what amount does spending need a second person?
5. Who pays the $25 a month once the trial ends?
6. How will you check that a newly created society is real before its events appear to others? The research did not cover this.

**Still not verified:** whether UPI payment links work with a society's account in every UPI app, whether Marathi voice works on all phones, the official gazette text of the 2026 rules, and whether an in-app notice counts as legal notice.

The biggest unknown is people, not technology. Before writing much code, show simple screens to five to eight members, including someone over 60 and someone who reads little. Ask them to join, find what they owe, and say how much money the society has left. If they cannot do this without help, simplify those screens before adding any feature.
