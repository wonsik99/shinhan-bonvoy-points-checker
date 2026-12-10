// Requested on 2026-11-25, explicit user approval on 2026-12-10: update
// Next.js and eslint-config-next from 16.4.3 to 16.4.6
// for GHSA-mfr8-8qww-v76h, GHSA-vc7v-qv4w-wrv8, GHSA-7qx7-33qx-rqx2,
// GHSA-f3mh-rxg3-f5g2, GHSA-pc58-hwjq-p385, GHSA-rhh4-g77r-r9qj and
// GHSA-vvgp-ww4w-46vf (next >=16.0.0 <=16.4.4, all fixed in 16.4.6).
// Earlier approval records stay frozen. This allows only the reviewed package
// bytes below; no hotel registration, hold, snapshot or collector change.
export const approvedFrameworkSecurityUpdate2Changes = [
  {
    path: "package.json",
    beforeSha256: "50858455ba0684393f52ec76689e924a57da84772562d8f8f1e9b1412f81ae47",
    afterSha256: "3658faa917d3b73e7b4b4c090e8d4ce297b3c9746770ec8be4cedd36fbb6d5a0",
  },
  {
    path: "package-lock.json",
    beforeSha256: "ed3138afbd3f2317b45e954c6505178b9aeba73c74d4b3e139e37e0d44b9dc9c",
    afterSha256: "7160eb8942c7d8343d3290f37df6eea69c4159564b43bed18d76e18c1695a6cb",
  },
] as const;
