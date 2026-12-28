import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/router";
import Image from "next/image";
import BlogSlider from "../../Sliders/Blog_sliders/BlogSlider";
import { DEFAULT_LANG, localePath, wpRestUrl } from "../../../lib/api";
import { formatArticleDate } from "../../../lib/dateFormat";
import { pickWpImageUrl } from "../../../lib/wpImage";
import { plainTextFromHtml } from "../../../lib/html";
import { visiblePosts } from "../../../lib/posts";
import CF7ContactForm from "../../ui/CF7ContactForm";
import MarketingConsentVideoEmbed, { getYouTubeWatchUrl, WATCH_ON_YOUTUBE_TEXT } from "../../ui/MarketingConsentVideoEmbed";
import { getYouTubeNoCookieEmbedUrl } from "../../../lib/videoEmbed";
import AuthorCard from "./AuthorCard";

const excerptMarkerPattern =
  /\s*(?:\[(?:\.{2,}|&hellip;|&#8230;|\u2026)\]|(?:&hellip;|&#8230;|\u2026))\s*<\/p>\s*$/i;
const contactFormShortcodePattern =
  /(?:<p\b[^>]*>\s*)?\[(?:contact_form|contact-form-7)\b([^\]]*)\](?:\s*<\/p>)?/gi;

function hasAutoExcerptMarker(html = "") {
  return excerptMarkerPattern.test(html);
}

function cleanExcerptHtml(html = "") {
  return html.replace(excerptMarkerPattern, "</p>").trim();
}

function getOpeningParagraphsHtml(html = "", limit = 2) {
  const matches = html.match(/<p\b[^>]*>[\s\S]*?<\/p>/gi);
  return matches ? matches.slice(0, limit).join("").trim() : "";
}

function getShortcodeAttributes(value = "") {
  const attributes = {};
  const attributePattern = /([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s]+))/g;
  let match;

  while ((match = attributePattern.exec(value))) {
    attributes[match[1].toLowerCase()] = match[2] ?? match[3] ?? match[4] ?? "";
  }

  return attributes;
}

function getHtmlAttribute(tag = "", name) {
  const match = tag.match(
    new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i")
  );
  return match ? match[1] ?? match[2] ?? match[3] ?? "" : "";
}

function decodeHtmlEntities(value = "") {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&amp;/g, "&");
}

function escapeHtmlAttribute(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

const iframePattern = /<iframe\b[^>]*>(?:[\s\S]*?<\/iframe>)?/gi;

// YouTube iframes in WP content would load before Cookiebot runs, so swap
// them in place for an empty slot that ConsentVideoPortals fills on the client.
// The slot is a block <span> so it stays valid inside <p> and keeps the
// surrounding markup (e.g. grid columns) intact. Other iframes are untouched.
// Each slot carries a plain YouTube link in the server HTML for crawlers that
// don't run JS; ConsentVideoPortals removes it once the real embed mounts.
function replaceYouTubeIframesWithSlots(html = "", lang = DEFAULT_LANG) {
  return html.replace(iframePattern, (iframe) => {
    const openingTag = iframe.match(/<iframe\b[^>]*>/i)[0];
    const src = getYouTubeNoCookieEmbedUrl(
      decodeHtmlEntities(getHtmlAttribute(openingTag, "src"))
    );
    if (!src) return iframe;

    const rawHeight = getHtmlAttribute(openingTag, "height");
    const height = /^\d+$/.test(rawHeight) ? Number(rawHeight) : 450;
    const title =
      decodeHtmlEntities(getHtmlAttribute(openingTag, "title")) || "YouTube video";

    const watchUrl = getYouTubeWatchUrl(src);
    const watchText = WATCH_ON_YOUTUBE_TEXT[lang] || WATCH_ON_YOUTUBE_TEXT.sv;
    const fallbackLink = watchUrl
      ? `<a data-consent-video-fallback href="${escapeHtmlAttribute(watchUrl)}" target="_blank" rel="noopener noreferrer" style="display:block;padding:24px;text-align:center;color:#fff;text-decoration:underline">${escapeHtmlAttribute(watchText)}</a>`
      : "";

    return `<span data-consent-video-src="${escapeHtmlAttribute(src)}" data-consent-video-title="${escapeHtmlAttribute(title)}" data-consent-video-height="${height}" style="display:block;width:100%;min-height:${height}px;background:#061837">${fallbackLink}</span>`;
  });
}

// Wide tables scroll sideways inside this wrapper instead of stretching the
// page on phones. Styles live in globals.css (.article-content).
function wrapTables(html = "") {
  return html
    .replace(/<table\b/gi, '<div class="article-table" tabindex="0"><table')
    .replace(/<\/table>/gi, "</table></div>");
}

function ConsentVideoPortals({ containerRef, html }) {
  const [slots, setSlots] = useState([]);

  useEffect(() => {
    const nodes = containerRef.current?.querySelectorAll("[data-consent-video-src]") || [];
    nodes.forEach((el) => el.querySelector("[data-consent-video-fallback]")?.remove());
    setSlots(
      Array.from(nodes).map((el) => ({
        el,
        src: el.dataset.consentVideoSrc,
        title: el.dataset.consentVideoTitle,
        height: Number(el.dataset.consentVideoHeight) || 450,
      }))
    );
  }, [containerRef, html]);

  return slots.map((slot, index) =>
    createPortal(
      <MarketingConsentVideoEmbed
        src={slot.src}
        title={slot.title}
        height={slot.height}
        iframeClassName="block w-full"
      />,
      slot.el,
      `consent-video-${index}`
    )
  );
}

function buildArticleParts(html = "") {
  const parts = [];
  let lastIndex = 0;
  let match;

  contactFormShortcodePattern.lastIndex = 0;

  while ((match = contactFormShortcodePattern.exec(html))) {
    const beforeForm = html.slice(lastIndex, match.index);
    const attributes = getShortcodeAttributes(match[1]);
    const formId = attributes.id || attributes.form_id || attributes.formid;
    const sectionTheme = attributes.theme === "dark" ? "dark" : "light";

    if (beforeForm) {
      parts.push(
        <div
          key={`article-html-${lastIndex}`}
          dangerouslySetInnerHTML={{ __html: beforeForm }}
        />
      );
    }

    parts.push(
      <div key={`article-form-${match.index}`} className="my-10 not-prose">
        <CF7ContactForm formId={formId} sectionTheme={sectionTheme} />
      </div>
    );

    lastIndex = contactFormShortcodePattern.lastIndex;
  }

  const afterForm = html.slice(lastIndex);
  if (afterForm) {
    parts.push(
      <div
        key={`article-html-${lastIndex}`}
        dangerouslySetInnerHTML={{ __html: afterForm }}
      />
    );
  }

  return parts;
}

function ArticleContent({ html: rawHtml = "" }) {
  const containerRef = useRef(null);
  const { locale } = useRouter();
  const lang = locale || DEFAULT_LANG;
  const html = useMemo(() => wrapTables(replaceYouTubeIframesWithSlots(rawHtml, lang)), [rawHtml, lang]);
  // Memoized so parent re-renders reuse the same elements: React 19 otherwise
  // rewrites innerHTML on every render, wiping out the portaled video embeds.
  const parts = useMemo(() => buildArticleParts(html), [html]);

  if (!parts.length) return null;

  return (
    <div ref={containerRef} className="contents">
      {parts}
      <ConsentVideoPortals containerRef={containerRef} html={html} />
    </div>
  );
}

const translations = {
  sv: {
    toc: "Innehållsförteckning",
    shareText: "Gillar du vad du ser? Dela denna artikel",
    relatedHeading: "Missa inte dessa",
    minRead: "min läsning",
  },
  en: {
    toc: "Table of contents",
    shareText: "Like what you see? Share this article",
    relatedHeading: "Don't miss out on these",
    minRead: "min read",
  },
};

function isAcfTrue(value) {
  return value === true || value === 1 || value === "1" || value === "true";
}

export default function BlogContentSection({ section }) {
  const router = useRouter();
  const lang = router.locale || DEFAULT_LANG;
  const t = translations[lang] || translations.sv;

  const {
    featured_image,
    heading,
    excerpt,
    content,
    author,
    published_date,
    reading_time,
    category,
    category_id,
    slug,
    display_author_card,
    author_card_id,
    hide_intro_section,
    initialPromo,
    initialRelatedPosts,
  } = section || {};

  const [relatedPosts, setRelatedPosts] = useState(() =>
    Array.isArray(initialRelatedPosts) ? initialRelatedPosts : []
  );
  const [toc, setToc] = useState([]);
  const [promo, setPromo] = useState(null);
  const [processedContent, setProcessedContent] = useState("");
  const [pageUrl, setPageUrl] = useState("");
  const [authorCards, setAuthorCards] = useState([]);

  useEffect(() => {
    setPageUrl(window.location.href);
  }, []);

  useEffect(() => {
    setPromo(initialPromo || null);
  }, [initialPromo]);

  useEffect(() => {
    if (Array.isArray(initialRelatedPosts)) {
      setRelatedPosts(initialRelatedPosts);
    }
  }, [initialRelatedPosts]);

  const bgUrl = pickWpImageUrl(featured_image, "heroNext");
  const introHtml =
    hasAutoExcerptMarker(excerpt) && content
      ? getOpeningParagraphsHtml(content) || cleanExcerptHtml(excerpt)
      : cleanExcerptHtml(excerpt);
  const showIntroHtml = Boolean(introHtml) && !isAcfTrue(hide_intro_section);

  /* =========================
     AUTHOR CARD
  ========================== */
  useEffect(() => {
    if (!display_author_card || !author_card_id) return;
    async function fetchAuthorCard() {
      try {
        const res = await fetch(
          wpRestUrl(`wp/v2/author-card/${author_card_id}?acf_format=standard`)
        );
        const data = await res.json();
        if (Array.isArray(data?.acf?.individual_author_card)) {
          setAuthorCards(data.acf.individual_author_card);
        }
      } catch (err) {
        console.error("Author card fetch error:", err);
      }
    }
    fetchAuthorCard();
  }, [author_card_id]);

  /* =========================
     TOC GENERATION
  ========================== */
  useEffect(() => {
    if (!content) return;

    const parser = new DOMParser();
    const doc = parser.parseFromString(content, "text/html");

    const headings = doc.querySelectorAll("h2");
    const tocItems = [];

    headings.forEach((h, index) => {
      let text = h.textContent;

      let id = text
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");

      if (!id) id = `heading-${index}`;

      h.setAttribute("id", id);

      tocItems.push({ id, text });
    });

    setToc(tocItems);
    setProcessedContent(doc.body.innerHTML);
  }, [content]);

  /* =========================
     CATEGORY PROMO (ACF)
  ========================== */
  useEffect(() => {
    async function loadPromo() {
      if (initialPromo !== undefined || !category_id) return;

      try {
        const res = await fetch(
          wpRestUrl(`wp/v2/categories/${category_id}?acf_format=standard&lang=${lang}`)
        );
        if (!res.ok) return;
        const data = await res.json();

        if (data?.acf) {
          setPromo({
            title: data.acf.title,
            description: data.acf.description,
            buttonText: data.acf.button_text,
            buttonUrl: data.acf.button_url,
          });
        }
      } catch (err) {
        console.error("Promo fetch error:", err);
      }
    }

    loadPromo();
  }, [category_id, initialPromo, lang]);

  /* =========================
     RELATED POSTS
  ========================== */
  useEffect(() => {
    async function loadRelatedPosts() {
      if (Array.isArray(initialRelatedPosts) || !category_id) return;

      try {
        const res = await fetch(
          wpRestUrl(`wp/v2/posts?acf_format=standard&_embed&per_page=12&categories=${category_id}&lang=${lang}`)
        );
        if (!res.ok) return;
        const data = await res.json();

        const formatted = visiblePosts(data)
          .filter((post) => post.slug !== slug)
          .map((post) => {
            const cleanContent = plainTextFromHtml(post.content?.rendered || "");
            const wordCount = cleanContent ? cleanContent.split(/\s+/).length : 0;

            return {
              title: plainTextFromHtml(post.title?.rendered || ""),
              excerpt: plainTextFromHtml(post.excerpt?.rendered || "").slice(0, 100) + "...",
              url: localePath("article", post.slug, lang),
              image:
                post._embedded?.["wp:featuredmedia"]?.[0]?.source_url ||
                "/default-blog.jpg",
              category:
                plainTextFromHtml(post._embedded?.["wp:term"]?.[0]?.[0]?.name || "General"),
              date: formatArticleDate(post.date, lang),
              readTime: `${Math.max(1, Math.ceil(wordCount / 200))} ${t.minRead}`,
            };
          });

        setRelatedPosts(formatted.slice(0, 3));
      } catch (error) {
        console.error("Error fetching related posts:", error);
      }
    }

    loadRelatedPosts();
  }, [lang, category_id, slug, initialRelatedPosts]);

  /* =========================
     SCROLL
  ========================== */
  const handleScroll = (id) => {
    const el = document.getElementById(id);
    if (el) {
      window.scrollTo({
        top: el.offsetTop - 100,
        behavior: "smooth",
      });
    }
  };

  return (
    <>
      {/* HERO BANNER */}
      <section className="relative w-full bg-[#Fff] pb-[60px] pt-[140px] web-width mx-auto px-6 md:px-0">
        <div className="">
          <div className="flex flex-col items-start gap-4">
            {category && (
              <span className="text-[#2555C4] uppercase text-[18px] font-semibold tracking-wider">
                {category}
              </span>
            )}

            {published_date && (
              <span className="text-[#2555C4] text-[18px] font-montserrat font-bold">
                {formatArticleDate(published_date, lang)}
              </span>
            )}

            <h1
              className="font-heading font-semibold text-[#061837] text-[20px] sm:text-[28px] md:text-[36px] lg:text-[48px] leading-tight tracking-[0.5px]"
              dangerouslySetInnerHTML={{ __html: heading }}
            />

            {showIntroHtml && (
              <div
                className="text-[16px] md:text-[18px] text-[#3A3A3A] space-y-3 mt-2 hide-section"
                dangerouslySetInnerHTML={{ __html: introHtml }}
              />
            )}

            <div className="flex items-center gap-4 mt-4">
              <div className="flex flex-col text-sm text-[#606164] font-montserrat">
                {/* <span className="font-semibold text-[#061837] font-montserrat">{author}</span> */}
                <span className="font-montserrat">
                  {lang === "sv" && section?.reading_time_sv ? section.reading_time_sv : (reading_time || "5")} {t.minRead}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURED IMAGE – parallax */}
      {bgUrl && (
        <div className="relative w-full h-[500px] overflow-hidden">
          <Image
            src={bgUrl}
            alt={heading ? heading.replace(/<[^>]*>/g, "") : ""}
            fill
            sizes="100vw"
            loading="lazy"
            className="object-cover object-[0px_-50px]"
          />
        </div>
      )}

      {/* CONTENT SECTION */}
      <section className="w-full bg-white py-[60px] web-width mx-auto px-6 md:px-0">
      <div className="">

        {/* LAYOUT */}
        <div className="flex gap-[60px]">

          {/* LEFT SIDEBAR */}
          <div className="w-[28%] hidden lg:block sticky top-[120px] h-fit">

            {/* TOC */}
            {toc.length > 0 && (
              <div className="mb-10">
                <h3 className="text-[20px] font-semibold mb-4">
                  {t.toc}
                </h3>
                <ul className="space-y-3">
                  {toc.map((item, i) => (
                    <li key={i}>
                      <button
                        onClick={() => handleScroll(item.id)}
                        className="text-[#2555C4] text-left hover:underline  cursor-pointer"
                      >
                        {item.text}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* PROMO MODULE */}
            {promo && (promo.title || promo.description) && (
              <div className="bg-[#D1DAE8] rounded-[3px] p-[32px]">
                {promo.title && (
                  <h3 className="text-[18px] font-semibold mb-2">
                    {promo.title}
                  </h3>
                )}

                {promo.description && (
                  <p className="text-[14px] mb-4" dangerouslySetInnerHTML={{ __html: promo.description }} />
                )}

                {promo.buttonText && promo.buttonUrl && (
                  <a
                    href={promo.buttonUrl}
                    className="btn-primary"
                  >
                    {promo.buttonText}
                  </a>
                )}
              </div>
            )}
          </div>

          {/* RIGHT CONTENT */}
          <div className="flex-1 min-w-0">
            <div className="article-content prose max-w-none [&_h2]:font-montserrat [&_h2]:text-[28px] [&_h2]:font-semibold [&_h2]:leading-snug [&_h2]:mb-4 [&_h3]:font-montserrat [&_h3]:text-[22px] [&_h3]:font-semibold [&_h3]:leading-snug [&_h3]:mb-3 [&_p]:font-cabin [&_p]:text-[16px] [&_p]:leading-[1.7] [&_p]:mb-4 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:mb-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:mb-4 [&_li]:mb-2 [&_li]:font-cabin [&_li]:text-[16px] [&_li::marker]:text-[#2555C4] [&_a]:text-[#2555C4] [&_a:hover]:underline [&_a:hover]:text-[#2555C4]">
              <ArticleContent html={processedContent || content} />
            </div>

            {/* AUTHOR CARD */}
            {display_author_card && authorCards.length > 0 && (
              <div className="mt-10 space-y-4">
                {authorCards.map((card, i) => (
                  <AuthorCard key={i} card={card} />
                ))}
              </div>
            )}

            {/* SOCIAL */}
            <div className="mt-10 p-6 bg-[#e9f1fb] rounded-[3px] flex justify-between items-center flex-wrap gap-4">
              <p className="font-semibold text-[#061837]">
                {t.shareText}
              </p>

              <div className="flex gap-3">
     

                {/* Facebook */}
                <a
                  href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(pageUrl)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-[40px] h-[40px] rounded-full bg-[#D1D9E6] flex items-center justify-center hover:bg-[#2555C4] hover:text-white transition text-[#061837]"
                >
                  <svg width="10" height="18" viewBox="0 0 10 18" fill="currentColor">
                    <path d="M6.39 18V9.79h2.75l.41-3.2H6.39V4.55c0-.93.26-1.56 1.59-1.56h1.7V.13A22.82 22.82 0 0 0 7.19 0C4.71 0 3.03 1.49 3.03 4.23v2.36H.28v3.2h2.75V18h3.36z"/>
                  </svg>
                </a>

                {/* LinkedIn */}
                <a
                  href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(pageUrl)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-[40px] h-[40px] rounded-full bg-[#D1D9E6] flex items-center justify-center hover:bg-[#2555C4] hover:text-white transition text-[#061837]"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
                  </svg>
                </a>

                {/* Email */}
                <a
                  href={`mailto:?subject=${encodeURIComponent(heading ? heading.replace(/<[^>]*>/g, "") : "")}&body=${encodeURIComponent(pageUrl)}`}
                  className="w-[40px] h-[40px] rounded-full bg-[#D1D9E6] flex items-center justify-center hover:bg-[#2555C4] hover:text-white transition text-[#061837]"
                >
                  <svg width="18" height="14" viewBox="0 0 20 16" fill="currentColor">
                    <path d="M18 0H2C.9 0 .01.9.01 2L0 14c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V2c0-1.1-.9-2-2-2zm0 4-8 5-8-5V2l8 5 8-5v2z"/>
                  </svg>
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* RELATED */}
        {relatedPosts.length > 0 && (
          <div className="mt-20">
            <h2 className="text-[28px] font-semibold mb-10">
              {t.relatedHeading}
            </h2>
            <BlogSlider slides={relatedPosts} />
          </div>
        )}
      </div>
    </section>
    </>
  );
}
