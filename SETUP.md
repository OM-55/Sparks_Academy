# SETUP.md — Sparks Academy Admin Panel

Follow every step in order. It takes about 10 minutes.

---

## 1. Create a Supabase Project

1. Go to <https://supabase.com> → **Start your project** → sign in or create account.
2. Click **New project**.
3. Choose your organisation, pick a **Project name** (e.g. `sparks-academy`), set a strong **Database Password**, select a region closest to India (e.g. `ap-south-1` Mumbai), click **Create new project**.
4. Wait for provisioning (~1 min).

---

## 2. Run the SQL Schema

1. In your project dashboard go to **SQL Editor** → **New query**.
2. Open the file `supabase/schema.sql` from this repo, copy the entire contents, paste into the SQL Editor.
3. Click **Run**. You should see `Success. No rows returned` for most statements.

> The schema creates three tables (`site_content`, `students`, `gallery`), enables RLS on all of them, seeds default contact numbers and copy, and creates the `sparks-media` storage bucket with public-read / authenticated-write policies.

---

## 3. Get Your API Keys

1. In the Supabase dashboard go to **Project Settings** → **API**.
2. Copy the **Project URL** — it looks like `https://xyzxyz.supabase.co`.
3. Copy the **anon / public** key under "Project API keys". **Do not copy the service_role key.**

---

## 4. Paste the Keys Into the Repo

Open `js/config.js` and replace the two placeholder strings:

```js
const SUPABASE_URL  = 'https://xyzxyz.supabase.co';   // ← your URL
const SUPABASE_ANON = 'eyJhbGci...';                   // ← your anon key
```

Save the file and commit/push.

---

## 5. Create Your Admin User

Supabase Auth is used for the single admin account.

1. In the Supabase dashboard go to **Authentication** → **Users** → **Add user** → **Create new user**.
2. Enter the email and a strong password you will use to log in to `admin.html`.
3. Click **Create user**.

---

## 6. Disable Public Sign-Ups

You only want one admin, so block new registrations:

1. Go to **Authentication** → **Providers** → **Email**.
2. Toggle **Enable email provider** stays ON.
3. Set **Confirm email** to ON (so random registrations via the API are unusable).
4. Go to **Authentication** → **Settings** → under **Auth providers** find **"Disable email signups"** and turn it **ON** — this prevents the `/auth/v1/signup` endpoint from accepting new users.

> Alternatively, use Supabase's built-in "Disable sign-ups" toggle in **Authentication → Settings → User signups**.

---

## 7. (Optional) Move Student Photos

If you have photos in `new-photos/`:

1. Place the images in `images/students/`.
2. Delete the `new-photos/` folder.
3. Log in to `admin.html` and upload each photo to the Students or Gallery section — they will be stored in Supabase Storage and served via CDN.

---

## 8. Deploy

Push the branch to GitHub. Vercel will auto-deploy on push. Both `index.html` and `admin.html` are static files served at the same root — access admin at `https://your-site.vercel.app/admin.html`.

---

## 9. First-Time Login to Admin

1. Open `https://your-site.vercel.app/admin.html`.
2. Enter the email and password you created in Step 5.
3. The session is persisted in `localStorage` — you stay logged in across refreshes until you click "Sign Out".

---

## Troubleshooting

| Symptom | Fix |
|---|---|
| Login says "Email not confirmed" | Go to Auth → Users → click your user → **Send confirmation email**, confirm it, or toggle "Confirm email" OFF temporarily. |
| "Invalid API key" error | Double-check you pasted the **anon** key, not the service_role key. |
| Images don't appear on public site | Ensure the `sparks-media` bucket is set to **public** in Storage → Buckets. |
| Site shows hardcoded content, not Supabase data | Check `js/config.js` has been updated with real values and the file is deployed. |
