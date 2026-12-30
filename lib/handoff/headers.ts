/** The landing page's URL can carry a one-time token: never refer, index or store it. */

const HEADERS = [
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
  { key: "Cache-Control", value: "no-store" },
];

export function handoffHeaders() {
  return ["/handoff", "/en/handoff", "/vi/handoff"].map((source) => ({
    source,
    headers: HEADERS,
  }));
}
