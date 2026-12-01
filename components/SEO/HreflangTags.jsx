import Head from "next/head";
import {
  DEFAULT_LANG,
  SUPPORTED_LANGS,
  buildSiteUrl,
  translationPath,
  withLocalePrefix,
} from "../../lib/api";

// hreflang alternates built from the page's `translations` map (set in
// WordPress by linking a post to its translation). Each language version
// points at every version, itself included, and x-default points at the
// Swedish one. Pages without a translation in every language render nothing,
// since Google ignores hreflang that isn't returned by the other page.
export default function HreflangTags({ translations }) {
  if (!translations || typeof translations !== "object") return null;

  const alternates = SUPPORTED_LANGS.map((lang) => {
    const path = translationPath(translations[lang], lang);
    return path && { lang, href: buildSiteUrl(withLocalePrefix(path, lang)) };
  });
  if (alternates.some((alt) => !alt)) return null;

  const xDefault = alternates.find((alt) => alt.lang === DEFAULT_LANG);

  return (
    <Head>
      {alternates.map(({ lang, href }) => (
        <link key={`hreflang-${lang}`} rel="alternate" hrefLang={lang} href={href} />
      ))}
      <link key="hreflang-x-default" rel="alternate" hrefLang="x-default" href={xDefault.href} />
    </Head>
  );
}
