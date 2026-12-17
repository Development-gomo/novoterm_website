import { DEFAULT_LANG, SUPPORTED_LANGS } from "../../lib/api";
import { fetchHeadlessVideos, getWatchPath } from "../../lib/headlessVideo";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.novoterm.se").replace(/\/$/, "");
const WP_API = (process.env.NEXT_PUBLIC_WP_URL || "").replace(/\/$/, "");
if (!SITE_URL || !WP_API) {
  console.error("Missing environment variables for sitemap");
}

// CPTs to include: [wp rest endpoint, { sv: prefix, en: prefix }]
const POST_TYPES = [
  ["pages",       { sv: "",           en: "" }],
  ["posts",       { sv: "/artiklar",  en: "/articles" }],
  ["service",     { sv: "/tjanster",  en: "/services" }],
  ["industry",    { sv: "/branscher", en: "/industry" }],
  ["case_study",  { sv: "/kundcase",  en: "/client-case" }],
];

// WP page slugs served at a different public path (mirrors PAGE_SLUG_ALIASES
// in [[...slug]].js) — the Swedish "videos" page lives at /videor.
const PAGE_PATH_ALIASES = {
  sv: { videos: "videor" },
};

// The agent layer (a separate app behind rewrites). Its lastmod is the date
// that app last verified its content, read from /agent/v1/index.json.
const STATIC_SITEMAP_URLS = [
  { path: "/agent", changefreq: "monthly", priority: "0.5" },
  { path: "/llms.txt", changefreq: "monthly", priority: "0.4" },
  { path: "/llms-full.txt", changefreq: "monthly", priority: "0.4" },
  { path: "/ai.txt", changefreq: "monthly", priority: "0.4" },
];

// Utility pages that are not content: newsletter unsubscribe and thank-you
// pages (by slug, in either language).
const EXCLUDED_PAGE_SLUG = /(^|-)(unsubscribe|thank-?you|thankyou|tack)(-|$)/;

// Priority by page importance: home, then contact and services (what people
// buy), then the main hub pages and industries, then cases, articles and
// videos, then legal and form pages.
const KEY_PAGES = new Set(["om-oss", "about-us", "sprak", "languages", "kundcase", "client-cases", "fragor-svar", "faq", "produktions-byraer-kommunikations-byraer"]);
const CONTACT_PAGES = new Set(["kontakta-oss", "contact-us", "contact"]);
const LISTING_PAGES = new Set(["artiklar", "articles", "videos", "videor"]);
const MINOR_PAGES = new Set(["integritetspolicy", "privacy-policy", "event-registration"]);

function pagePriority(endpoint, slug) {
  if (endpoint === "pages") {
    if (slug === "home") return "1.0";
    if (CONTACT_PAGES.has(slug)) return "0.9";
    if (KEY_PAGES.has(slug)) return "0.8";
    if (LISTING_PAGES.has(slug)) return "0.6";
    if (MINOR_PAGES.has(slug)) return "0.3";
    return "0.6";
  }
  return { service: "0.9", industry: "0.8", case_study: "0.7", posts: "0.6" }[endpoint] || "0.5";
}

async function fetchAgentLastmod() {
  try {
    const res = await fetch(`${SITE_URL}/agent/v1/index.json`, { headers: { Accept: "application/json" } });
    if (!res.ok) return null;
    const modified = (await res.json())?.modified;
    return modified ? toW3CDate(modified) : null;
  } catch {
    return null;
  }
}

// SiteGround's anti-bot can drop or challenge requests (e.g. bot-like
// User-Agents get the socket closed), so log every failure instead of
// silently dropping the whole post type. Don't set a custom User-Agent.
const WP_FETCH_HEADERS = { Accept: "application/json" };

async function fetchPostsPage(endpoint, lang, page) {
  const url = `${WP_API}/wp-json/wp/v2/${endpoint}?per_page=100&page=${page}&lang=${lang}&_fields=slug,modified,yoast_head_json.robots`;
  const res = await fetch(url, { headers: WP_FETCH_HEADERS });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`${res.status} ${res.statusText} ${text.slice(0, 160)}`);
  }
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(`non-JSON response (${res.headers.get("content-type")}): ${text.slice(0, 160)}`);
  }
  if (!Array.isArray(data)) throw new Error(`unexpected response: ${text.slice(0, 160)}`);
  return { data, totalPages: Number(res.headers.get("x-wp-totalpages")) || 1 };
}

async function fetchAllPosts(endpoint, lang) {
  try {
    const first = await fetchPostsPage(endpoint, lang, 1);
    const rest = await Promise.all(
      Array.from({ length: first.totalPages - 1 }, (_, i) => fetchPostsPage(endpoint, lang, i + 2))
    );
    return [first.data, ...rest.map((r) => r.data)].flat();
  } catch (error) {
    console.error(`[sitemap] ${endpoint} (${lang}) fetch failed:`, error.message, error.cause?.code || error.cause?.message || "");
    return [];
  }
}


// A real modification date, or null (the <lastmod> line is then left out —
// a made-up "now" would tell crawlers every page changed on every request).
function toW3CDate(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  return isNaN(d.getTime()) ? null : d.toISOString();
}

function escapeXml(str) {
  return String(str || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

function videoSitemapBlock(video) {
  const locationTag = video.content_url
    ? `      <video:content_loc>${escapeXml(video.content_url)}</video:content_loc>`
    : `      <video:player_loc>${escapeXml(video.embed_url)}</video:player_loc>`;
  const durationTag = video.duration_seconds
    ? `\n      <video:duration>${escapeXml(video.duration_seconds)}</video:duration>`
    : "";
  const publicationDateTag = video.upload_date
    ? `\n      <video:publication_date>${escapeXml(video.upload_date)}</video:publication_date>`
    : "";

  return `    <video:video>
      <video:thumbnail_loc>${escapeXml(video.thumbnail_url)}</video:thumbnail_loc>
      <video:title>${escapeXml(video.title)}</video:title>
      <video:description>${escapeXml(video.description)}</video:description>
${locationTag}${durationTag}${publicationDateTag}
    </video:video>`;
}

export async function getServerSideProps({ res }) {
  const urls = [];
  const agentLastmod = await fetchAgentLastmod();

  urls.push(
    ...STATIC_SITEMAP_URLS.map((url) => ({
      loc: `${SITE_URL}${url.path}`,
      lastmod: agentLastmod,
      changefreq: url.changefreq,
      priority: url.priority,
    }))
  );

  // Fetch every post type for every language in parallel
  const postsByKey = Object.fromEntries(
    await Promise.all(
      SUPPORTED_LANGS.flatMap((lang) =>
        POST_TYPES.map(async ([endpoint]) => [`${lang}:${endpoint}`, await fetchAllPosts(endpoint, lang)])
      )
    )
  );
  let wpUrlCount = 0;

  for (const lang of SUPPORTED_LANGS) {
    const langPrefix = lang === DEFAULT_LANG ? "" : `/${lang}`;

    for (const [endpoint, prefixes] of POST_TYPES) {
      const pathPrefix = prefixes[lang] ?? prefixes.en;
      const posts = postsByKey[`${lang}:${endpoint}`];

      for (const post of posts) {
        const slug = post.slug;
        // Skip pages marked as noindex in Yoast SEO (WP admin → Yoast → Advanced tab)
        if (post.yoast_head_json?.robots?.index === "noindex") continue;
        if (endpoint === "pages" && EXCLUDED_PAGE_SLUG.test(slug)) continue;
        const lastmod = toW3CDate(post.modified);

        // Pages: "home" slug → root, others → /slug
        let path;
        if (endpoint === "pages") {
          path = slug === "home" ? "" : `/${PAGE_PATH_ALIASES[lang]?.[slug] || slug}`;
        } else {
          path = `${pathPrefix}/${slug}`;
        }

        const loc = `${SITE_URL}${langPrefix}${path}`;

        // Determine priority & changefreq
        const isHome = endpoint === "pages" && slug === "home";
        const priority = pagePriority(endpoint, slug);
        const changefreq = isHome ? "weekly" : "monthly";

        urls.push({ loc, lastmod, changefreq, priority });
        wpUrlCount++;
      }
    }

    // The language root (e.g. /en) is the "home" page above, with its real
    // modification date; it is not added a second time.
  }

  const videosByLang = await Promise.all(
    SUPPORTED_LANGS.map((lang) => fetchHeadlessVideos({ perPage: 100, lang }))
  );

  for (const [i, lang] of SUPPORTED_LANGS.entries()) {
    const videos = videosByLang[i];
    const videoEntries = videos.filter(
      (video) =>
        video.indexing_enabled !== false &&
        video.sitemap_enabled !== false &&
        video.slug &&
        video.thumbnail_url &&
        video.title &&
        video.description &&
        (video.content_url || video.embed_url)
    );

    for (const video of videoEntries) {
      urls.push({
        loc: `${SITE_URL}${getWatchPath(video.slug, lang)}`,
        lastmod: toW3CDate(video.modified),
        changefreq: "monthly",
        priority: "0.5",
        video,
      });
    }
  }

  // One entry per URL (the first one wins).
  const seen = new Set();
  const unique = urls.filter((u) => (seen.has(u.loc) ? false : (seen.add(u.loc), true)));

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">
${unique
  .map(
    (u) => `  <url>
    <loc>${escapeXml(u.loc)}</loc>
${u.lastmod ? `    <lastmod>${u.lastmod}</lastmod>` : ""}
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
${u.video ? videoSitemapBlock(u.video) : ""}
  </url>`
  )
  .join("\n")}
</urlset>`;

  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  if (wpUrlCount === 0) {
    // WordPress was unreachable — don't let the CDN cache a near-empty
    // sitemap; 503 tells crawlers to retry later.
    console.error("[sitemap] no WordPress URLs fetched; serving uncached 503");
    res.statusCode = 503;
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Retry-After", "600");
  } else {
    res.setHeader("Cache-Control", "s-maxage=3600, stale-while-revalidate");
  }
  res.write(xml);
  res.end();


  return { props: {} };
}

// Component is never rendered — XML is sent directly
export default function Sitemap() {
  return null;
}
