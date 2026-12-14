function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const BRAND_MARK_SVG = `<svg width="100%" height="100%" viewBox="0 0 100 100" fill="none" aria-hidden="true" focusable="false"><rect width="100" height="100" rx="22" fill="#2F63E8"/><g transform="translate(11 12) scale(0.77)"><path fill="#FFFFFF" d="M 20 17 H 36.5 V 40.5 L 54.5 17 H 71.0 L 47.4 45.2 C 38.4 52.0, 29.2 57.6, 20 61.8 Z"/><path fill="#FFFFFF" d="M 20 81.2 C 25.8 78.0, 31.3 73.8, 36.5 69.2 V 84 H 20 Z"/><path fill="#FFFFFF" d="M 45.2 62.6 C 50.0 58.2, 54.6 53.6, 58.8 48.8 L 83.0 84 H 63.4 L 45.2 62.6 Z"/><path fill="#FFFFFF" d="M 10.0 74.0 C 12.2 81.8, 22.8 79.8, 37.0 67.6 C 50.8 55.8, 63.8 41.6, 75.8 26.2 L 73.6 24.4 C 60.4 38.2, 46.8 50.8, 33.4 60.8 C 21.8 69.4, 13.8 73.0, 10.6 72.2 C 9.8 72.0, 9.7 73.1, 10.0 74.0 Z"/><path fill="#FFFFFF" d="M 91.24 11.92 L 87.98 12.72 L 84.2 15.34 L 75.58 12.76 L 73.57 14.33 L 80.75 18.04 L 77.61 21.15 L 73.71 20.31 L 72.43 21.31 L 76.53 23.41 L 77.58 27.9 L 78.86 26.9 L 78.99 22.91 L 82.76 20.62 L 84.63 28.48 L 86.64 26.91 L 86.21 17.92 L 89.67 14.89 Z"/></g></svg>`;

const FAVICON_LINK = `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="#2F63E8"/><g transform="translate(11 12) scale(0.77)"><path fill="#FFFFFF" d="M 20 17 H 36.5 V 40.5 L 54.5 17 H 71.0 L 47.4 45.2 C 38.4 52.0, 29.2 57.6, 20 61.8 Z"/><path fill="#FFFFFF" d="M 20 81.2 C 25.8 78.0, 31.3 73.8, 36.5 69.2 V 84 H 20 Z"/><path fill="#FFFFFF" d="M 45.2 62.6 C 50.0 58.2, 54.6 53.6, 58.8 48.8 L 83.0 84 H 63.4 L 45.2 62.6 Z"/><path fill="#FFFFFF" d="M 10.0 74.0 C 12.2 81.8, 22.8 79.8, 37.0 67.6 C 50.8 55.8, 63.8 41.6, 75.8 26.2 L 73.6 24.4 C 60.4 38.2, 46.8 50.8, 33.4 60.8 C 21.8 69.4, 13.8 73.0, 10.6 72.2 C 9.8 72.0, 9.7 73.1, 10.0 74.0 Z"/><path fill="#FFFFFF" d="M 91.24 11.92 L 87.98 12.72 L 84.2 15.34 L 75.58 12.76 L 73.57 14.33 L 80.75 18.04 L 77.61 21.15 L 73.71 20.31 L 72.43 21.31 L 76.53 23.41 L 77.58 27.9 L 78.86 26.9 L 78.99 22.91 L 82.76 20.62 L 84.63 28.48 L 86.64 26.91 L 86.21 17.92 L 89.67 14.89 Z"/></g></svg>',
)}" />`;

const SHARED_STYLES = `
  :root {
    --navy: #18315b;
    --navy-dark: #102344;
    --cobalt: #2f63e8;
    --cobalt-hover: #2450c4;
    --bg: #f8f9fc;
    --surface: #ffffff;
    --surface-muted: #f1f5f9;
    --border: #e2e8f0;
    --text: #0f172a;
    --text-muted: #475569;
    --green-bg: #dcfce7;
    --green-fg: #166534;
    --amber-bg: #fef3c7;
    --amber-fg: #92400e;
    --red-bg: #fee2e2;
    --red-fg: #991b1b;
    --blue-bg: #dbeafe;
    --blue-fg: #1e40af;
    --slate-bg: #e2e8f0;
    --slate-fg: #334155;
    --radius: 12px;
    --shadow: 0 1px 3px rgba(15, 23, 42, 0.06), 0 1px 2px rgba(15, 23, 42, 0.04);
  }
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    max-width: 100%;
    overflow-x: hidden;
    background: var(--bg);
    color: var(--text);
    font-family: 'Manrope', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    font-size: 14px;
    line-height: 1.5;
    -webkit-font-smoothing: antialiased;
  }
  button, input, select, textarea {
    font: inherit;
  }
  .num { font-variant-numeric: tabular-nums; }
  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 8px 14px;
    border-radius: 8px;
    border: 1px solid var(--border);
    background: var(--surface);
    color: var(--navy);
    font-weight: 600;
    font-size: 13px;
    cursor: pointer;
    transition: background 0.15s ease, border-color 0.15s ease, opacity 0.15s ease;
  }
  .btn:hover:not(:disabled) { background: var(--surface-muted); }
  .btn:disabled { opacity: 0.5; cursor: not-allowed; }
  .btn-primary {
    background: var(--cobalt);
    border-color: var(--cobalt);
    color: #fff;
  }
  .btn-primary:hover:not(:disabled) { background: var(--cobalt-hover); border-color: var(--cobalt-hover); }
  .btn-success {
    background: #15803d;
    border-color: #15803d;
    color: #fff;
  }
  .btn-success:hover:not(:disabled) { background: #166534; }
  .btn-danger {
    background: #fff;
    border-color: #fecaca;
    color: #b91c1c;
  }
  .btn-danger:hover:not(:disabled) { background: #fef2f2; }
  .btn-sm { padding: 5px 10px; font-size: 12px; }
  .badge {
    display: inline-flex;
    align-items: center;
    padding: 2px 9px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.02em;
    text-transform: uppercase;
    white-space: nowrap;
  }
  .badge-green { background: var(--green-bg); color: var(--green-fg); }
  .badge-amber { background: var(--amber-bg); color: var(--amber-fg); }
  .badge-red { background: var(--red-bg); color: var(--red-fg); }
  .badge-blue { background: var(--blue-bg); color: var(--blue-fg); }
  .badge-slate { background: var(--slate-bg); color: var(--slate-fg); }
  .input, .select, .textarea {
    width: 100%;
    padding: 9px 11px;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    background: #fff;
    color: var(--text);
    font-size: 13px;
  }
  .input:focus, .select:focus, .textarea:focus {
    outline: 2px solid rgba(47, 99, 232, 0.25);
    border-color: var(--cobalt);
  }
  .textarea { resize: vertical; min-height: 68px; }
  .label {
    display: block;
    font-size: 12px;
    font-weight: 700;
    color: var(--navy);
    margin-bottom: 4px;
  }
  .muted { color: var(--text-muted); }
  .error-box {
    background: #fef2f2;
    border: 1px solid #fecaca;
    color: #991b1b;
    padding: 10px 12px;
    border-radius: 8px;
    font-size: 13px;
    font-weight: 500;
  }
  .success-box {
    background: #f0fdf4;
    border: 1px solid #bbf7d0;
    color: #166534;
    padding: 10px 12px;
    border-radius: 8px;
    font-size: 13px;
    font-weight: 500;
  }
  .warn-box {
    background: #fffbeb;
    border: 1px solid #fde68a;
    color: #92400e;
    padding: 10px 12px;
    border-radius: 8px;
    font-size: 13px;
    font-weight: 500;
    margin-bottom: 14px;
  }
`;

export function renderUnconfiguredHtml(): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>K-Assist Admin — Unavailable</title>
  <style>
    ${SHARED_STYLES}
    body {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
    }
    .card {
      width: 100%;
      max-width: 440px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      padding: 32px;
      box-shadow: var(--shadow);
    }
    .brand { font-size: 13px; font-weight: 800; letter-spacing: 0.06em; text-transform: uppercase; color: var(--cobalt); }
    h1 { margin: 8px 0 10px; font-size: 20px; color: var(--navy); }
  </style>
</head>
<body>
  <main class="card">
    <div class="brand">K-Assist Admin</div>
    <h1>Service not configured</h1>
    <p class="muted" style="margin:0;">
      Required administrator authentication or database environment variables are missing.
      Provision Worker secrets before enabling access.
    </p>
  </main>
</body>
</html>`;
}

export function renderLoginHtml(): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>K-Assist Admin — Sign In</title>
  ${FAVICON_LINK}
  <style>
    ${SHARED_STYLES}
    body {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      background: radial-gradient(circle at top right, rgba(47, 99, 232, 0.08), transparent 42%), var(--bg);
    }
    .login-card {
      width: 100%;
      max-width: 400px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 32px 28px;
      box-shadow: 0 10px 30px rgba(24, 49, 91, 0.08);
    }
    .brand-row {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 18px;
    }
    .brand-mark {
      width: 38px;
      height: 38px;
      border-radius: 10px;
      overflow: hidden;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .brand-title { font-size: 16px; font-weight: 800; color: var(--navy); line-height: 1.2; }
    .brand-sub { font-size: 12px; color: var(--text-muted); }
    h1 { margin: 0 0 6px; font-size: 20px; font-weight: 800; color: var(--navy); }
    .subtitle { margin: 0 0 22px; font-size: 13px; color: var(--text-muted); }
    .field { margin-bottom: 14px; }
    .submit-btn { width: 100%; padding: 10px 16px; font-size: 14px; margin-top: 6px; }
    .footer-note { margin-top: 18px; font-size: 12px; color: var(--text-muted); text-align: center; }
  </style>
</head>
<body>
  <main class="login-card">
    <div class="brand-row">
      <div class="brand-mark">${BRAND_MARK_SVG}</div>
      <div>
        <div class="brand-title">K-Assist</div>
        <div class="brand-sub">Operations &amp; Admin Console</div>
      </div>
    </div>
    <h1>Administrator sign in</h1>
    <p class="subtitle">Authorized personnel only. Sessions expire after 12 hours.</p>
    <div id="login-error" class="error-box" style="display:none; margin-bottom:14px;" role="alert"></div>
    <form id="login-form" novalidate>
      <div class="field">
        <label class="label" for="username">Username</label>
        <input class="input" id="username" name="username" type="text" autocomplete="username" required autofocus />
      </div>
      <div class="field">
        <label class="label" for="password">Password</label>
        <input class="input" id="password" name="password" type="password" autocomplete="current-password" required />
      </div>
      <button class="btn btn-primary submit-btn" id="submit-btn" type="submit">Sign in</button>
    </form>
    <p class="footer-note">Protected by rate limiting and HttpOnly signed sessions.</p>
  </main>
  <script>
    (function () {
      const form = document.getElementById('login-form');
      const errEl = document.getElementById('login-error');
      const btn = document.getElementById('submit-btn');

      form.addEventListener('submit', async function (event) {
        event.preventDefault();
        errEl.style.display = 'none';
        errEl.textContent = '';

        const username = document.getElementById('username').value.trim();
        const password = document.getElementById('password').value;
        if (!username || !password) {
          errEl.textContent = 'Enter both username and password.';
          errEl.style.display = 'block';
          return;
        }

        btn.disabled = true;
        btn.textContent = 'Signing in…';
        try {
          const res = await fetch('/api/auth/login', {
            method: 'POST',
            credentials: 'same-origin',
            headers: {
              'Content-Type': 'application/json',
              'X-Requested-With': 'fetch'
            },
            body: JSON.stringify({ username, password })
          });
          const data = await res.json().catch(function () { return {}; });
          if (!res.ok) {
            let msg = data.error || 'Sign-in failed.';
            if (res.status === 429 && data.retryAfterSeconds) {
              const mins = Math.ceil(data.retryAfterSeconds / 60);
              msg = 'Too many failed attempts. Try again in about ' + mins + ' minute' + (mins === 1 ? '' : 's') + '.';
            }
            errEl.textContent = msg;
            errEl.style.display = 'block';
            btn.disabled = false;
            btn.textContent = 'Sign in';
            return;
          }
          window.location.replace('/');
        } catch (err) {
          errEl.textContent = 'Network error. Please try again.';
          errEl.style.display = 'block';
          btn.disabled = false;
          btn.textContent = 'Sign in';
        }
      });
    })();
  </script>
</body>
</html>`;
}

export function renderDashboardHtml(username: string): string {
  const safeUser = escapeHtmlText(username);
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>K-Assist Admin Console</title>
  ${FAVICON_LINK}
  <style>
    ${SHARED_STYLES}
    .topbar {
      background: var(--navy);
      color: #fff;
      padding: 14px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
    }
    .topbar-left { display: flex; align-items: center; gap: 12px; }
    .topbar-mark {
      width: 36px; height: 36px; border-radius: 9px;
      overflow: hidden; flex-shrink: 0;
      display: flex; align-items: center; justify-content: center;
    }
    .topbar-title { font-weight: 800; font-size: 16px; letter-spacing: -0.01em; }
    .topbar-sub { font-size: 12px; color: rgba(255,255,255,0.72); }
    .topbar-right { display: flex; align-items: center; gap: 10px; }
    .user-pill {
      padding: 5px 11px;
      border-radius: 999px;
      background: rgba(255,255,255,0.12);
      font-size: 12px;
      font-weight: 600;
    }
    .btn-topbar {
      background: rgba(255,255,255,0.12);
      border-color: rgba(255,255,255,0.2);
      color: #fff;
    }
    .btn-topbar:hover:not(:disabled) { background: rgba(255,255,255,0.22); }
    .container { width: 100%; max-width: 1320px; margin: 0 auto; padding: 20px 24px 48px; }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(185px, 1fr));
      gap: 12px;
      margin-bottom: 18px;
    }
    .kpi-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      padding: 14px 16px;
      box-shadow: var(--shadow);
    }
    .kpi-label { font-size: 12px; color: var(--text-muted); font-weight: 600; }
    .kpi-val { font-size: 24px; font-weight: 800; color: var(--navy); margin-top: 2px; }
    .tabs {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      border-bottom: 1px solid var(--border);
      padding-bottom: 10px;
      margin-bottom: 18px;
    }
    .tab-btn {
      padding: 8px 14px;
      border-radius: 8px;
      border: 1px solid transparent;
      background: transparent;
      color: var(--text-muted);
      font-weight: 700;
      font-size: 13px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .tab-btn:hover { background: var(--surface-muted); color: var(--navy); }
    .tab-btn.active {
      background: var(--cobalt);
      color: #fff;
    }
    .tab-count {
      background: rgba(15, 23, 42, 0.12);
      border-radius: 999px;
      padding: 1px 7px;
      font-size: 11px;
    }
    .tab-btn.active .tab-count { background: rgba(255,255,255,0.24); }
    .toast-area { margin-bottom: 14px; }
    .toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 14px;
    }
    .filter-row { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
    .chip {
      padding: 5px 11px;
      border-radius: 999px;
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--text-muted);
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .chip.active {
      background: var(--navy);
      border-color: var(--navy);
      color: #fff;
    }
    .panel-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      padding: 18px;
      margin-bottom: 14px;
      box-shadow: var(--shadow);
      min-width: 0;
      max-width: 100%;
    }
    .applicant-head {
      display: flex;
      align-items: center;
      gap: 12px;
      min-width: 0;
    }
    .applicant-avatar {
      width: 48px;
      height: 48px;
      border-radius: 50%;
      object-fit: cover;
      border: 1px solid var(--border);
      background: var(--surface-muted);
      flex-shrink: 0;
    }
    .card-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 12px;
    }
    .card-title { font-size: 16px; font-weight: 800; color: var(--navy); margin: 0; overflow-wrap: anywhere; }
    .card-meta { font-size: 12px; color: var(--text-muted); margin-top: 2px; overflow-wrap: anywhere; }
    .detail-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
      gap: 12px;
      margin: 12px 0;
    }
    .detail-box {
      background: var(--bg);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 12px;
      min-width: 0;
      max-width: 100%;
    }
    .detail-box h4 {
      margin: 0 0 8px;
      font-size: 11px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--navy);
    }
    .kv { margin: 4px 0; font-size: 13px; overflow-wrap: anywhere; }
    .kv strong { color: var(--navy); }
    .table-wrap {
      width: 100%;
      max-width: 100%;
      overflow-x: auto;
      -webkit-overflow-scrolling: touch;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      box-shadow: var(--shadow);
    }
    .inline-table-wrap {
      width: 100%;
      max-width: 100%;
      overflow-x: auto;
      -webkit-overflow-scrolling: touch;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13px;
    }
    th, td {
      padding: 10px 12px;
      text-align: left;
      border-bottom: 1px solid var(--border);
      vertical-align: top;
    }
    th {
      background: #f8fafc;
      font-size: 11px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--text-muted);
      white-space: nowrap;
    }
    tr:last-child td { border-bottom: none; }
    .diff-table {
      width: 100%;
      max-width: 100%;
      border: 1px solid var(--border);
      border-radius: 10px;
      overflow-x: auto;
      -webkit-overflow-scrolling: touch;
      margin: 10px 0 14px;
    }
    .diff-old { background: #fff1f2; color: #9f1239; }
    .diff-new { background: #ecfdf5; color: #065f46; font-weight: 600; }
    .actions-row {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      align-items: center;
      margin-top: 10px;
    }
    .inline-input {
      width: 115px;
      padding: 5px 8px;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      font-size: 13px;
    }
    .empty-state {
      background: var(--surface);
      border: 1px dashed #cbd5e1;
      border-radius: var(--radius);
      padding: 36px 20px;
      text-align: center;
      color: var(--text-muted);
    }
    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.45);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 20px;
      z-index: 50;
    }
    .modal-backdrop.open { display: flex; }
    .modal {
      width: 100%;
      max-width: 540px;
      max-height: 90vh;
      overflow-y: auto;
      background: var(--surface);
      border-radius: 14px;
      padding: 22px;
      box-shadow: 0 20px 50px rgba(15, 23, 42, 0.24);
    }
    .form-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }
    .form-full { grid-column: 1 / -1; }
    @media (max-width: 720px) {
      .topbar { padding: 12px 14px; gap: 10px; }
      .topbar-sub { display: none; }
      .container { padding: 14px 12px 36px; }
      .kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
      .kpi-card { padding: 10px 12px; }
      .kpi-val { font-size: 20px; }
      .tabs { flex-wrap: nowrap; overflow-x: auto; -webkit-overflow-scrolling: touch; padding-bottom: 8px; }
      .tab-btn { flex-shrink: 0; white-space: nowrap; padding: 8px 11px; }
      .panel-card { padding: 14px; }
      .detail-grid { grid-template-columns: 1fr; }
      .form-grid { grid-template-columns: 1fr; }
      .actions-row .btn { flex: 1 1 130px; min-height: 38px; }
      .filter-row .select { width: 100% !important; }
      .responsive-table thead { display: none; }
      .responsive-table,
      .responsive-table tbody,
      .responsive-table tr,
      .responsive-table td {
        display: block;
        width: 100%;
      }
      .responsive-table tr {
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: 10px;
        padding: 10px 12px;
        margin-bottom: 10px;
      }
      .responsive-table tr:last-child { margin-bottom: 0; }
      .responsive-table td {
        display: flex;
        flex-direction: column;
        gap: 3px;
        padding: 6px 0;
        border-bottom: 1px solid #f1f5f9;
        white-space: normal !important;
        overflow-wrap: anywhere;
      }
      .responsive-table td:last-child { border-bottom: none; padding-bottom: 0; }
      .responsive-table td[data-label]::before {
        content: attr(data-label);
        font-size: 10px;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: var(--text-muted);
      }
      .responsive-table .inline-input {
        width: 100%;
        max-width: 180px;
        padding: 8px 10px;
      }
    }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="topbar-left">
      <div class="topbar-mark">${BRAND_MARK_SVG}</div>
      <div>
        <div class="topbar-title">K-Assist Admin Console</div>
        <div class="topbar-sub">Applications · Change Requests · Assistants · Services · Payments &amp; Payouts</div>
      </div>
    </div>
    <div class="topbar-right">
      <span class="user-pill">Signed in: ${safeUser}</span>
      <button class="btn btn-topbar btn-sm" id="refresh-all-btn" type="button">Refresh</button>
      <button class="btn btn-topbar btn-sm" id="logout-btn" type="button">Sign out</button>
    </div>
  </header>

  <main class="container">
    <section class="kpi-grid" id="kpi-grid">
      <div class="kpi-card"><div class="kpi-label">Applications to Review</div><div class="kpi-val num" id="kpi-apps">—</div></div>
      <div class="kpi-card"><div class="kpi-label">Pending Change Requests</div><div class="kpi-val num" id="kpi-changes">—</div></div>
      <div class="kpi-card"><div class="kpi-label">Active Assistants</div><div class="kpi-val num" id="kpi-assistants">—</div></div>
      <div class="kpi-card"><div class="kpi-label">Payments to Verify</div><div class="kpi-val num" id="kpi-payments">—</div></div>
      <div class="kpi-card"><div class="kpi-label">Eligible Payouts</div><div class="kpi-val num" id="kpi-payouts">—</div></div>
    </section>

    <nav class="tabs" role="tablist" aria-label="Admin sections">
      <button class="tab-btn active" data-tab="applications" type="button">Applications <span class="tab-count num" id="cnt-applications">0</span></button>
      <button class="tab-btn" data-tab="change-requests" type="button">Change Requests <span class="tab-count num" id="cnt-change-requests">0</span></button>
      <button class="tab-btn" data-tab="assistants" type="button">Assistants <span class="tab-count num" id="cnt-assistants">0</span></button>
      <button class="tab-btn" data-tab="services" type="button">Services &amp; Pricing <span class="tab-count num" id="cnt-services">0</span></button>
      <button class="tab-btn" data-tab="bookings" type="button">Bookings &amp; Payments <span class="tab-count num" id="cnt-bookings">0</span></button>
      <button class="tab-btn" data-tab="settings" type="button">Bank Settings</button>
    </nav>

    <div class="toast-area" id="toast-area" aria-live="polite"></div>
    <section id="tab-content"></section>
  </main>

  <div class="modal-backdrop" id="service-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="service-modal-title">
    <div class="modal">
      <div class="card-header">
        <h2 class="card-title" id="service-modal-title">New Service</h2>
        <button class="btn btn-sm" id="service-modal-close" type="button">Close</button>
      </div>
      <form id="service-form">
        <input type="hidden" id="svc-id" />
        <div class="form-grid">
          <div>
            <label class="label" for="svc-name">Service Name</label>
            <input class="input" id="svc-name" required />
          </div>
          <div>
            <label class="label" for="svc-slug">Slug (lowercase-kebab)</label>
            <input class="input" id="svc-slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" />
          </div>
          <div>
            <label class="label" for="svc-category">Category</label>
            <input class="input" id="svc-category" required />
          </div>
          <div>
            <label class="label" for="svc-icon">Icon Name (Lucide)</label>
            <input class="input" id="svc-icon" required placeholder="Landmark" />
          </div>
          <div class="form-full">
            <label class="label" for="svc-description">Description</label>
            <textarea class="textarea" id="svc-description" required></textarea>
          </div>
          <div>
            <label class="label" for="svc-default-rate">Default Hourly Rate (KRW)</label>
            <input class="input num" id="svc-default-rate" type="number" min="0" step="500" required />
          </div>
          <div>
            <label class="label" for="svc-duration">Default Duration (min)</label>
            <input class="input num" id="svc-duration" type="number" min="30" step="30" value="60" required />
          </div>
          <div>
            <label class="label" for="svc-min-rate">Min Hourly Rate (KRW)</label>
            <input class="input num" id="svc-min-rate" type="number" min="0" step="500" required />
          </div>
          <div>
            <label class="label" for="svc-max-rate">Max Hourly Rate (KRW)</label>
            <input class="input num" id="svc-max-rate" type="number" min="0" step="500" required />
          </div>
          <div>
            <label class="label" for="svc-sort">Sort Order</label>
            <input class="input num" id="svc-sort" type="number" value="0" required />
          </div>
          <div style="display:flex; align-items:flex-end; padding-bottom:6px;">
            <label style="display:flex; align-items:center; gap:8px; font-weight:600; color:var(--navy); cursor:pointer;">
              <input type="checkbox" id="svc-active" checked /> Active in marketplace
            </label>
          </div>
        </div>
        <div class="actions-row" style="justify-content:flex-end; margin-top:18px;">
          <button class="btn" id="service-modal-cancel" type="button">Cancel</button>
          <button class="btn btn-primary" id="service-modal-save" type="submit">Save Service</button>
        </div>
      </form>
    </div>
  </div>

  <script>
    (function () {
      const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const CHANGE_LABELS = {
        profile: 'Public Profile',
        area: 'Operating Area',
        payout: 'Payout Account',
        services: 'Services',
        availability: 'Weekly Availability & Exclusions'
      };
      const FIELD_LABELS = {
        display_name: 'Display name',
        tagline: 'Tagline',
        bio: 'Bio',
        languages: 'Languages',
        country: 'Country',
        nationalities: 'Nationalities',
        city: 'City',
        area: 'Area',
        avatar_url: 'Avatar URL',
        private_korean_address: 'Private Korean address',
        base_lat: 'Base latitude',
        base_lng: 'Base longitude',
        public_area_label: 'Public area label',
        public_area_lat: 'Public area lat',
        public_area_lng: 'Public area lng',
        operating_radius_km: 'Operating radius (km)',
        payout_bank_name: 'Bank name',
        payout_account_holder: 'Account holder',
        payout_account_number: 'Account number',
        services: 'Services',
        weekly_availability: 'Weekly schedule (KST)',
        date_exclusions: 'Excluded dates'
      };

      const state = {
        activeTab: 'applications',
        appFilter: 'all',
        changeFilter: 'pending',
        assistantFilter: 'all',
        bookingFilters: { status: 'all', payment_status: 'all', payout_status: 'all', refund_status: 'all' },
        applications: [],
        changeRequests: [],
        serviceNames: {},
        serviceDefaults: {},
        helperServiceRates: {},
        assistants: [],
        services: [],
        bookings: [],
        settings: null
      };

      function esc(value) {
        if (value === null || value === undefined) return '';
        return String(value)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#39;');
      }

      function krw(amount) {
        if (typeof amount !== 'number' || !Number.isFinite(amount)) return '—';
        return '₩' + Math.round(amount).toLocaleString('en-US');
      }

      function fmtDate(iso) {
        if (!iso) return '—';
        try {
          return new Date(iso).toLocaleString('en-CA', {
            timeZone: 'Asia/Seoul',
            year: 'numeric', month: '2-digit', day: '2-digit',
            hour: '2-digit', minute: '2-digit', hour12: false
          }) + ' KST';
        } catch {
          return String(iso);
        }
      }

      function fmtMinute(m) {
        const hh = String(Math.floor(m / 60)).padStart(2, '0');
        const mm = String(m % 60).padStart(2, '0');
        return hh + ':' + mm;
      }

      function fmtModes(modes) {
        if (!Array.isArray(modes) || !modes.length) return '—';
        return modes.map(function (m) {
          if (m === 'in_person') return 'In person';
          if (m === 'video') return 'Video';
          if (m === 'chat') return 'Chat';
          return String(m);
        }).join(', ');
      }

      function badgeClass(status) {
        switch (status) {
          case 'active':
          case 'approved':
          case 'confirmed':
          case 'completed':
            return 'badge-green';
          case 'pending':
          case 'submitted':
          case 'processing':
          case 'eligible':
          case 'requested':
            return 'badge-amber';
          case 'rejected':
          case 'suspended':
          case 'cancelled':
          case 'declined':
          case 'failed':
            return 'badge-red';
          case 'changes_requested':
          case 'approved_setup_required':
          case 'in_progress':
            return 'badge-blue';
          default:
            return 'badge-slate';
        }
      }

      function badge(status) {
        const label = String(status || 'unknown').replace(/_/g, ' ');
        return '<span class="badge ' + badgeClass(status) + '">' + esc(label) + '</span>';
      }

      function showToast(message, isError) {
        const area = document.getElementById('toast-area');
        area.innerHTML = '<div class="' + (isError ? 'error-box' : 'success-box') + '">' + esc(message) + '</div>';
      }

      function clearToast() {
        document.getElementById('toast-area').innerHTML = '';
      }

      async function apiFetch(path, options) {
        const opts = Object.assign({ credentials: 'same-origin' }, options || {});
        opts.headers = Object.assign({ 'X-Requested-With': 'fetch' }, opts.headers || {});
        if (opts.body && typeof opts.body !== 'string') {
          opts.headers['Content-Type'] = 'application/json';
          opts.body = JSON.stringify(opts.body);
        }
        const res = await fetch(path, opts);
        if (res.status === 401) {
          window.location.replace('/');
          throw new Error('Session expired.');
        }
        const data = await res.json().catch(function () { return {}; });
        if (!res.ok) {
          throw new Error(data.error || ('Request failed (' + res.status + ')'));
        }
        return data;
      }

      async function loadAllData(options) {
        if (!options || !options.preserveToast) {
          clearToast();
        }
        try {
          const [appsRes, changesRes, assistantsRes, servicesRes, bookingsRes, settingsRes] = await Promise.all([
            apiFetch('/api/applications'),
            apiFetch('/api/change-requests'),
            apiFetch('/api/assistants'),
            apiFetch('/api/services'),
            apiFetch('/api/bookings'),
            apiFetch('/api/platform-settings')
          ]);
          state.applications = appsRes.applications || [];
          state.changeRequests = changesRes.change_requests || [];
          state.serviceNames = changesRes.service_names || {};
          state.serviceDefaults = changesRes.service_defaults || {};
          state.helperServiceRates = changesRes.helper_service_rates || {};
          state.assistants = assistantsRes.assistants || [];
          state.services = servicesRes.services || [];
          state.bookings = bookingsRes.bookings || [];
          state.settings = settingsRes.settings || null;
          updateKpis();
          renderActiveTab();
        } catch (err) {
          showToast(err.message || 'Failed to load admin data.', true);
        }
      }

      function updateKpis() {
        const pendingApps = state.applications.filter(function (a) {
          return a.status === 'submitted' || a.status === 'processing';
        }).length;
        const pendingChanges = state.changeRequests.filter(function (c) {
          return c.status === 'pending';
        }).length;
        const activeAssistants = state.assistants.filter(function (a) {
          return a.assistant_status === 'active' && a.is_active;
        }).length;
        const pendingPayments = state.bookings.filter(function (b) {
          return b.payment_status === 'pending' && b.status !== 'cancelled' && b.status !== 'declined';
        }).length;
        const eligiblePayouts = state.bookings.filter(function (b) {
          return b.status === 'completed' && b.payment_status === 'confirmed' && b.payout_status !== 'completed' && b.payout_status !== 'not_applicable';
        }).length;

        document.getElementById('kpi-apps').textContent = String(pendingApps);
        document.getElementById('kpi-changes').textContent = String(pendingChanges);
        document.getElementById('kpi-assistants').textContent = String(activeAssistants);
        document.getElementById('kpi-payments').textContent = String(pendingPayments);
        document.getElementById('kpi-payouts').textContent = String(eligiblePayouts);

        document.getElementById('cnt-applications').textContent = String(state.applications.length);
        document.getElementById('cnt-change-requests').textContent = String(pendingChanges);
        document.getElementById('cnt-assistants').textContent = String(state.assistants.length);
        document.getElementById('cnt-services').textContent = String(state.services.length);
        document.getElementById('cnt-bookings').textContent = String(state.bookings.length);
      }

      function formatDiffValue(key, value) {
        if (value === null || value === undefined || value === '') return '—';
        if (key === 'services' && Array.isArray(value)) {
          if (!value.length) return 'None';
          return value.map(function (item) {
            const name = state.serviceNames[item.service_id] || item.service_id;
            const modes = Array.isArray(item.meeting_modes) ? fmtModes(item.meeting_modes) : '';
            const priceLabel = typeof item.price_krw === 'number' && Number.isFinite(item.price_krw)
              ? ' · ' + krw(item.price_krw) + '/hr'
              : ' · Rate set by admin';
            return name + priceLabel + (modes ? ' (' + modes + ')' : '');
          }).join('\\n');
        }
        if (key === 'weekly_availability' && Array.isArray(value)) {
          if (!value.length) return 'No open windows';
          return value.map(function (w) {
            return (DAYS[w.day_of_week] || '?') + ' ' + fmtMinute(w.start_minute) + '–' + fmtMinute(w.end_minute) + ' KST';
          }).join('\\n');
        }
        if (key === 'date_exclusions' && Array.isArray(value)) {
          if (!value.length) return 'None';
          return value.map(function (e) {
            if (typeof e === 'string') return e;
            const d = e.excluded_date || e.date || '';
            return e.reason ? (d + ' (' + e.reason + ')') : d;
          }).join('\\n');
        }
        if (Array.isArray(value)) return value.join(', ');
        if (key === 'operating_radius_km') return value + ' km';
        if (typeof value === 'object') return JSON.stringify(value);
        return String(value);
      }

      function renderApplicationsTab() {
        const statuses = ['all', 'submitted', 'processing', 'changes_requested', 'approved', 'rejected', 'draft'];
        const filtered = state.appFilter === 'all'
          ? state.applications
          : state.applications.filter(function (a) { return a.status === state.appFilter; });

        let html = '<div class="toolbar"><div class="filter-row">';
        statuses.forEach(function (st) {
          html += '<button class="chip ' + (state.appFilter === st ? 'active' : '') + '" data-app-filter="' + st + '" type="button">' + esc(st.replace(/_/g, ' ')) + '</button>';
        });
        html += '</div><div class="muted">' + filtered.length + ' application' + (filtered.length === 1 ? '' : 's') + '</div></div>';

        if (!filtered.length) {
          return html + '<div class="empty-state">No assistant applications match this filter.</div>';
        }

        filtered.forEach(function (app) {
          const services = app.selected_services_resolved || [];
          const avail = Array.isArray(app.weekly_availability) ? app.weekly_availability : [];
          const natLabel = Array.isArray(app.nationalities) && app.nationalities.length
            ? app.nationalities.join(', ')
            : (app.nationality || '—');
          const isHttpUrl = function (u) {
            return typeof u === 'string' && (u.slice(0, 8).toLowerCase() === 'https://' || u.slice(0, 7).toLowerCase() === 'http://');
          };
          const hasPhoto = typeof app.avatar_url === 'string' && (isHttpUrl(app.avatar_url) || app.avatar_url.indexOf('private-avatar:') === 0);
          const photoSrc = !hasPhoto
            ? ''
            : app.avatar_url.indexOf('private-avatar:') === 0
              ? '/api/avatar-preview?ref=' + encodeURIComponent(app.avatar_url)
              : app.avatar_url;
          html += '<article class="panel-card" data-app-id="' + esc(app.id) + '">';
          html += '<div class="card-header"><div class="applicant-head">';
          if (hasPhoto) {
            html += '<img class="applicant-avatar" src="' + esc(photoSrc) + '" alt="Applicant headshot" />';
          }
          html += '<div style="min-width:0;">';
          html += '<h3 class="card-title">' + esc(app.full_name || app.profile_display_name || 'Unnamed Applicant') + ' ' + badge(app.status) + '</h3>';
          html += '<div class="card-meta">Profile status: ' + esc(app.profile_assistant_status || 'none') + ' · Nationalities: ' + esc(natLabel) + ' · Submitted: ' + esc(fmtDate(app.submitted_at || app.updated_at)) + '</div>';
          html += '</div></div><div class="card-meta num">ID: ' + esc(app.id.slice(0, 8)) + '</div></div>';

          if (app.bio) {
            html += '<p style="margin:0 0 10px; overflow-wrap:anywhere;">' + esc(app.bio) + '</p>';
          }

          html += '<div class="detail-grid">';
          html += '<div class="detail-box"><h4>Private Contact &amp; Address (Admin Only)</h4>';
          html += '<div class="kv"><strong>Contact:</strong> ' + esc(app.preferred_contact_method || '—') + ' · ' + esc(app.preferred_contact_handle || '—') + '</div>';
          html += '<div class="kv"><strong>Email:</strong> ' + esc(app.contact_email || '—') + '</div>';
          html += '<div class="kv"><strong>Private Address:</strong> ' + esc(app.private_korean_address || '—') + '</div>';
          html += '<div class="kv"><strong>Public Area:</strong> ' + esc(app.public_area_label || '—') + ' (' + esc(app.operating_radius_km || 10) + ' km radius)</div>';
          html += '<div class="kv"><strong>Languages:</strong> ' + esc((app.languages || []).join(', ') || '—') + '</div>';
          html += '</div>';

          html += '<div class="detail-box"><h4>Private Payout Bank Details</h4>';
          html += '<div class="kv"><strong>Bank:</strong> ' + esc(app.payout_bank_name || '—') + '</div>';
          html += '<div class="kv"><strong>Holder:</strong> ' + esc(app.payout_account_holder || '—') + '</div>';
          html += '<div class="kv num"><strong>Account:</strong> ' + esc(app.payout_account_number || '—') + '</div>';
          html += '</div>';

          html += '<div class="detail-box"><h4>Weekly Availability</h4>';
          if (avail.length) {
            avail.forEach(function (w) {
              html += '<div class="kv num"><strong>' + esc(DAYS[w.day_of_week] || '?') + ':</strong> ' + esc(fmtMinute(w.start_minute)) + '–' + esc(fmtMinute(w.end_minute)) + '</div>';
            });
          } else {
            html += '<div class="muted">No weekly windows set</div>';
          }
          html += '</div></div>';

          html += '<div class="detail-box" style="margin-bottom:12px;"><h4>Requested Services &amp; Assigned Hourly Rates (KRW)</h4>';
          if (services.length) {
            html += '<div class="inline-table-wrap"><table class="responsive-table"><thead><tr><th>Service</th><th>Modes</th><th>Default Range</th><th>Qualifications / Notes</th><th>Assigned Rate (KRW/hr)</th></tr></thead><tbody>';
            services.forEach(function (svc) {
              const rateVal = svc.assigned_hourly_rate_krw != null ? svc.assigned_hourly_rate_krw : svc.default_hourly_rate_krw;
              html += '<tr>';
              html += '<td data-label="Service"><strong>' + esc(svc.service_name) + '</strong></td>';
              html += '<td data-label="Modes">' + esc(fmtModes(svc.meeting_modes)) + '</td>';
              html += '<td data-label="Default Range" class="num">' + esc(krw(svc.default_hourly_rate_krw)) + ' <span class="muted">(' + esc(krw(svc.min_hourly_rate_krw)) + '–' + esc(krw(svc.max_hourly_rate_krw)) + ')</span></td>';
              html += '<td data-label="Qualifications / Notes">' + esc([svc.qualifications, svc.notes].filter(Boolean).join(' · ') || '—') + '</td>';
              html += '<td data-label="Assigned Rate (KRW/hr)"><input class="inline-input num app-rate-input" type="number" min="0" step="500" data-service-id="' + esc(svc.service_id) + '" value="' + esc(rateVal) + '" /></td>';
              html += '</tr>';
            });
            html += '</tbody></table></div>';
          } else {
            html += '<div class="muted">No services selected.</div>';
          }
          html += '</div>';

          html += '<div><label class="label">Reviewer Note (required for Changes Requested)</label>';
          html += '<textarea class="textarea app-note-input" placeholder="Feedback for applicant or internal approval note...">' + esc(app.reviewer_note || '') + '</textarea></div>';
          html += '<div class="actions-row">';
          html += '<button class="btn" data-app-action="processing" data-app-id="' + esc(app.id) + '" type="button">Mark Processing</button>';
          html += '<button class="btn btn-success" data-app-action="approved" data-app-id="' + esc(app.id) + '" type="button">Approve &amp; Assign Rates</button>';
          html += '<button class="btn" data-app-action="changes_requested" data-app-id="' + esc(app.id) + '" type="button">Request Changes</button>';
          html += '<button class="btn btn-danger" data-app-action="rejected" data-app-id="' + esc(app.id) + '" type="button">Reject</button>';
          html += '</div></article>';
        });
        return html;
      }

      function renderChangeRequestsTab() {
        const statuses = ['pending', 'all', 'approved', 'changes_requested', 'rejected'];
        const filtered = state.changeFilter === 'all'
          ? state.changeRequests
          : state.changeRequests.filter(function (r) { return r.status === state.changeFilter; });

        let html = '<div class="toolbar"><div class="filter-row">';
        statuses.forEach(function (st) {
          html += '<button class="chip ' + (state.changeFilter === st ? 'active' : '') + '" data-change-filter="' + st + '" type="button">' + esc(st.replace(/_/g, ' ')) + '</button>';
        });
        html += '</div><div class="muted">' + filtered.length + ' request' + (filtered.length === 1 ? '' : 's') + '</div></div>';

        if (!filtered.length) {
          return html + '<div class="empty-state">No assistant change requests match this filter.</div>';
        }

        filtered.forEach(function (req) {
          const prev = req.previous_data || {};
          const prop = req.proposed_data || {};
          const keys = Array.from(new Set(Object.keys(prev).concat(Object.keys(prop))));
          const assistantName = req.assistant ? req.assistant.display_name : req.profile_id;

          html += '<article class="panel-card" data-change-id="' + esc(req.id) + '">';
          html += '<div class="card-header"><div>';
          html += '<h3 class="card-title">' + esc(assistantName) + ' · ' + esc(CHANGE_LABELS[req.change_type] || req.change_type) + ' ' + badge(req.status) + '</h3>';
          html += '<div class="card-meta">Submitted: ' + esc(fmtDate(req.created_at)) + (req.reviewed_at ? ' · Reviewed: ' + esc(fmtDate(req.reviewed_at)) : '') + '</div>';
          html += '</div></div>';

          html += '<div class="kv" style="margin-bottom:10px;"><strong>Assistant explanation:</strong> ' + esc(req.explanation) + '</div>';

          html += '<div class="diff-table"><table class="responsive-table"><thead><tr><th style="width:22%;">Field</th><th style="width:39%;">Current (Old)</th><th style="width:39%;">Proposed (New)</th></tr></thead><tbody>';
          keys.forEach(function (key) {
            html += '<tr>';
            html += '<td data-label="Field"><strong>' + esc(FIELD_LABELS[key] || key) + '</strong></td>';
            if (key === 'avatar_url') {
              const renderAvatarCell = function (val) {
                if (typeof val !== 'string' || !val.trim()) return '—';
                const trimmed = val.trim();
                const src = trimmed.indexOf('private-avatar:') === 0
                  ? '/api/avatar-preview?ref=' + encodeURIComponent(trimmed)
                  : ((trimmed.slice(0, 8).toLowerCase() === 'https://' || trimmed.slice(0, 7).toLowerCase() === 'http://') ? trimmed : '');
                if (!src) return esc(trimmed);
                const label = trimmed.indexOf('private-avatar:') === 0 ? 'Private upload (pending approval)' : 'Published active photo';
                return '<div style="display:flex;align-items:center;gap:10px;"><img class="applicant-avatar" src="' + esc(src) + '" alt="Headshot" /><span>' + esc(label) + '</span></div>';
              };
              html += '<td data-label="Current (Old)" class="diff-old">' + renderAvatarCell(prev[key]) + '</td>';
              html += '<td data-label="Proposed (New)" class="diff-new">' + renderAvatarCell(prop[key]) + '</td>';
            } else {
              html += '<td data-label="Current (Old)" class="diff-old" style="white-space:pre-line;">' + esc(formatDiffValue(key, prev[key])) + '</td>';
              html += '<td data-label="Proposed (New)" class="diff-new" style="white-space:pre-line;">' + esc(formatDiffValue(key, prop[key])) + '</td>';
            }
            html += '</tr>';
          });
          html += '</tbody></table></div>';

          if (req.status !== 'approved' && req.change_type === 'services' && Array.isArray(prop.services) && prop.services.length) {
            html += '<div class="detail-box" style="margin-bottom:12px;"><h4>Admin-Assigned Hourly Rates (KRW/hr)</h4>';
            html += '<div class="inline-table-wrap"><table class="responsive-table"><thead><tr><th>Service</th><th>Modes</th><th>Assigned Rate (KRW/hr)</th></tr></thead><tbody>';
            prop.services.forEach(function (svc) {
              const sid = svc.service_id;
              const name = state.serviceNames[sid] || sid;
              const existingRate = state.helperServiceRates[req.profile_id + ':' + sid];
              const fallbackRate = typeof svc.price_krw === 'number' ? svc.price_krw : (existingRate != null ? existingRate : (state.serviceDefaults[sid] || 20000));
              html += '<tr>';
              html += '<td data-label="Service"><strong>' + esc(name) + '</strong></td>';
              html += '<td data-label="Modes">' + esc(fmtModes(svc.meeting_modes)) + '</td>';
              html += '<td data-label="Assigned Rate (KRW/hr)"><input class="inline-input num cr-rate-input" type="number" min="0" step="500" data-service-id="' + esc(sid) + '" value="' + esc(fallbackRate) + '" /></td>';
              html += '</tr>';
            });
            html += '</tbody></table></div></div>';
          }

          if (req.status !== 'approved') {
            html += '<div><label class="label">Reviewer Note</label>';
            html += '<textarea class="textarea change-note-input" placeholder="Optional note (required for Changes Requested)...">' + esc(req.reviewer_note || '') + '</textarea></div>';
            html += '<div class="actions-row">';
            html += '<button class="btn btn-success" data-change-action="approved" data-change-id="' + esc(req.id) + '" type="button">Approve &amp; Apply</button>';
            html += '<button class="btn" data-change-action="changes_requested" data-change-id="' + esc(req.id) + '" type="button">Request Changes</button>';
            html += '<button class="btn btn-danger" data-change-action="rejected" data-change-id="' + esc(req.id) + '" type="button">Reject</button>';
            html += '</div>';
          } else if (req.reviewer_note) {
            html += '<div class="kv muted"><strong>Reviewer note:</strong> ' + esc(req.reviewer_note) + '</div>';
          }
          html += '</article>';
        });
        return html;
      }

      function renderAssistantsTab() {
        const statuses = ['all', 'active', 'approved_setup_required', 'suspended', 'submitted', 'processing'];
        const filtered = state.assistantFilter === 'all'
          ? state.assistants
          : state.assistants.filter(function (a) { return a.assistant_status === state.assistantFilter; });

        let html = '<div class="toolbar"><div class="filter-row">';
        statuses.forEach(function (st) {
          html += '<button class="chip ' + (state.assistantFilter === st ? 'active' : '') + '" data-assistant-filter="' + st + '" type="button">' + esc(st.replace(/_/g, ' ')) + '</button>';
        });
        html += '</div><div class="muted">' + filtered.length + ' assistant' + (filtered.length === 1 ? '' : 's') + '</div></div>';

        if (!filtered.length) {
          return html + '<div class="empty-state">No assistants match this filter.</div>';
        }

        filtered.forEach(function (asst) {
          const priv = asst.private_details || {};
          const offerings = asst.offerings || [];
          const isSuspended = asst.assistant_status === 'suspended' || !asst.is_active;

          html += '<article class="panel-card">';
          html += '<div class="card-header"><div>';
          html += '<h3 class="card-title">' + esc(asst.display_name) + ' ' + badge(asst.assistant_status) + (asst.is_active ? '' : ' ' + badge('inactive')) + '</h3>';
          html += '<div class="card-meta">' + esc(asst.public_area_label || asst.area || asst.city || '—') + ' · ' + esc(asst.operating_radius_km || 10) + ' km radius · Base rate: <span class="num">' + esc(krw(asst.hourly_rate_krw)) + '/hr</span> · Languages: ' + esc((asst.languages || []).join(', ')) + '</div>';
          html += '</div><div class="actions-row" style="margin-top:0;">';
          if (isSuspended) {
            html += '<button class="btn btn-success btn-sm" data-asst-status="activate" data-asst-id="' + esc(asst.id) + '" type="button">Activate</button>';
          } else {
            html += '<button class="btn btn-danger btn-sm" data-asst-status="suspend" data-asst-id="' + esc(asst.id) + '" type="button">Suspend</button>';
          }
          html += '</div></div>';

          html += '<div class="detail-grid">';
          html += '<div class="detail-box"><h4>Private Contact</h4>';
          html += '<div class="kv"><strong>Method:</strong> ' + esc(priv.preferred_contact_method || '—') + ' · ' + esc(priv.preferred_contact_handle || '—') + '</div>';
          html += '<div class="kv"><strong>Address:</strong> ' + esc(priv.private_korean_address || '—') + '</div>';
          html += '</div>';
          html += '<div class="detail-box"><h4>Payout Account</h4>';
          html += '<div class="kv"><strong>Bank:</strong> ' + esc(priv.payout_bank_name || '—') + '</div>';
          html += '<div class="kv"><strong>Holder:</strong> ' + esc(priv.payout_account_holder || '—') + '</div>';
          html += '<div class="kv num"><strong>Account:</strong> ' + esc(priv.payout_account_number || '—') + '</div>';
          html += '</div></div>';

          if (offerings.length) {
            html += '<div class="inline-table-wrap"><table class="responsive-table"><thead><tr><th>Service</th><th>Modes</th><th>Status</th><th>Hourly Rate (KRW)</th><th>Action</th></tr></thead><tbody>';
            offerings.forEach(function (off) {
              html += '<tr>';
              html += '<td data-label="Service"><strong>' + esc(off.service_name) + '</strong></td>';
              html += '<td data-label="Modes">' + esc(fmtModes(off.meeting_modes)) + '</td>';
              html += '<td data-label="Status">' + badge(off.is_active ? 'active' : 'inactive') + '</td>';
              html += '<td data-label="Hourly Rate (KRW)"><input class="inline-input num" type="number" min="0" step="500" id="rate-' + esc(asst.id) + '-' + esc(off.service_id) + '" value="' + esc(off.price_krw) + '" /></td>';
              html += '<td data-label="Action"><button class="btn btn-primary btn-sm" data-save-rate="1" data-asst-id="' + esc(asst.id) + '" data-service-id="' + esc(off.service_id) + '" type="button">Save Rate</button></td>';
              html += '</tr>';
            });
            html += '</tbody></table></div>';
          } else {
            html += '<div class="muted">No service offerings assigned yet.</div>';
          }
          html += '</article>';
        });
        return html;
      }

      function renderServicesTab() {
        let html = '<div class="toolbar"><div class="muted">' + state.services.length + ' service' + (state.services.length === 1 ? '' : 's') + ' (active &amp; inactive)</div>';
        html += '<button class="btn btn-primary" id="new-service-btn" type="button">+ New Service</button></div>';

        if (!state.services.length) {
          return html + '<div class="empty-state">No services configured yet.</div>';
        }

        html += '<div class="table-wrap"><table><thead><tr><th>Service</th><th>Category</th><th>Default / Range (KRW/hr)</th><th>Duration</th><th>Order</th><th>Status</th><th>Actions</th></tr></thead><tbody>';
        state.services.forEach(function (svc) {
          html += '<tr>';
          html += '<td><strong>' + esc(svc.name) + '</strong><div class="card-meta">' + esc(svc.slug) + ' · ' + esc(svc.icon_name) + '</div><div class="card-meta">' + esc(svc.description) + '</div></td>';
          html += '<td>' + esc(svc.category) + '</td>';
          html += '<td class="num"><strong>' + esc(krw(svc.default_hourly_rate_krw)) + '</strong><div class="card-meta">' + esc(krw(svc.min_hourly_rate_krw)) + ' – ' + esc(krw(svc.max_hourly_rate_krw)) + '</div></td>';
          html += '<td class="num">' + esc(svc.default_duration_minutes) + ' min</td>';
          html += '<td class="num">' + esc(svc.sort_order) + '</td>';
          html += '<td>' + badge(svc.is_active ? 'active' : 'inactive') + '</td>';
          html += '<td style="white-space:nowrap;">';
          html += '<button class="btn btn-sm" data-edit-service="' + esc(svc.id) + '" type="button">Edit</button> ';
          html += '<button class="btn btn-sm ' + (svc.is_active ? 'btn-danger' : 'btn-success') + '" data-toggle-service="' + esc(svc.id) + '" data-next-active="' + (svc.is_active ? '0' : '1') + '" type="button">' + (svc.is_active ? 'Deactivate' : 'Activate') + '</button>';
          html += '</td></tr>';
        });
        html += '</tbody></table></div>';
        return html;
      }

      function renderBookingsTab() {
        const bf = state.bookingFilters;
        const filtered = state.bookings.filter(function (b) {
          if (bf.status !== 'all' && b.status !== bf.status) return false;
          if (bf.payment_status !== 'all' && b.payment_status !== bf.payment_status) return false;
          if (bf.payout_status !== 'all' && b.payout_status !== bf.payout_status) return false;
          if (bf.refund_status !== 'all' && b.refund_status !== bf.refund_status) return false;
          return true;
        });

        let html = '<div class="toolbar"><div class="filter-row">';
        html += '<select class="select" style="width:auto;" id="bf-status">' + ['all', 'pending', 'confirmed', 'in_progress', 'completed', 'cancelled', 'declined'].map(function (v) { return '<option value="' + v + '"' + (bf.status === v ? ' selected' : '') + '>Booking: ' + v + '</option>'; }).join('') + '</select>';
        html += '<select class="select" style="width:auto;" id="bf-payment">' + ['all', 'pending', 'confirmed', 'failed', 'refunded'].map(function (v) { return '<option value="' + v + '"' + (bf.payment_status === v ? ' selected' : '') + '>Payment: ' + v + '</option>'; }).join('') + '</select>';
        html += '<select class="select" style="width:auto;" id="bf-payout">' + ['all', 'pending', 'eligible', 'completed', 'not_applicable'].map(function (v) { return '<option value="' + v + '"' + (bf.payout_status === v ? ' selected' : '') + '>Payout: ' + v + '</option>'; }).join('') + '</select>';
        html += '<select class="select" style="width:auto;" id="bf-refund">' + ['all', 'none', 'requested', 'refunded'].map(function (v) { return '<option value="' + v + '"' + (bf.refund_status === v ? ' selected' : '') + '>Refund: ' + v + '</option>'; }).join('') + '</select>';
        html += '</div><div class="muted">' + filtered.length + ' booking' + (filtered.length === 1 ? '' : 's') + '</div></div>';

        if (!filtered.length) {
          return html + '<div class="empty-state">No bookings match the selected filters.</div>';
        }

        html += '<div class="table-wrap"><table><thead><tr><th>Reference &amp; Schedule</th><th>Parties &amp; Service</th><th>Amount Split (KRW)</th><th>Status</th><th>Assistant Payout Bank</th><th>Actions</th></tr></thead><tbody>';
        filtered.forEach(function (b) {
          const canVerifyPayment = b.payment_status === 'pending' || b.payment_status === 'failed';
          const canCompletePayout = b.status === 'completed' && b.payment_status === 'confirmed' && b.payout_status !== 'completed' && b.payout_status !== 'not_applicable';
          const canRefund = (b.payment_status === 'confirmed' || b.refund_status === 'requested') && b.refund_status !== 'refunded' && b.payout_status !== 'completed';
          const payoutInfo = b.assistant_payout_details;

          html += '<tr>';
          html += '<td><strong class="num">' + esc(b.reference_code) + '</strong><div class="card-meta">' + esc(fmtDate(b.scheduled_start)) + '</div><div class="card-meta num">' + esc(b.duration_minutes) + ' min · ' + esc(String(b.meeting_mode || '').replace(/_/g, ' ')) + '</div></td>';
          html += '<td><div><strong>Client:</strong> ' + esc(b.client_name) + '</div><div><strong>Assistant:</strong> ' + esc(b.assistant_name) + '</div><div class="card-meta">' + esc(b.service_name) + '</div></td>';
          html += '<td class="num"><div><strong>Total: ' + esc(krw(b.quoted_price_krw)) + '</strong></div><div class="card-meta">Fee (' + esc((b.commission_rate_bps / 100).toFixed(1)) + '%): ' + esc(krw(b.commission_amount_krw)) + '</div><div class="card-meta" style="color:#166534; font-weight:700;">Payout: ' + esc(krw(b.assistant_payout_krw)) + '</div></td>';
          html += '<td><div>' + badge(b.status) + '</div><div style="margin-top:4px;">Pay: ' + badge(b.payment_status) + '</div><div style="margin-top:4px;">Payout: ' + badge(b.payout_status) + '</div>' + (b.refund_status && b.refund_status !== 'none' ? '<div style="margin-top:4px;">Refund: ' + badge(b.refund_status) + '</div>' : '') + '</td>';
          html += '<td>';
          if (payoutInfo && (payoutInfo.payout_bank_name || payoutInfo.payout_account_number)) {
            html += '<div><strong>' + esc(payoutInfo.payout_bank_name || '—') + '</strong></div>';
            html += '<div class="card-meta">' + esc(payoutInfo.payout_account_holder || '—') + '</div>';
            html += '<div class="card-meta num">' + esc(payoutInfo.payout_account_number || '—') + '</div>';
          } else {
            html += '<span class="muted">No payout bank on file</span>';
          }
          html += '</td>';
          html += '<td><div class="actions-row" style="margin-top:0; flex-direction:column; align-items:stretch;">';
          if (canVerifyPayment) {
            html += '<button class="btn btn-primary btn-sm" data-booking-action="verify-payment" data-booking-id="' + esc(b.id) + '" type="button">Verify Payment</button>';
          }
          if (canCompletePayout) {
            html += '<button class="btn btn-success btn-sm" data-booking-action="complete-payout" data-booking-id="' + esc(b.id) + '" type="button">Complete Payout</button>';
          }
          if (canRefund) {
            html += '<button class="btn btn-danger btn-sm" data-booking-action="mark-refunded" data-booking-id="' + esc(b.id) + '" type="button">Mark Refunded</button>';
          }
          if (!canVerifyPayment && !canCompletePayout && !canRefund) {
            html += '<span class="muted" style="font-size:12px;">No pending action</span>';
          }
          html += '</div></td></tr>';
        });
        html += '</tbody></table></div>';
        return html;
      }

      function renderSettingsTab() {
        const s = state.settings;
        if (!s) return '<div class="empty-state">Platform settings could not be loaded.</div>';
        const pct = (Number(s.commission_rate_bps || 0) / 100).toFixed(2);
        const bankConfigured = Boolean(
          String(s.bank_name || '').trim() &&
          String(s.bank_account_holder || '').trim() &&
          String(s.bank_account_number || '').trim()
        );
        return (
          '<form class="panel-card" id="settings-form" style="max-width:680px;">' +
          '<h3 class="card-title" style="margin-bottom:4px;">Manual Bank Transfer &amp; Commission Settings</h3>' +
          '<p class="card-meta" style="margin-bottom:14px;">Shown to clients on booking transfer instructions. Last updated: ' + esc(fmtDate(s.updated_at)) + '</p>' +
          (!bankConfigured
            ? '<div class="warn-box">Bank transfer details are not yet configured. Clients can still submit bookings and will see an unavailable notice instead of placeholder account details until real bank details are saved here.</div>'
            : '') +
          '<div class="form-grid">' +
          '<div><label class="label" for="set-bank">Bank Name</label><input class="input" id="set-bank" placeholder="e.g. Shinhan Bank" value="' + esc(s.bank_name || '') + '" required /></div>' +
          '<div><label class="label" for="set-holder">Account Holder</label><input class="input" id="set-holder" placeholder="Official K-Assist account holder" value="' + esc(s.bank_account_holder || '') + '" required /></div>' +
          '<div><label class="label" for="set-account">Account Number</label><input class="input num" id="set-account" placeholder="Enter real bank account number" value="' + esc(s.bank_account_number || '') + '" required /></div>' +
          '<div><label class="label" for="set-bps">Platform Commission (bps, 1500 = 15%)</label><input class="input num" id="set-bps" type="number" min="0" max="10000" step="50" value="' + esc(s.commission_rate_bps) + '" required /><div class="card-meta" id="bps-preview">' + esc(pct) + '% commission / ' + esc((100 - Number(pct)).toFixed(2)) + '% assistant payout</div></div>' +
          '<div class="form-full"><label class="label" for="set-note">Client Transfer Note</label><textarea class="textarea" id="set-note" placeholder="Include your booking reference code as the transfer memo." required>' + esc(s.bank_transfer_note || '') + '</textarea></div>' +
          '</div>' +
          '<div class="actions-row" style="margin-top:16px;"><button class="btn btn-primary" type="submit">Save Bank Settings</button></div>' +
          '</form>'
        );
      }

      function renderActiveTab() {
        document.querySelectorAll('.tab-btn').forEach(function (btn) {
          btn.classList.toggle('active', btn.getAttribute('data-tab') === state.activeTab);
        });
        const container = document.getElementById('tab-content');
        if (state.activeTab === 'applications') container.innerHTML = renderApplicationsTab();
        else if (state.activeTab === 'change-requests') container.innerHTML = renderChangeRequestsTab();
        else if (state.activeTab === 'assistants') container.innerHTML = renderAssistantsTab();
        else if (state.activeTab === 'services') container.innerHTML = renderServicesTab();
        else if (state.activeTab === 'bookings') container.innerHTML = renderBookingsTab();
        else if (state.activeTab === 'settings') container.innerHTML = renderSettingsTab();
        bindTabEvents();
      }

      function openServiceModal(service) {
        document.getElementById('service-modal-title').textContent = service ? 'Edit Service' : 'New Service';
        document.getElementById('svc-id').value = service ? service.id : '';
        document.getElementById('svc-name').value = service ? service.name : '';
        document.getElementById('svc-slug').value = service ? service.slug : '';
        document.getElementById('svc-category').value = service ? service.category : '';
        document.getElementById('svc-icon').value = service ? service.icon_name : 'Briefcase';
        document.getElementById('svc-description').value = service ? service.description : '';
        document.getElementById('svc-default-rate').value = service ? service.default_hourly_rate_krw : 20000;
        document.getElementById('svc-min-rate').value = service ? service.min_hourly_rate_krw : 15000;
        document.getElementById('svc-max-rate').value = service ? service.max_hourly_rate_krw : 35000;
        document.getElementById('svc-duration').value = service ? service.default_duration_minutes : 60;
        document.getElementById('svc-sort').value = service ? service.sort_order : 0;
        document.getElementById('svc-active').checked = service ? Boolean(service.is_active) : true;
        document.getElementById('service-modal-backdrop').classList.add('open');
      }

      function closeServiceModal() {
        document.getElementById('service-modal-backdrop').classList.remove('open');
      }

      function bindTabEvents() {
        const root = document.getElementById('tab-content');

        root.querySelectorAll('[data-app-filter]').forEach(function (el) {
          el.addEventListener('click', function () {
            state.appFilter = el.getAttribute('data-app-filter');
            renderActiveTab();
          });
        });

        root.querySelectorAll('[data-app-action]').forEach(function (btn) {
          btn.addEventListener('click', async function () {
            const appId = btn.getAttribute('data-app-id');
            const action = btn.getAttribute('data-app-action');
            const card = btn.closest('article.panel-card');
            const noteInput = card ? card.querySelector('.app-note-input') : null;
            const note = noteInput ? noteInput.value.trim() : '';
            if (action === 'changes_requested' && !note) {
              showToast('Enter a reviewer note before requesting changes.', true);
              return;
            }
            const payload = { action: action, reviewer_note: note };
            if (action === 'approved' && card) {
              const rates = {};
              card.querySelectorAll('.app-rate-input').forEach(function (inp) {
                const sid = inp.getAttribute('data-service-id');
                if (sid && inp.value !== '') rates[sid] = Number(inp.value);
              });
              payload.service_rates = rates;
            }
            btn.disabled = true;
            try {
              await apiFetch('/api/applications/' + encodeURIComponent(appId) + '/review', { method: 'POST', body: payload });
              showToast('Application updated to ' + action.replace(/_/g, ' ') + '.', false);
              await loadAllData({ preserveToast: true });
            } catch (err) {
              showToast(err.message, true);
              btn.disabled = false;
            }
          });
        });

        root.querySelectorAll('[data-change-filter]').forEach(function (el) {
          el.addEventListener('click', function () {
            state.changeFilter = el.getAttribute('data-change-filter');
            renderActiveTab();
          });
        });

        root.querySelectorAll('[data-change-action]').forEach(function (btn) {
          btn.addEventListener('click', async function () {
            const reqId = btn.getAttribute('data-change-id');
            const action = btn.getAttribute('data-change-action');
            const card = btn.closest('article.panel-card');
            const noteInput = card ? card.querySelector('.change-note-input') : null;
            const note = noteInput ? noteInput.value.trim() : '';
            if (action === 'changes_requested' && !note) {
              showToast('Enter a reviewer note before requesting changes.', true);
              return;
            }
            const payload = { action: action, reviewer_note: note };
            if (action === 'approved' && card) {
              const rateInputs = card.querySelectorAll('.cr-rate-input');
              if (rateInputs.length) {
                const rates = {};
                rateInputs.forEach(function (inp) {
                  const sid = inp.getAttribute('data-service-id');
                  if (sid && inp.value !== '') rates[sid] = Number(inp.value);
                });
                payload.service_rates = rates;
              }
            }
            btn.disabled = true;
            try {
              await apiFetch('/api/change-requests/' + encodeURIComponent(reqId) + '/review', {
                method: 'POST',
                body: payload
              });
              showToast('Change request marked ' + action.replace(/_/g, ' ') + '.', false);
              await loadAllData({ preserveToast: true });
            } catch (err) {
              showToast(err.message, true);
              btn.disabled = false;
            }
          });
        });

        root.querySelectorAll('[data-assistant-filter]').forEach(function (el) {
          el.addEventListener('click', function () {
            state.assistantFilter = el.getAttribute('data-assistant-filter');
            renderActiveTab();
          });
        });

        root.querySelectorAll('[data-asst-status]').forEach(function (btn) {
          btn.addEventListener('click', async function () {
            const id = btn.getAttribute('data-asst-id');
            const action = btn.getAttribute('data-asst-status');
            btn.disabled = true;
            try {
              await apiFetch('/api/assistants/' + encodeURIComponent(id) + '/status', {
                method: 'PATCH',
                body: { action: action }
              });
              showToast('Assistant ' + (action === 'activate' ? 'activated' : 'suspended') + '.', false);
              await loadAllData({ preserveToast: true });
            } catch (err) {
              showToast(err.message, true);
              btn.disabled = false;
            }
          });
        });

        root.querySelectorAll('[data-save-rate]').forEach(function (btn) {
          btn.addEventListener('click', async function () {
            const asstId = btn.getAttribute('data-asst-id');
            const svcId = btn.getAttribute('data-service-id');
            const inp = document.getElementById('rate-' + asstId + '-' + svcId);
            const rate = inp ? Number(inp.value) : NaN;
            if (!Number.isInteger(rate) || rate < 0) {
              showToast('Enter a whole non-negative KRW amount.', true);
              return;
            }
            btn.disabled = true;
            try {
              await apiFetch('/api/assistants/' + encodeURIComponent(asstId) + '/services/' + encodeURIComponent(svcId), {
                method: 'PATCH',
                body: { price_krw: rate }
              });
              showToast('Service hourly rate updated.', false);
              await loadAllData({ preserveToast: true });
            } catch (err) {
              showToast(err.message, true);
              btn.disabled = false;
            }
          });
        });

        const newSvcBtn = document.getElementById('new-service-btn');
        if (newSvcBtn) {
          newSvcBtn.addEventListener('click', function () { openServiceModal(null); });
        }

        root.querySelectorAll('[data-edit-service]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            const id = btn.getAttribute('data-edit-service');
            const svc = state.services.find(function (s) { return s.id === id; });
            if (svc) openServiceModal(svc);
          });
        });

        root.querySelectorAll('[data-toggle-service]').forEach(function (btn) {
          btn.addEventListener('click', async function () {
            const id = btn.getAttribute('data-toggle-service');
            const nextActive = btn.getAttribute('data-next-active') === '1';
            btn.disabled = true;
            try {
              await apiFetch('/api/services/' + encodeURIComponent(id), {
                method: 'PATCH',
                body: { is_active: nextActive }
              });
              showToast('Service ' + (nextActive ? 'activated' : 'deactivated') + '.', false);
              await loadAllData({ preserveToast: true });
            } catch (err) {
              showToast(err.message, true);
              btn.disabled = false;
            }
          });
        });

        ['bf-status', 'bf-payment', 'bf-payout', 'bf-refund'].forEach(function (id) {
          const sel = document.getElementById(id);
          if (!sel) return;
          sel.addEventListener('change', function () {
            state.bookingFilters.status = document.getElementById('bf-status').value;
            state.bookingFilters.payment_status = document.getElementById('bf-payment').value;
            state.bookingFilters.payout_status = document.getElementById('bf-payout').value;
            state.bookingFilters.refund_status = document.getElementById('bf-refund').value;
            renderActiveTab();
          });
        });

        root.querySelectorAll('[data-booking-action]').forEach(function (btn) {
          btn.addEventListener('click', async function () {
            const id = btn.getAttribute('data-booking-id');
            const action = btn.getAttribute('data-booking-action');
            btn.disabled = true;
            try {
              await apiFetch('/api/bookings/' + encodeURIComponent(id) + '/' + action, { method: 'POST', body: {} });
              showToast('Booking updated (' + action.replace(/-/g, ' ') + ').', false);
              await loadAllData({ preserveToast: true });
            } catch (err) {
              showToast(err.message, true);
              btn.disabled = false;
            }
          });
        });

        const settingsForm = document.getElementById('settings-form');
        if (settingsForm) {
          const bpsInput = document.getElementById('set-bps');
          const bpsPreview = document.getElementById('bps-preview');
          if (bpsInput && bpsPreview) {
            bpsInput.addEventListener('input', function () {
              const bps = Number(bpsInput.value || 0);
              const pct = (bps / 100).toFixed(2);
              bpsPreview.textContent = pct + '% commission / ' + (100 - Number(pct)).toFixed(2) + '% assistant payout';
            });
          }
          settingsForm.addEventListener('submit', async function (event) {
            event.preventDefault();
            try {
              await apiFetch('/api/platform-settings', {
                method: 'PATCH',
                body: {
                  bank_name: document.getElementById('set-bank').value.trim(),
                  bank_account_holder: document.getElementById('set-holder').value.trim(),
                  bank_account_number: document.getElementById('set-account').value.trim(),
                  bank_transfer_note: document.getElementById('set-note').value.trim(),
                  commission_rate_bps: Number(document.getElementById('set-bps').value)
                }
              });
              showToast('Bank transfer and commission settings saved.', false);
              await loadAllData({ preserveToast: true });
            } catch (err) {
              showToast(err.message, true);
            }
          });
        }
      }

      document.querySelectorAll('.tab-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.activeTab = btn.getAttribute('data-tab');
          window.location.hash = 'tab=' + state.activeTab;
          renderActiveTab();
        });
      });

      document.getElementById('refresh-all-btn').addEventListener('click', function () {
        void loadAllData();
      });

      document.getElementById('logout-btn').addEventListener('click', async function () {
        try {
          await apiFetch('/api/auth/logout', { method: 'POST', body: {} });
        } finally {
          window.location.replace('/');
        }
      });

      document.getElementById('service-modal-close').addEventListener('click', closeServiceModal);
      document.getElementById('service-modal-cancel').addEventListener('click', closeServiceModal);
      document.getElementById('service-form').addEventListener('submit', async function (event) {
        event.preventDefault();
        const id = document.getElementById('svc-id').value;
        const payload = {
          name: document.getElementById('svc-name').value.trim(),
          slug: document.getElementById('svc-slug').value.trim().toLowerCase(),
          category: document.getElementById('svc-category').value.trim(),
          icon_name: document.getElementById('svc-icon').value.trim(),
          description: document.getElementById('svc-description').value.trim(),
          default_hourly_rate_krw: Number(document.getElementById('svc-default-rate').value),
          min_hourly_rate_krw: Number(document.getElementById('svc-min-rate').value),
          max_hourly_rate_krw: Number(document.getElementById('svc-max-rate').value),
          default_duration_minutes: Number(document.getElementById('svc-duration').value),
          sort_order: Number(document.getElementById('svc-sort').value),
          is_active: document.getElementById('svc-active').checked
        };
        try {
          if (id) {
            await apiFetch('/api/services/' + encodeURIComponent(id), { method: 'PATCH', body: payload });
            showToast('Service updated.', false);
          } else {
            await apiFetch('/api/services', { method: 'POST', body: payload });
            showToast('Service created.', false);
          }
          closeServiceModal();
          await loadAllData({ preserveToast: true });
        } catch (err) {
          showToast(err.message, true);
        }
      });

      const hashMatch = window.location.hash.match(/tab=([a-z-]+)/);
      if (hashMatch && ['applications', 'change-requests', 'assistants', 'services', 'bookings', 'settings'].includes(hashMatch[1])) {
        state.activeTab = hashMatch[1];
      }

      void loadAllData();
    })();
  </script>
</body>
</html>`;
}
