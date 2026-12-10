// Pre-launch mobile UI pass requested on 2026-11-07 (v2 launch): footer status
// line, step-1 support wording and other 375px layout fixes. Earlier approval
// records stay frozen. This allows only the reviewed app/page.tsx bytes below;
// no analysis, collector, CSP, feedback payload or hotel data change.
// Explicit user approval to commit on 2026-12-10.
export const approvedMobileUiChanges = [
  {
    path: "app/page.tsx",
    beforeSha256: "95c8826fb1aaab3ebad2a93bf02e85e9ac0e3c70d22c242951e63ab3b0bbf444",
    afterSha256: "b70de79349bd3f5ae06ed3e26a9cc1d24a7cfd9805341769793ff9d16f6d37f0",
  },
] as const;
