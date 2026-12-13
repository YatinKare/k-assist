# Supabase Auth Email Delivery

## Production findings

The hosted Supabase Auth configuration review found these causes of failed or confusing account email flows:

1. Custom SMTP was not configured: `smtp_host`, `smtp_port`, `smtp_user`, `smtp_pass`, and `smtp_admin_email` were all `null`. Supabase's built-in mailer therefore remained active. It only sends to project organization members and is currently limited to 2 messages per hour on every plan.
2. Hosted confirmation and recovery templates were Supabase's link templates, containing `{{ .ConfirmationURL }}` with a `http://localhost:3000` destination and no `{{ .Token }}`. The mobile app verifies email codes in-app with `verifyOtp`. Hosted `mailer_otp_length` was 8 while the app and local configuration expect 6.
3. Production Auth logs showed repeated signup attempts (`user_repeated_signup`) for already-confirmed email addresses. The response obfuscated the existing user (`identities: []`, `session: null`), leaving users on the OTP screen; `/resend` could return `200 OK` without delivering email. Password recovery was also not implemented in the mobile app at the time of this review.
4. The `send-booking-confirmation` Edge Function and its `RESEND_API_KEY` secret are managed separately from Supabase Auth SMTP. Both delivery paths should use the same Resend account and verified sending domain.

The repeat-signup behavior is a separate mobile flow issue from SMTP delivery. A successful resend HTTP status alone is not proof that a message was sent.

## Provider choice

Keep Supabase Auth and configure Resend Custom SMTP at `smtp.resend.com`. This retains existing `auth.users`, `auth.uid()` row-level security policies, and booking schema without introducing another identity provider or migration of existing accounts. Local Supabase continues to use its local email capture service because the SMTP example in `supabase/config.toml` remains commented.

## Limits and cost

Current published Resend Free limits are 3,000 emails per month, 100 per day, 2 requests per second, and up to 3 domains. The Free plan is $0/month. Resend Pro is currently $20/month and raises the monthly allowance to 50,000 with no daily limit. See [Resend pricing](https://resend.com/pricing); check current terms before changing plans.

Supabase lists custom SMTP as included on the Free plan. Its built-in email service is currently limited to 2 messages per hour and project organization members; with custom SMTP, the configured project limit is explicitly raised to `rate_limit_email_sent = 30` per hour. This project also sets `smtp_max_frequency = 60` seconds per recipient to constrain repeat sends. See [Supabase Auth SMTP](https://supabase.com/docs/guides/auth/auth-smtp) and [Auth rate limits](https://supabase.com/docs/guides/auth/rate-limits).

Expected additional recurring cost at current usage: **$0/month**. Review delivery volume before exceeding either 100 emails/day or 3,000/month. Those are upgrade triggers for this setup; moving to Resend Pro at the currently listed $20/month requires explicit approval before upgrading.

## Resend domain and sender setup

Add the DNS records Resend provides for the chosen sending domain:

- **SPF** authorizes Resend's sending infrastructure (publish the exact TXT record shown in the Resend domain setup; avoid creating conflicting SPF records).
- **DKIM** publishes Resend's domain signing keys (usually the TXT/CNAME records shown by Resend).
- **DMARC** publishes a `_dmarc` TXT policy and reporting address. Begin with a policy appropriate to the domain owner, then strengthen it after reviewing legitimate mail sources.

Wait for Resend to verify the domain. Set `AUTH_SMTP_ADMIN_EMAIL` to a sender address on that domain and `AUTH_SMTP_VERIFIED_DOMAIN` to the verified domain (no `@`). The script checks that the sender address matches this domain. `onboarding@resend.dev` is a sandbox sender and cannot deliver to external users; the script rejects it unless `--allow-sandbox` is explicitly supplied for testing. Store `RESEND_API_KEY` only in ignored `.env` or private host configuration.

## Repeatable setup

With `SUPABASE_ACCESS_TOKEN` and `SUPABASE_PROJECT_REF` in the environment or `~/.config/k-assist/supabase.json`, inspect current settings without exposing the SMTP password or access token:

```sh
node scripts/configure-supabase-auth-email.mjs --check
```

Apply SMTP and the checked-in OTP templates together (required on Supabase Free tier because Supabase rejects custom email template modifications with `400 entitlement_required` until custom SMTP is configured):

```sh
node scripts/configure-supabase-auth-email.mjs --apply-all --dry-run
node scripts/configure-supabase-auth-email.mjs --apply-all
```

Or apply them in two steps once `RESEND_API_KEY`, `AUTH_SMTP_ADMIN_EMAIL`, and `AUTH_SMTP_VERIFIED_DOMAIN` are set in the ignored `.env` (SMTP first, then templates):

```sh
node scripts/configure-supabase-auth-email.mjs --apply-smtp --dry-run
node scripts/configure-supabase-auth-email.mjs --apply-smtp
node scripts/configure-supabase-auth-email.mjs --apply-templates --dry-run
node scripts/configure-supabase-auth-email.mjs --apply-templates
```

The script patches hosted Supabase only when an apply flag is given without `--dry-run`. It never prints the SMTP password or Management API token. Configure the separate booking-email function secret and deploy that function independently:

```sh
pnpm supabase secrets set --env-file .env
pnpm supabase functions deploy send-booking-confirmation
```

Use the same Resend account and verified domain for the function's `BOOKING_EMAIL_FROM`. Supabase Auth SMTP settings do not configure Edge Function secrets, and Edge Function secrets do not configure Auth SMTP.
