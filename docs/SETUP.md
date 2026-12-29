# Setup steps for the owner

Do part 1 first. It is enough to try the app on your phone. Parts 2 and 3 come before real members use it.

## Part 1: Try the app (about 10 minutes)

**A. Create the tables in Supabase**
1. Open your project on [supabase.com](https://supabase.com/dashboard) and click **SQL Editor**.
2. Open `supabase/migrations/0001_init.sql` on your computer, select everything and copy it.
3. Paste it into the SQL Editor and click **Run**. You should see "Success".
4. Run it only once. If you see an error, copy the message and ask the developer. Nothing is half-saved, because the file runs as one step.
5. Do the same with `supabase/migrations/0002_approval_and_block.sql`, also only once. It adds committee approval and blocking.

**B. Allow test sign-in**
1. Go to **Authentication → Sign In / Providers → Email**.
2. Keep Email on and turn **Confirm email** off. Click **Save**.

This lets you act as chairman, secretary and member with made-up emails such as `chairman@test.com`. An account on its own opens nothing: every person still needs a personal code.

**C. Open the app on your phone**
1. Install **Expo Go** from the Play Store. Keep the phone and computer on the same Wi-Fi.
2. In the project folder, run:

```powershell
npx expo start
```

3. Scan the QR code with Expo Go, pick a language, and use **Test sign-in** at the bottom.

**D. Things to try first**
1. As chairman, tap **Make a new society**, then **Add members**.
2. Add a second committee member. Nobody can confirm their own home's payment, so the chairman's payment needs another person.
3. Send yourself a code, sign out, and use the code with a different made-up email. Then sign in as chairman and approve it in **Manage → Join requests**.
4. In **Manage → Add other income**, enter **Money we already had** once, so the balance is right from the start.
5. Create an event, leave one home out, and check the total.

Add all homes before you create an event or maintenance. A home added later is included only in new ones.

## Part 2: Google sign-in

Google sign-in works only in the installed app, not in Expo Go.

**A. Copy the callback address from Supabase**
1. In Supabase, open **Authentication → Sign In / Providers → Google**.
2. Copy the **Callback URL**. It ends in `/auth/v1/callback`. Keep this page open.

**B. Google Cloud**
1. Open [console.cloud.google.com](https://console.cloud.google.com) and create a project named "My Society".
2. Open [Google Auth Platform](https://console.cloud.google.com/auth/overview) and start the setup. Enter the app name and your email, and choose **External**. Do not add a logo yet: a logo needs a review by Google.
3. Open **Clients → Create client** and choose **Web application**, even though this is a phone app.
4. Under **Authorized redirect URIs**, paste the callback address from step A. Leave **Authorized JavaScript origins** empty.
5. Click **Create**. Copy the **Client ID** and **Client secret** now: Google shows the full secret only once.
6. Open **Audience** and click **Publish app**.

The app asks Google only for the person's name and email, so Google does not require its app review. The Google page shows your `supabase.co` address instead of the app name until you complete Google's brand check.

**C. Supabase**
1. Back on the **Google** page, turn it on, paste the Client ID and Client secret, and save. Do not send the secret to anyone or put it in the app.
2. Open **Authentication → URL Configuration → Redirect URLs**, add exactly `societyapp://auth`, and save.

Google says a change can take from 5 minutes to a few hours to start working.

**D. Build the app for your phone**
1. Make a free account at [expo.dev](https://expo.dev/signup).
2. In the project folder, run these one at a time:

```powershell
npx eas-cli@latest login
```

```powershell
npx eas-cli@latest build -p android --profile preview
```

3. If it offers to set up Git, create a project or make a keystore, answer yes. `.env` is not uploaded.
4. When it finishes, open the link on your Android phone and install the app.

Anyone who has the link can install the app, so share it only with testers.

## Part 3: Before real members use it

**A. Turn off test sign-in**

In Supabase, go to **Authentication → Sign In / Providers → Email**, turn it off and save. Only Google remains.

**B. Clear the test data (once, and it cannot be undone)**

This deletes every society, member, money record and account, including your own Google account in this app. Afterwards, sign in with Google again and make your real society. Never do this after real members have joined.

1. Sign out of the app on every phone you tested with.
2. In Supabase, open **Storage → proofs** and delete the folders inside it. Keep the `proofs` bucket itself. Skip this if it is empty.
3. Open **SQL Editor**, paste all of `supabase/cleanup/1_show_everything.sql` and click **Run**. Check that the list holds only test data, and note the number in the **ACCOUNTS** row.
4. Paste all of `supabase/cleanup/2_clear_everything.sql` into a new query. Change `-1` to that number and click **Run**. Supabase may warn that the query is destructive; that is expected.
5. The result should show `accounts_left` 0, `societies_left` 0 and `photos_left` 0. If you see "Nothing was deleted", run step 3 again and use the new number.

**C. The rest**
1. Set a new database password (**Database → Settings**). The app does not need it, so do not keep it in `.env`.
2. Move Supabase to the Pro plan before any society keeps real accounts in the app. The free plan has no backups and pauses after a quiet week.
3. Ask a local lawyer about event collections and showing names of unpaid homes.
4. Ask a native speaker to read the Hindi and Marathi words.

## For developers

| Command | What it does |
|---|---|
| `npm run test:db` | Tests the security rules and money totals in a temporary database |
| `npm run test:app` | Tests translations, money and date formats |
| `npm run typecheck` | Finds code mistakes |
| `npm run server:local`, then `npm run web:local` | Runs the whole app in a browser with a temporary database. Nothing touches Supabase |
