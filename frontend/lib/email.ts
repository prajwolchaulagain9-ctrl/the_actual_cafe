const BREVO_URL = 'https://api.brevo.com/v3/smtp/email'

export async function sendEmail(
  toEmail: string,
  subject: string,
  htmlContent: string,
  textContent?: string
): Promise<boolean> {
  const apiKey = process.env.BREVO_API_KEY
  if (!apiKey) {
    console.warn(`[EMAIL] BREVO_API_KEY not configured — email not sent to ${toEmail}`)
    return false
  }

  const fromEmail = process.env.SMTP_FROM_EMAIL ?? process.env.SMTP_USER ?? 'noreply@swadlink.com'
  const fromName = process.env.SMTP_FROM_NAME ?? 'SwadLink'

  const payload: Record<string, unknown> = {
    sender: { name: fromName, email: fromEmail },
    to: [{ email: toEmail }],
    subject,
    htmlContent,
  }
  if (textContent) payload.textContent = textContent

  try {
    const resp = await fetch(BREVO_URL, {
      method: 'POST',
      headers: { 'api-key': apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (resp.ok) {
      console.log(`[EMAIL] Sent to ${toEmail} — ${subject}`)
      return true
    }
    console.error(`[EMAIL] Brevo error ${resp.status} for ${toEmail}: ${await resp.text()}`)
    return false
  } catch (e) {
    console.error(`[EMAIL] Send failed to ${toEmail}:`, e)
    return false
  }
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

export async function sendOtpEmail(toEmail: string, code: string, purpose: string): Promise<boolean> {
  const cafeName = process.env.SMTP_FROM_NAME ?? 'SwadLink'
  const label = purpose === 'email_verify' ? 'Email Verification' : 'Password Reset'
  const subject = `${code} — Your ${label} code | ${cafeName}`
  const html = `
<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"/><style>
body{font-family:'Helvetica Neue',Arial,sans-serif;background:#FFFBF3;margin:0;padding:0}
.wrapper{max-width:500px;margin:40px auto;background:#FFF;border-radius:12px;border:1px solid #F0E3CC;overflow:hidden}
.header{background:#92400E;padding:28px 32px}.header h1{color:#FFF;margin:0;font-size:22px}
.header p{color:#fff8;margin:6px 0 0;font-size:13px}
.body{padding:32px}.body p{color:#44260F;font-size:15px;line-height:1.6;margin:0 0 16px}
.code-box{background:#FEF3C7;border:2px solid #B45309;border-radius:10px;text-align:center;padding:20px 0;margin:24px 0}
.code-box span{font-size:42px;font-weight:800;color:#92400E;letter-spacing:8px}
.footer{background:#FFFBF3;border-top:1px solid #F0E3CC;padding:20px 32px;color:#6B4220;font-size:12px}
</style></head><body>
<div class="wrapper">
  <div class="header"><h1>${escapeHtml(cafeName)}</h1><p>Powered by Swad Link</p></div>
  <div class="body">
    <p>Hello,</p>
    <p>Your <strong>${label}</strong> code is:</p>
    <div class="code-box"><span>${escapeHtml(code)}</span></div>
    <p>This code expires in <strong>10 minutes</strong>. Do not share it with anyone.</p>
    <p>If you did not request this, you can safely ignore this email.</p>
  </div>
  <div class="footer">&copy; 2026 ${escapeHtml(cafeName)} &middot; Swad Link cafe management<br/>This is an automated email.</div>
</div>
</body></html>`
  const text = `Your ${label} code is: ${code}\n\nIt expires in 10 minutes. Do not share it.`
  return sendEmail(toEmail, subject, html, text)
}

export async function sendCafeApprovalEmail(opts: {
  toEmail: string; ownerName: string; cafeName: string;
  loginUrl: string; loginEmail: string; temporaryPassword?: string; adminMessage?: string
}): Promise<boolean> {
  const subject = `Your cafe account is ready - ${opts.cafeName}`
  const html = `
<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
  <div style="background:#92400E;padding:24px;color:#fff"><h1 style="margin:0">Your cafe account is ready</h1><p style="margin:6px 0 0;color:#fff8">${escapeHtml(opts.cafeName)}</p></div>
  <div style="padding:24px;color:#44260F;line-height:1.6">
    <p>Hi ${escapeHtml(opts.ownerName)},</p>
    <p>Your Swad Link account for <strong>${escapeHtml(opts.cafeName)}</strong> has been approved.</p>
    ${opts.adminMessage ? `<div style="background:#FEF3C7;border:1px solid #F0E3CC;border-radius:8px;padding:14px;margin:16px 0"><strong>Message:</strong> ${escapeHtml(opts.adminMessage)}</div>` : ''}
    <p><strong>Login URL:</strong> <a href="${escapeHtml(opts.loginUrl)}">${escapeHtml(opts.loginUrl)}</a></p>
    <p><strong>Email:</strong> ${escapeHtml(opts.loginEmail)}</p>
    ${opts.temporaryPassword ? `<p><strong>Temporary Password:</strong> ${escapeHtml(opts.temporaryPassword)}</p>` : ''}
  </div>
</div>`
  return sendEmail(opts.toEmail, subject, html)
}

export async function sendCafeRejectionEmail(opts: {
  toEmail: string; ownerName: string; cafeName: string; adminMessage?: string
}): Promise<boolean> {
  const subject = `Update on your Swad Link request — ${opts.cafeName}`
  const html = `
<div style="font-family:Arial,sans-serif;max-width:540px;margin:0 auto">
  <div style="background:#92400E;padding:24px;color:#fff"><h1 style="margin:0">Swad Link</h1></div>
  <div style="padding:24px;color:#44260F;line-height:1.6">
    <p>Hi ${escapeHtml(opts.ownerName)},</p>
    <p>After reviewing your request for <strong>${escapeHtml(opts.cafeName)}</strong>, we are unable to approve it at this time.</p>
    ${opts.adminMessage ? `<div style="background:#FEF2F2;border:1px solid #FECACA;border-radius:8px;padding:14px;margin:16px 0;color:#991B1B"><strong>Reason:</strong> ${escapeHtml(opts.adminMessage)}</div>` : ''}
    <p>If you believe this is a mistake, please reply to this email.</p>
  </div>
</div>`
  return sendEmail(opts.toEmail, subject, html)
}
