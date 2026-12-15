# Teacher Tracker deployment

## Database

Apply `supabase/migrations/202612110001_teacher_learner_tracker.sql`, `supabase/migrations/202612130002_teacher_subscription_plans.sql`, and `supabase/migrations/202612150001_teacher_subscription_activation_security.sql` before deploying the frontend or Netlify Function. The migrations create the classroom, invitation, assignment, evidence, and integrity-review tables and add subscription fields. They enable RLS, grant authenticated users read access only through ownership/membership policies, and leave mutations to trusted server code using the service-role key.

The migrations expect the existing `profiles` table. Teacher entitlements use `subscription_plan`, `subscription_status`, `subscription_expires_at`, and `is_active`; supported plan values are `teacher_30_learners` and `teacher_50_learners`. The activation function is restricted to `service_role`; the trusted billing service must call it with the customer ID, verified plan, and verified expiry only after confirming payment, and revoke or downgrade the entitlement when the subscription expires or is cancelled. A browser redirect from checkout is not proof of payment.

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

The external Render/Yoco billing service must be updated to call the service-role-only activation function and revoke or downgrade plans after verified subscription events. The frontend checkout return alone cannot activate a plan.
