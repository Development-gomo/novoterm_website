import {
  fetchPreviewContentById,
  getPreviewPath,
  getPostLang,
  inspectPublicPreviewToken,
  isValidPreviewSecret,
  normalizePreviewType,
} from "../../../lib/wpPreview";
import { DEFAULT_LANG, resolveLang, withLocalePrefix } from "../../../lib/api";

const PREVIEW_COOKIE_MAX_AGE = 60 * 60; // 1 hour

function first(value) {
  return Array.isArray(value) ? value[0] : value;
}

// Send people to a readable error page instead of a raw JSON message.
// API clients that ask for JSON (Accept: application/json) still get JSON.
function sendPreviewError(req, res, { status, reason, lang, message, error }) {
  const accept = String(req.headers.accept || "");
  if (accept.includes("application/json") && !accept.includes("text/html")) {
    res.status(status).json({ message, ...(error ? { error } : {}) });
    return;
  }

  res.writeHead(307, { Location: withLocalePrefix(`/preview-error?reason=${reason}`, resolveLang(lang)) });
  res.end();
}

// Two ways in:
//  1. Editor preview (from the WordPress "Preview" button):
//     /api/preview?secret=<site secret>&id=<post id>&type=<type>&lang=<lang>
//  2. Public preview (shareable link, no WordPress login needed):
//     /api/preview?token=<signed token from /api/preview-link>
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");

  const token = first(req.query.token);
  let postId;
  let previewType;
  let requestedLang;
  let isPublic = false;

  if (token) {
    const result = inspectPublicPreviewToken(token);
    if (result.status !== "valid") {
      return sendPreviewError(req, res, {
        status: 401,
        reason: result.status, // "expired" or "invalid"
        lang: result.lang,
        message: "This preview link is invalid or has expired.",
      });
    }
    ({ postId, type: previewType, lang: requestedLang } = result);
    isPublic = true;
  } else {
    requestedLang = resolveLang(first(req.query.lang) || DEFAULT_LANG);
    if (!isValidPreviewSecret(first(req.query.secret))) {
      return sendPreviewError(req, res, {
        status: 401,
        reason: "invalid",
        lang: requestedLang,
        message: "Invalid preview secret.",
      });
    }
    postId = first(req.query.id) || first(req.query.post_id) || first(req.query.preview_id);
    previewType = normalizePreviewType(first(req.query.type));
  }

  if (!postId) {
    return sendPreviewError(req, res, {
      status: 400,
      reason: "invalid",
      lang: requestedLang,
      message: "Missing post id.",
    });
  }

  try {
    const post = await fetchPreviewContentById(postId, previewType, requestedLang);
    const lang = getPostLang(post, requestedLang);
    const destination = getPreviewPath(post, previewType, lang);

    res.setPreviewData(
      {
        postId: post.id,
        type: previewType,
        lang,
        slug: post.slug,
        public: isPublic,
      },
      { maxAge: PREVIEW_COOKIE_MAX_AGE }
    );

    res.writeHead(307, { Location: destination });
    return res.end();
  } catch (error) {
    console.error("Preview failed:", error);
    return sendPreviewError(req, res, {
      status: 500,
      reason: "failed",
      lang: requestedLang,
      message: "Unable to enable preview.",
      // Don't leak backend details to anonymous public-link visitors.
      error: isPublic ? undefined : error.message,
    });
  }
}
