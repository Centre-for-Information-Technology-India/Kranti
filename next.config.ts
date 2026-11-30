import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { execFileSync } from "node:child_process";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

function buildRevision(): string {
  try {
    const revision = execFileSync("git", ["rev-parse", "HEAD"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    if (/^[0-9a-f]{40}$/.test(revision)) return revision;
  } catch {
    // Some deployment builders omit .git; use their commit environment instead.
  }

  const revision = process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.GITHUB_SHA;
  return revision && /^[0-9a-f]{40}$/.test(revision) ? revision : "unavailable";
}

const revision = buildRevision();
const buildTime = new Date().toISOString();

const nextConfig: NextConfig = {
  env: {
    KRANTI_BUILD_REVISION: revision,
    KRANTI_BUILD_TIME: buildTime,
  },
  // ── non-www → www canonical redirect ─────────────────────────────────────
  // The app is hosted at www.kranti.org.in (confirmed working in GSC).
  // Redirect bare domain traffic to www so all signals consolidate on one URL.
  // This also fixes: GSC "Alternative page with proper canonical tag" issue.
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "kranti.org.in" }],
        destination: "https://www.kranti.org.in/:path*",
        permanent: true, // 301 — passes link equity to canonical
      },
    ];
  },

  // ── Security & caching headers ─────────────────────────────────────────────
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [{ key: "X-Kranti-Revision", value: revision }],
      },
      {
        // Allow public pages to be cached by CDN and browser
        source: "/((?!api|_next|sign-in|sign-up|dashboard|admin|issues|issue/new|petition/new|campaign/new|report/new).*)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, s-maxage=3600, stale-while-revalidate=86400",
          },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-XSS-Protection", value: "1; mode=block" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        // Auth and private pages: never cache
        source: "/(sign-in|sign-up|dashboard|admin)(.*)",
        headers: [
          {
            key: "Cache-Control",
            value: "no-store, no-cache, must-revalidate",
          },
        ],
      },
      {
        // Issue details may include review-pending content for the creator.
        source: "/issues/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "private, no-store, max-age=0",
          },
        ],
      },
      {
        // Petition details may include review-pending content for the creator.
        source: "/petitions/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "private, no-store, max-age=0",
          },
        ],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
