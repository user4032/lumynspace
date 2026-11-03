# Lumyn email verification with Resend

The login UI accepts Supabase email OTP codes. Supabase Auth sends the email, so connect Resend as its SMTP provider rather than sending or storing auth codes in the Lumyn app.

1. Verify `lumyn.space` in Resend and publish the DNS records Resend provides.
2. In Supabase Dashboard → Project Settings → Authentication → SMTP Settings, enable custom SMTP and use:
   - Host: `smtp.resend.com`
   - Port: `465` (SSL)
   - Username: `resend`
   - Password: the Resend API key, entered only in the dashboard
   - Sender email: `no-reply@lumyn.space`
   - Sender name: `Lumyn`
3. In Supabase Dashboard → Authentication → Email Templates, paste `confirmation.html` into **Confirm signup** and set the subject to `Твій код для Lumyn`.
4. Paste `recovery.html` into **Reset password** and set the subject to `Відновлення доступу до Lumyn`.
5. Keep `{{ .Token }}` in both templates. The Lumyn forms verify the code with Supabase Auth; link-based templates will not match this code-entry flow.

Resend delivery will not work until the domain is verified and Supabase's SMTP settings are saved. Never commit the Resend API key to this repository or expose it in a `NEXT_PUBLIC_` variable.
