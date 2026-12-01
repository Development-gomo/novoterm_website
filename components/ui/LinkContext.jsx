// Visually hidden link text that names a generic CTA's target, e.g.
// "Läs mer" -> "Läs mer om Premiumöversättning" for screen readers and
// crawlers (Lighthouse "Links do not have descriptive text"). The button keeps
// its visible text and layout: `sr-only` is absolutely positioned and clipped,
// so it takes no space. Renders nothing when the editor's CTA text is already
// descriptive or there is no subject to name.

const GENERIC_LINK_TEXTS = new Set([
  "läs mer",
  "läs mer här",
  "läs vidare",
  "se mer",
  "klicka här",
  "mer",
  "read more",
  "read more here",
  "learn more",
  "see more",
  "click here",
  "more",
]);

export function isGenericLinkText(text) {
  if (typeof text !== "string") return false;
  const normalized = text.trim().toLowerCase().replace(/[\s.!…→›»>]+$/u, "");
  return GENERIC_LINK_TEXTS.has(normalized);
}

export default function LinkContext({ text, subject, lang }) {
  const name = typeof subject === "string" ? subject.replace(/<[^>]*>/g, "").trim() : "";
  if (!name || !isGenericLinkText(text)) return null;

  return <span className="sr-only">{`${lang === "en" ? " about" : " om"} ${name}`}</span>;
}
