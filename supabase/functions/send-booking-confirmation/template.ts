export type MeetingMode = 'in_person' | 'video' | 'chat';

export type BookingConfirmationEmailData = {
  referenceCode: string;
  serviceName: string;
  helperName: string;
  helperArea: string;
  scheduledStart: string;
  scheduledEnd: string;
  meetingMode: MeetingMode;
  meetingLocation?: string | null;
  seekerNotes?: string | null;
  quotedPriceKrw: number;
};

export type RenderedConfirmationEmail = {
  subject: string;
  html: string;
  text: string;
};

export const BANK_TRANSFER_DETAILS = {
  bankName: 'KB Kookmin Bank',
  accountHolder: 'K-Assist Korea (Demo)',
  accountNumber: '123401-04-567890',
  note: 'Include your booking code as the transfer memo. Toss Payments is coming soon.',
} as const;

const KST_TIME_ZONE = 'Asia/Seoul';

const KST_DATE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  timeZone: KST_TIME_ZONE,
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

const KST_TIME_FORMATTER = new Intl.DateTimeFormat('en-US', {
  timeZone: KST_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function formatKrw(amount: number): string {
  const rounded = Math.round(amount);
  const sign = rounded < 0 ? '-' : '';
  const digits = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${sign}₩${digits}`;
}

export function formatKstDate(iso: string): string {
  return KST_DATE_FORMATTER.format(new Date(iso));
}

export function formatKstTimeRange(startIso: string, endIso: string): string {
  const start = KST_TIME_FORMATTER.format(new Date(startIso));
  const end = KST_TIME_FORMATTER.format(new Date(endIso));
  return `${start} – ${end} KST`;
}

export function formatMeetingMode(mode: MeetingMode): string {
  switch (mode) {
    case 'in_person':
      return 'In person';
    case 'video':
      return 'Video call';
    case 'chat':
      return 'Chat';
  }
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildBookingConfirmationEmail(
  data: BookingConfirmationEmailData,
): RenderedConfirmationEmail {
  const referenceCode = data.referenceCode.trim();
  const dateLabel = formatKstDate(data.scheduledStart);
  const timeRange = formatKstTimeRange(data.scheduledStart, data.scheduledEnd);
  const meetingModeLabel = formatMeetingMode(data.meetingMode);
  const meetingLocation =
    data.meetingMode === 'in_person' ? data.meetingLocation?.trim() || null : null;
  const seekerNotes = data.seekerNotes?.trim() || null;
  const formattedAmount = formatKrw(data.quotedPriceKrw);
  const helperSummary = data.helperArea.trim()
    ? `${data.helperName} (${data.helperArea})`
    : data.helperName;

  const subject = `K-Assist booking confirmation (${referenceCode})`;

  const textLines: string[] = [
    'Your K-Assist reservation is confirmed.',
    '',
    `Booking reference: ${referenceCode}`,
    `Service: ${data.serviceName}`,
    `Helper: ${helperSummary}`,
    `Date: ${dateLabel}`,
    `Time: ${timeRange}`,
    `Meeting mode: ${meetingModeLabel}`,
  ];

  if (meetingLocation) {
    textLines.push(`Meeting spot: ${meetingLocation}`);
  }
  if (seekerNotes) {
    textLines.push(`Your notes: ${seekerNotes}`);
  }

  textLines.push(
    `Amount due: ${formattedAmount}`,
    '',
    'Bank transfer details',
    `Bank: ${BANK_TRANSFER_DETAILS.bankName}`,
    `Account holder: ${BANK_TRANSFER_DETAILS.accountHolder}`,
    `Account number: ${BANK_TRANSFER_DETAILS.accountNumber}`,
    `Transfer memo: ${referenceCode}`,
    BANK_TRANSFER_DETAILS.note,
  );

  const text = textLines.join('\n');

  const detailRows: Array<{ label: string; value: string; preserveNewlines?: boolean }> = [
    { label: 'Booking reference', value: referenceCode },
    { label: 'Service', value: data.serviceName },
    { label: 'Helper', value: helperSummary },
    { label: 'Date', value: dateLabel },
    { label: 'Time', value: timeRange },
    { label: 'Meeting mode', value: meetingModeLabel },
  ];

  if (meetingLocation) {
    detailRows.push({ label: 'Meeting spot', value: meetingLocation });
  }
  if (seekerNotes) {
    detailRows.push({ label: 'Your notes', value: seekerNotes, preserveNewlines: true });
  }
  detailRows.push({ label: 'Amount due', value: formattedAmount });

  const detailRowsHtml = detailRows
    .map((row) => {
      const escapedValue = escapeHtml(row.value);
      const renderedValue = row.preserveNewlines
        ? escapedValue.replace(/\r?\n/g, '<br />')
        : escapedValue;
      return `<tr>
        <td style="padding:8px 0;color:#64748b;font-size:14px;vertical-align:top;width:150px;">${escapeHtml(row.label)}</td>
        <td style="padding:8px 0;color:#0f172a;font-size:14px;font-weight:600;vertical-align:top;">${renderedValue}</td>
      </tr>`;
    })
    .join('\n');

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:24px;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
    <div style="max-width:600px;margin:0 auto;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
      <div style="background-color:#0f172a;color:#ffffff;padding:24px;">
        <p style="margin:0 0 6px 0;font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#cbd5e1;">K-Assist Reservation</p>
        <h1 style="margin:0;font-size:22px;line-height:1.3;">Your booking is confirmed</h1>
        <p style="margin:8px 0 0 0;font-size:14px;color:#e2e8f0;">Reference code: <strong>${escapeHtml(referenceCode)}</strong></p>
      </div>
      <div style="padding:24px;">
        <table role="presentation" style="width:100%;border-collapse:collapse;">
          ${detailRowsHtml}
        </table>
        <div style="margin-top:24px;padding:16px;background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;">
          <h2 style="margin:0 0 12px 0;font-size:16px;color:#0f172a;">Bank transfer details</h2>
          <table role="presentation" style="width:100%;border-collapse:collapse;">
            <tr>
              <td style="padding:4px 0;color:#64748b;font-size:14px;width:150px;">Bank</td>
              <td style="padding:4px 0;color:#0f172a;font-size:14px;font-weight:600;">${escapeHtml(BANK_TRANSFER_DETAILS.bankName)}</td>
            </tr>
            <tr>
              <td style="padding:4px 0;color:#64748b;font-size:14px;">Account holder</td>
              <td style="padding:4px 0;color:#0f172a;font-size:14px;font-weight:600;">${escapeHtml(BANK_TRANSFER_DETAILS.accountHolder)}</td>
            </tr>
            <tr>
              <td style="padding:4px 0;color:#64748b;font-size:14px;">Account number</td>
              <td style="padding:4px 0;color:#0f172a;font-size:14px;font-weight:600;">${escapeHtml(BANK_TRANSFER_DETAILS.accountNumber)}</td>
            </tr>
            <tr>
              <td style="padding:4px 0;color:#64748b;font-size:14px;">Transfer memo</td>
              <td style="padding:4px 0;color:#0f172a;font-size:14px;font-weight:600;">${escapeHtml(referenceCode)}</td>
            </tr>
          </table>
          <p style="margin:12px 0 0 0;font-size:13px;color:#475569;">${escapeHtml(BANK_TRANSFER_DETAILS.note)}</p>
        </div>
      </div>
    </div>
  </body>
</html>`;

  return { subject, html, text };
}
