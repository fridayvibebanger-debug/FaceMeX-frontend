# Teacher Tracker deployment

## Database

Apply `supabase/migrations/202612110001_teacher_learner_tracker.sql` and `supabase/migrations/202612130001_teacher_subscription_plans.sql` before deploying the frontend or Netlify Function. The migrations create the classroom, invitation, assignment, evidence, and integrity-review tables and add subscription fields. They enable RLS, grant authenticated users read access only through ownership/membership policies, and leave mutations to trusted server code using the service-role key.

The migrations expect the existing `profiles(id, tier, display_name, avatar_url)` table. Teacher entitlements are checked against `profiles.subscription_plan`, `subscription_status`, `subscription_expires_at`, and `is_active`; supported plan values are `teacher`, `teacher_30_learners`, and `teacher_50_learners`. The trusted billing service may activate a plan through `facemex_activate_teacher_subscription` only after verifying payment, and must revoke or downgrade it when the subscription expires or is cancelled.

## Netlify environment

Configure these server-side variables for the `teacher-tracker` function:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` — server only; never expose as a `VITE_` variable
- `RESEND_API_KEY`
- `TEACHER_TRACKER_INVITE_FROM` — a verified sender address
- `TEACHER_TRACKER_APP_URL` — the deployed FaceMeX origin

The invite link returns through `/login?returnTo=...`; allow the deployed login URL in Supabase Auth redirect settings. The learner must sign in with the invited, verified email address before accepting.

## Billing integration required

This checkout does not include the external Render/Yoco billing service. That service must provision and revoke the supported `profiles.tier` values after verified subscription events. The active repository has no Teachers Plan SKU, price, or checkout configuration, so purchase and cancellation flows must be added to that billing service before the plan can be sold and entitlement expiry can be verified end to end.
