import {
  createPublicPreviewToken,
  isValidPreviewSecret,
  normalizePreviewType,
  PUBLIC_PREVIEW_DEFAULT_DAYS,
} from "../../../lib/wpPreview";
import { DEFAULT_LANG, resolveLang } from "../../../lib/api";

function first(value) {
  return Array.isArray(value) ? value[0] : value;
}

function requestOrigin(req) {
  const proto = first(req.headers["x-forwarded-proto"])?.split(",")[0] || "https";
  const host = first(req.headers["x-forwarded-host"]) || req.headers.host;
  return `${proto}://${host}`;
}

// Creates a shareable public preview link for one draft.
// Protected by the site preview secret (header `x-preview-secret` or `?secret=`),
// so only WordPress / editors can mint links.
//
// GET /api/preview-link?id=<post id>&type=<post|page|service|industry|case_study>&lang=<sv|en>&days=<1-30>
// → { url, expiresAt }
export default function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  const secret = first(req.headers["x-preview-secret"]) || first(req.query.secret);
  if (!isValidPreviewSecret(secret)) {
    return res.status(401).json({ message: "Invalid preview secret." });
  }

  const postId = first(req.query.id);
  if (!postId || !/^\d+$/.test(postId)) {
    return res.status(400).json({ message: "Missing or invalid post id." });
  }

  try {
    const { token, expiresAt } = createPublicPreviewToken({
      postId,
      type: normalizePreviewType(first(req.query.type)),
      lang: resolveLang(first(req.query.lang) || DEFAULT_LANG),
      days: first(req.query.days) || PUBLIC_PREVIEW_DEFAULT_DAYS,
    });

    return res.status(200).json({
      url: `${requestOrigin(req)}/api/preview?token=${encodeURIComponent(token)}`,
      expiresAt: new Date(expiresAt * 1000).toISOString(),
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}
