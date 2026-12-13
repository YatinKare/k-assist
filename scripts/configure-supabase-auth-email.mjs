import { readFileSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CONFIG_PATH = join(homedir(), '.config/k-assist/supabase.json');
const CONFIRMATION_SUBJECT = 'Your K-Assist verification code';
const RECOVERY_SUBJECT = 'Reset your K-Assist password';

export function loadAuthEmailTemplates(root = ROOT) {
  const confirmation = readFileSync(join(root, 'supabase/templates/confirmation.html'), 'utf8');
  const recovery = readFileSync(join(root, 'supabase/templates/recovery.html'), 'utf8');
  for (const [name, content] of Object.entries({ confirmation, recovery })) {
    if (!content.includes('{{ .Token }}')) throw new Error(`${name} template must include {{ .Token }}`);
    if (/localhost:3000/i.test(content)) throw new Error(`${name} template must not contain localhost:3000`);
  }
  return { confirmation, recovery };
}

export function buildTemplatePayload(templates = loadAuthEmailTemplates()) {
  return {
    site_url: 'https://k-assist.pages.dev',
    mailer_autoconfirm: false,
    mailer_allow_unverified_email_sign_ins: false,
    mailer_otp_length: 6,
    mailer_otp_exp: 3600,
    mailer_subjects_confirmation: CONFIRMATION_SUBJECT,
    mailer_templates_confirmation_content: templates.confirmation,
    mailer_subjects_recovery: RECOVERY_SUBJECT,
    mailer_templates_recovery_content: templates.recovery,
  };
}

export function buildSmtpPayload(env = process.env, { allowSandbox = false } = {}) {
  const resendApiKey = env.RESEND_API_KEY?.trim();
  const adminEmail = env.AUTH_SMTP_ADMIN_EMAIL?.trim();
  if (!resendApiKey) throw new Error('RESEND_API_KEY must be set before applying SMTP configuration.');
  if (!adminEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail)) {
    throw new Error('AUTH_SMTP_ADMIN_EMAIL must be a valid sender address on a Resend-verified domain.');
  }
  if (adminEmail.toLowerCase() === 'onboarding@resend.dev' && !allowSandbox) {
    throw new Error('onboarding@resend.dev is a sandbox sender and cannot deliver to external users. Verify a domain and use its sender address, or pass --allow-sandbox for testing.');
  }
  const verifiedDomain = env.AUTH_SMTP_VERIFIED_DOMAIN?.trim().toLowerCase();
  const senderDomain = adminEmail.split('@').at(-1).toLowerCase();
  if (verifiedDomain && senderDomain !== verifiedDomain && !senderDomain.endsWith(`.${verifiedDomain}`)) {
    throw new Error('AUTH_SMTP_ADMIN_EMAIL must use AUTH_SMTP_VERIFIED_DOMAIN, which must be verified in Resend.');
  }
  if (!verifiedDomain && adminEmail.toLowerCase() !== 'onboarding@resend.dev') {
    throw new Error('Set AUTH_SMTP_VERIFIED_DOMAIN to the domain verified in Resend before applying SMTP configuration.');
  }
  return {
    smtp_host: env.AUTH_SMTP_HOST?.trim() || 'smtp.resend.com',
    smtp_port: String(env.AUTH_SMTP_PORT?.trim() || '465'),
    smtp_user: env.AUTH_SMTP_USER?.trim() || 'resend',
    smtp_pass: resendApiKey,
    smtp_admin_email: adminEmail,
    smtp_sender_name: env.AUTH_SMTP_SENDER_NAME?.trim() || 'K-Assist',
    smtp_max_frequency: 60,
    rate_limit_email_sent: 30,
  };
}

export function redactPayload(payload) {
  return Object.fromEntries(Object.entries(payload).map(([key, value]) => [
    key,
    /pass|token|secret|key/i.test(key) ? (value ? '[REDACTED]' : value) : value,
  ]));
}

export function summarizeAuthEmailStatus(auth = {}) {
  const confirmation = auth.mailer_templates_confirmation_content ?? '';
  const recovery = auth.mailer_templates_recovery_content ?? '';
  const smtpConfigured = ['smtp_host', 'smtp_port', 'smtp_user', 'smtp_pass', 'smtp_admin_email']
    .every((key) => auth[key] !== null && auth[key] !== undefined && String(auth[key]).length > 0);
  const summary = {
    smtp_configured: smtpConfigured,
    smtp_host: auth.smtp_host ?? null,
    smtp_port: auth.smtp_port ?? null,
    smtp_user: auth.smtp_user ?? null,
    smtp_admin_email: auth.smtp_admin_email ?? null,
    smtp_sender_name: auth.smtp_sender_name ?? null,
    rate_limit_email_sent: auth.rate_limit_email_sent ?? null,
    smtp_max_frequency: auth.smtp_max_frequency ?? null,
    mailer_autoconfirm: auth.mailer_autoconfirm ?? null,
    mailer_otp_length: auth.mailer_otp_length ?? null,
    site_url: auth.site_url ?? null,
    confirmation_has_token: confirmation.includes('{{ .Token }}'),
    confirmation_has_localhost: /localhost:3000/i.test(confirmation),
    recovery_has_token: recovery.includes('{{ .Token }}'),
    recovery_has_localhost: /localhost:3000/i.test(recovery),
    missing: [],
  };
  const missing = [];
  if (!smtpConfigured) missing.push('custom SMTP configuration');
  if (Number(auth.rate_limit_email_sent) < 30) missing.push('rate_limit_email_sent >= 30');
  if (Number(auth.mailer_otp_length) !== 6) missing.push('mailer_otp_length = 6');
  if (/localhost|127\.0\.0\.1/i.test(String(auth.site_url ?? ''))) missing.push('production site_url');
  for (const [name, content] of [['confirmation', confirmation], ['recovery', recovery]]) {
    if (!content.includes('{{ .Token }}')) missing.push(`${name} template {{ .Token }}`);
    if (/localhost:3000/i.test(content)) missing.push(`${name} template localhost link`);
  }
  summary.missing = missing;
  return summary;
}

function parseArgs(args) {
  const known = new Set(['--check', '--apply-templates', '--apply-smtp', '--apply-all', '--dry-run', '--allow-sandbox']);
  for (const arg of args) if (!known.has(arg)) throw new Error(`Unknown argument: ${arg}`);
  const flags = new Set(args);
  const actions = ['--check', '--apply-templates', '--apply-smtp', '--apply-all'].filter((f) => flags.has(f));
  if (actions.length !== 1) {
    throw new Error('Choose exactly one of --check, --apply-templates, --apply-smtp, or --apply-all.');
  }
  return flags;
}

async function readApiErrorDetail(response) {
  try {
    const body = await response.json();
    if (body && typeof body.message === 'string' && body.message.trim()) {
      return ` ${body.message.trim()}`;
    }
  } catch {
    // Ignore unparseable response bodies.
  }
  return '';
}

async function main(args = process.argv.slice(2)) {
  if (existsSync(join(ROOT, '.env'))) process.loadEnvFile(join(ROOT, '.env'));
  const flags = parseArgs(args);
  let privateConfig = {};
  if (existsSync(CONFIG_PATH)) privateConfig = JSON.parse(readFileSync(CONFIG_PATH, 'utf8'));
  if (flags.has('--check')) {
    const { endpoint, accessToken } = managementSettings(privateConfig);
    const response = await fetch(endpoint, { headers: { Authorization: `Bearer ${accessToken}` } });
    if (!response.ok) throw new Error(`Management API GET failed with HTTP ${response.status}.${await readApiErrorDetail(response)}`);
    console.log(JSON.stringify(summarizeAuthEmailStatus(await response.json()), null, 2));
    return;
  }
  const allowSandbox = flags.has('--allow-sandbox');
  const payload = flags.has('--apply-all')
    ? { ...buildSmtpPayload(process.env, { allowSandbox }), ...buildTemplatePayload(loadAuthEmailTemplates()) }
    : flags.has('--apply-templates')
      ? buildTemplatePayload(loadAuthEmailTemplates())
      : buildSmtpPayload(process.env, { allowSandbox });
  if (flags.has('--dry-run')) {
    console.log(JSON.stringify(redactPayload(payload), null, 2));
    return;
  }
  const { endpoint, accessToken } = managementSettings(privateConfig);
  const response = await fetch(endpoint, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw new Error(`Management API PATCH failed with HTTP ${response.status}.${await readApiErrorDetail(response)}`);
  const target = flags.has('--apply-all') ? 'SMTP and templates' : flags.has('--apply-templates') ? 'templates' : 'SMTP';
  console.log(`Supabase Auth email ${target} configuration updated.`);
}

function managementSettings(privateConfig) {
  const projectRef = process.env.SUPABASE_PROJECT_REF || privateConfig.projectRef;
  const accessToken = process.env.SUPABASE_ACCESS_TOKEN || privateConfig.accessToken;
  if (!projectRef || !accessToken) throw new Error('Set SUPABASE_PROJECT_REF and SUPABASE_ACCESS_TOKEN in environment or ~/.config/k-assist/supabase.json.');
  return {
    endpoint: `https://api.supabase.com/v1/projects/${encodeURIComponent(projectRef)}/config/auth`,
    accessToken,
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  main().catch((error) => { console.error(error.message); process.exitCode = 1; });
}
