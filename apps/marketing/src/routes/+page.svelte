<script>
  import "@fontsource-variable/manrope/wght.css";
  import { asset } from "$app/paths";
  import Landmark from "@lucide/svelte/icons/landmark";
  import Smartphone from "@lucide/svelte/icons/smartphone";
  import FileText from "@lucide/svelte/icons/file-text";
  import House from "@lucide/svelte/icons/house";
  import GraduationCap from "@lucide/svelte/icons/graduation-cap";
  import Luggage from "@lucide/svelte/icons/luggage";
  import Compass from "@lucide/svelte/icons/compass";
  import Download from "@lucide/svelte/icons/download";
  import ExternalLink from "@lucide/svelte/icons/external-link";
  import ShieldCheck from "@lucide/svelte/icons/shield-check";
  import X from "@lucide/svelte/icons/x";
  import GlassDock from "../lib/GlassDock.svelte";
  import BookingJourney from "../lib/BookingJourney.svelte";
  import BrandMark from "../lib/BrandMark.svelte";

  const WEB_APP_URL = "https://kassist.yatinkare.com";
  const ANDROID_APK_URL =
    "https://github.com/YatinKare/k-assist/releases/download/v0.1.0-demo-dec14/k-assist-v0.1.0-demo-dec14.apk";
  const RELEASE_PAGE_URL =
    "https://github.com/YatinKare/k-assist/releases/tag/v0.1.0-demo-dec14";
  const TESTFLIGHT_APP_URL = "https://apps.apple.com/app/testflight/id899247664";

  let downloadDialog;
  let activeService = $state(0);
  let serviceButtons = [];
  import { services } from "../lib/servicesCatalog.js";

  function openDownloadModal() {
    downloadDialog?.showModal();
  }

  function navigateServices(event, index) {
    let next;
    if (event.key === "ArrowDown" || event.key === "ArrowRight")
      next = (index + 1) % services.length;
    if (event.key === "ArrowUp" || event.key === "ArrowLeft")
      next = (index - 1 + services.length) % services.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = services.length - 1;
    if (next !== undefined) {
      event.preventDefault();
      activeService = next;
      serviceButtons[next]?.focus();
    }
  }
</script>

<svelte:head>
  <title>K-Assist — Someone from your country. By your side.</title>
  <meta
    name="description"
    content="Find practical help in Korea from someone from your own country who already lives here and knows the ropes. Starting in Busan."
  />
</svelte:head>

<div class="site" id="top">
  <header class="wrap">
    <a class="brand" href="#top" aria-label="K-Assist home">
      <BrandMark size={38} variant="on-white" class="brand-mark-svg" />K-Assist.
    </a>
    <nav class="main-nav" aria-label="Main navigation">
      <a href="#help">The help</a><a href="#how">The process</a><a
        href="#assistants"
      >
        For assistants
      </a>
    </nav>
  </header>
  <main>
    <section class="hero" aria-labelledby="hero-title">
      <img
        class="sky-image"
        src={asset("/sky-handshake.webp")}
        alt="Two illustrated hands meeting in front of a globe among white clouds in a cobalt-blue sky"
        fetchpriority="high"
        width="1536"
        height="1024"
      />
      <div class="sky-shade" aria-hidden="true"></div>
      <div class="grain" aria-hidden="true"></div>
      <div class="hero-inner wrap">
        <div class="hero-copy">
          <h1 id="hero-title">Someone from<br /><em>your country.</em></h1>
          <p>
            Find someone from your country who already lives in Korea and knows
            the ropes. Practical help, online or by your side.
          </p>
          <div class="hero-actions" role="group" aria-label="Try K-Assist">
            <a class="hero-cta-primary" href={WEB_APP_URL}>
              <Compass size={18} stroke-width={2} aria-hidden="true" />
              Start your experience
            </a>
            <button class="hero-cta-secondary" type="button" onclick={openDownloadModal}>
              <Download size={18} stroke-width={2} aria-hidden="true" />
              Download the app
            </button>
          </div>
          <p class="hero-action-note">
            Browse helpers immediately in your browser — no sign-up required to explore.
          </p>
        </div>
      </div>
    </section>

    <section id="help" class="services wrap" aria-labelledby="services-title">
      <h2 id="services-title">
        For the things a translation<br class="desktop" /> app can’t do with you.
      </h2>
      <div class="service-layout">
        <div
          class="service-list"
          role="tablist"
          aria-label="Types of assistance"
          aria-orientation="vertical"
        >
          {#each services as service, i}
            <button
              class="service-tab"
              class:active={activeService === i}
              role="tab"
              id={`service-tab-${i}`}
              aria-controls="service-preview"
              aria-selected={activeService === i}
              tabindex={activeService === i ? 0 : -1}
              bind:this={serviceButtons[i]}
              onmouseenter={() => (activeService = i)}
              onfocus={() => (activeService = i)}
              onclick={() => (activeService = i)}
              onkeydown={(event) => navigateServices(event, i)}
            >
              <service.icon size={24} stroke-width={1.7} aria-hidden="true" />
              <span class="service-name">{service.title}</span><span
                class="selection-dot"
                aria-hidden="true"
              ></span>
            </button>
          {/each}
        </div>
        <div class="service-preview-col">
          <div
            id="service-preview"
            class="service-preview"
            role="tabpanel"
            aria-labelledby={`service-tab-${activeService}`}
            tabindex="0"
          >
            {#key activeService}<div
                class="service-scene"
                style:background-image={`url('${asset("/service-worlds.webp")}')`}
                style:background-position={services[activeService].position}
                role="img"
                aria-label={services[activeService].alt}
              ></div>{/key}
            <div class="grain" aria-hidden="true"></div>
          </div>
          <p class="service-caption" aria-live="polite">
            <strong>{services[activeService].title}:</strong> {services[activeService].detail}
          </p>
        </div>
      </div>
    </section>

    <BookingJourney />

    <section
      id="assistants"
      class="assistant-section wrap"
      aria-labelledby="assistant-title"
    >
      <div class="assistant-visual">
        <img
          src={asset("/cloud-path.webp")}
          alt="Two welcoming doorways on cloud islands connected by a path, with a globe floating between them"
          loading="lazy"
          width="1024"
          height="1024"
        />
        <div class="grain" aria-hidden="true"></div>
      </div>
      <div class="assistant-copy">
        <h2 id="assistant-title">
          Help someone<br />from home<br /><span class="animated-phrase">
            feel at home here.
          </span>
        </h2>
        <p>
          Already living in Korea and know the ropes? Help someone from your
          country navigate the everyday, from their first appointment to getting
          settled.
        </p>
      </div>
    </section>
  </main>

  <footer>
    <div class="footer-main wrap">
      <div class="footer-brand">
        <a class="brand" href="#top">
          <BrandMark size={38} variant="badge" class="brand-mark-svg" />K-Assist.
        </a>
        <p>Your life in Korea, made easier.<br />Practical help from someone from your country.</p>
      </div>
      <nav class="footer-nav" aria-label="Footer navigation">
        <h3>Explore</h3>
        <a href="#help">What we help with</a><a href="#how">How it works</a><a
          href="#assistants"
        >
          For assistants
        </a>
      </nav>
      <div class="footer-status">
        <h3>Starting in Busan</h3>
        <p>
          Try the live mobile web experience now at <a href={WEB_APP_URL} style="text-decoration:underline;color:#fff;">kassist.yatinkare.com</a> — browse as a guest or sign in to book and apply as an Assistant.
        </p>
        <details>
          <summary>App builds &amp; platform availability</summary>
          <p>Web experience works on iOS Safari and Android/desktop Chrome. Android APK (v0.1.0) is available for direct install; iOS TestFlight 0.1.0 (10) is internal-only for invited authorized team members.</p>
        </details>
      </div>
    </div>
    <div class="footer-bottom wrap">
      <span>© {new Date().getFullYear()} K-Assist</span><a href="#top">
        Back to top
      </a><span class="legal-links"><a href="/privacy">Privacy Policy</a><a href="/terms">Terms of Service</a><a href="mailto:yatin.kare@gmail.com">Contact</a></span>
    </div>
  </footer>
  <GlassDock
    appUrl={WEB_APP_URL}
    onDownload={openDownloadModal}
  />
</div>

<dialog
  bind:this={downloadDialog}
  aria-labelledby="download-dialog-title"
  onclick={(event) => {
    if (event.target === downloadDialog) downloadDialog.close();
  }}
  onkeydown={(event) => {
    if (event.key === "Escape") downloadDialog.close();
  }}
>
  <button
    class="dialog-close"
    type="button"
    aria-label="Close download options"
    onclick={() => downloadDialog.close()}
  >
    <X size={22} />
  </button>
  <h2 id="download-dialog-title">Download K-Assist</h2>
  <p>
    Choose how you’d like to use K-Assist on your phone. Want instant access with no installation?
    <a class="inline-link" href={WEB_APP_URL}>Start your experience in your browser</a>.
  </p>

  <div class="download-cards">
    <div class="download-card">
      <div class="download-card-head">
        <h3>Android APK</h3>
        <span class="download-badge badge-live">v0.1.0 Preview</span>
      </div>
      <p>
        Direct-install Android package (<code>arm64-v8a</code>, release <code>v0.1.0-demo-dec14</code>).
        Allow installs from your browser when prompted.
      </p>
      <div class="download-card-actions">
        <a class="form-button" href={ANDROID_APK_URL} download>
          <Download size={16} stroke-width={2} aria-hidden="true" />
          Download Android APK
        </a>
        <a class="secondary-link" href={RELEASE_PAGE_URL} target="_blank" rel="noopener noreferrer">
          View release notes &amp; SHA-256 <ExternalLink size={13} aria-hidden="true" />
        </a>
      </div>
    </div>

    <div class="download-card">
      <div class="download-card-head">
        <h3>iOS TestFlight</h3>
        <span class="download-badge badge-internal">Internal Team Only</span>
      </div>
      <p>
        iOS build <code>0.1.0 (10)</code> is currently internal-only for invited authorized team members
        via Apple TestFlight — not open for public App Store or external beta sign-up today.
      </p>
      <div class="download-card-actions">
        <a class="secondary-button" href={TESTFLIGHT_APP_URL} target="_blank" rel="noopener noreferrer">
          <ShieldCheck size={16} stroke-width={2} aria-hidden="true" />
          Open Apple TestFlight (invited team)
        </a>
        <a class="secondary-link" href={WEB_APP_URL}>
          On iPhone without an invite? Use K-Assist in Safari →
        </a>
      </div>
    </div>
  </div>
</dialog>

<style>
  :global(*) {
    box-sizing: border-box;
  }
  :global(html) {
    scroll-behavior: smooth;
    scroll-padding-top: 32px;
    scroll-padding-bottom: 120px;
  }
  :global(body) {
    margin: 0;
    background: #f8f9fc;
    color: #18315b;
    font-family: "Manrope Variable", Manrope, Arial, sans-serif;
    font-weight: 500;
    -webkit-font-smoothing: antialiased;
  }
  :global(button),
  :global(input) {
    font: inherit;
  }
  :global(button),
  :global(a) {
    -webkit-tap-highlight-color: transparent;
  }
  :global(button) {
    cursor: pointer;
  }
  :global(a) {
    color: inherit;
    text-decoration: none;
  }
  :global(button:focus-visible),
  :global(a:focus-visible),
  :global(input:focus-visible),
  :global([tabindex]:focus-visible),
  :global(summary:focus-visible) {
    outline: 3px solid #4678da;
    outline-offset: 5px;
    scroll-margin-bottom: 130px;
  }
  :global(section) {
    scroll-margin-top: 35px;
  }
  .wrap {
    max-width: 1328px;
    margin: 0 auto;
    padding-left: 48px;
    padding-right: 48px;
  }
  .brand {
    display: inline-flex;
    align-items: center;
    gap: 11px;
    font-size: 25px;
    letter-spacing: -1px;
    font-weight: 800;
    white-space: nowrap;
  }
  :global(.brand-mark-svg) {
    display: block;
    width: 38px;
    height: 38px;
    flex-shrink: 0;
  }
  header {
    position: absolute;
    top: 0;
    left: 50%;
    transform: translateX(-50%);
    width: 100%;
    height: 110px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    color: white;
    z-index: 5;
  }
  .main-nav {
    display: flex;
    gap: 27px;
    padding: 17px 25px;
    border-radius: 30px;
    background: #173b8ddd;
    border: 1px solid #ffffff66;
    backdrop-filter: blur(12px);
    font-size: 13px;
    font-weight: 650;
  }
  .main-nav a:hover {
    color: #d3e4ff;
  }
  .hero {
    height: 100svh;
    min-height: 760px;
    max-height: 1100px;
    position: relative;
    isolation: isolate;
    overflow: hidden;
    background: #2f63e8;
    color: white;
  }
  .sky-image {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: 65% center;
    z-index: -3;
  }
  .sky-shade {
    position: absolute;
    inset: 0;
    z-index: -2;
    background: linear-gradient(
      90deg,
      #103a9e80,
      #1c49b838 39%,
      transparent 65%
    );
  }
  .grain {
    position: absolute;
    inset: 0;
    pointer-events: none;
    background: radial-gradient(#0c2d78 0.6px, transparent 0.9px);
    background-size: 3px 3px;
    opacity: 0.09;
    mix-blend-mode: multiply;
  }
  .hero > .grain {
    z-index: -1;
  }
  .hero-inner {
    height: 100%;
    display: flex;
    align-items: center;
    padding-top: 90px;
    padding-bottom: 130px;
  }
  .hero-copy {
    width: 53%;
    animation: arrive 0.7s ease-out;
  }
  h1 {
    font-size: clamp(54px, 5.7vw, 82px);
    line-height: 1.1;
    letter-spacing: -4.5px;
    font-weight: 650;
    margin: 0 0 32px;
  }
  h1 em {
    font-style: normal;
    font-weight: 650;
    color: #ddecff;
  }
  .hero-copy > p {
    font-size: 18px;
    line-height: 1.8;
    max-width: 405px;
    margin: 0;
    color: white;
    text-wrap: pretty;
  }
  .hero-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    margin-top: 28px;
  }
  .hero-cta-primary,
  .hero-cta-secondary {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 9px;
    padding: 14px 22px;
    border-radius: 999px;
    font-size: 15px;
    font-weight: 700;
    letter-spacing: -0.2px;
    transition: background 0.2s, transform 0.2s;
  }
  .hero-cta-primary {
    background: #ffffff;
    color: #18315b;
    border: 1px solid #ffffff;
    box-shadow: 0 10px 28px #102a6840;
  }
  .hero-cta-primary:hover {
    background: #eaf0ff;
  }
  .hero-cta-secondary {
    background: #173b8dcc;
    color: #ffffff;
    border: 1px solid #ffffff77;
    backdrop-filter: blur(10px);
  }
  .hero-cta-secondary:hover {
    background: #122f73;
  }
  .hero-action-note {
    margin-top: 14px !important;
    font-size: 13px !important;
    line-height: 1.5 !important;
    color: #ddecff !important;
    max-width: 420px;
  }
  h2 {
    text-wrap: balance;
    font-size: clamp(36px, 4vw, 54px);
    letter-spacing: -2.5px;
    line-height: 1.15;
    font-weight: 650;
    margin: 0;
  }
  p {
    text-wrap: pretty;
  }
  .services {
    padding-top: 110px;
    padding-bottom: 110px;
  }
  .services > h2 {
    margin-bottom: 55px;
    max-width: 800px;
  }
  .service-layout {
    display: grid;
    grid-template-columns: 1fr 1.15fr;
    gap: 75px;
    align-items: center;
  }
  .service-list {
    display: flex;
    flex-direction: column;
  }
  .service-tab {
    display: flex;
    align-items: center;
    gap: 22px;
    text-align: left;
    border: 0;
    border-bottom: 1px solid #dce3f0;
    padding: 23px 8px;
    color: #657795;
    background: transparent;
    font-size: 22px;
    font-weight: 600;
    letter-spacing: -0.6px;
    min-height: 80px;
    transition: color 0.2s;
  }
  .service-tab:first-child {
    border-top: 1px solid #dce3f0;
  }
  .service-tab :global(svg) {
    flex-shrink: 0;
  }
  .service-tab.active {
    color: #225bcd;
  }
  .service-tab .selection-dot {
    margin-left: auto;
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: currentColor;
    opacity: 0;
    flex-shrink: 0;
  }
  .service-tab.active .selection-dot {
    opacity: 1;
  }
  .service-preview-col {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .service-preview {
    height: 484px;
    position: relative;
    border-radius: 28px;
    overflow: hidden;
    background: #2f63e8;
    isolation: isolate;
  }
  .service-scene {
    position: absolute;
    inset: 0;
    background-size: 200% 300%;
    background-repeat: no-repeat;
    animation: scene-in 0.35s ease-out;
  }

  .service-caption {
    margin: 0;
    padding: 0 4px;
    color: #536785;
    font-size: 15px;
    line-height: 1.6;
    min-height: 48px;
  }
  .service-caption strong {
    color: #18315b;
    font-weight: 700;
  }
  .legal-links {
    display: inline-flex;
    flex-wrap: wrap;
    gap: 16px;
  }
  .legal-links a {
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .assistant-section {
    display: grid;
    grid-template-columns: 1.05fr 1fr;
    gap: 90px;
    align-items: center;
    padding-top: 120px;
    padding-bottom: 120px;
  }
  .assistant-visual {
    aspect-ratio: 1;
    position: relative;
    overflow: hidden;
    border-radius: 50% 50% 28px 28px;
    background: #2f63e8;
  }
  .assistant-visual img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .assistant-copy h2 {
    text-wrap: balance;
    font-size: clamp(34px, 3.6vw, 48px);
    line-height: 1.22;
  }
  .animated-phrase {
    position: relative;
    display: inline-block;
    color: #3269d4;
    animation: gentle-lift 6s ease-in-out infinite;
  }
  .animated-phrase::after {
    content: "";
    position: absolute;
    bottom: -6px;
    left: 0;
    width: 100%;
    height: 2px;
    transform-origin: left;
    background: linear-gradient(90deg, #3270df, #9fbfff, transparent);
    animation: underline-breathe 6s ease-in-out infinite;
  }
  .assistant-copy > p {
    font-size: 17px;
    line-height: 1.85;
    color: #536785;
    max-width: 440px;
    margin-top: 30px;
    margin-bottom: 0;
  }
  footer {
    background: #12294e;
    color: #e2ebfa;
    padding-top: 70px;
    padding-bottom: calc(145px + env(safe-area-inset-bottom));
    position: relative;
  }
  footer::before {
    content: "";
    position: absolute;
    inset: 0;
    pointer-events: none;
    background: radial-gradient(#ffffff 0.5px, transparent 0.8px);
    background-size: 5px 5px;
    opacity: 0.04;
  }
  .footer-main {
    display: grid;
    grid-template-columns: 1.4fr 1fr 1fr;
    gap: 70px;
    position: relative;
  }
  .footer-brand > p {
    font-size: 15px;
    line-height: 1.8;
    color: #afc0db;
    margin: 23px 0;
  }
  .footer-nav {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 15px;
    font-size: 14px;
  }
  .footer-main h3 {
    font-size: 13px;
    letter-spacing: 0.2px;
    font-weight: 700;
    color: white;
    margin: 7px 0 8px;
  }
  .footer-nav a {
    color: #b8c8e2;
  }
  .footer-nav a:hover,
  .footer-bottom a:hover {
    color: white;
  }
  .footer-status p {
    font-size: 13px;
    line-height: 1.8;
    color: #b8c8e2;
    max-width: 270px;
    margin-top: 14px;
  }
  .footer-status details {
    margin-top: 22px;
    font-size: 12px;
    color: #c0cfe7;
  }
  .footer-status summary {
    cursor: pointer;
    padding: 5px 0;
    list-style: none;
    text-decoration: underline;
    text-underline-offset: 4px;
  }
  .footer-status summary::-webkit-details-marker {
    display: none;
  }
  .footer-status details p {
    font-size: 12px;
  }
  .footer-bottom {
    border-top: 1px solid #42577566;
    display: flex;
    gap: 30px;
    align-items: center;
    font-size: 11px;
    color: #9db1cf;
    margin-top: 48px;
    padding-top: 25px;
    position: relative;
  }
  .footer-bottom > span:last-child {
    margin-left: auto;
  }
  dialog {
    background: #f8faff;
    color: #18315b;
    border: 1px solid #d3dff2;
    border-radius: 24px;
    max-width: 490px;
    width: calc(100% - 32px);
    max-height: calc(100svh - 48px);
    overflow: auto;
    padding: 46px 36px;
    box-shadow: 0 25px 100px #0d28594d;
  }
  dialog:modal {
    overscroll-behavior: contain;
  }
  dialog::backdrop {
    overflow: hidden;
    overscroll-behavior: contain;
    background: #102449a8;
    backdrop-filter: blur(7px);
  }
  dialog h2 {
    text-wrap: balance;
    font-size: 32px;
    letter-spacing: -1.3px;
    line-height: 1.2;
    margin: 10px 0 22px;
  }
  dialog > p {
    font-size: 15px;
    line-height: 1.8;
    color: #566b8b;
  }
  .dialog-close {
    position: absolute;
    right: 15px;
    top: 15px;
    border: 0;
    background: transparent;
    width: 44px;
    height: 44px;
    display: grid;
    place-items: center;
    color: #4d6489;
    border-radius: 50%;
  }
  .dialog-close:hover {
    background: #e7eefb;
  }
  .inline-link {
    color: #265bca;
    font-weight: 700;
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .download-cards {
    display: grid;
    gap: 14px;
    margin-top: 22px;
  }
  .download-card {
    background: #ffffff;
    border: 1px solid #d3dff2;
    border-radius: 16px;
    padding: 18px;
  }
  .download-card-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 8px;
  }
  .download-card h3 {
    margin: 0;
    font-size: 17px;
    font-weight: 800;
    color: #18315b;
  }
  .download-card p {
    margin: 0 0 14px;
    font-size: 13px;
    line-height: 1.65;
    color: #536785;
  }
  .download-card code {
    font-size: 12px;
    background: #eaf0ff;
    color: #18315b;
    padding: 1px 5px;
    border-radius: 5px;
  }
  .download-badge {
    font-size: 11px;
    font-weight: 700;
    padding: 3px 9px;
    border-radius: 999px;
    white-space: nowrap;
  }
  .badge-live {
    background: #eaf0ff;
    color: #2457c8;
  }
  .badge-internal {
    background: #fef3c7;
    color: #92400e;
  }
  .download-card-actions {
    display: grid;
    gap: 10px;
  }
  .form-button,
  .secondary-button {
    width: 100%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    border-radius: 12px;
    padding: 14px 16px;
    font-weight: 700;
    font-size: 14px;
    text-align: center;
  }
  .form-button {
    border: 0;
    background: #2f63e8;
    color: white;
  }
  .form-button:hover {
    background: #1d4ed8;
  }
  .secondary-button {
    border: 1px solid #bacbe5;
    background: #f7f6f2;
    color: #18315b;
  }
  .secondary-button:hover {
    background: #eaf0ff;
  }
  .secondary-link {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    font-size: 12px;
    font-weight: 650;
    color: #2457c8;
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  @keyframes arrive {
    from {
      opacity: 0;
      transform: translateY(12px);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }
  @keyframes scene-in {
    from {
      opacity: 0.45;
      transform: scale(1.015);
    }
    to {
      opacity: 1;
      transform: scale(1);
    }
  }
  @keyframes gentle-lift {
    0%,
    100% {
      transform: translateY(0);
    }
    50% {
      transform: translateY(-3px);
    }
  }
  @keyframes underline-breathe {
    0%,
    100% {
      opacity: 0.45;
      transform: scaleX(0.85);
    }
    50% {
      opacity: 1;
      transform: scaleX(1);
    }
  }
  @media (max-width: 1100px) {
    .wrap {
      padding-left: 30px;
      padding-right: 30px;
    }
    .hero-copy {
      width: 58%;
    }
    h1 {
      font-size: clamp(54px, 6.1vw, 76px);
      letter-spacing: -3.6px;
    }
    .hero-copy > p {
      max-width: 330px;
      font-size: 17px;
    }
    .service-layout {
      gap: 40px;
      grid-template-columns: 1fr 1fr;
    }
    .service-tab {
      font-size: 20px;
      gap: 17px;
    }
    .service-preview {
      height: 500px;
    }
    .assistant-section {
      gap: 50px;
    }
    .footer-main {
      gap: 35px;
    }
    .assistant-copy h2 {
      text-wrap: balance;
      font-size: 37px;
    }
  }
  @media (max-width: 760px) {
    .wrap {
      padding-left: 23px;
      padding-right: 23px;
    }
    header {
      height: 90px;
    }
    .brand {
      font-size: 23px;
      gap: 9px;
    }
    :global(.brand-mark-svg) {
      width: 34px;
      height: 34px;
    }
    .main-nav {
      gap: 18px;
      padding: 12px 17px;
      font-size: 11px;
    }
    .main-nav a:last-child {
      display: none;
    }
    .hero {
      height: auto;
      min-height: 850px;
      max-height: none;
    }
    .hero-inner {
      align-items: flex-start;
      padding-top: 165px;
      padding-bottom: 560px;
    }
    .hero-copy {
      width: 100%;
    }
    h1 {
      font-size: clamp(44px, 10.4vw, 65px);
      letter-spacing: -2.8px;
      line-height: 1.13;
      margin-bottom: 25px;
    }
    .hero-copy > p {
      font-size: 17px;
      line-height: 1.75;
      max-width: 335px;
    }
    .sky-image {
      inset: auto -45px 0 auto;
      width: 900px;
      max-width: none;
      height: 600px;
      object-fit: cover;
      object-position: right bottom;
      mask-image: linear-gradient(to bottom, transparent, black 24%);
    }
    .sky-shade {
      background: linear-gradient(
        180deg,
        #163d9f60 0%,
        #163d9f60 42%,
        transparent 65%
      );
    }
    .hero-inner {
      padding-bottom: 560px;
    }
    .services {
      padding-top: 70px;
      padding-bottom: 70px;
    }
    h2 {
      text-wrap: balance;
      font-size: 35px;
      letter-spacing: -1.5px;
      line-height: 1.18;
    }
    .desktop {
      display: none;
    }
    .services > h2 {
      margin-bottom: 30px;
    }
    .service-layout {
      grid-template-columns: 1fr;
      gap: 30px;
    }
    .service-tab {
      min-height: 68px;
      padding: 18px 4px;
      font-size: 19px;
      gap: 20px;
    }
    .service-preview-col {
      order: -1;
      position: sticky;
      top: 12px;
      z-index: 2;
      align-self: start;
      gap: 10px;
      background: #f8f9fc;
      padding-bottom: 6px;
    }
    .service-preview {
      height: auto;
      aspect-ratio: 1.25;
      box-shadow: 0 10px 25px #12366a15;
    }
    .service-caption {
      font-size: 14px;
      min-height: 0;
    }

    .assistant-section {
      grid-template-columns: 1fr;
      gap: 38px;
      padding-top: 70px;
      padding-bottom: 80px;
    }
    .assistant-visual {
      max-width: 450px;
      width: 100%;
      margin: auto;
    }
    .assistant-copy h2 {
      text-wrap: balance;
      font-size: 36px;
      line-height: 1.25;
      letter-spacing: -1.7px;
    }
    .assistant-copy > p {
      font-size: 16px;
      line-height: 1.8;
      margin-top: 28px;
      max-width: 100%;
    }
    footer {
      padding-top: 50px;
      padding-bottom: calc(130px + env(safe-area-inset-bottom));
    }
    .footer-main {
      grid-template-columns: 1fr 1fr;
      gap: 30px;
    }
    .footer-brand {
      grid-column: 1/-1;
    }
    .footer-brand > p {
      margin: 18px 0 5px;
    }
    .footer-main h3 {
      font-size: 12px;
    }
    .footer-nav {
      gap: 16px;
      font-size: 12px;
    }
    .footer-status p {
      font-size: 12px;
    }
    .footer-status details {
      font-size: 11px;
    }
    .footer-bottom {
      margin-top: 30px;
      gap: 17px;
      font-size: 10px;
      flex-wrap: wrap;
    }
    .footer-bottom > span:last-child {
      width: 100%;
      margin-left: 0;
    }
    dialog {
      padding: 40px 25px;
    }
    dialog h2 {
      text-wrap: balance;
      font-size: 29px;
    }
  }
  @media (max-width: 380px) {
    .main-nav {
      padding: 11px 13px;
      gap: 12px;
      font-size: 10px;
    }
    .brand {
      font-size: 21px;
      gap: 7px;
    }
    :global(.brand-mark-svg) {
      width: 30px;
      height: 30px;
    }
    .hero-inner {
      padding-top: 145px;
    }
    h1 {
      font-size: 41px;
      letter-spacing: -2.6px;
    }
    .hero-copy > p {
      font-size: 16px;
    }
    .assistant-copy h2 {
      text-wrap: balance;
      font-size: 31px;
    }
    .service-tab {
      font-size: 17px;
    }
  }
  @media (pointer: coarse) {
    .main-nav a,
    .footer-nav a {
      min-height: 44px;
      display: inline-flex;
      align-items: center;
    }
    .main-nav {
      padding-top: 0;
      padding-bottom: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    :global(html) {
      scroll-behavior: auto;
    }
    :global(*),
    :global(*::before),
    :global(*::after) {
      animation: none !important;
      transition: none !important;
    }
  }
  @media (prefers-reduced-transparency: reduce) {
    .main-nav {
      background: #183d8e;
      backdrop-filter: none;
    }

    dialog::backdrop {
      backdrop-filter: none;
    }
  }
</style>
