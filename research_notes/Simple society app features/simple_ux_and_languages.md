# Simple UX and languages for less-educated, older and first-time smartphone users (India; Hindi, English, Marathi)

Reading note: "Cited Findings" are sourced. "Inferences" are design rules derived by the researcher, not proven results. No study found tested a housing society app, or tested Hindi/Marathi older users on a comparable app. The rules must be checked with real members.

Evidence strength at a glance:

| Source | Year | Who / how many | Main caution |
|---|---|---|---|
| Medhi et al., TOCHI (also CHI 2009) | 2011 (fieldwork ~2008) | 90 interviewed in India, Kenya, Philippines, South Africa; 58 tested in India; 13 health workers in Gujarat | Keypad phones, before touch smartphones |
| Medhi Thies et al., CHI | 2013 | 60, low-income communities, India | Correlation, before mass smartphone use |
| Gupta, Mehta, Punj, Medhi Thies, COMPASS | 2022 (interviews 2021) | 30, India, avg age 27 (17-52) | Young, low-income, mostly rural north India; self-report |
| Shanmugasundaram, Jyvaskyla thesis | 2024 | 17 seniors, Tamil Nadu | Master's thesis, small, literate in Tamil |
| NN/g older adults | 2001-2019 | 123 aged 65+, US, Canada, Australia, Germany, Japan | Not India |
| NN/g lower literacy | 2005 | 50, English website | US context, old, desktop web |
| CMS Telecom (Govt of India) | Jan-Mar 2025 | 34,950 households, 142,065 persons | Self-reported skills, not tested |

## What does research show about navigation depth, icons plus text, voice, typing, numbers, trust and error recovery?

### Takeaway
Keep everything important visible on one shallow home screen, pair pictures with short local-language words and optional audio, ask for numbers and taps rather than typing, and build in a trusted human helper. The strongest India evidence is from the keypad-phone era; the 2022 smartphone study supports the voice, typing and helper findings but not every navigation detail.

### Cited Findings

**Navigation depth and scrolling**
- 56 of 90 subjects were initially unable to understand or navigate hierarchical menus, even for simple tasks. — [Medhi et al., TOCHI 2011](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/ToCHI2711_Medhi.pdf)
- Functions filed under unrelated category names were missed even by literate heavy texters. — [Medhi et al. 2011](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/ToCHI2711_Medhi.pdf)
- 48 of 90 did not initially understand vertical scroll bars and did not realise there was more "beneath". 40 of those 48 did not use mobile phones at all, so this likely overstates the problem for today's WhatsApp users. — [Medhi et al. 2011](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/ToCHI2711_Medhi.pdf)
- In 60 people from low-income Indian communities, textual literacy correlated with an abstract-reasoning test, and both predicted success in navigating hierarchies, even when the interface had no text. So swapping words for icons does not fix a deep menu. — [Medhi Thies et al., CHI 2013](https://www.microsoft.com/en-us/research/?p=164235)
- Their eight recommendations: graphical cues; voice annotation; local language in text and audio; minimal hierarchy; no required non-numeric typing; no scrolling menus; minimal soft keys; integrate human mediators. — [Medhi et al. 2011](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/ToCHI2711_Medhi.pdf)
- Older Indian users describe forgetting the order of steps; one said two steps would make them interested in using a payment app. — [Shanmugasundaram 2024, n=17](https://jyx.jyu.fi/bitstream/handle/123456789/95943/1/URN%3ANBN%3Afi%3Ajyu-202406174709.pdf)

**Icons and text**
- In a mobile money test, no low-literacy user completed the task on the text-only version. Completion was 100% (20/20) with pictures plus voice, and 72% (13/18) with voice only. Voice was faster for those who finished. — [Medhi et al. 2011](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/ToCHI2711_Medhi.pdf)
- Caveat: the 100% needed extensive prompting and encouragement. The authors say the design was not suitable for independent first-time use, partly because of anxiety about pressing keys and "breaking" the device. — [Medhi et al. 2011](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/ToCHI2711_Medhi.pdf)
- Few icons are universally recognised (home, print, search are the examples). Labels should be visible at all times, not revealed on interaction. — [NN/g 2014](https://www.nngroup.com/articles/icon-usability/)
- Non-literate design work favoured static hand-drawn illustrations, a consistent help icon on every screen, and voice feedback in the local language. — [Medhi, Microsoft Research India slides](https://microsoft.com/en-us/research/wp-content/uploads/2016/10/medhi-design-june18.pdf)

**Words**
- Banking terms such as "View last transaction" were alien even when translated. Some technical words were more recognisable in English than in Hindi. — [Medhi et al. 2011](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/ToCHI2711_Medhi.pdf)
- Lower-literacy readers read word by word, skip dense text and lose their place on scrolling. Rewriting a site in plain language raised their success from 46% to 82% and cut task time from 22.3 to 9.5 minutes; higher-literacy users improved too (68% to 93%). — [NN/g 2005, n=50, US](https://www.nngroup.com/articles/writing-for-lower-literacy-users/)

**Voice and typing**
- 28 of 30 used voice search in apps such as YouTube and Google. 20 of 30 sent WhatsApp voice messages; non-literate users did so instead of typing. — [Gupta et al. 2022](https://www.microsoft.com/en-us/research/wp-content/uploads/2022/05/compass22-34-taps.pdf)
- Problems with voice: recognition errors, needs internet, hard to use privately in crowded places, and non-literate users could not check the recognised text. Most mixed Hindi with English words. — [Gupta et al. 2022](https://www.microsoft.com/en-us/research/wp-content/uploads/2022/05/compass22-34-taps.pdf)
- New users blame themselves when voice fails and may give up; some worry about being mocked. Google advises a large, standard, one-tap mic and short spoken sentences. No study method or sample is given. — [Google Next Billion Users, 2021](https://blog.google/technology/next-billion-users/voice-users-playbook/)
- 24 of the 27 voice-call-only phone users could not type a single word (keypad era). — [Medhi et al. 2011](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/ToCHI2711_Medhi.pdf)

**Numbers**
- Subjects had difficulty reading the text of SMS receipts, but almost all could identify the numbers and what they meant. They still struggled with receipts listing multiple transactions. — [Medhi et al. 2011](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/ToCHI2711_Medhi.pdf)

**Trust, helpers, errors**
- 23 of 30 depended on an intermediary (family, friend, teacher, colleague) to get started and keep learning, and low-literate users hesitated to go beyond what they had been shown. — [Gupta et al. 2022](https://www.microsoft.com/en-us/research/wp-content/uploads/2022/05/compass22-34-taps.pdf)
- 22 of 30 shared their smartphone with family, often on one account; the idea of multiple accounts barely existed. Basic ideas such as accounts and passwords were poorly understood. — [Gupta et al. 2022](https://www.microsoft.com/en-us/research/wp-content/uploads/2022/05/compass22-34-taps.pdf)
- Older users hesitate because they do not know how to fix a mistake. They asked for clear correction instructions, a dedicated helpline and fast reversal. — [Shanmugasundaram 2024](https://jyx.jyu.fi/bitstream/handle/123456789/95943/1/URN%3ANBN%3Afi%3Ajyu-202406174709.pdf)
- Older adults made more errors, and often missed or could not decode error messages. Advice: focus on the error, explain it clearly, make it easy to fix, and accept flexible input formats. — [NN/g 2019, n=123, not India](https://www.nngroup.com/articles/usability-for-senior-citizens/)
- Text forms and SMS had 4.2% and 4.5% error per entry against 0.45% when a live person took the data. Very small sample (13 users, 26 errors in total). — [Medhi et al. 2011](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/ToCHI2711_Medhi.pdf)

### Inferences
Rules for the app:
1. **Home screen:** four to six large tiles, each picture plus one or two words, no hamburger menu, no nested categories. Suggested: Pay / My dues, Society money, Notices, Events, Members, Help. The exact number is judgement, not a research finding.
2. **Depth:** every member task finishes within two taps of home. One main action per screen, with a full-width labelled button. Show a partly cut-off card where content continues, so scrolling is obvious.
3. **Same place always:** labelled Home and Back in fixed positions; never an icon alone.
4. **Role separation:** members never see admin controls. Chairman and secretary get one extra "Manage" tile.
5. **Words:** use everyday words, including common English loanwords (payment, OTP, meeting) in Devanagari where people say them. Avoid "ledger", "reconcile", "expenditure" and literary Hindi or Marathi.
6. **Audio:** a labelled "Listen" button on notices, dues and the money summary. Do not auto-play (shared and public places). Audio supports text; it does not replace it.
7. **Typing:** members should type only a phone number and OTP. Use the numeric keypad, preset amounts, pickers and photos. Let secretaries dictate or record a notice, with a review step.
8. **Joining:** the chairman pre-adds name, flat and phone number. The member enters phone and OTP, sees "Are you Sunita Patil, Flat 203?" and taps Yes. A society code alone should only create a request that an officer approves. No password.
9. **Errors:** say what happened, that no money was lost (only if true), and the one next step. Offer Undo or "Tell the secretary" instead of error codes.
10. **Helper:** a "Get help" button on every screen that calls a named society person. Let one phone switch between family members or flats.

### Gaps
- Full text of the CHI 2013 paper and Medhi Thies's 2015 monograph was not accessible; only the abstract was used for the former and nothing for the latter.
- No quantified "maximum taps" threshold was found. "Two taps" rests on one older participant's comment plus general evidence.
- No recent controlled test of touch smartphone navigation by low-literate Hindi or Marathi users was found.

## What do UPI apps, WhatsApp and similar apps do that these users already understand? What evidence exists for older Indians?

### Takeaway
WhatsApp is the safest pattern to copy (photos, voice notes, share, call). UPI patterns are familiar to many but not to be assumed, especially among older people and women.

### Cited Findings
- All 30 participants used WhatsApp; 27 made frequent video calls, 23 used Status and 20 sent voice messages. Telegram was seen as harder. — [Gupta et al. 2022](https://www.microsoft.com/en-us/research/wp-content/uploads/2022/05/compass22-34-taps.pdf)
- Only 10 of 30 (all men) used Paytm, Google Pay or PhonePe; 3 of 30 voiced fear of fraud or losing money. Data is from 2021, so UPI use is probably higher now. — [Gupta et al. 2022](https://www.microsoft.com/en-us/research/wp-content/uploads/2022/05/compass22-34-taps.pdf)
- TikTok needed no sign-up, which made it easier for many. — [Gupta et al. 2022](https://www.microsoft.com/en-us/research/wp-content/uploads/2022/05/compass22-34-taps.pdf)
- Nationally, 48.9% of people aged 15+ reported being able to do online banking: 60.5% of men, 37% of women. — [Business Standard on CMS Telecom 2025](https://www.business-standard.com/finance/news/upi-usage-15-29-age-group-india-nss-2025-survey-125052901936_1.html) (secondary report; figure not in the press note below)
- The widely quoted 99.5% UPI figure covers only people aged 15-29 who can already bank online. — [MoSPI press note, 29 May 2025](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/may/doc2025529560001.pdf)
- Barriers named by 17 seniors in Tamil Nadu: low confidence, security fears from news about scams, memory for PINs, poor vision, trembling hands, small keyboards, too many steps, English interfaces, preference for cash. They wanted to learn from their children, not strangers. — [Shanmugasundaram 2024](https://jyx.jyu.fi/bitstream/handle/123456789/95943/1/URN%3ANBN%3Afi%3Ajyu-202406174709.pdf)
- UPI apps must show the bank-verified name of the final recipient before payment (NPCI addendum of 24 April 2025, in force around 30 June 2025). — [Outlook Money](https://www.outlookmoney.com/banking/upi-to-display-verified-names-of-recipients-from-june-30-2025)
- Payment "soundboxes" that speak the amount received are used by small merchants, in several languages. — [TechCrunch 2023](https://techcrunch.com/2023/01/17/google-pay-soundbox-india/). Claims that they cut disputes come from sellers of the devices. — [Razorpay](https://razorpay.com/docs/pos/soundbox)

### Inferences
Patterns to reuse:
- **Payment order:** who, how much, confirm, big green tick with amount, name, date and time, then "Share on WhatsApp". Speaking the amount after success borrows from the soundbox; its benefit to these users is unproven.
- **Payee check:** show the society's bank account name and tell members to match it with the name in their UPI app.
- **"I have paid" is not "received":** use two plain states, "You said paid" (clock) and "Received" (tick), confirmed by the treasurer.
- **Notices look like WhatsApp messages:** sender name and role, photo, voice note, date. Invites and receipts share to WhatsApp.
- **Onboarding:** plan for a child or neighbour to help. A committee "help desk" evening is likely more effective than an in-app tutorial.

### Gaps
- No peer-reviewed study was found on older Hindi or Marathi speakers using UPI. A 2025 study of older urban Indians and WhatsApp exists but could not be opened: [Springer](https://link.springer.com/article/10.1007/s44192-025-00277-4).
- No measured evidence was found that the green tick, chat layout or other specific patterns are recognised by this group. That is an assumption from exposure.

## How should language choice work, and which React Native approach suits it?

### Takeaway
Ask for language first in native script, save it per user on the server, and send notifications from the server in that language. Use i18next with a plural-rules polyfill, and write one small custom rupee formatter, because the default Marathi output is wrong for this app.

### Cited Findings

**Need**
- Most seniors interviewed wanted UPI in their own language, and the author warns that translation without simple wording is not enough. — [Shanmugasundaram 2024](https://jyx.jyu.fi/bitstream/handle/123456789/95943/1/URN%3ANBN%3Afi%3Ajyu-202406174709.pdf)

**Libraries**
- Expo's guide supports several libraries including React i18next, and recommends the standard `Intl` APIs for dates and numbers. Declaring `supportedLocales` in the `expo-localization` plugin adds the per-app language choice in system settings. On Android the app does not reset when the device language changes, so it must re-check. — [Expo localization](https://docs.expo.dev/guides/localization/)
- i18next picks plural forms with `Intl.PluralRules`. Where it is missing, only `_one` and `_other` resolve. — [i18next plurals](https://www.i18next.com/translation-function/plurals)
- Hermes supports `NumberFormat` and `DateTimeFormat` on both platforms, with platform-specific gaps; the doc does not mention `PluralRules`. — [Hermes Intl doc](https://github.com/facebook/hermes/blob/main/doc/IntlAPIs.md)
- FormatJS lists `PluralRules` as unsupported in Hermes and gives the polyfill order (getCanonicalLocales, Locale, PluralRules, then others). — [FormatJS Hermes guide](https://formatjs.github.io/docs/guides/react-native-hermes); it recommends the `polyfill-force` import because detection is slow on Android. — [FormatJS PluralRules](https://formatjs.github.io/docs/polyfills/intl-pluralrules). Sources conflict: [a third-party recipe](https://raw.githubusercontent.com/Wildhoney/Tradurre/HEAD/recipes/intl-polyfills.md) says Hermes ships it.

**Numbers and dates: tested locally, not from a web source**
- Test run in Node 24.13 (ICU 77.1, CLDR 47) on the amount 1234567. This is not Hermes; device results depend on the OS version.

| Locale | Money | Digits | Date |
|---|---|---|---|
| en-IN | ₹12,34,567 | Latin | 28 December 2026 |
| hi-IN | ₹12,34,567 | Latin | 28 दिसंबर 2026 |
| mr-IN | ₹१,२३४,५६७ | Devanagari | २८ डिसेंबर, २०२६ |
| mr-IN-u-nu-latn | ₹1,234,567 | Latin | 28 डिसेंबर, 2026 |

- So default Marathi formatting used Devanagari digits and thousands grouping, not lakh grouping. Forcing Latin digits did not fix the grouping.
- Same test: Hindi treats 0 and 1 as "one"; Marathi treats only 1 as "one". Both have just two plural forms.

**Text-to-speech**
- Google's Android speech engine lists both Hindi (India) and Marathi (India). — [Google TalkBack languages](https://support.google.com/accessibility/android/answer/11101402?hl=en)
- `expo-speech` takes a language code and lists the voices on the device through `getAvailableVoicesAsync()`. Pause and resume do not work on Android; iPhones make no sound in silent mode; text length is capped by platform. — [Expo Speech](https://docs.expo.dev/versions/latest/sdk/speech/)
- Google Cloud Text-to-Speech has Marathi (mr-IN) Standard, WaveNet and Chirp3-HD voices, usable as a server-generated fallback. — [Google Cloud voices](https://docs.cloud.google.com/text-to-speech/docs/voices)

**Notifications**
- Firebase's localisation keys follow the **device** locale, not the language chosen in the app. — [Firebase](https://firebase.google.com/docs/cloud-messaging/customize-messages/localize-messages.md)

**Text size and fonts**
- Short strings grow most in translation: IBM averages cited by W3C are 200-300% for up to 10 characters, about 130% above 70. These are general, not Hindi or Marathi, figures. Devanagari usually needs more line height. — [W3C](https://www.w3.org/International/articles/article-text-size)
- React Native on Android has a reported issue of line spacing affected by font metrics. — [React Native issue 7687](https://github.com/facebook/react-native/issues/7687)

### Inferences
- **First-run picker:** three full-width buttons, "मराठी", "हिन्दी", "English", before login. No flags. Preselect nothing, or highlight the phone's language. Speak or play a short greeting on tap if a voice exists.
- **Later changes:** a "भाषा / Language" row with a globe icon near the top of Profile, always bilingual so a person stuck in the wrong language can find it. Apply at once, no restart.
- **Storage:** save `preferred_language` on the user profile and cache it on the phone. Never set one language for the whole society.
- **Notifications:** build the text on the server from templates in each recipient's saved language. Do not rely on Firebase localisation keys.
- **System text versus member text:** translate buttons, statuses, categories and templates. Leave names, flat numbers and free-text notices as typed.
- **Notices:** offer ready templates (water cut, meeting, payment due) with blanks for date, time and amount, so all three languages are exact. For free text, let the secretary add other languages, or show a labelled "auto-translated" version with the original one tap away. Never machine-translate amounts or dates silently.
- **Names:** store one display name as entered, with an optional second-script version. Do not auto-transliterate without confirmation. Search should use flat number first.
- **Money formatter:** write one helper that always gives Latin digits and Indian grouping (₹1,00,000), e.g. always format amounts with `en-IN`. Use it in all three languages and in speech and PDFs. Latin digits match the hi-IN default and what UPI apps generally show; confirm with Marathi elders whether they prefer Devanagari digits.
- **Dates:** day, month in words, plus weekday ("रविवार, 28 डिसेंबर"). Avoid 12/01/26. Add "today" and "tomorrow". Force Latin digits with `mr-IN-u-nu-latn`.
- **Plurals:** ship Hindi and Marathi `_one` and `_other` keys and load the plural polyfill; write a separate message for zero ("No dues") instead of "0 dues".
- **Font:** bundle one tested Devanagari font (Noto Sans Devanagari is a reasonable default) or use the system font. Start line height around 1.5 times font size and test matras for clipping on low-cost Androids. No fixed-height buttons; let labels wrap to two lines.
- **Speech fallback order:** device voice for the language, then pre-recorded or server-generated clip, otherwise hide the button. Do not read Marathi with a Hindi voice without testing.

### Gaps
- No primary source confirms Marathi voice availability on iPhones. Check at runtime.
- Whether current Hermes includes `PluralRules` is unresolved between sources; polyfilling is the safe choice.
- No Hindi- or Marathi-specific text expansion data or official React Native Devanagari guidance was found.
- Hermes output for mr-IN on real Android and iOS devices was not tested.

## How can money be displayed so everyone understands it, and how do you include members with no smartphone?

### Takeaway
Show three big rupee numbers with plain words (collected, spent, left), one line per item beneath, and a proof photo. Treat non-smartphone members as full members whose payments an officer records and who get the same information by SMS, call, WhatsApp to a relative, or a printed notice.

### Cited Findings
- Low-literacy users could mostly read numbers in receipts, but struggled when one receipt mixed several transactions. — [Medhi et al. 2011](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/ToCHI2711_Medhi.pdf)
- Colour cannot be the only way to convey information. — [WCAG 2.2, 1.4.1](https://www.w3.org/WAI/WCAG22/quickref/)
- For financial or data-changing actions, submissions must be reversible, checked, or confirmed. — [WCAG 2.2, 3.3.4](https://www.w3.org/TR/WCAG22/)
- Mobile phone ownership at age 15+: urban men 90.0%, urban women 71.8%, rural men 80.7%, rural women 48.4%. — [MoSPI 2025](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/may/doc2025529560001.pdf)
- Among phone owners aged 15+, smartphone ownership is 89.4% (urban men), 86.2% (urban women), 79.2% (rural men), 75.6% (rural women). — [MoSPI 2025](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/may/doc2025529560001.pdf)
- 85.5% of households had at least one smartphone. — [MoSPI 2025](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/may/doc2025529560001.pdf)
- Human mediation was critical for most successful transactions in the mobile money fieldwork. — [Medhi et al. 2011](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/ToCHI2711_Medhi.pdf)
- Some older adults prefer cash and visiting in person. — [Shanmugasundaram 2024](https://jyx.jyu.fi/bitstream/handle/123456789/95943/1/URN%3ANBN%3Afi%3Ajyu-202406174709.pdf)

### Inferences
Suggested money screen (example figures):

| Shown big | English | हिन्दी | मराठी |
|---|---|---|---|
| ₹1,00,000 | Collected | जमा हुआ | जमा झाले |
| ₹65,000 | Spent | खर्च हुआ | खर्च झाले |
| ₹35,000 | Left | बाकी बचा | शिल्लक |

(Draft translations; need native-speaker review. "बाकी" can also mean "due", so test it.)

- **Left is largest**, because it answers the main question. Use a simple single bar (spent versus left) at most; no pie charts, percentages or accounting terms.
- **Drill-down is one level:** tapping Spent shows a list of item, amount, date, who approved, bill photo. One transaction per row; never combine.
- **Separate pots:** maintenance and each event have their own three numbers, so event money is not confused with the main fund. Carry-forward gets its own labelled line.
- **Who has paid:** a sentence first ("42 of 50 homes paid"), then a list by flat with icon plus word: tick "Paid", clock "Not yet", dash "Not included". "Not included" shows that a home was excused, without implying default, and the total updates visibly.
- **Privacy choice:** listing non-payers by name may embarrass people. Consider showing everyone the count and paid list, and unpaid names only to officers, or let the society decide.
- **Corrections:** do not silently edit or delete. Show "Corrected by ... on ..." with the old amount. Confirm screens repeat the amount in large digits, optionally in words.
- **Personal answer first:** at the top, "You have paid ₹500" or "You need to pay ₹500 by 5 January".

Members with no smartphone:
- The officer adds them by name and flat, phone optional, marked "No app". They count in every total.
- The officer records cash with one tap. The app issues a receipt number, and an SMS or printed slip goes to the member. Record who took the cash.
- Allow a family member to be linked to the same flat, and allow several people per flat.
- One-tap "Print / share monthly summary" as a one-page PDF or image in the chosen language for the notice board and WhatsApp.
- For urgent notices, show the officer a "call these homes" list of members without the app.

### Gaps
- No study was found comparing ways of showing a shared fund to low-literate Indian users. The three-number layout is a reasoned proposal that needs testing.
- National figures above do not describe people aged 60+, or housing society residents specifically.
- SMS cost and Indian sender-registration rules were outside this scope.

## What accessibility minimums apply?

### Takeaway
Use 48dp targets, at least 4.5:1 contrast and layouts that survive 200% text. For this audience, set the app's own defaults above the legal-style minimums.

### Cited Findings
- Touch targets: Android recommends at least 48 x 48dp; padding can count. — [Google Accessibility](https://support.google.com/accessibility/android/answer/7101858?hl=en). WCAG 2.2 AA requires only 24 x 24 CSS pixels, with exceptions such as spacing. — [WCAG 2.2, 2.5.8](https://www.w3.org/TR/WCAG22/)
- Contrast: 4.5:1 for text, 3:1 for large text (18pt, or 14pt bold), 3:1 for meaningful icons and controls. Text must resize to 200% without loss. — [WCAG 2.2 quick reference](https://www.w3.org/WAI/WCAG22/quickref/)
- Android 14 allows font scaling up to 200%, non-linearly. Google says to test at maximum and use sp units for text and line height. — [Android 14 features](https://developer.android.com/about/versions/14/features)
- Login: a memory test such as a password should not be the only route. — [WCAG 2.2, 3.3.8](https://www.w3.org/TR/WCAG22/)
- Font size: a review of 12 studies found no single number. Recommendations ran from 8pt to 22pt with differing units and devices; one iPhone study suggested 17px for intensive reading and 17-20px for longer content (Chinese text). None used Devanagari. Bigger is not always better. — [Systematic review, Frontiers in Psychology 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9376262)
- Small type, small buttons and pale text were recurring problems for older adults on mobile. — [NN/g 2019](https://www.nngroup.com/articles/usability-for-senior-citizens/)

### Inferences
Recommended app defaults (judgement, above the minimums):

| Item | Minimum | Suggested here |
|---|---|---|
| Main buttons | 48dp | 56-64dp high, full width |
| Gap between targets | none fixed | 8dp or more; keep destructive actions apart |
| Body text | none fixed | 18sp; never below 16sp; key amounts 28-36sp |
| Text contrast | 4.5:1 | about 7:1 for body text; no light grey |
| Text scaling | 200% | keep `allowFontScaling` on; test at 200% in all three languages |
| Status | not colour alone | icon + word + colour |
| Login | not memory only | phone + OTP with auto-fill, long sessions, optional fingerprint |

- Avoid swipe-only, long-press-only and timed messages; trembling hands and slow reading make these risky.
- Give every icon and button a screen-reader label in the chosen language.

Test before launch: five to eight people per round, including people over 60, someone who reads little, and Marathi-first and Hindi-first users. Without help, ask each to (1) choose a language, (2) join, (3) find what they owe, (4) mark a payment, (5) say how much money is left and what it was spent on, (6) hear a notice. Record where they hesitate or ask for help. The group size is a common practice, not a cited threshold.

### Gaps
- No Devanagari-specific minimum font size for older readers was found.
- Google's minimum body text size was not verified, so none is quoted.
