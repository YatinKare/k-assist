# K-Assist

Practical, language-matched local assistance for life in South Korea.

K-Assist connects newcomers and international residents in South Korea with verified multilingual local assistants for everyday errands and appointments—including banking, phone setup, housing, healthcare accompaniment, immigration forms, airport arrival, university administration, education, and family support.

## Architecture

- **Mobile & Web App (`apps/mobile`)**: Expo / React Native (iOS, Android, and Web) with guest browsing, email OTP authentication, real-time messaging, operating-area maps, 30-minute availability scheduling, booking lifecycle management, and a multi-step Assistant onboarding & dashboard experience.
- **Marketing & Legal Site (`apps/marketing`)**: Static SvelteKit site built with Manrope typography and custom vector branding (`assets/brand/`).
- **Operations Console (`apps/admin`)**: Authenticated Cloudflare Worker providing application review, change-request moderation, private avatar preview proxying, assistant & service management, and payment/payout verification.
- **Backend & Data (`supabase/`, `services/api`)**: Supabase PostgreSQL with Row-Level Security, private/public Storage separation, Edge Functions, Resend SMTP OTP delivery, and a Go API service.

## Development

```sh
pnpm install
pnpm check
```

- Build marketing site: `pnpm build:marketing`
- Build Go API: `pnpm build:api`
- Run Go API: `pnpm dev:api`

## Contributing

See [AGENTS.md](AGENTS.md) for contributor guidelines.
