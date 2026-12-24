import crypto from "crypto";
import { DEFAULT_LANG, localePath, resolveLang, withLocalePrefix } from "./api";

const WP_URL = process.env.NEXT_PUBLIC_WP_URL?.replace(/\/$/, "");

const PREVIEW_TYPES = {
  post: {
    endpoint: "posts",
    path(post, lang) {
      return localePath("article", post?.slug || post?.id, lang);
    },
  },
  page: {
    endpoint: "pages",
    path(post) {
      return post?.slug === "home" ? "/" : `/${post?.slug || post?.id || ""}`;
    },
  },
  service: {
    endpoint: "service",
    path(post, lang) {
      return localePath("service", post?.slug || post?.id, lang);
    },
  },
  industry: {
    endpoint: "industry",
    path(post, lang) {
      return localePath("industry", post?.slug || post?.id, lang);
    },
  },
  case_study: {
    endpoint: "case_study",
    path(post, lang) {
      return localePath("caseStudy", post?.slug || post?.id, lang);
    },
  },
};

function getPreviewSecret() {
  return process.env.NEXT_PREVIEW_SECRET || process.env.PREVIEW_SECRET || "";
}

function safeEquals(a = "", b = "") {
  const aBuffer = Buffer.from(String(a));
  const bBuffer = Buffer.from(String(b));

  if (aBuffer.length !== bBuffer.length) return false;

  return crypto.timingSafeEqual(aBuffer, bBuffer);
}

function getPreviewAuthHeader() {
  const username = process.env.WP_PREVIEW_USERNAME || process.env.WP_API_USER;
  const password =
    process.env.WP_PREVIEW_APP_PASSWORD ||
    process.env.WP_PREVIEW_PASSWORD ||
    process.env.WP_API_PASS;

  if (!username || !password) return null;

  return `Basic ${Buffer.from(`${username}:${password}`).toString("base64")}`;
}

export function isValidPreviewSecret(secret) {
  const expected = getPreviewSecret();

  return Boolean(expected && secret && safeEquals(secret, expected));
}

// ─── Public (shareable) preview links ────────────────────────────────────────
// A public preview token opens ONE draft for a limited time, without a
// WordPress login and without exposing the site-wide preview secret.
// Format: base64url(JSON payload) + "." + base64url(HMAC-SHA256 signature)
// Payload: { i: postId, t: type, l: lang, e: expiry (unix seconds) }
export const PUBLIC_PREVIEW_DEFAULT_DAYS = 7;
export const PUBLIC_PREVIEW_MAX_DAYS = 30;

function publicPreviewKey() {
  const secret = process.env.PUBLIC_PREVIEW_SECRET || getPreviewSecret();
  if (!secret) return null;
  // Derive a dedicated key so a token signature never equals the raw secret's use elsewhere.
  return crypto.createHmac("sha256", secret).update("public-preview-v1").digest();
}

function base64url(input) {
  return Buffer.from(input).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function signPublicPreview(payloadPart, key) {
  return base64url(crypto.createHmac("sha256", key).update(payloadPart).digest());
}

export function createPublicPreviewToken({ postId, type = "post", lang = DEFAULT_LANG, days = PUBLIC_PREVIEW_DEFAULT_DAYS }) {
  const key = publicPreviewKey();
  if (!key) throw new Error("Preview secret is not configured.");

  const numericDays = Number(days);
  const validDays = Number.isFinite(numericDays) && numericDays > 0
    ? Math.min(numericDays, PUBLIC_PREVIEW_MAX_DAYS)
    : PUBLIC_PREVIEW_DEFAULT_DAYS;
  const expiresAt = Math.floor(Date.now() / 1000) + Math.round(validDays * 24 * 60 * 60);

  const payloadPart = base64url(
    JSON.stringify({ i: String(postId), t: normalizePreviewType(type), l: resolveLang(lang), e: expiresAt })
  );

  return { token: `${payloadPart}.${signPublicPreview(payloadPart, key)}`, expiresAt };
}

function decodePayload(payloadPart) {
  try {
    const json = Buffer.from(payloadPart.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
    return JSON.parse(json);
  } catch {
    return null;
  }
}

// Checks a public preview token and says why it fails:
//   { status: "valid", postId, type, lang, expiresAt }
//   { status: "expired", lang, expiresAt }  (genuine token, past its expiry)
//   { status: "invalid", lang }             (malformed, tampered or unsigned)
// For a failed token, lang only picks the language of the error page.
export function inspectPublicPreviewToken(token) {
  const key = publicPreviewKey();
  if (!key || typeof token !== "string") return { status: "invalid", lang: DEFAULT_LANG };

  const [payloadPart, signature, extra] = token.split(".");
  const payload = payloadPart ? decodePayload(payloadPart) : null;
  const lang = resolveLang(payload?.l || DEFAULT_LANG);

  if (!payload || !signature || extra !== undefined) return { status: "invalid", lang };
  if (!safeEquals(signature, signPublicPreview(payloadPart, key))) return { status: "invalid", lang };

  const expiresAt = Number(payload.e);
  if (!payload.i || !Number.isFinite(expiresAt)) return { status: "invalid", lang };
  if (expiresAt * 1000 < Date.now()) return { status: "expired", lang, expiresAt };

  return {
    status: "valid",
    postId: String(payload.i),
    type: normalizePreviewType(payload.t),
    lang,
    expiresAt,
  };
}

// Returns { postId, type, lang, expiresAt } for a valid, unexpired token, otherwise null.
export function verifyPublicPreviewToken(token) {
  const result = inspectPublicPreviewToken(token);
  if (result.status !== "valid") return null;
  const { postId, type, lang, expiresAt } = result;
  return { postId, type, lang, expiresAt };
}

export function normalizePreviewType(type) {
  return PREVIEW_TYPES[type] ? type : "post";
}

export function getPreviewPath(post, type = "post", lang = DEFAULT_LANG) {
  const resolvedLang = resolveLang(lang);
  const previewType = normalizePreviewType(type);
  const path = PREVIEW_TYPES[previewType].path(post, resolvedLang);

  return withLocalePrefix(path, resolvedLang);
}

export function getPostLang(post, fallbackLang = DEFAULT_LANG) {
  const rawLang =
    post?.lang ||
    post?.language ||
    post?.locale ||
    post?.wpml_current_locale ||
    fallbackLang;
  const shortLang = String(rawLang).split(/[-_]/)[0];

  return resolveLang(shortLang);
}

export async function fetchPreviewPostById(postId, lang = DEFAULT_LANG) {
  return fetchPreviewContentById(postId, "post", lang);
}

export async function fetchPreviewContentById(postId, type = "post", lang = DEFAULT_LANG) {
  if (!WP_URL) {
    throw new Error("NEXT_PUBLIC_WP_URL is missing.");
  }

  const authHeader = getPreviewAuthHeader();
  if (!authHeader) {
    throw new Error("WordPress preview credentials are missing.");
  }

  const previewType = normalizePreviewType(type);
  const endpoint = PREVIEW_TYPES[previewType].endpoint;
  const url = new URL(`${WP_URL}/wp-json/wp/v2/${endpoint}/${encodeURIComponent(postId)}`);
  url.searchParams.set("acf_format", "standard");
  url.searchParams.set("_embed", "1");
  url.searchParams.set("context", "edit");
  url.searchParams.set("lang", lang);

  const res = await fetch(url, {
    headers: {
      Authorization: authHeader,
    },
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`WordPress ${previewType} preview fetch failed: ${res.status} ${detail}`);
  }

  return res.json();
}
