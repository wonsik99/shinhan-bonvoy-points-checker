// Explicit user approval on 2026-12-15 (v2 launch): apply `npm audit fix`
// without --force. Earlier approval records stay frozen. This allows only the
// reviewed lockfile bytes below. package.json is unchanged and the production
// dependency audit stays at zero. Most updated or added packages are
// development dependencies, but three build-time packages in the production
// tree also moved because development packages required newer versions:
// caniuse-lite 1.0.30001800 -> 1.0.30001833 and baseline-browser-mapping
// 2.11.28 -> 2.11.44 (used by next), and source-map-js 1.2.2 -> 1.3.0 (used
// by postcss). No hotel registration, hold, snapshot, collector or
// upload-privacy change.
export const approvedDevDependencyAuditChanges = [
  {
    path: "package-lock.json",
    beforeSha256: "bab42e4edd7da2ccbf7a102a0280eece5bba130a02befe1610046295d7adbcc5",
    afterSha256: "6845711b9440fc6d9910033ab03206b1e2b7cab0eab29065ec1ac244d31e065c",
  },
] as const;
