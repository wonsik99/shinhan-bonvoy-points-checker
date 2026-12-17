// External review before the v2 launch (P2-2): a Bvlgari page that redirected
// elsewhere, such as a closed hotel sent to another city, still resolved the
// requested route from the shared navigation copies on every page and counted
// as a healthy hotel. The read-only weekly monitor now compares the final
// address with the requested route first and reports a mismatch for review.
// Requested by the owner on 2026-12-17 and recorded here for the owner's
// explicit approval before commit. Earlier approval records stay frozen. This
// allows only the monitor bytes below; no hotel registration, hold, snapshot,
// CI workflow, app code or upload-privacy change.
export const approvedBvlgariRedirectCheckChanges = [
  {
    path: "scripts/marriott/monitor.mjs",
    beforeSha256: "122ad1bb982ba4a90df290f34102695151928adbb9aec23468acb3aee7581c2d",
    afterSha256: "9fd0962593a7ba81ce6149d011332ebe0ed443455a5ffcdde9fbe38f0d7d1773",
  },
] as const;
