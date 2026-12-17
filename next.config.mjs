/** @type {import('next').NextConfig} */
const WP_URL = process.env.NEXT_PUBLIC_WP_URL?.replace(/\/$/, '') || '';

// next/image only loads remotes from these hosts (see https://nextjs.org/docs/messages/next-image-unconfigured-host)
const imageHostnames = new Set(["backend.novoterm.se", "gomostaging.com", "i.ytimg.com"]);
if (WP_URL) {
  try {
    imageHostnames.add(new URL(WP_URL).hostname);
  } catch {
    /* ignore invalid NEXT_PUBLIC_WP_URL */
  }
}

const AGENT_ORIGIN = "https://novoterm-agent.vercel.app";

const nextConfig = {
  reactStrictMode: true,
  bundlePagesRouterDependencies: true,

  compiler: {
    removeConsole:
      process.env.NODE_ENV === "production"
        ? { exclude: ["error", "warn"] }
        : false,
  },

  experimental: {
    optimizePackageImports: ["swiper", "gsap", "framer-motion"],
  },

  // Next 16 uses Turbopack by default in dev. An explicit config keeps
  // custom production webpack settings from tripping the dev-time warning.
  turbopack: {},

  onDemandEntries: {
    maxInactiveAge: 15 * 60 * 1000, // Reduce inactive page holds
    pagesBufferLength: 2, // Fewer pages in buffer
  },

  // Add the i18n (internationalization) configuration for multilingual support
  i18n: {
    locales: ['sv', 'en'],
    defaultLocale: 'sv',
    localeDetection: false, // Don't auto-redirect based on browser language
  },

  images: {
    formats: ["image/webp"],
    qualities: [55, 60, 70, 72, 75, 100],
    minimumCacheTTL: 60 * 60 * 24 * 7,
    deviceSizes: [320, 384, 640, 750, 828, 1080, 1200, 1280, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    remotePatterns: [...imageHostnames].map((hostname) => ({
      protocol: "https",
      hostname,
    })),
  },

  async rewrites() {
    return {
      beforeFiles: [
        {
          source: "/agent",
          destination: `${AGENT_ORIGIN}/agent`,
        },
        {
          source: "/agent/:path*",
          destination: `${AGENT_ORIGIN}/agent/:path*`,
        },
        {
          source: "/llms.txt",
          destination: `${AGENT_ORIGIN}/llms.txt`,
        },
        {
          source: "/llms-full.txt",
          destination: `${AGENT_ORIGIN}/llms-full.txt`,
        },
        {
          source: "/ai.txt",
          destination: `${AGENT_ORIGIN}/ai.txt`,
        },
        {
          source: "/openapi.json",
          destination: `${AGENT_ORIGIN}/openapi.json`,
        },
        {
          source: "/api-catalog.json",
          destination: `${AGENT_ORIGIN}/api-catalog.json`,
        },
        {
          source: "/mcp",
          destination: `${AGENT_ORIGIN}/mcp`,
        },
        {
          source: "/mcp/:path*",
          destination: `${AGENT_ORIGIN}/mcp/:path*`,
        },
        // Agent discovery files served by the agent deployment (v1.3.0, Nov 2026).
        // Mapped one by one, not /.well-known/:path*, so other well-known files
        // (security.txt, app links, domain verification) can still live here.
        {
          source: "/.well-known/ard.json",
          destination: `${AGENT_ORIGIN}/.well-known/ard.json`,
        },
        {
          source: "/.well-known/api-catalog",
          destination: `${AGENT_ORIGIN}/.well-known/api-catalog`,
        },
        {
          source: "/.well-known/mcp/server-card.json",
          destination: `${AGENT_ORIGIN}/.well-known/mcp/server-card.json`,
        },
        // MCP discovery document pointing to the server card (Dec 2026).
        {
          source: "/.well-known/mcp.json",
          destination: `${AGENT_ORIGIN}/.well-known/mcp.json`,
        },
      ],
      afterFiles: [
        {
          source: "/wp-api/:path*",
          destination: `${WP_URL}/wp-json/:path*`,
        },
      ],
      fallback: [],
    };
  },

  async redirects() {
    // With i18n, `locale: false` sources are matched against the path with the
    // default locale prepended, so Swedish (unprefixed) URLs need the `/sv` prefix.
    return [
      // Old English video URL that lived under the Swedish /watch path
      {
        source: '/sv/watch/translations-of-training-and-leadership-material',
        destination: '/en/videos/training-leadership-translation',
        permanent: true,
        locale: false,
      },
      {
        source: '/en/watch/:slug*',
        destination: '/en/videos/:slug*',
        permanent: true,
        locale: false,
      },
      {
        source: '/sv/watch/:slug*',
        destination: '/videor/:slug*',
        permanent: true,
        locale: false,
      },
      // Swedish video listing moved from /videos to /videor
      {
        source: '/sv/videos',
        destination: '/videor',
        permanent: true,
        locale: false,
      },
      {
        source: '/home',
        destination: '/',
        permanent: true,
      },
      {
        source: '/en/home',
        destination: '/en',
        permanent: true,
      },
    ];
  },
  
  // Add custom headers for caching Cookiebot
  async headers() {
    return [
      // Agent discovery (RFC 8288 Link header): every page points to the RFC 9727
      // API catalog, the OpenAPI description and the ARD manifest.
      {
        source: "/:path*",
        headers: [
          {
            key: "Link",
            value: [
              '<https://www.novoterm.se/.well-known/api-catalog>; rel="api-catalog"',
              '<https://www.novoterm.se/openapi.json>; rel="service-desc"; type="application/vnd.oai.openapi+json"',
              '<https://www.novoterm.se/.well-known/ard.json>; rel="ard"; type="application/json"',
            ].join(", "),
          },
        ],
      },
      // Paths served by the agent deployment: the cache here must keep the
      // compressed and uncompressed copies apart. Without Vary, it served
      // gzip/Brotli bodies to clients that ask for none (seen 2026-12-17 on
      // /llms.txt, /.well-known/ard.json and others). The two HTML pages keep
      // Next.js's own router values too.
      ...[
        "/llms.txt", "/llms-full.txt", "/ai.txt", "/openapi.json", "/api-catalog.json",
        "/agent/v1/:path*", "/agent/md/:path*", "/mcp", "/mcp/:path*",
        "/.well-known/ard.json", "/.well-known/api-catalog", "/.well-known/mcp/server-card.json", "/.well-known/mcp.json",
      ].map((source) => ({ source, headers: [{ key: "Vary", value: "Accept-Encoding" }] })),
      ...["/agent", "/agent/mcp"].map((source) => ({
        source,
        headers: [{ key: "Vary", value: "rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch, Accept-Encoding" }],
      })),
      {
        source: '/uc.js', // Directly matching Cookiebot script URL
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable', // Cache for 1 year
          },
        ],
      },
    ];
  },

  webpack(config, { dev, isServer }) {
    if (!dev && !isServer) {
      config.optimization = {
        ...config.optimization,
        minimize: true,
        moduleIds: "deterministic",
        chunkIds: "deterministic",
        splitChunks: {
          ...config.optimization?.splitChunks,
          chunks: "all",
          minSize: 20_000,
          maxSize: 180_000,
          cacheGroups: {
            ...config.optimization?.splitChunks?.cacheGroups,
            framework: {
              test: /[\\/]node_modules[\\/](react|react-dom|next)[\\/]/,
              name: "framework",
              chunks: "all",
              priority: 40,
              enforce: true,
            },
            vendors: {
              test: /[\\/]node_modules[\\/]/,
              name(module) {
                const match = module.context?.match(
                  /[\\/]node_modules[\\/](.*?)([\\/]|$)/
                );
                const packageName = match?.[1]?.replace("@", "") || "vendor";
                return `vendor.${packageName}`;
              },
              chunks: "all",
              priority: 20,
              reuseExistingChunk: true,
            },
            commons: {
              name: "commons",
              minChunks: 2,
              priority: 10,
              reuseExistingChunk: true,
            },
          },
        },
      };
    }

    return config;
  },
};

export default nextConfig;
