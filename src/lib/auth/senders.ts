export interface OtpSender {
  send(phone: string, otp: string): Promise<void>;
}

export class ConsoleOtpSender implements OtpSender {
  async send(phone: string, otp: string): Promise<void> {
    console.log(`\n========================================`);
    console.log(`[DEV OTP] ${phone} -> ${otp}`);
    console.log(`========================================\n`);
  }
}

export class SmsOtpSender implements OtpSender {
  async send(phone: string, otp: string): Promise<void> {
    const authKey = process.env.MSG91_AUTH_KEY;
    const dltTeId = process.env.MSG91_DLT_TE_ID || process.env.MSG91_TEMPLATE_ID;
    const senderId = process.env.MSG91_SENDER_ID || 'BARAKA';

    if (!authKey || !dltTeId) {
      throw new Error(
        'MSG91 configuration missing: MSG91_AUTH_KEY and MSG91_DLT_TE_ID (or MSG91_TEMPLATE_ID) must be set in environment variables.'
      );
    }

    // 10-digit Indian mobile number without +91 prefix for MSG91 v2 sendsms
    const mobile10 = phone.replace(/^\+?91/, '').replace(/\D/g, '');

    const res = await fetch('https://api.msg91.com/api/v2/sendsms', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        authkey: authKey,
      },
      body: JSON.stringify({
        sender: senderId,
        route: '4',
        country: '91',
        DLT_TE_ID: dltTeId,
        sms: [
          {
            message: `Dear Customer, Your verification OTP for Barakah Bazaar is ${otp}. This OTP is valid for 5 minutes. Do not share it with anyone. Visit https://www.barakahbazaar.in/ - BARAKAH AI`,
            to: [mobile10],
          },
        ],
      }),
    });

    const data = await res.json().catch(() => null);

    if (!res.ok || (data && data.type === 'error')) {
      const errorMsg = data?.message || `Failed to send SMS via MSG91 (HTTP ${res.status})`;
      console.error('[MSG91 Error]', errorMsg, data);
      throw new Error(errorMsg);
    }
  }
}

export function getOtpSender(): OtpSender {
  // If explicitly in DEV_OTP_MODE, log to console instead of burning SMS credits
  const isDevOtp = process.env.DEV_OTP_MODE === 'true';

  if (isDevOtp) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('[FATAL] DEV_OTP_MODE is strictly forbidden in production!');
    }
    return new ConsoleOtpSender();
  }

  return new SmsOtpSender();
}
