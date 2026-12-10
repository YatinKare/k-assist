# K-Assist Marketplace UX Spec (Issue #24)

This spec adapts proven Facebook Marketplace buyer and seller UX patterns to K-Assist (`apps/mobile`), a Busan local-helper booking app built with React Native (Expo) and Supabase.

> **Copy & claims note:** Avoid unvalidated product claims, fee splits, or illustrative prices in customer-facing copy. Display live offering prices from Supabase (`formatKrw` / `formatApproxHomeCurrency`) and keep pre-auth previews clearly labeled.

---

## 1. Facebook Marketplace UX Patterns Analyzed

### Buyer Side (Seeker)
- **Pinned listing context card:** Keeps the listing photo, title, price, and neighborhood visible at the top of the inquiry/checkout surface so the buyer never loses context while messaging or proposing a meetup.
- **One-tap quick inquiry chips:** Pre-written starter prompts (e.g., *"Is this available?"*, short context cues) eliminate blank-box friction and speed up mobile typing.
- **Inline meetup proposal:** Combines date/time selection with suggested public meeting spots (transit hubs, cafes) and a **live message preview** before sending, making the request feel conversational rather than bureaucratic.
- **Low-friction confirmation:** Immediately confirms the request with a clear status badge and concrete next steps (payment instructions, reference code, and where to track the reservation).

### Seller Side (Helper)
- **Dedicated role switcher:** Clean separation between browsing/buying and managing incoming business so seller tools never clutter the buyer feed.
- **Seller Dashboard overview:** Single-glance summary of incoming requests, active service listings, and current availability/response status.
- **Lightweight request triage:** Actionable request cards with fast, unambiguous controls (`Accept`, `Propose another time`, `Message`) instead of deep nested menus.
- **Quick listing availability management:** Fast toggles to pause/resume offerings or update open time slots without leaving the dashboard.

---

## 2. Current K-Assist Gaps

Grounded in `apps/mobile/src/BookingFlow.tsx`, `apps/mobile/App.tsx`, and `apps/mobile/src/MyBookingsScreen.tsx`:

- **Rigid 2-step form feel (`BookingFlow.tsx`):**
  - Step 1 (`slot`) and Step 2 (`confirm`) behave like a traditional checkout form.
  - On `confirm`, `in_person` bookings require manually typing `meetingLocation` into an empty `TextInput` (`booking-meeting-spot-input`), and `seekerNotes` (`booking-note-input`) is a blank multiline box with no conversational prompts.
  - There is no preview of what the helper will actually receive when the seeker taps **Confirm & reserve**.
- **No Seeker vs. Helper mode (`App.tsx` & `MyBookingsScreen.tsx`):**
  - `Shell` in `App.tsx` only exposes a 2-tab buyer navigation (`Services` and `My bookings`) with no role switcher.
  - Helpers have no dedicated workspace to preview incoming requests, manage active offerings, or view availability.

---

## 3. Redesigned K-Assist Flows

### Phase 1 — Pre-Auth Polish (Immediate Implementation)

#### A. Conversational Booking Proposal (`apps/mobile/src/BookingFlow.tsx`)
Upgrade Step 2 (`confirm`) from a static form into a Marketplace-style proposal composer while preserving the existing `createBooking` API contract and `confirmed` receipt screen:

1. **Pinned Marketplace-style listing summary card:**
   - Compact top card displaying helper avatar (`helper.image`), name, Busan neighborhood (`helper.area`), service title (`offering.serviceName`), duration (`offering.durationMinutes`), selected KST date/time, meeting mode, and quoted price in KRW + approximate home currency (`formatKrw` + `formatApproxHomeCurrency`).
2. **Quick-tap suggested meeting spot chips (when `meetingMode === 'in_person'`):**
   - Horizontal wrap of tappable chips above `booking-meeting-spot-input` (e.g., `Seomyeon Station`, `Haeundae Station`, `Cafe near ${helper.area}`, `Gwangan Station`).
   - Tapping a chip populates `meetingLocation`, clears `meetingLocationError`, triggers `Haptics.selectionAsync()`, and lets the seeker edit the text freely.
3. **Quick-tap starter message chips:**
   - Short, practical prompts above `booking-note-input` (e.g., *"First time in Busan — appreciate local tips"*, *"I'll have documents ready"*, *"Happy to meet 5 min early"*, *"Need help translating at the counter"*).
   - Tapping a chip populates or appends to `seekerNotes` (avoiding duplicate appends) so seekers can compose a friendly note in one tap.
4. **Live conversational proposal preview bubble:**
   - A chat-bubble card rendered below the inputs showing the exact message summary that accompanies the request:
     - *"Hi [Helper First Name] — I'd like to book [Service] on [Date] at [Time] ([Meeting Mode / Spot]). [Optional note]"*
   - Updates live as the seeker taps chips or types, reinforcing that they are messaging a real local helper.
5. **Compact bank transfer section:**
   - Keep `BANK_TRANSFER_DETAILS` (bank, account, holder) and the `KA-XXXXXX` memo notice compact and scannable above the sticky bottom bar (`Confirm & reserve`), preserving the existing `confirmed` screen and `MyBookingsScreen` expandable transfer details.

#### B. Seeker vs. Helper Role Mode (`apps/mobile/App.tsx` + `apps/mobile/src/HelperModeScreen.tsx`)
Introduce a clean role boundary without disrupting the existing buyer experience:

1. **Compact segmented mode switch (`Seeker` | `Helper`) in `Shell` (`App.tsx`):**
   - Placed cleanly in the shell header/sub-header alongside existing Busan/language/currency controls.
   - Defaults to `Seeker` mode, keeping the existing `Services` and `My bookings` bottom tabs intact.
2. **Helper Mode Dashboard (`HelperModeScreen.tsx`):**
   - When `Helper` is selected, renders a Marketplace-style Seller Dashboard preview:
     - **Pre-auth preview banner:** Clear, honest notice that live helper actions (accepting requests, editing listings, payouts) unlock once helper sign-in ships.
     - **Summary metrics row:** Incoming requests count, active service listings count, and availability status (derived from loaded catalog/bookings data where available).
     - **Incoming requests section:** Marketplace-style triage cards showing seeker request summary, date/time, meeting spot, and disabled/preview action pills (`Accept`, `Propose time`, `Message`).
     - **Active service listings & availability:** Compact list of offerings with duration, meeting modes, and status pill (`Active` / `Paused` preview).

---

### Phase 2 — Post-Auth Roadmap

Once Supabase Auth and verified helper accounts ship, Phase 1 surfaces connect directly to live backend capabilities:

- **Authenticated role persistence:** Tie `Seeker` / `Helper` mode to user roles in Supabase (`profiles` / `helpers`) with Row-Level Security.
- **Live request triage:** Wire `Accept`, `Decline`, and `Propose another time` buttons in `HelperModeScreen` to booking status mutations and push notifications.
- **In-app messaging thread:** Convert the Step 2 proposal preview into the first message of a real-time seeker–helper chat thread (using Supabase Realtime).
- **Helper listing & slot management:** Allow helpers to toggle offering availability, edit meeting modes/areas, and manage `availability_slots` directly from `HelperModeScreen`.
- **Payment & payout lifecycle:** Layer in Toss Payments (once live payment eligibility is validated) alongside bank-transfer confirmation and helper payout tracking.
