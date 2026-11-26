import {
  fetchPreviewContentById,
  getPreviewPath,
  getPostLang,
  isValidPreviewSecret,
  normalizePreviewType,
  verifyPublicPreviewToken,
} from "../../../lib/wpPreview";
import { DEFAULT_LANG, resolveLang } from "../../../lib/api";

const PREVIEW_COOKIE_MAX_AGE = 60 * 60; // 1 hour

function first(value) {
  return Array.isArray(value) ? value[0] : value;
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
    const payload = verifyPublicPreviewToken(token);
    if (!payload) {
      return res.status(401).json({ message: "This preview link is invalid or has expired." });
    }
    ({ postId, type: previewType, lang: requestedLang } = payload);
    isPublic = true;
  } else {
    if (!isValidPreviewSecret(first(req.query.secret))) {
      return res.status(401).json({ message: "Invalid preview secret." });
    }
    postId = first(req.query.id) || first(req.query.post_id) || first(req.query.preview_id);
    previewType = normalizePreviewType(first(req.query.type));
    requestedLang = resolveLang(first(req.query.lang) || DEFAULT_LANG);
  }

  if (!postId) {
    return res.status(400).json({ message: "Missing post id." });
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
    return res.status(500).json({
      message: "Unable to enable preview.",
      // Don't leak backend details to anonymous public-link visitors.
      ...(isPublic ? {} : { error: error.message }),
    });
  }
}
