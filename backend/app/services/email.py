"""
Async email service using Brevo (Sendinblue) HTTP API.
Sign up at brevo.com (free: 300 emails/day, no domain needed).
Single Sender Verification is enough — verify any email in Senders → Add a Sender.
"""
import logging

import httpx

from app.core.config import get_settings

logger = logging.getLogger(__name__)

BREVO_URL = "https://api.brevo.com/v3/smtp/email"


async def send_email(
    to_email: str,
    subject: str,
    body_html: str,
    body_text: str | None = None,
) -> bool:
    settings = get_settings()
    api_key = settings.sendgrid_api_key
    if not api_key:
        logger.warning("BREVO_API_KEY not configured — email not sent to %s", to_email)
        return False

    from_email = settings.smtp_from_email or settings.smtp_username or "noreply@brevo.com"
    sender = {"name": settings.smtp_from_name, "email": from_email}
    payload: dict = {
        "sender": sender,
        "to": [{"email": to_email}],
        "subject": subject,
        "htmlContent": body_html,
    }
    if body_text:
        payload["textContent"] = body_text

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(
                BREVO_URL,
                headers={
                    "api-key": api_key,
                    "Content-Type": "application/json",
                },
                json=payload,
            )
        if resp.status_code in (200, 201, 202):
            logger.info("Email sent to %s — %s", to_email, subject)
            return True
        logger.error("Brevo error %s for %s: %s", resp.status_code, to_email, resp.text)
        return False
    except Exception as exc:
        logger.error("Email send failed to %s: %s", to_email, exc)
        return False


def _otp_html(code: str, purpose: str, cafe_name: str) -> str:
    label = "Email Verification" if purpose == "email_verify" else "Password Reset"
    return f"""
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <style>
    body {{ font-family: 'Helvetica Neue', Arial, sans-serif; background: #FFFBF3; margin: 0; padding: 0; }}
    .wrapper {{ max-width: 500px; margin: 40px auto; background: #FFFFFF; border-radius: 12px;
                border: 1px solid #F0E3CC; overflow: hidden; }}
    .header {{ background: #92400E; padding: 28px 32px; }}
    .header h1 {{ color: #FFFFFF; margin: 0; font-size: 22px; font-weight: 700; letter-spacing: -0.5px; }}
    .header p {{ color: #fff8; margin: 6px 0 0; font-size: 13px; }}
    .body {{ padding: 32px; }}
    .body p {{ color: #44260F; font-size: 15px; line-height: 1.6; margin: 0 0 16px; }}
    .code-box {{ background: #FEF3C7; border: 2px solid #B45309; border-radius: 10px;
                 text-align: center; padding: 20px 0; margin: 24px 0; }}
    .code-box span {{ font-size: 42px; font-weight: 800; color: #92400E; letter-spacing: 8px; }}
    .footer {{ background: #FFFBF3; border-top: 1px solid #F0E3CC; padding: 20px 32px;
               color: #6B4220; font-size: 12px; line-height: 1.5; }}
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="header">
      <h1>{cafe_name}</h1>
      <p>Powered by Swad Link</p>
    </div>
    <div class="body">
      <p>Hello,</p>
      <p>Your <strong>{label}</strong> code is:</p>
      <div class="code-box">
        <span>{code}</span>
      </div>
      <p>This code expires in <strong>10 minutes</strong>. Do not share it with anyone.</p>
      <p>If you did not request this, you can safely ignore this email.</p>
    </div>
    <div class="footer">
      &copy; 2026 {cafe_name} · Swad Link cafe management<br/>
      This is an automated email — please do not reply.
    </div>
  </div>
</body>
</html>
"""


async def send_otp_email(to_email: str, code: str, purpose: str) -> bool:
    settings = get_settings()
    cafe_name = settings.smtp_from_name or "Himalayan Java House"
    label = "Email Verification" if purpose == "email_verify" else "Password Reset"
    subject = f"{code} — Your {label} code | {cafe_name}"
    html = _otp_html(code, purpose, cafe_name)
    text = f"Your {label} code is: {code}\n\nIt expires in 10 minutes. Do not share it."
    return await send_email(to_email, subject, html, text)


def _escape(value: object) -> str:
    import html
    return html.escape(str(value or ""))


async def send_cafe_request_admin_notification(
    *,
    to_email: str,
    cafe_name: str,
    owner_name: str,
    owner_email: str,
    owner_phone: str | None,
    whatsapp_number: str | None,
    location: str | None,
    notes: str | None,
    submitted_at: object,
    review_url: str,
) -> bool:
    subject = f"New Cafe Request: {cafe_name} - {owner_email}"
    rows = "".join(
        f"<tr><th style='text-align:left;padding:8px;border-bottom:1px solid #eee'>{label}</th><td style='padding:8px;border-bottom:1px solid #eee'>{_escape(value)}</td></tr>"
        for label, value in (
            ("Cafe Name", cafe_name),
            ("Owner Name", owner_name),
            ("Email", owner_email),
            ("Phone", owner_phone or "-"),
            ("WhatsApp", whatsapp_number or "-"),
            ("Location", location or "-"),
            ("Notes", notes or "-"),
            ("Submitted", submitted_at),
        )
    )
    html = f"""
    <div style="font-family:Arial,sans-serif;color:#222;line-height:1.5">
      <h2>New Cafe Account Request</h2>
      <table style="border-collapse:collapse;width:100%;max-width:640px">{rows}</table>
      <p style="margin-top:20px"><a href="{_escape(review_url)}" style="background:#92400E;color:white;padding:10px 14px;border-radius:6px;text-decoration:none">Review request</a></p>
    </div>
    """
    text = f"New cafe request\nCafe: {cafe_name}\nOwner: {owner_name}\nEmail: {owner_email}\nPhone: {owner_phone or '-'}\nWhatsApp: {whatsapp_number or '-'}\nLocation: {location or '-'}\nNotes: {notes or '-'}\nReview: {review_url}"
    return await send_email(to_email, subject, html, text)

async def send_cafe_request_acknowledgment(*, to_email: str, owner_name: str, cafe_name: str) -> bool:
    subject = f"We received your request - {cafe_name}"
    safe_owner = _escape(owner_name)
    safe_cafe = _escape(cafe_name)
    html = f"""
<!DOCTYPE html>
<html lang="en"><body style="font-family:Arial,sans-serif;background:#FFFBF3;margin:0;padding:24px">
  <div style="max-width:540px;margin:0 auto;background:#fff;border:1px solid #F0E3CC;border-radius:12px;overflow:hidden">
    <div style="background:#92400E;padding:24px 28px;color:#fff"><h1 style="margin:0;font-size:22px">Swad Link</h1><p style="margin:6px 0 0;color:#fff8">Cafe account request</p></div>
    <div style="padding:28px;color:#44260F;line-height:1.6">
      <p>Hi {safe_owner},</p>
      <p>Thank you for your interest in Swad Link. We received your request for <strong>{safe_cafe}</strong>.</p>
      <p>Our team will review your details and reach out to you shortly.</p>
      <p>You do not need to do anything right now. We will email you at this address once your account is ready.</p>
    </div>
    <div style="background:#FFFBF3;border-top:1px solid #F0E3CC;padding:18px 28px;color:#6B4220;font-size:12px">Powered by Swad Link</div>
  </div>
</body></html>
"""
    text = f"Hi {owner_name},\n\nWe received your request for {cafe_name}. Our team will review your details and reach out shortly.\n\nPowered by Swad Link"
    return await send_email(to_email, subject, html, text)


async def send_cafe_approval_email(
    *,
    to_email: str,
    owner_name: str,
    cafe_name: str,
    login_url: str,
    admin_login_token: str,
    login_email: str,
    temporary_password: str | None,
    admin_message: str | None = None,
) -> bool:
    subject = f"Your cafe account is ready - {cafe_name}"
    message_block = (
        f'<div style="background:#FEF3C7;border:1px solid #F0E3CC;border-radius:8px;padding:14px 18px;margin:16px 0;color:#92400E">'
        f'<p style="margin:0 0 4px;font-weight:700;font-size:13px">Message from the team:</p>'
        f'<p style="margin:0;font-size:14px">{_escape(admin_message)}</p></div>'
    ) if admin_message else ""
    html = f"""
<!DOCTYPE html>
<html lang="en"><body style="font-family:Arial,sans-serif;background:#FFFBF3;margin:0;padding:24px">
  <div style="max-width:620px;margin:0 auto;background:#fff;border:1px solid #F0E3CC;border-radius:12px;overflow:hidden">
    <div style="background:#92400E;padding:24px 28px;color:#fff"><h1 style="margin:0;font-size:22px">Your cafe account is ready</h1><p style="margin:6px 0 0;color:#fff8">{_escape(cafe_name)}</p></div>
    <div style="padding:28px;color:#44260F;line-height:1.6">
      <p>Hi {_escape(owner_name)}, your Swad Link account for <strong>{_escape(cafe_name)}</strong> has been approved.</p>
      {message_block}
      <h3>Your Login Details</h3>
      <p>Use these credentials to log in as the cafe owner:</p>
      <table style="border-collapse:collapse;margin:12px 0">
        <tr><th style="text-align:left;padding:6px 12px 6px 0">Login URL</th><td style="padding:6px 0"><a href="{_escape(login_url)}" style="color:#92400E;font-weight:bold">{_escape(login_url)}</a></td></tr>
        <tr><th style="text-align:left;padding:6px 12px 6px 0">Email</th><td style="padding:6px 0">{_escape(login_email)}</td></tr>
        {f'<tr><th style="text-align:left;padding:6px 12px 6px 0">Temporary password</th><td style="padding:6px 0"><strong>{_escape(temporary_password)}</strong></td></tr>' if temporary_password else ''}
      </table>
      <p>Share this URL with your staff. It is the cafe-specific login link for your team.{' Change the temporary password after first login.' if temporary_password else ' Use your existing password to log in.'}</p>
      <h3>Quick Start</h3>
      <ol>
        <li>Log in at your link, then go to Settings and add your cafe details.</li>
        <li>Go to Menu, create categories, and add items with prices.</li>
        <li>Go to Tables and QR, create tables, then print or display QR codes for customers.</li>
      </ol>
      <h3>Team roles</h3>
      <p>Admin: full access. Staff/Waiter: take orders and process payments. Kitchen Staff: kitchen tickets.</p>
      <p style="font-size:12px;color:#6B4220">Login token: {_escape(admin_login_token)}</p>
    </div>
    <div style="background:#FFFBF3;border-top:1px solid #F0E3CC;padding:18px 28px;color:#6B4220;font-size:12px">Need help? Reply to this email.</div>
  </div>
</body></html>
"""
    password_line = f"\nTemporary password: {temporary_password}" if temporary_password else ""
    text = f"Hi {owner_name},\n\nYour Swad Link account for {cafe_name} is ready.\nLogin URL: {login_url}\nEmail: {login_email}{password_line}\n\nQuick start: add cafe settings, add menu categories/items, create tables and QR codes.\n\nNeed help? Reply to this email."
    if admin_message:
        text += f"\n\nMessage from the team: {admin_message}"
    return await send_email(to_email, subject, html, text)


async def send_cafe_rejection_email(*, to_email: str, owner_name: str, cafe_name: str, admin_message: str | None = None) -> bool:
    subject = f"Update on your Swad Link request — {cafe_name}"
    message_block = (
        f'<div style="background:#FEF2F2;border:1px solid #FECACA;border-radius:8px;padding:14px 18px;margin:16px 0;color:#991B1B">'
        f'<p style="margin:0 0 4px;font-weight:700;font-size:13px">Reason:</p>'
        f'<p style="margin:0;font-size:14px">{_escape(admin_message)}</p></div>'
    ) if admin_message else ""
    html = f"""
<!DOCTYPE html>
<html lang="en"><body style="font-family:Arial,sans-serif;background:#FFFBF3;margin:0;padding:24px">
  <div style="max-width:540px;margin:0 auto;background:#fff;border:1px solid #F0E3CC;border-radius:12px;overflow:hidden">
    <div style="background:#92400E;padding:24px 28px;color:#fff"><h1 style="margin:0;font-size:22px">Swad Link</h1><p style="margin:6px 0 0;color:#fff8">Cafe account request</p></div>
    <div style="padding:28px;color:#44260F;line-height:1.6">
      <p>Hi {_escape(owner_name)},</p>
      <p>Thank you for applying for a Swad Link account for <strong>{_escape(cafe_name)}</strong>.</p>
      <p>After reviewing your request, we are unable to approve it at this time.</p>
      {message_block}
      <p>If you believe this is a mistake or have additional information to share, please reply to this email and we will be happy to take another look.</p>
    </div>
    <div style="background:#FFFBF3;border-top:1px solid #F0E3CC;padding:18px 28px;color:#6B4220;font-size:12px">Need help? Reply to this email.</div>
  </div>
</body></html>
"""
    text = f"Hi {owner_name},\n\nThank you for applying for {cafe_name}. After reviewing your request, we are unable to approve it at this time."
    if admin_message:
        text += f"\n\nReason: {admin_message}"
    text += "\n\nIf you believe this is a mistake, please reply to this email."
    return await send_email(to_email, subject, html, text)
