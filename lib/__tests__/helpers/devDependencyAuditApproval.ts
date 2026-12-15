// Explicit user approval on 2026-12-15 (v2 launch): apply `npm audit fix`
// without --force. Earlier approval records stay frozen. This allows only the
// reviewed lockfile bytes below. package.json is unchanged, every updated or
// added package is a development dependency, and the production dependency
// audit stays at zero; no hotel registration, hold, snapshot, collector or
// upload-privacy change.
export const approvedDevDependencyAuditChanges = [
  {
    path: "package-lock.json",
    beforeSha256: "bab42e4edd7da2ccbf7a102a0280eece5bba130a02befe1610046295d7adbcc5",
    afterSha256: "6845711b9440fc6d9910033ab03206b1e2b7cab0eab29065ec1ac244d31e065c",
  },
] as const;
