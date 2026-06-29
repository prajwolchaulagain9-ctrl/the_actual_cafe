"""Test email configuration."""
import asyncio
import sys
from app.core.config import get_settings
from app.services.email import send_email

async def test_email():
    settings = get_settings()

    print(f"SMTP Host: {settings.smtp_host}")
    print(f"SMTP Port: {settings.smtp_port}")
    print(f"SMTP Username: {settings.smtp_username}")
    print(f"SMTP Password configured: {'Yes' if settings.smtp_password else 'No'}")
    print(f"Platform Admin Email: {settings.platform_admin_email}")
    print(f"Frontend URL: {settings.frontend_url}")
    print()

    if not settings.smtp_username or not settings.smtp_password:
        print("❌ SMTP credentials not configured")
        sys.exit(1)

    print("Testing email send...")
    result = await send_email(
        to_email=settings.smtp_username,
        subject="Test Email - SwadSync",
        body_html="<h1>Test Email</h1><p>If you receive this, email is working!</p>",
        body_text="Test Email - If you receive this, email is working!"
    )

    if result:
        print("[SUCCESS] Email sent successfully!")
    else:
        print("[FAILED] Email send failed")
        sys.exit(1)

if __name__ == "__main__":
    asyncio.run(test_email())
