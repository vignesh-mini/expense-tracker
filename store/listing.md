# Google Play listing (lesson 31)

Everything the Play Console asks for, in one place, so the answers stay consistent with the privacy policy and the app. Copy from here; do not improvise in the console.

## Identity

- App name (max 30): **KaasuPlan: Expense & Budget** (on the phone: KaasuPlan)
- Package: `com.kaasuplan.app` (permanent after the first upload)
- Category: Finance. Tags: budgeting, expense tracker, personal finance
- Contact email: vigneshmurugan1208@gmail.com (must match the privacy policy)
- Privacy policy URL: https://vignesh-mini.github.io/expense-tracker/privacy-policy.html

## Short description (max 80)

Track spending, budgets, goals and shared household money, in simple rupees.

## Full description (max 4000)

KaasuPlan ("kaasu" is Tamil for money) is a calm, private expense tracker and planner for everyday money.

- Log expenses, income and transfers in seconds; paste a month of notes and import them in one go.
- Accounts for cash, bank, UPI and credit cards, with balances worked out from your entries.
- A monthly budget with per-category caps and a gentle alert the moment you cross one.
- Safe to spend today: what you can still spend after the bills due this month, and where the month is heading.
- Recurring entries for rent, salary, SIPs and EMIs, with reminders before they are due.
- Savings goals with progress rings; savings and investments are kept apart from spending.
- Track money you have borrowed or lent, with the balance updated by each payment.
- Split a bill with friends: only your share counts as spending, and you see who still owes you.
- Insights by day, month and year, category breakdowns, and CSV export.
- Share one ledger with your household, each person on their own phone.
- Works offline, syncs when you are back.
- In English and தமிழ் (Tamil): switch any time in Settings.
- App lock: open the app with your fingerprint, face or phone PIN.
- No ads, no trackers. Delete your account and every record from inside the app, any time.

Wording note: the app TRACKS loans you have taken or given; it does not offer, broker or advertise loans. Keep "loan" out of the title and short description, and answer "Financial features: none" in App content.

## App content declarations

- Privacy policy: the URL above.
- Ads: none.
- App access: sign-in is required. Provide a test account (email + password) under "All or some functionality is restricted" with the note "Create an account or use the test login; nothing else is gated."
- Content rating (IARC): fill the questionnaire; the app has no user-generated public content, no violence, no gambling. Expect "Everyone" / PEGI 3.
- Target audience: 18 and over (money management; not designed for children).
- Financial features: "My app doesn't provide any financial features" (tracking only).
- Government app: no. Health: no. News: no.
- Data safety: see the table below.

## Data safety form

| Question                                               | Answer                                                                                                                                                                                                                                 |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Does the app collect or share data                     | Collects: yes. Shares with third parties: no (Google Firebase is a processor, not a third party).                                                                                                                                      |
| Personal info                                          | Email address (required; account management, app functionality). Name (required; app functionality). Photo (optional; app functionality).                                                                                              |
| Financial info                                         | "Other financial info": user-entered transactions, balances, budgets, loans, goals, notes, and the names typed for people a bill is split with. Required; app functionality.                                                           |
| Device or other IDs                                    | Collected: a random installation ID that the app sends to Expo's update service (EAS Update) when it checks for a new version. App functionality; not linked to the account; not shared. Matches the policy's "App updates" paragraph. |
| Messages, contacts, location, app activity, crash logs | Not collected.                                                                                                                                                                                                                         |
| Visible to other users                                 | Financial records are visible to household members the user adds; the user can remove them. Say so in the "shared" question's notes and in the policy (done).                                                                          |
| Encrypted in transit                                   | Yes.                                                                                                                                                                                                                                   |
| Deletion                                               | Users can request deletion: yes. In-app: Profile → Delete account. Web/email: the policy page's "Deleting your account" section.                                                                                                       |
| Stays on device only                                   | Offline cache, notification tray, remember-me email, last ledger choice (AsyncStorage) are not transmitted and not backed up (`allowBackup: false`).                                                                                   |
| Biometrics (App lock)                                  | Not collected. The phone checks the fingerprint, face or PIN (USE_BIOMETRIC permission) and returns pass or fail; nothing reaches the app or a server. Matches the policy's "App lock" paragraph.                                      |

SMS: the Play build is made with `KAASUPLAN_SMS=off` (eas.json production), which blocks RECEIVE_SMS and READ_SMS (`app.config.js`), so "Messages: not collected" stays true and no Permissions Declaration is needed. Reading bank SMS exists only in the personal APK (lesson 40). To bring it to Play, apply under the "SMS-based money management" exception first, then update this form and the policy.

## Assets

Generated by `node scripts/make-icons.js` into `store/`:

- `store/icon-512.png`: 512×512 PNG, under 1 MB (the Play listing icon).
- `store/feature-graphic.png`: 1024×500 PNG (the banner at the top of the listing).

Still to take by hand on the phone (at least two, 16:9 or 9:16, 320 to 3840 px): Home, Expenses, Insights, a goal, the Add expense form. Use a fresh demo ledger with sample data, not real finances.

## Release notes (first version)

Play allows 500 characters per language.

en-IN:

> First release. Expenses, income and transfers; cash, bank, UPI and card accounts with balances; budgets with alerts; recurring entries and reminders; savings goals; loans you owe or lent; insights and CSV export; backup and restore; household sharing; works offline; app lock with fingerprint or PIN; in English and Tamil; delete your account any time from Profile.

ta-IN:

> முதல் வெளியீடு. செலவு, வரவு, பணமாற்றம்; ரொக்கம், Bank, UPI, Card கணக்குகளும் இருப்பும்; budget எச்சரிக்கை; தொடர் பதிவுகளும் நினைவூட்டலும்; சேமிப்பு இலக்குகள்; கடன்கள்; பகுப்பாய்வும் CSV export-உம்; backup; குடும்பத்துடன் பகிர்வு; offline-லும் இயங்கும்; கைரேகை அல்லது PIN app lock; தமிழ், English இரண்டிலும்; Profile-லிருந்து எப்போது வேண்டுமானாலும் கணக்கை நீக்கலாம்.

## Tamil listing (ta-IN)

Add it in Play Console › Store presence › Main store listing › Manage translations › Add your own translation › Tamil. The app name stays **KaasuPlan: Expense & Budget**; graphics are shared.

Short description (max 80):

> செலவு, budget, இலக்கு, குடும்பக் கணக்கு: எல்லாம் எளிய ரூபாய்க் கணக்கில்.

Full description:

> KaasuPlan: அன்றாடக் காசுக்கான அமைதியான, தனிப்பட்ட செலவுக் கணக்கும் திட்டமும்.
>
> - செலவு, வரவு, பணமாற்றம் சில நொடிகளில் பதியுங்கள்; ஒரு மாதக் குறிப்புகளை ஒட்டி ஒரே முறையில் இறக்குமதி செய்யுங்கள்.
> - ரொக்கம், Bank, UPI, Credit card கணக்குகள்; உங்கள் பதிவுகளிலிருந்தே இருப்பு கணக்கிடப்படும்.
> - மாத budget, வகைவாரி வரம்பு; வரம்பைத் தாண்டியதும் மென்மையான எச்சரிக்கை.
> - இன்று செலவு செய்யலாம்: இந்த மாத bills போக இன்று எவ்வளவு செலவு செய்யலாம், மாத இறுதியில் எங்கே நிற்பீர்கள்.
> - வாடகை, சம்பளம், SIP, EMI-க்குத் தொடர் பதிவுகள்; கட்டும் முன்பே நினைவூட்டல்.
> - சேமிப்பு இலக்குகள்; சேமிப்பும் முதலீடும் செலவிலிருந்து தனியாக.
> - நீங்கள் வாங்கிய, கொடுத்த கடன்களைக் கண்காணியுங்கள்; ஒவ்வொரு கட்டணத்திலும் பாக்கி மாறும்.
> - நண்பர்களுடன் bill-ஐப் பகிருங்கள்: உங்கள் பங்கு மட்டும் செலவாகும், யார் இன்னும் தர வேண்டும் என்று தெரியும்.
> - நாள், மாதம், ஆண்டு வாரியான பகுப்பாய்வு, வகைவாரிப் பிரிவு, CSV export.
> - குடும்பத்துடன் ஒரே கணக்கைப் பகிருங்கள், ஒவ்வொருவரும் தங்கள் phone-ல்.
> - Offline-லும் இயங்கும், இணைப்பு வந்ததும் sync ஆகும்.
> - தமிழ், English இரண்டிலும்; Settings-ல் எப்போது வேண்டுமானாலும் மாற்றலாம்.
> - App lock: கைரேகை, முகம் அல்லது phone PIN மூலம் app-ஐத் திறக்கலாம்.
> - விளம்பரம் இல்லை, tracker இல்லை. App-லிருந்தே எப்போது வேண்டுமானாலும் கணக்கையும் எல்லாப் பதிவுகளையும் நீக்கலாம்.

Same wording rule as English: the app tracks loans; "கடன்" stays out of the short description.
