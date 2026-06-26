# Enabling cross-device sync (Supabase)

The app works fully offline with no account. Sync is optional — turn it on by
connecting a free Supabase project. Each person who signs in gets their own
private data (isolated by Row-Level Security); nothing is shared.

## 1. Create a Supabase project
1. Go to https://supabase.com → create a free project.
2. Wait for it to finish provisioning.

## 2. Create the database schema
1. In the project, open **SQL Editor → New query**.
2. Paste the contents of [`supabase/schema.sql`](supabase/schema.sql) and **Run**.
   This creates the tables, per-user Row-Level Security, and the last-write-wins
   triggers.

## 3. Get your API keys
- Open **Project Settings → API**.
- Copy the **Project URL** and the **anon/public** key.
  (The anon key is safe to ship in a client app — RLS is what protects data.)

## 4. Add them to the app
1. Copy `.env.example` to `.env`.
2. Fill in:
   ```
   EXPO_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=YOUR-ANON-KEY
   ```
3. Restart the dev server (`npm run start`) so the env vars are picked up.

## 5. Use it
- Open **Settings → Sign in to sync**, create an account (email + password), and
  you're synced. Sign in with the same account on another device to mirror your
  data.

### Notes
- **Email confirmation:** by default Supabase emails a confirmation link on
  sign-up. For just you + a few friends you can turn this off under
  **Authentication → Providers → Email → "Confirm email" = off** for the
  smoothest experience.
- **One user per device:** signing in replaces the device's local data with that
  account's data (first-ever sign-in instead uploads what's already on the
  device). Don't sign a second person into your phone unless you mean to.
- Without `.env`, none of this runs — the app stays local-only.
