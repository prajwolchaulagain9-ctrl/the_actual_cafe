"""
Async email service using Google SMTP (TLS on port 587).
Uses aiosmtplib — add to requirements.txt: aiosmtplib>=2.0.0

Google setup:
  1. Enable 2FA on the Gmail account.
  2. Generate an App Password: myaccount.google.com → Security → App Passwords.
  3. Set SMTP_USERNAME=your@gmail.com and SMTP_PASSWORD=<app-password> in .env.
"""
import logging
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

try:
    import aiosmtplib as _aiosmtplib
except ImportError:
    _aiosmtplib = None  # type: ignore[assignment]

from app.core.config import get_settings

logger = logging.getLogger(__name__)


async def send_email(
    to_email: str,
    subject: str,
    body_html: str,
    body_text: str | None = None,
) -> bool:
    settings = get_settings()
    if not settings.smtp_username or not settings.smtp_password:
        logger.warning("SMTP not configured — email not sent to %s", to_email)
        return False

    from_addr = settings.smtp_from_email or settings.smtp_username
    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = f"{settings.smtp_from_name} <{from_addr}>"
    msg["To"] = to_email

    if body_text:
        msg.attach(MIMEText(body_text, "plain"))
    msg.attach(MIMEText(body_html, "html"))

    try:
        if _aiosmtplib is None:
            logger.error("aiosmtplib not installed — cannot send email")
            return False
        await _aiosmtplib.send(
            msg,
            hostname=settings.smtp_host,
            port=settings.smtp_port,
            username=settings.smtp_username,
            password=settings.smtp_password,
            start_tls=True,
        )
        logger.info("Email sent to %s — %s", to_email, subject)
        return True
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
      <p>Powered by SwadSync</p>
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
      &copy; 2026 {cafe_name} · SwadSync cafe management<br/>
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
