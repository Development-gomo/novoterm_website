import SectionRenderer from "../../../components/SectionRenderer";
import { ArticleSchema, SpeakableSchema, YoastHead } from "../../../components/SEO/StructuredData";
import { buildSiteUrl, fetchWpPostBySlug, fetchWpSlugs, localePath, resolveLang, withLocalePrefix, fetchQuoteBlocksForSections } from "../../../lib/api";
import { fetchArticleCategoryPromo, fetchRelatedArticlePosts } from "../../../lib/blogArticleExtras";
import { formatArticleDate } from "../../../lib/dateFormat";
import { fetchPreviewPostById } from "../../../lib/wpPreview";

const REVALIDATE_SECONDS = 60;

export async function getStaticPaths() {
  const slugs = await fetchWpSlugs("posts", "en");

  return {
    paths: slugs.map((slug) => ({ params: { slug }, locale: "en" })),
    fallback: "blocking",
  };
}

export async function getStaticProps({ params, locale, preview, previewData }) {
  const { slug } = params;
  const lang = resolveLang(locale);
  const previewLang = previewData?.lang ? resolveLang(previewData.lang) : null;

  if (preview && previewLang && previewLang !== lang) {
    return {
      redirect: {
        destination: withLocalePrefix(
          localePath("article", previewData.slug || slug, previewLang),
          previewLang
        ),
        permanent: false,
      },
    };
  }

  // /articles/* is English-only — redirect if reached under any other locale
  if (lang !== "en") {
    return { redirect: { destination: `/en/articles/${slug}`, permanent: true } };
  }

  let post = null;

  if (preview && previewData?.type === "post" && previewData?.postId) {
    try {
      post = await fetchPreviewPostById(previewData.postId, lang);
    } catch (error) {
      console.error("Article preview fetch failed:", error);
    }
  } else {
    post = await fetchWpPostBySlug("posts", slug, lang, { embed: true });
  }

  if (!post) {
    return { notFound: true, revalidate: REVALIDATE_SECONDS };
  }

  const featuredImage = post._embedded?.["wp:featuredmedia"]?.[0]?.source_url || "";
  const categories = post._embedded?.["wp:term"]?.[0] || [];
  const author = post._embedded?.author?.[0]?.name || "";
  const publishedDate = formatArticleDate(post.date, lang);
  const wordCount = post.content?.rendered?.replace(/<[^>]*>/g, "").split(/\s+/).length || 0;
  const currentSlug = post.slug || slug;
  const hideIntroSection = post.acf?.hide_intro_section ?? false;
  const categoryId = categories[0]?.id || null;
  const initialPromo = await fetchArticleCategoryPromo(categoryId, lang);
  const initialRelatedPosts = await fetchRelatedArticlePosts({
    categoryId,
    currentSlug,
    lang,
  });

  if (post.acf?.sections && Array.isArray(post.acf.sections)) {
    const sections = post.acf.sections.map((section) =>
      section?.acf_fc_layout === "blog_content"
        ? {
            ...section,
            hide_intro_section: section.hide_intro_section ?? hideIntroSection,
            initialPromo: section.initialPromo ?? initialPromo,
            initialRelatedPosts: section.initialRelatedPosts ?? initialRelatedPosts,
          }
        : section
    );

    const quoteBlocks = await fetchQuoteBlocksForSections(sections, lang);
    return { props: { post, sections, currentSlug, lang, translations: post.translations || null, yoastHead: post.yoast_head || null, ...quoteBlocks, isPreview: Boolean(preview) }, revalidate: REVALIDATE_SECONDS };
  }

  return {
    props: {
      post,
      currentSlug,
      lang,
      translations: post.translations || null,
      yoastHead: post.yoast_head || null,
      isPreview: Boolean(preview),
      sections: [
        {
          acf_fc_layout: "blog_content",
          featured_image: featuredImage,
          heading: post.title?.rendered || "",
          excerpt: post.excerpt?.rendered || "",
          content: post.content?.rendered || "",
          author,
          published_date: publishedDate,
          reading_time: Math.ceil(wordCount / 200),
          category: categories[0]?.name || "",
          category_id: categoryId,
          slug: currentSlug,
          hide_intro_section: hideIntroSection,
          initialPromo,
          initialRelatedPosts,
          display_author_card: post.acf?.display_author_card === true || post.acf?.display_author_card === 1,
          author_card_id: (() => {
            const ac = post.acf?.author_card;
            if (!ac) return null;
            if (typeof ac === "object") return ac.ID || ac.id || null;
            return Number(ac) || null;
          })(),
        },
      ],
    },
    revalidate: REVALIDATE_SECONDS,
  };
}

export default function BlogPost({ post, sections, currentSlug, yoastHead, lang, initialCustomerQuotes, initialTranslatorQuotes }) {
  const canonicalUrl = buildSiteUrl(withLocalePrefix(localePath("article", currentSlug, lang), lang));

  return (
    <>
      <YoastHead yoastHead={yoastHead} canonicalUrl={canonicalUrl} skipSchema />
      <ArticleSchema post={post} canonicalUrl={canonicalUrl} />
      <SpeakableSchema heading={post?.acf?.heading} summary={post?.acf?.article_summary} />
      {sections && <SectionRenderer sections={sections} currentSlug={currentSlug} initialCustomerQuotes={initialCustomerQuotes} initialTranslatorQuotes={initialTranslatorQuotes} />}
    </>
  );
}
