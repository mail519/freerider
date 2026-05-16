## Admin Dashboard udvidelse

Stort scope — opdeles i logiske blokke. Alt bygges på eksisterende tabeller + 3 nye tabeller.

### 1. Database (migration)

Tilføj kolonner til `profiles`:
- `plan` text default 'free' (free|trial|pro|cancelled)
- `trial_ends_at` timestamptz
- `suspended` boolean default false
- `last_active_at` timestamptz

Nye tabeller (alle med RLS — kun admins kan læse/skrive via `has_role`):
- `manual_payments` (id, user_id, amount_dkk, payment_date, note, created_by, created_at)
- `admin_notes` (id, user_id, note, created_by, created_at)
- `admin_actions` (id, admin_id, action, target_user_id, details jsonb, created_at)

### 2. Dashboard udvidelser (`AdminDashboard.tsx`)

3 nye stat cards:
- Aktive trials (count where trial_ends_at > now)
- Gns. ture/bruger/md (beregnes klient-side)
- Total fradrag dokumenteret (sum trips.beløb)

Recharts line chart "Brugervækst" — sidste 12 uger, nye brugere/uge baseret på `profiles.created_at`.

### 3. Kunde-detaljeside (`AdminCustomerDetail.tsx` udvides)

Sektioner:
- **Profil**: navn/email/oprettet/sidst aktiv + plan badge + plan dropdown
- **Handlinger**: Reset password (auth.resetPasswordForEmail), Suspend toggle, Slet bruger (modal m. email-bekræftelse — kalder edge function der bruger service role)
- **Turhistorik**: tabel + total + CSV export
- **Manuel betalingslog**: tabel + "Tilføj betaling" modal
- **Interne noter**: liste + tilføj/slet

### 4. Edge function: `admin-user-action`
Verify caller er admin, udfører destructive ops via service role (delete user, suspend = ban via auth admin API). Logger til `admin_actions`.

### 5. Ture-side (`AdminTrips.tsx` udvides)
Filter: dato-range + bruger-dropdown + søg på formål/destination. CSV export.

### 6. Indstillinger (`AdminSettings.tsx`)
- **System Status**: pings til 3 services via edge function `admin-system-status` (OpenAI, ORS, Supabase). Refresh-knap.
- **Admin brugere**: liste fra `user_roles` joined m. profiles. Tilføj/fjern admin.

### 7. Audit log (`AdminAuditLog.tsx` ny side)
Tabel fra `admin_actions` + filter på dato/admin. Tilføj til sidebar.

### 8. Hjælper
`logAdminAction(action, target_user_id, details)` util — kaldes fra alle destructive ops.

### Tekniske detaljer
- Confirmations: AlertDialog fra shadcn
- CSV: simpel client-side blob download
- Sidebar: tilføj "Audit log" link i `AdminLayout`
- Plan badge: farvet Badge component baseret på plan-værdi

### Rækkefølge ved implementering
1. Migration (database + RLS)
2. Edge functions (admin-user-action, admin-system-status)
3. Dashboard stats + chart
4. Customer detail page (alle sektioner)
5. Trips filter/export
6. Settings (status + admin brugere)
7. Audit log side + sidebar link
