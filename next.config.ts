import type { NextConfig } from "next";

// rangedeck.app expires on 2027-01-19. Once it's gone, delete everything below that
// mentions the old host, plus public/move and its tests.
const NEW_ORIGIN = "https://rangedeck.kegler.dev";
const OLD_APEX = { type: "host" as const, value: "rangedeck\\.app" };
const OLD_WWW = { type: "host" as const, value: "www\\.rangedeck\\.app" };
const OLD_HOSTS = { type: "host" as const, value: "(?:www\\.)?rangedeck\\.app" };

const WANTS_HTML = { type: "header" as const, key: "accept", value: ".*text/html.*" };
const CRAWLER = {
  type: "header" as const,
  key: "user-agent",
  value:
    ".*(?:[Bb]ot|[Cc]rawl|[Ss]pider|[Ss]lurp|Google-InspectionTool|GoogleOther|ChatGPT-User|Claude-User|Perplexity-User|facebookexternalhit|meta-externalagent|WhatsApp|Lighthouse).*",
};

const nextConfig: NextConfig = {
  reactCompiler: true,

  async redirects() {
    const destination = `${NEW_ORIGIN}/:path*`;
    return [
      { source: "/:path*", has: [OLD_HOSTS, CRAWLER], destination, permanent: true },
      { source: "/:path*", has: [OLD_HOSTS], missing: [WANTS_HTML], destination, permanent: true },
      // A person on www: their ranges are stored under the apex, so they go there first.
      {
        source: "/:path*",
        has: [OLD_WWW],
        destination: "https://rangedeck.app/:path*",
        permanent: false,
      },
    ];
  },

  async rewrites() {
    return {
      // A person on the old host gets a page that carries their saved ranges over and then
      // redirects. A 308 here would leave the ranges behind, and browsers may cache it.
      beforeFiles: [{ source: "/:path*", has: [OLD_APEX], destination: "/move/send.html" }],
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
