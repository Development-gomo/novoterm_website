import SectionRenderer from "../../../components/SectionRenderer";
import StickyPageNav from "../../../components/StickyPageNav";
import { SpeakableSchema, YoastHead } from "../../../components/SEO/StructuredData";
import { buildSiteUrl, fetchWpPostBySlug, fetchWpSlugs, localePath, resolveLang, withLocalePrefix, fetchQuoteBlocksForSections } from "../../../lib/api";
import { fetchPreviewContentById } from "../../../lib/wpPreview";

const REVALIDATE_SECONDS = 60;

export async function getStaticPaths() {
  const slugs = await fetchWpSlugs("case_study", "en");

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
          localePath("caseStudy", previewData.slug || slug, previewLang),
          previewLang
        ),
        permanent: false,
      },
    };
  }

  // Swedish visitors should use /kundcase/:slug instead
  if (lang === "sv") {
    return {
      redirect: { destination: `/kundcase/${slug}`, permanent: true },
    };
  }

  let caseStudy = null;

  // Only fetch in the requested language — wrong-locale slugs must 404.
  if (preview && previewData?.type === "case_study" && previewData?.postId) {
    try {
      caseStudy = await fetchPreviewContentById(previewData.postId, "case_study", lang);
    } catch (error) {
      console.error("Case study preview fetch failed:", error);
    }
  } else {
    caseStudy = await fetchWpPostBySlug("case_study", slug, lang);
  }

  if (!caseStudy) {
    return { notFound: true, revalidate: REVALIDATE_SECONDS };
  }

  return {
    props: {
      caseStudy,
      currentSlug: caseStudy.slug || slug,
      translations: caseStudy.translations || null,
      yoastHead: caseStudy.yoast_head || null,
      ...(await fetchQuoteBlocksForSections(caseStudy.acf?.sections, lang)),
      isPreview: Boolean(preview),
    },
    revalidate: REVALIDATE_SECONDS,
  };
}

export default function CaseStudyPage({ caseStudy, currentSlug, yoastHead, lang, initialCustomerQuotes, initialTranslatorQuotes }) {
  const title = caseStudy?.title?.rendered || "";
  const summary = caseStudy?.acf?.article_summary || "";
  const canonicalUrl = buildSiteUrl(withLocalePrefix(`/client-case/${currentSlug}`, lang));

  return (
    <>
      <YoastHead yoastHead={yoastHead} canonicalUrl={canonicalUrl} />
      <SpeakableSchema heading={caseStudy?.acf?.heading} summary={caseStudy?.acf?.article_summary} />
      {caseStudy?.acf?.sections && (
        <>
          <StickyPageNav sections={caseStudy.acf.sections} />
          <SectionRenderer
            sections={caseStudy.acf.sections}
            currentSlug={currentSlug}
            postAcf={caseStudy.acf}
            initialCustomerQuotes={initialCustomerQuotes}
            initialTranslatorQuotes={initialTranslatorQuotes}
          />
        </>
      )}
    </>
  );
}
