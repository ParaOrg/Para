# 07: The owner's launch settings

Status: ready-for-human
Type: task
Who: the owner

Clicks only the owner can make. About an hour in total, in this order. Tick each when done.

- [ ] **Workers Paid ($5/month).** Cloudflare (Para account) → Workers & Pages → Plans. Removes the tiles Worker's 100,000-a-day cap. Tell the hub when it's on, so 03's full load test can run.
- [ ] **GitHub notifications.** github.com/ParaOrg/Para → Watch → All activity, or at least Issues. Then GitHub → Settings → Notifications: email on, and the GitHub mobile app installed. Without this, 04's alarms reach no one.
- [ ] **Two-factor sign-in** on GitHub, Cloudflare (both accounts), Supabase, Namecheap, Resend and Google. Store each recovery code offline.
- [ ] **Domain auto-renew** on at Namecheap (para-commute.org renews 2026-12-23).
- [ ] **Supabase plan limits:** fill in ticket 01.
- [ ] **The tiles rate limit** (not needed since the tiles Worker has its own, `workers/tiles/README.md`), after 03's load test gives its numbers: Cloudflare → para-commute.org → Security → WAF → Rate limiting rules, on hostname `tiles.para-commute.org`. The hub suggests the threshold from the test.
- [ ] **Cloudflare's GitHub access:** GitHub → ParaOrg → Settings → GitHub Apps → Cloudflare Workers and Pages → give it access to Para. This clears the red "Workers Builds: para" check.
- [ ] **DNSSEC** (optional, recommended): Cloudflare → para-commute.org → DNS → Settings → Enable DNSSEC, then add the DS record it shows at Namecheap.
- [ ] **The restore rehearsal,** once 05 is written: restore one backup on your computer, following `docs/operations.md`.
- [ ] **Send the privacy policy document** (06), so a session can check it against the code.
- [ ] **Error reports** (08, decided B; live before launch, the owner, 2026-12-22): the steps in `.scratch/error-reports/spec.md`, "The owner's steps": check Analytics Engine is on, a read-only analytics token as a GitHub secret, the emergency-stop WAF rule on the `para.ph` zone made and left off, the privacy paragraph, and three answers. Workers Paid (on since 2026-12-18) covers their cost.

## Comments
