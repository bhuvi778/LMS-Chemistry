/**
 * Pluggable SMS & WhatsApp OTP dispatch service.
 * BotBiz uses its Workspace API and an approved authentication template.
 * WhatsApp delivery fails closed when no provider is configured.
 */

// Matches the approved BotBiz `otp` authentication template's expiry footer.
export const WHATSAPP_OTP_TTL_MS = 3 * 60 * 1000;

export const sendSmsOtp = async (phone, code) => {
  const apiUrl = process.env.SMS_API_URL;
  const apiKey = process.env.SMS_API_KEY;

  if (!apiUrl) {
    console.log(`\n==============================================`);
    console.log(`[SMS OTP DEV] Phone: ${phone} | Code: ${code}`);
    console.log(`==============================================\n`);
    return true;
  }

  try {
    // Construct request payload/query depending on your SMS provider
    // Example: sending via a GET or POST request
    const url = apiUrl
      .replace('{phone}', encodeURIComponent(phone))
      .replace('{code}', encodeURIComponent(code))
      .replace('{key}', encodeURIComponent(apiKey || ''));

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': apiKey ? `Bearer ${apiKey}` : '',
      },
      body: JSON.stringify({
        to: phone,
        message: `Your Ace2Examz verification OTP code is: ${code}. Valid for 10 minutes.`,
      }),
    });

    if (!res.ok) {
      console.error(`[SMS] Provider error: ${res.status} ${res.statusText}`);
      return false;
    }
    return true;
  } catch (err) {
    console.error('[SMS] Failed to send SMS OTP:', err.message);
    return false;
  }
};

export const sendWhatsappOtp = async (phone, code) => {
  const apiKey = process.env.BOTBIZ_API_KEY?.trim();
  const webhookUrl = process.env.BOTBIZ_WEBHOOK_URL?.trim();
  const templateName = process.env.BOTBIZ_OTP_TEMPLATE_NAME?.trim();

  try {
    let formattedPhone = String(phone || '').replace(/[\s()+-]/g, '');
    if (!/^[1-9]\d{8,14}$/.test(formattedPhone) || !/^\d{6}$/.test(String(code))) {
      console.error('[WhatsApp OTP] Invalid phone number or code format');
      return false;
    }
    if (formattedPhone.length === 10) {
      formattedPhone = '91' + formattedPhone;
    }

    // Prefer the authenticated API. Never fall back to a webhook on API errors,
    // since the provider may already have accepted the first request.
    if (apiKey) {
      if (!templateName) {
        console.error('[WhatsApp OTP] BotBiz authentication template is not configured');
        return false;
      }

      const res = await fetch(
        process.env.BOTBIZ_API_URL?.trim() || 'https://app.botbiz.io/api/workspace/v1/whatsapp/templates/send',
        {
          method: 'POST',
          redirect: 'error',
          signal: AbortSignal.timeout(15000),
          headers: { 'Content-Type': 'application/json', 'X-API-Key': apiKey },
          body: JSON.stringify({
            ...(process.env.BOTBIZ_CHANNEL_ID?.trim() && { channelId: process.env.BOTBIZ_CHANNEL_ID.trim() }),
            to: formattedPhone,
            templateName,
            languageCode: process.env.BOTBIZ_OTP_TEMPLATE_LANGUAGE?.trim() || 'en',
            variables: String(code),
            // The approved template's Copy code button is stored as a URL.
            ...(process.env.BOTBIZ_OTP_CTA_VARIABLE === 'true' && { ctaVariable: String(code) }),
          }),
        },
      );
      if (!res.ok) {
        console.error(`[WhatsApp OTP] BotBiz rejected the request (HTTP ${res.status})`);
        return false;
      }
      const result = await res.json();
      if (result?.success !== true || !result.data?.messages?.some((message) => typeof message.id === 'string' && message.id)) {
        console.error('[WhatsApp OTP] BotBiz did not confirm message acceptance');
        return false;
      }
      return true;
    }

    if (!webhookUrl) {
      console.error('[WhatsApp OTP] BotBiz is not configured');
      return false;
    }

    // Backward compatibility for installations using a BotBiz workflow URL.
    const res = await fetch(webhookUrl, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: formattedPhone, code: String(code) }),
    });

    if (!res.ok) {
      console.error(`[WhatsApp OTP] BotBiz webhook rejected the request (HTTP ${res.status})`);
      return false;
    }

    return true;
  } catch {
    // Provider errors can echo the API key, recipient or OTP; keep logs generic.
    console.error('[WhatsApp OTP] BotBiz request failed or timed out');
    return false;
  }
};
