// Focus keys for the command center's drill levels. Focus lives in the _dash
// layout search params (see routes/_dash.tsx), so a drilled level deep-links
// and survives refresh. Moving between modules clears every key listed here.
export const FOCUS_KEYS = [
  "workType",
  "teamId",
  "contributorId",
  "patternId",
  "clusterId",
] as const;
