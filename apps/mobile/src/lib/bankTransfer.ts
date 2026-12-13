export type PlatformBankSettings = {
  bankName: string;
  accountHolder: string;
  accountNumber: string;
  note: string;
  commissionRateBps: number;
};

export const BANK_TRANSFER_DETAILS: PlatformBankSettings = {
  bankName: 'KB Kookmin Bank',
  accountHolder: 'K-Assist Korea (Demo)',
  accountNumber: '123401-04-567890',
  note: 'Include your booking code as the transfer memo. Toss Payments is coming soon.',
  commissionRateBps: 1500,
};
