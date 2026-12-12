# WVAC: Pet Management System

WVAC is a phone app for a vet clinic and its clients. Pet owners book visits, follow their pets' health and pay bills. The clinic runs its schedule, staff hours, stock and sales.

One app serves both sides, on Android and iPhone. People choose **Pet owner** or **Clinic** when they sign up.

| Side | Tabs |
| --- | --- |
| Pet owner | Home, Appointments, Babies (pet health), Profile |
| Clinic | Appointments, Punch In, Stock, Sales, Clinic (patients, members, team, settings) |

**Built with:** Expo SDK 58 (React Native), Supabase (database and sign-in) and Stripe (payments in ringgit).

## Status

This is a first version. The libraries install and the Android bundle builds, but the app has not been opened on a phone or connected to a live database yet.

New to the code? `FILE GUIDE.txt` lists which file to open for each screen.

## Run it on your phone

You need [Node.js](https://nodejs.org) 22.13 or newer (if you use version 24, 24.3 or newer), and the **Expo Go** app on your phone.

### 1. Get the code

```powershell
git clone https://github.com/roycamtono/PMS-PET-MANAGEMENT-SYSTEMS.git
cd PMS-PET-MANAGEMENT-SYSTEMS
npm install
npx expo install --check
```

The last command checks that the library versions match, and offers to fix any that don't. Skip `git clone` if you already have the folder.

### 2. Set up the database

1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, paste in all of `supabase/schema.sql` and click **Run**.
3. While testing, turn off **Confirm email** in the Email sign-in settings. Turn it back on before launch.

### 3. Add your keys

```powershell
Copy-Item .env.example .env
```

Open `.env` and fill in your Supabase project URL and its anon (publishable) key. Leave the Stripe key empty for now, and the app will tell people to pay at the counter.

Only public keys belong in `.env`. Never put a Supabase service role key or a Stripe secret key there.

### 4. Start the app

```powershell
npx expo start
```

Scan the QR code with Expo Go on Android, or with the Camera app on iPhone. Your phone and computer need to be on the same Wi-Fi. If they can't be, use `npx expo start --tunnel`.

To try both sides, create one **Clinic** account and one **Pet owner** account.

## Turn on payments (optional)

1. In Stripe, stay in test mode and switch on Cards, FPX and GrabPay.
2. Connect this folder to your Supabase project and upload the two payment functions:

```powershell
npx supabase login
npx supabase link --project-ref YOUR-PROJECT-ID
npx supabase secrets set STRIPE_SECRET_KEY=sk_test_...
npx supabase functions deploy payment-sheet
npx supabase functions deploy stripe-webhook --no-verify-jwt
```

3. In Stripe, add a webhook to `https://YOUR-PROJECT-ID.supabase.co/functions/v1/stripe-webhook` for the event `payment_intent.succeeded`. Then save its signing secret:

```powershell
npx supabase secrets set STRIPE_WEBHOOK_SECRET=whsec_...
```

4. Put the publishable key (`pk_test_...`) in `.env` and restart the app.

## Build an Android install file

First change `com.yourname.wvac` in `app.json` (it appears twice) to your own ID. It can't be changed after you publish. Then run:

```powershell
npx eas-cli login
npx eas-cli init
npx eas-cli build -p android --profile preview
```

Expo builds the APK in the cloud and gives you a download link.

## Where things are

| Path | What's inside |
| --- | --- |
| `app/(owner)/` | Pet owner tabs |
| `app/(clinic)/` | Clinic tabs |
| `app/` (other files) | Sign-in, booking, membership, bills, pet records, sales and stock screens |
| `components/` | Shared design pieces: colours, buttons, cards, time-slot picker |
| `lib/` | Supabase connection, sign-in, payments, reminders, formatting |
| `assets/wvac/` | App icon and splash screen |
| `supabase/schema.sql` | Database tables, security rules and automatic totals |
| `supabase/functions/` | Payment server code |
| `business/` | Proposal, launch video, launch guide and minutes. Kept on the owner's computer, not on GitHub |

## Common problems

| What you see | Fix |
| --- | --- |
| "Almost there" screen | `.env` is missing or empty. Fill it in, then run `npx expo start -c` |
| "Check your email" after sign-up | Turn off **Confirm email** in Supabase while testing |
| Booking fails with "row-level security" | The pet owner has no active membership. Start the free trial from Profile |
| Expo Go asks for a different version | Update Expo Go from the app store |
