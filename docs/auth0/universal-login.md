# Auth0 Universal Login: Nivaran look (M4-AUTH, FE-5)

Applied to the `nivarann` development tenant on 29 Nov 2026: theme, custom text (login, login-id and
login-passwordless; English and Hindi), the code email's subject and body, OTP expiry 180 s. Not done: the
logo (needs the app's public URL) and a custom email provider. The footer keeps Auth0's "Don't have an
account?" because it sits in front of the "Sign up" link.

The sign-in page and the email code page are hosted by Auth0, so they change in the tenant, not in this repo.
Paste these by hand; nothing here calls the Management API. Takes about 5 minutes.

## 1. Theme (Branding > Universal Login > Customization Options)

| Setting | Value | Why |
|---|---|---|
| Logo URL | `https://<your web host>/nivaran-icon.png` (192 px square, the app icon) | Same mark as the app's sidebar |
| Logo position | Center, height 52 | |
| Primary button | `#0B7285` | Peacock (`--primary`, light) |
| Primary button label | `#FFFFFF` | `--primary-foreground` |
| Secondary button border | `#8597A0` | `--input` (3:1 edge) |
| Secondary button label | `#152025` | `--foreground` |
| Links and focused components | `#0B7285` | |
| Header / body text | `#152025` / `#4B5C64` | `--foreground` / `--muted-foreground` |
| Input border / background | `#8597A0` / `#EFF4F6` | the app's sunken field (`--input` / `--secondary`) |
| Widget background | `#FFFFFF` | `--card` |
| Widget border | `#E3EAED`, weight 1 | `--border` |
| Page background | `#F7FAFB` | `--background` |
| Font URL | leave empty | Auth0 needs one font file URL; the system font reads fine next to Baloo 2 headings |
| Font sizes | Title 24, Subtitle 16, Body 16, Buttons 16, Inputs 16, Links 16 | 16 px body (UI.md §3) |
| Font weights | Title bold, Buttons bold, others normal | chunky buttons (UI.md §5) |
| Button border radius | 10 | `rounded-button` is 14, but Auth0's maximum is 10 (a higher value is a 400 on save) |
| Input border radius | 10 | `rounded-input` is 12; Auth0's maximum is 10 |
| Widget corner radius | 20 | `rounded-card` |
| Widget shadow | on | |
| Social buttons layout | Bottom | Google under the email field, like the app's sheet |

## 2. Custom text (Branding > Universal Login > Advanced Options > Custom Text)

Pick the prompt, language English, then paste the JSON. Repeat for Hindi with the second block.

**Prompt `login-id`, screen `login-id` (en):**

```json
{
  "title": "Sign in to Nivaran",
  "description": "Use Google or your email. No password: we email you a 6-digit code.",
  "buttonText": "Continue",
  "emailPlaceholder": "Email address",
  "federatedConnectionButtonText": "Continue with ${connectionName}",
  "footerText": "Don't have an account?"
}
```

**Prompt `login-passwordless`, screen `login-passwordless-email-code` (en):**

```json
{
  "title": "Check your email",
  "description": "We sent a 6-digit code to ${email}. It works for 3 minutes.",
  "buttonText": "Sign in",
  "codePlaceholder": "6-digit code",
  "resendText": "Didn't get it?",
  "resendActionText": "Send a new code",
  "editEmailText": "Use a different email"
}
```

**Hindi (`hi`), same two screens:**

```json
{
  "title": "निवारण में साइन इन करें",
  "description": "Google या अपना ईमेल इस्तेमाल करें। कोई पासवर्ड नहीं: हम 6 अंकों का कोड ईमेल करेंगे।",
  "buttonText": "जारी रखें",
  "emailPlaceholder": "ईमेल पता",
  "federatedConnectionButtonText": "${connectionName} से जारी रखें",
  "footerText": "कर्मचारी और नगर कार्यालय भी यहीं साइन इन करते हैं।"
}
```

```json
{
  "title": "अपना ईमेल देखें",
  "description": "हमने ${email} पर 6 अंकों का कोड भेजा है। यह 3 मिनट तक चलेगा।",
  "buttonText": "साइन इन करें",
  "codePlaceholder": "6 अंकों का कोड",
  "resendText": "कोड नहीं मिला?",
  "resendActionText": "नया कोड भेजें",
  "editEmailText": "दूसरा ईमेल इस्तेमाल करें"
}
```

The JSON keys are Auth0's; if the dashboard rejects one (keys differ slightly between Auth0 releases),
drop that key and keep the rest.

## 3. The email with the code

`passwordless-email.html` in this folder. Paste it in **Authentication > Passwordless > Email >
Settings**: From `Nivaran <no-reply@your-domain>`, Subject `{{ code }} is your Nivaran sign-in code`,
Body = the file's contents. **It only takes effect once a custom email provider is set up** (Branding > Email Provider): with
Auth0's built-in provider every email uses Auth0's default template, whatever is saved here. Keep the OTP length at 6 and expiry at 180 seconds (matches the copy above).

## 4. Check

Open the app signed out, click Sign in, try both buttons; then request a code and read the email on a
phone and a desktop mail app (light and dark).
