import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BANK_TRANSFER_DETAILS,
  buildBookingConfirmationEmail,
  type BookingConfirmationEmailData,
} from './template.ts';

function createBaseBooking(
  overrides: Partial<BookingConfirmationEmailData> = {},
): BookingConfirmationEmailData {
  return {
    referenceCode: 'KA-849201',
    serviceName: 'ARC & Immigration Support',
    helperName: 'Ananya Sharma',
    helperArea: 'Haeundae, Busan',
    // 2026-12-11T16:00:00Z is 2026-12-12 01:00 KST (crosses UTC midnight)
    scheduledStart: '2026-12-11T16:00:00Z',
    scheduledEnd: '2026-12-11T17:30:00Z',
    meetingMode: 'in_person',
    meetingLocation: 'Haeundae Station Exit 5',
    seekerNotes: 'Bringing passport and lease contract.',
    quotedPriceKrw: 45000,
    ...overrides,
  };
}

describe('buildBookingConfirmationEmail', () => {
  it('formats subject, KST date/time, KRW amount, meeting spot, notes, and bank transfer details', () => {
    const rendered = buildBookingConfirmationEmail(createBaseBooking());

    assert.match(rendered.subject, /KA-849201/);

    // KST date & time range
    assert.match(rendered.text, /Sat, Dec 12, 2026/);
    assert.match(rendered.text, /01:00 – 02:30 KST/);
    assert.match(rendered.html, /Sat, Dec 12, 2026/);
    assert.match(rendered.html, /01:00 – 02:30 KST/);

    // Service, helper, meeting mode, spot, notes, KRW
    assert.match(rendered.text, /ARC & Immigration Support/);
    assert.match(rendered.text, /Ananya Sharma \(Haeundae, Busan\)/);
    assert.match(rendered.text, /In person/);
    assert.match(rendered.text, /Meeting spot: Haeundae Station Exit 5/);
    assert.match(rendered.text, /Your notes: Bringing passport and lease contract\./);
    assert.match(rendered.text, /₩45,000/);

    assert.match(rendered.html, /₩45,000/);
    assert.match(rendered.html, /Haeundae Station Exit 5/);
    assert.match(rendered.html, /Bringing passport and lease contract\./);

    // Bank transfer details and transfer memo
    for (const body of [rendered.text, rendered.html]) {
      assert.ok(body.includes(BANK_TRANSFER_DETAILS.bankName));
      assert.ok(body.includes(BANK_TRANSFER_DETAILS.accountHolder));
      assert.ok(body.includes(BANK_TRANSFER_DETAILS.accountNumber));
      assert.ok(body.includes(BANK_TRANSFER_DETAILS.note));
      assert.ok(body.includes('KA-849201'));
    }
    assert.match(rendered.text, /Transfer memo: KA-849201/);
  });

  it('omits meeting spot for video and chat modes and omits empty seeker notes', () => {
    const videoEmail = buildBookingConfirmationEmail(
      createBaseBooking({
        meetingMode: 'video',
        meetingLocation: 'Should not appear for video',
        seekerNotes: '   ',
      }),
    );

    assert.match(videoEmail.text, /Meeting mode: Video call/);
    assert.match(videoEmail.html, /Video call/);
    assert.ok(!videoEmail.text.includes('Meeting spot'));
    assert.ok(!videoEmail.html.includes('Meeting spot'));
    assert.ok(!videoEmail.text.includes('Should not appear for video'));
    assert.ok(!videoEmail.html.includes('Should not appear for video'));
    assert.ok(!videoEmail.text.includes('Your notes'));
    assert.ok(!videoEmail.html.includes('Your notes'));

    const chatEmail = buildBookingConfirmationEmail(
      createBaseBooking({
        meetingMode: 'chat',
        meetingLocation: null,
        seekerNotes: null,
      }),
    );

    assert.match(chatEmail.text, /Meeting mode: Chat/);
    assert.match(chatEmail.html, /Chat/);
    assert.ok(!chatEmail.text.includes('Meeting spot'));
    assert.ok(!chatEmail.html.includes('Meeting spot'));
  });

  it('HTML-escapes dynamic fields in HTML output to prevent injection', () => {
    const rendered = buildBookingConfirmationEmail(
      createBaseBooking({
        referenceCode: 'KA-<1>&"2\'',
        serviceName: 'Banking & <script>alert("xss")</script>',
        helperName: 'Daniel "Dan" O\'Brien',
        helperArea: 'Seomyeon & <Busan>',
        meetingLocation: '<img src=x onerror=alert(1)> Café & Bar',
        seekerNotes: 'Line 1 <script>evil()</script>\nLine 2 "quoted" & \'single\'',
      }),
    );

    assert.ok(!rendered.html.includes('<script>'));
    assert.ok(!rendered.html.includes('<img src=x'));
    assert.ok(
      rendered.html.includes(
        'Banking &amp; &lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;',
      ),
    );
    assert.ok(rendered.html.includes('Daniel &quot;Dan&quot; O&#39;Brien'));
    assert.ok(rendered.html.includes('Seomyeon &amp; &lt;Busan&gt;'));
    assert.ok(rendered.html.includes('&lt;img src=x onerror=alert(1)&gt; Café &amp; Bar'));
    assert.ok(
      rendered.html.includes(
        'Line 1 &lt;script&gt;evil()&lt;/script&gt;<br />Line 2 &quot;quoted&quot; &amp; &#39;single&#39;',
      ),
    );
  });
});
