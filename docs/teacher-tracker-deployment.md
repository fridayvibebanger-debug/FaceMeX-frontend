# Teacher Tracker deployment

## Database

Apply `supabase/migrations/202612110001_teacher_learner_tracker.sql` before deploying the frontend or Netlify Function. The migration creates the classroom, invitation, assignment, evidence, and integrity-review tables. It enables RLS, grants authenticated users read access only through ownership/membership policies, and leaves mutations to the server function using the service-role key.

The migration expects the existing `profiles(id, tier, display_name, avatar_url)` table. Teacher entitlements are read from `profiles.tier`; supported values are `teacher`, `teacher_15_learners`, and `teacher_20_30_learners`. The billing system must set one of these values only after a Teachers Plan payment is verified, and must revoke or downgrade it when the subscription expires or is cancelled.

## Netlify environment

Configure these server-side variables for the `teacher-tracker` function:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` — server only; never expose as a `VITE_` variable
- `RESEND_API_KEY`
- `TEACHER_TRACKER_INVITE_FROM` — a verified sender address
- `TEACHER_TRACKER_APP_URL` — the deployed FaceMeX origin

The invite link returns through `/login?returnTo=...`; allow the deployed login URL in Supabase Auth redirect settings. The learner must sign in with the invited, verified email address before accepting.

For local Vite previews that use a real authenticated Teachers Plan account, Vite proxies `/api/teacher-tracker` to `https://www.facemexsocial.com`. Therefore, local sending requires the deployed Netlify function and server environment variables to be configured; the frontend preview URL alone cannot send email. Pure `?preview=1` pages remain send-disabled and load no classroom data.

## Billing integration required

This checkout does not include the external Render/Yoco billing service. That service must provision and revoke the supported `profiles.tier` values after verified subscription events. The active repository has no Teachers Plan SKU, price, or checkout configuration, so purchase and cancellation flows must be added to that billing service before the plan can be sold and entitlement expiry can be verified end to end.
