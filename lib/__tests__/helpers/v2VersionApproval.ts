// Explicit user approval on 2026-12-10 (v2 launch): bump the package version
// from 0.1.0 to 0.2.0. Earlier approval records stay frozen. This allows only
// the reviewed package bytes below, which change the "version" fields and
// nothing else; no dependency, hotel registration, hold, snapshot or
// collector change.
export const approvedV2VersionChanges = [
  {
    path: "package.json",
    beforeSha256: "3658faa917d3b73e7b4b4c090e8d4ce297b3c9746770ec8be4cedd36fbb6d5a0",
    afterSha256: "318d6a647614cae96ed0b8fa5ed2b76bc5f90ecd13ecebfb511364aba9f172dd",
  },
  {
    path: "package-lock.json",
    beforeSha256: "7160eb8942c7d8343d3290f37df6eea69c4159564b43bed18d76e18c1695a6cb",
    afterSha256: "bab42e4edd7da2ccbf7a102a0280eece5bba130a02befe1610046295d7adbcc5",
  },
] as const;
