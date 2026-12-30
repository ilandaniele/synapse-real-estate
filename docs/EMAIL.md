# Email: invitations, password reset and sales alerts

The API sends these emails:

- **Invitation**: an owner invites someone to the organization from «Miembros». The link opens
  `/accept-invite` in the admin, where the person sets a name and password. The link is single-use and
  valid for 7 days.
- **Password reset**: «¿Olvidaste tu contraseña?» on the login page. The link opens `/reset-password`, is
  single-use and valid for 1 hour. Setting a new password burns every other open link and revokes every
  session of that user.
- **Buyer password reset** (ADR-040): «Olvidé mi contraseña» in «Mi cuenta» on the showroom. Same rules; the link
  opens `/cuenta/nueva-contrasena`. Without `SMTP_URL` in production it answers 503 and there is no manual alternative.
- **Sales alert** (ADR-033): a new lead from a showroom, or a paid online reservation, goes to every member of the
  organization whose role can read leads (`OWNER`, `EDITOR`, `SALES`). If the deposit was paid for a unit that was
  already taken, the alert asks for a refund from Stripe. Addresses ending in `.local` (demo accounts) are skipped.
- **Synapse inquiry**: a demo or quote request from the Synapse site goes to `SALES_INBOX_EMAIL`.

Links carry the token in the URL fragment (`#token=...`), so it is never sent to a server or written to
access logs. The admin page reads it and removes it from the address bar. The database stores only the
sha256 hash of each token.

## Configuration

| Variable | Default | Meaning |
|---|---|---|
| `SMTP_URL` | empty | `smtp://` or `smtps://user:password@host:port`. Empty: emails are written to the API log (development only) |
| `MAIL_FROM` | `Synapse <no-reply@synapse.local>` | Sender |
| `ADMIN_PUBLIC_URL` | `http://localhost:3001` | Base of the links. Required in production when `SMTP_URL` is set |
| `SHOWROOM_PUBLIC_URL` | `http://localhost:3000` | Base of the buyer links. Required in production when `SMTP_URL` is set |
| `SALES_INBOX_EMAIL` | empty | Receives each demo or quote request sent from the Synapse Real Estate site. Empty: requests are only stored in `sales_inquiries` |

In production without `SMTP_URL`:
- Leads and reservations are stored, with no alert.
- Inviting still works. The response carries `inviteLink` once, and the admin shows it with a Copy button so
  the owner can send it through another channel. It is not shown again and is not in the invitation list.
- The self-service reset («¿Olvidaste tu contraseña?») answers **503** `SERVICE_UNAVAILABLE`. The page tells the
  user to ask an owner.
- An owner can open a member in «Miembros» and generate a one-time reset link (1 hour) to hand over. This is
  refused with 409 `MEMBER_IN_OTHER_ORGANIZATIONS` when the user also belongs to another organization (ADR-024).

## Local testing with Mailpit

Mailpit (MIT) catches every email locally. Nothing leaves the machine.

```bash
docker compose up -d mailpit
```

- SMTP: `smtp://localhost:1025`. Put `SMTP_URL=smtp://localhost:1025` in `.env`.
- Inbox UI and API: <http://localhost:8025>.

Tests that use it, skipped when the variable is unset:

```bash
cd apps/api && MAILPIT_SMTP_URL=smtp://localhost:1025 npx vitest run test/mailpit.test.ts
```

```bash
pnpm build && cd tests && E2E_SMTP_URL=smtp://localhost:1025 npx playwright test flow-f-invitations
```

## Production

Use any SMTP provider. Set the three variables in `.env.production` (see `.env.production.example`) and
restart the API. The deployed VM sends through Gmail since 2026-11-19 (see [DEPLOYMENT.md](DEPLOYMENT.md)).
