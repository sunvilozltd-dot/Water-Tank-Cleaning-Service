import crypto from 'crypto';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

const DEFAULT_RECIPIENT_EMAIL = 'sunvilozltd@gmail.com';
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface LeadNotificationPayload {
  leadId: string;
  eventType?: 'complete_lead' | 'abandoned_lead';
  ownershipToken?: string | null;
  isRetry?: boolean;
}

export interface LeadNotificationResult {
  httpStatus: number;
  success: boolean;
  skipped?: boolean;
  alreadySent?: boolean;
  messageId?: string | null;
  error?: string;
  message: string;
}

export function safeTokenEquals(a: string, b: string): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value.trim(), 'utf8').digest('hex');
}

export function escapeHtml(str: unknown): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function computeNextRetryIso(retryCount: number, nowMs: number = Date.now()): string {
  const backoffMinutes = retryCount <= 1 ? 5 : retryCount === 2 ? 15 : 60;
  return new Date(nowMs + backoffMinutes * 60 * 1000).toISOString();
}

export function buildLeadNotificationEmail(lead: Record<string, any>, eventType: 'complete_lead' | 'abandoned_lead') {
  const leadStatusLower = String(lead.status || '').toLowerCase();
  const isAbandoned = eventType === 'abandoned_lead' || leadStatusLower === 'incomplete';
  const tankCount = Number(lead.number_of_tanks) > 0 ? Number(lead.number_of_tanks) : 1;

  const subject = isAbandoned
    ? `[Incomplete Lead] ${lead.customer_name || 'Customer'} (${lead.phone}) - ${lead.area || 'Dhaka'}`
    : `[New Booking Lead] ${lead.lead_number || 'Website'} - ${lead.customer_name || 'Customer'} (${lead.area || 'Dhaka'})`;

  const createdTime = new Date(lead.created_at || Date.now()).toLocaleString('en-US', {
    timeZone: 'Asia/Dhaka',
    dateStyle: 'medium',
    timeStyle: 'short'
  });

  const phoneDigits = String(lead.phone || '').replace(/\D/g, '');
  const whatsappLink = phoneDigits.startsWith('880')
    ? `https://wa.me/${phoneDigits}`
    : phoneDigits.startsWith('0')
    ? `https://wa.me/88${phoneDigits}`
    : `https://wa.me/880${phoneDigits}`;

  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;background:#f5fafc;color:#123047;margin:0;padding:24px 12px;">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
    <div style="background:${isAbandoned ? '#b45309' : '#0d9488'};color:#ffffff;padding:20px 24px;">
      <p style="margin:0;font-size:11px;text-transform:uppercase;letter-spacing:1.2px;font-weight:700;">SUNVILOZ CLEAN CARE</p>
      <h1 style="margin:6px 0 0;font-size:20px;font-weight:800;">
        ${isAbandoned ? 'Incomplete Booking Lead (Recovery Opportunity)' : 'New Customer Booking Request'}
      </h1>
      <p style="margin:6px 0 0;font-size:13px;opacity:0.9;">
        Ref: <strong>${escapeHtml(lead.lead_number || lead.id)}</strong> &bull; ${escapeHtml(createdTime)} (BST)
      </p>
    </div>
    <div style="padding:24px;">
      <table style="width:100%;border-collapse:collapse;font-size:14px;">
        <tr><td style="padding:8px 0;color:#64748b;width:40%;">Customer Name:</td><td style="padding:8px 0;font-weight:700;">${escapeHtml(lead.customer_name || 'Website Visitor')}</td></tr>
        <tr><td style="padding:8px 0;color:#64748b;">Phone / Mobile:</td><td style="padding:8px 0;font-weight:700;"><a href="tel:${escapeHtml(lead.phone)}" style="color:#0d9488;text-decoration:none;">${escapeHtml(lead.phone)}</a></td></tr>
        <tr><td style="padding:8px 0;color:#64748b;">Area:</td><td style="padding:8px 0;font-weight:600;">${escapeHtml(lead.area || 'Dhaka')}</td></tr>
        ${lead.address ? `<tr><td style="padding:8px 0;color:#64748b;">Address:</td><td style="padding:8px 0;">${escapeHtml(lead.address)}</td></tr>` : ''}
        <tr><td style="padding:8px 0;color:#64748b;">Service:</td><td style="padding:8px 0;font-weight:600;">${escapeHtml(lead.service_type || 'Water Tank Cleaning')}</td></tr>
        ${lead.tank_type ? `<tr><td style="padding:8px 0;color:#64748b;">Tank Type:</td><td style="padding:8px 0;">${escapeHtml(lead.tank_type)}</td></tr>` : ''}
        <tr><td style="padding:8px 0;color:#64748b;">Number of Tanks:</td><td style="padding:8px 0;font-weight:700;">${tankCount}</td></tr>
        ${lead.tank_capacity ? `<tr><td style="padding:8px 0;color:#64748b;">Capacity:</td><td style="padding:8px 0;">${escapeHtml(lead.tank_capacity)}</td></tr>` : ''}
        ${lead.building_type ? `<tr><td style="padding:8px 0;color:#64748b;">Building Type:</td><td style="padding:8px 0;">${escapeHtml(lead.building_type)}</td></tr>` : ''}
        ${lead.building_floors || lead.flat_count || lead.number_of_flats ? `<tr><td style="padding:8px 0;color:#64748b;">Building Info:</td><td style="padding:8px 0;">${escapeHtml(lead.building_floors || '-')} / ${escapeHtml(lead.number_of_flats || lead.flat_count || '-')}</td></tr>` : ''}
        ${lead.estimated_price ? `<tr><td style="padding:8px 0;color:#64748b;">Estimated Price:</td><td style="padding:8px 0;font-weight:700;">BDT ${escapeHtml(lead.estimated_price)}</td></tr>` : ''}
        ${lead.preferred_date ? `<tr><td style="padding:8px 0;color:#64748b;">Preferred Date:</td><td style="padding:8px 0;">${escapeHtml(lead.preferred_date)} ${lead.preferred_time ? `(${escapeHtml(lead.preferred_time)})` : ''}</td></tr>` : ''}
        ${lead.message ? `<tr><td style="padding:8px 0;color:#64748b;">Customer Note:</td><td style="padding:8px 0;">${escapeHtml(lead.message)}</td></tr>` : ''}
        <tr><td style="padding:8px 0;color:#64748b;">Source:</td><td style="padding:8px 0;">${escapeHtml(lead.source || 'Website')}</td></tr>
      </table>
      <div style="margin-top:20px;text-align:center;">
        <a href="${whatsappLink}" style="display:inline-block;background:#25d366;color:#ffffff;padding:10px 18px;border-radius:8px;font-weight:700;text-decoration:none;font-size:13px;margin:4px;">WhatsApp Customer</a>
        <a href="tel:${escapeHtml(lead.phone)}" style="display:inline-block;background:#123047;color:#ffffff;padding:10px 18px;border-radius:8px;font-weight:700;text-decoration:none;font-size:13px;margin:4px;">Call ${escapeHtml(lead.phone)}</a>
        <a href="https://sunvilozcleancare.com/admin/dashboard" style="display:inline-block;background:#0d9488;color:#ffffff;padding:10px 18px;border-radius:8px;font-weight:700;text-decoration:none;font-size:13px;margin:4px;">Open Admin Dashboard</a>
      </div>
    </div>
  </div>
</body>
</html>`.trim();

  return { subject, html, isAbandoned };
}

async function recordNotificationFailure(
  adminDb: SupabaseClient,
  leadId: string,
  eventType: 'complete_lead' | 'abandoned_lead',
  errorMessage: string,
  retryCount: number
) {
  await adminDb
    .from('lead_notifications')
    .update({
      status: 'failed',
      error_message: String(errorMessage).slice(0, 500),
      locked_until: null,
      next_retry_at: computeNextRetryIso(retryCount + 1),
      updated_at: new Date().toISOString()
    })
    .eq('lead_id', leadId)
    .eq('notification_type', eventType)
    .then(() => undefined, () => undefined);
}

export async function processSingleLeadNotification(
  adminDb: SupabaseClient,
  payload: LeadNotificationPayload,
  options: {
    isPrivilegedCaller: boolean;
    resendApiKey?: string;
    resendFromEmail?: string;
    recipientEmail?: string;
    supabaseUrl?: string;
    supabaseServiceRoleKey?: string;
    fetchImpl?: typeof fetch;
  }
): Promise<LeadNotificationResult> {
  const fetchImpl = options.fetchImpl || fetch;
  const leadId = String(payload.leadId || '').trim();
  const eventType: 'complete_lead' | 'abandoned_lead' =
    payload.eventType === 'abandoned_lead' ? 'abandoned_lead' : 'complete_lead';
  const isRetry = Boolean(payload.isRetry);
  const recipientEmail = String(options.recipientEmail || DEFAULT_RECIPIENT_EMAIL).trim();

  if (!leadId || !UUID_REGEX.test(leadId)) {
    return { httpStatus: 400, success: false, error: 'Invalid leadId UUID.', message: 'Invalid leadId UUID.' };
  }

  // 1. Fetch authoritative lead record using privileged DB client
  const { data: lead, error: leadErr } = await adminDb
    .from('leads')
    .select('*')
    .eq('id', leadId)
    .maybeSingle();

  if (leadErr || !lead) {
    return { httpStatus: 404, success: false, error: 'Lead not found.', message: 'Lead not found.' };
  }

  // 2. Authorization check for non-admin/non-cron callers: verify SHA-256(ownershipToken) === lead_token_hash
  if (!options.isPrivilegedCaller) {
    const providedToken = String(payload.ownershipToken || '').trim();
    const storedHash = String((lead as any).lead_token_hash || '').trim();
    if (!providedToken || providedToken.length < 16) {
      return {
        httpStatus: 401,
        success: false,
        error: 'Unauthorized: Missing lead ownership token.',
        message: 'Unauthorized: Missing lead ownership token.'
      };
    }
    if (!storedHash || !safeTokenEquals(sha256Hex(providedToken), storedHash)) {
      return {
        httpStatus: 403,
        success: false,
        error: 'Unauthorized: Invalid lead ownership token.',
        message: 'Unauthorized: Invalid lead ownership token.'
      };
    }
  }

  // 3. Status consistency checks
  const leadStatusLower = String((lead as any).status || '').toLowerCase();
  if (eventType === 'complete_lead' && leadStatusLower === 'incomplete') {
    return {
      httpStatus: 400,
      success: false,
      error: 'Cannot trigger complete notification for an incomplete lead.',
      message: 'Cannot trigger complete notification for an incomplete lead.'
    };
  }
  if (eventType === 'abandoned_lead' && leadStatusLower !== 'incomplete' && !(lead as any).is_abandoned) {
    return {
      httpStatus: 200,
      success: true,
      skipped: true,
      message: 'Lead already completed; skipped abandoned notification.'
    };
  }

  // 4. If Vercel does NOT have RESEND_API_KEY configured, delegate cleanly to Supabase Edge Function notify-lead
  const resendApiKey = String(options.resendApiKey || '').trim();
  if (!resendApiKey) {
    if (options.supabaseUrl && options.supabaseServiceRoleKey) {
      try {
        const edgeUrl = `${options.supabaseUrl.replace(/\/+$/, '')}/functions/v1/notify-lead`;
        const edgeResp = await fetchImpl(edgeUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${options.supabaseServiceRoleKey}`,
            apikey: options.supabaseServiceRoleKey
          },
          body: JSON.stringify({
            leadId,
            eventType,
            ownershipToken: payload.ownershipToken || undefined,
            isRetry
          })
        });
        const edgeJson: any = await edgeResp.json().catch(() => ({}));
        if (edgeResp.ok) {
          return {
            httpStatus: 200,
            success: true,
            alreadySent: edgeJson?.status === 'sent' && !edgeJson?.messageId,
            skipped: Boolean(edgeJson?.skipped),
            messageId: edgeJson?.messageId || null,
            message: edgeJson?.message || 'Notification processed via Supabase Edge Function.'
          };
        }
        const edgeErrMsg = edgeJson?.error || edgeJson?.message || `Edge Function HTTP ${edgeResp.status}`;
        return {
          httpStatus: edgeResp.status >= 400 && edgeResp.status < 600 ? edgeResp.status : 502,
          success: false,
          error: edgeErrMsg,
          message: edgeErrMsg
        };
      } catch (err: any) {
        const netErr = err?.message || 'Failed contacting Supabase notify-lead Edge Function.';
        await recordNotificationFailure(adminDb, leadId, eventType, netErr, 0);
        return { httpStatus: 502, success: false, error: netErr, message: netErr };
      }
    }

    const configErr = 'RESEND_API_KEY is not configured on the server.';
    await recordNotificationFailure(adminDb, leadId, eventType, configErr, 0);
    return { httpStatus: 503, success: false, error: configErr, message: configErr };
  }

  // 5. Atomic lock & duplicate prevention via existing claim_lead_notification(UUID, TEXT, TEXT, BOOLEAN, INT)
  const { data: claim, error: claimErr } = await adminDb.rpc('claim_lead_notification', {
    p_lead_id: leadId,
    p_notification_type: eventType,
    p_recipient: recipientEmail,
    p_is_retry: isRetry,
    p_lock_seconds: 45
  });

  if (claimErr) {
    return {
      httpStatus: 500,
      success: false,
      error: `Notification claim lock failed: ${claimErr.message}`,
      message: `Notification claim lock failed: ${claimErr.message}`
    };
  }

  if (!claim?.allowed) {
    const reason = String(claim?.reason || 'claim_rejected');
    const msg = String(claim?.message || 'Notification already delivered or currently locked.');
    const alreadySent = reason === 'already_sent';
    return {
      httpStatus: alreadySent ? 200 : 409,
      success: alreadySent,
      skipped: true,
      alreadySent,
      message: msg
    };
  }

  const currentRetryCount = Number(claim?.retry_count || 0);

  // 6. Validate sender domain configuration before calling Resend
  const fromEmail = String(options.resendFromEmail || '').trim();
  if (!fromEmail || fromEmail.includes('onboarding@resend.dev')) {
    const errMsg =
      'RESEND_FROM_EMAIL is missing or uses an unverified test domain. Configure a verified sender (e.g. alerts@sunvilozcleancare.com).';
    await recordNotificationFailure(adminDb, leadId, eventType, errMsg, currentRetryCount);
    return { httpStatus: 500, success: false, error: errMsg, message: errMsg };
  }

  // 7. Send email via Resend API
  const { subject, html } = buildLeadNotificationEmail(lead as Record<string, any>, eventType);

  try {
    const resendRes = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [recipientEmail],
        subject,
        html
      })
    });

    const resendBody: any = await resendRes.json().catch(() => ({}));

    if (!resendRes.ok) {
      const errMsg = resendBody?.message || resendBody?.name || `Resend HTTP ${resendRes.status}`;
      await recordNotificationFailure(adminDb, leadId, eventType, errMsg, currentRetryCount);
      return {
        httpStatus: 502,
        success: false,
        error: errMsg,
        message: `Email delivery failed (scheduled for retry): ${errMsg}`
      };
    }

    const messageId = resendBody?.id || null;
    await adminDb
      .from('lead_notifications')
      .update({
        status: 'sent',
        resend_message_id: messageId,
        error_message: null,
        locked_until: null,
        next_retry_at: null,
        sent_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .eq('lead_id', leadId)
      .eq('notification_type', eventType);

    return {
      httpStatus: 200,
      success: true,
      messageId,
      message: 'Lead notification email delivered via Resend.'
    };
  } catch (err: any) {
    const errMsg = err?.message || 'Network failure contacting Resend API';
    await recordNotificationFailure(adminDb, leadId, eventType, errMsg, currentRetryCount);
    return {
      httpStatus: 502,
      success: false,
      error: errMsg,
      message: `Email delivery failed (scheduled for retry): ${errMsg}`
    };
  }
}

export async function drainDueLeadNotifications(
  adminDb: SupabaseClient,
  options: {
    limit?: number;
    resendApiKey?: string;
    resendFromEmail?: string;
    recipientEmail?: string;
    supabaseUrl?: string;
    supabaseServiceRoleKey?: string;
    fetchImpl?: typeof fetch;
  }
) {
  const { data: dueRows, error } = await adminDb.rpc('get_due_lead_notifications', {
    p_limit: options.limit || 20
  });

  if (error || !Array.isArray(dueRows) || dueRows.length === 0) {
    return { processed: 0, sent: 0, failed: 0, results: [] as any[] };
  }

  let sent = 0;
  let failed = 0;
  const results: any[] = [];

  for (const row of dueRows as any[]) {
    const res = await processSingleLeadNotification(
      adminDb,
      {
        leadId: row.lead_id,
        eventType: row.notification_type === 'abandoned_lead' ? 'abandoned_lead' : 'complete_lead',
        isRetry: row.status === 'failed' || Number(row.retry_count || 0) > 0
      },
      {
        isPrivilegedCaller: true,
        resendApiKey: options.resendApiKey,
        resendFromEmail: options.resendFromEmail,
        recipientEmail: options.recipientEmail,
        supabaseUrl: options.supabaseUrl,
        supabaseServiceRoleKey: options.supabaseServiceRoleKey,
        fetchImpl: options.fetchImpl
      }
    );

    if (res.success) sent++;
    else failed++;

    results.push({
      leadId: row.lead_id,
      notificationType: row.notification_type,
      success: res.success,
      skipped: res.skipped || false,
      message: res.message
    });
  }

  return { processed: results.length, sent, failed, results };
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST' && req.method !== 'GET') {
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  const supabaseUrl = String(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const supabaseAnonKey = String(
    process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || ''
  ).trim();
  const supabaseServiceKey = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  if (!supabaseUrl || !supabaseServiceKey) {
    return res.status(503).json({
      success: false,
      message:
        'Server notification worker requires SUPABASE_URL (or VITE_SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY.'
    });
  }

  const authHeader = req.headers?.authorization || req.headers?.Authorization || '';
  const bearerToken =
    typeof authHeader === 'string' && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  let isCronQuery = req.query?.cron === '1';
  if (!isCronQuery && typeof req.url === 'string') {
    try {
      const parsed = new URL(req.url, 'https://sunvilozcleancare.com');
      isCronQuery = parsed.searchParams.get('cron') === '1';
    } catch {
      // ignore URL parse error
    }
  }

  const cronSecret = String(process.env.CRON_SECRET || '').trim();
  const isCronAuthorized = Boolean(cronSecret && bearerToken && safeTokenEquals(bearerToken, cronSecret));

  const adminDb = createClient(supabaseUrl, supabaseServiceKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  // Verify admin JWT if Bearer token is provided and is not the CRON_SECRET
  let isAdminAuthorized = false;
  if (bearerToken && !isCronAuthorized && supabaseAnonKey) {
    try {
      const userClient = createClient(supabaseUrl, supabaseAnonKey, {
        global: { headers: { Authorization: `Bearer ${bearerToken}` } },
        auth: { persistSession: false, autoRefreshToken: false }
      });
      const { data: userData } = await userClient.auth.getUser(bearerToken);
      if (userData?.user?.id) {
        const { data: adminRow } = await adminDb
          .from('admin_users')
          .select('id, is_active')
          .eq('id', userData.user.id)
          .eq('is_active', true)
          .maybeSingle();
        if (adminRow) isAdminAuthorized = true;
      }
    } catch {
      isAdminAuthorized = false;
    }
  }

  const sharedOptions = {
    resendApiKey: process.env.RESEND_API_KEY,
    resendFromEmail: process.env.RESEND_FROM_EMAIL,
    recipientEmail: process.env.NOTIFICATION_RECIPIENT_EMAIL || DEFAULT_RECIPIENT_EMAIL,
    supabaseUrl,
    supabaseServiceRoleKey: supabaseServiceKey
  };

  // Cron / Admin durable retry queue drain
  if (req.method === 'GET' || isCronQuery) {
    if (!isCronAuthorized && !isAdminAuthorized) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized: Valid CRON_SECRET or active Admin Bearer token required.'
      });
    }
    const drainRes = await drainDueLeadNotifications(adminDb, { ...sharedOptions, limit: 20 });
    return res.status(200).json({ success: true, ...drainRes });
  }

  // POST: single lead immediate dispatch or admin retry
  let body: Record<string, any> = {};
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  } catch {
    return res.status(400).json({ success: false, message: 'Invalid JSON request body.' });
  }

  const result = await processSingleLeadNotification(
    adminDb,
    {
      leadId: body.leadId,
      eventType: body.eventType === 'abandoned_lead' ? 'abandoned_lead' : 'complete_lead',
      ownershipToken: body.ownershipToken,
      isRetry: Boolean(body.isRetry)
    },
    {
      ...sharedOptions,
      isPrivilegedCaller: isCronAuthorized || isAdminAuthorized
    }
  );

  return res.status(result.httpStatus).json({
    success: result.success,
    skipped: result.skipped || false,
    alreadySent: result.alreadySent || false,
    messageId: result.messageId || null,
    error: result.error,
    message: result.message
  });
}
