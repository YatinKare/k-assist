export type PlatformBankSettings = {
  bankName: string;
  accountHolder: string;
  accountNumber: string;
  note: string;
  commissionRateBps: number;
};

export type BankSettingsLoadResult =
  | { status: 'ready'; settings: PlatformBankSettings }
  | { status: 'unavailable'; reason: 'not_configured' | 'load_failed' };

const FAKE_DEMO_ACCOUNT_NUMBER = '123401-04-567890';

export function isConfiguredBankSettings(
  settings: Partial<PlatformBankSettings> | null | undefined,
): settings is PlatformBankSettings {
  if (!settings) return false;
  const bankName = settings.bankName?.trim() ?? '';
  const accountHolder = settings.accountHolder?.trim() ?? '';
  const accountNumber = settings.accountNumber?.trim() ?? '';
  if (!bankName || !accountHolder || !accountNumber) return false;
  if (accountNumber === FAKE_DEMO_ACCOUNT_NUMBER) return false;
  if (/\(demo\)/i.test(accountHolder)) return false;
  return true;
}
