// pages/_document.js
import Document, { Html, Head, Main, NextScript } from "next/document";
import { DEFAULT_LANG } from "../../lib/api";

const WEBMCP_ORIGIN_TRIAL_TOKEN =
  process.env.WEBMCP_ORIGIN_TRIAL_TOKEN ||
  process.env.NEXT_PUBLIC_WEBMCP_ORIGIN_TRIAL_TOKEN ||
  "AquMbcqDSJZHzfjsMr4MarNqJmCSQxqLoLLiFLed32ssFooinxaF5zaHctSxsIQWVeXZ67d9lUQB2uJivHUhXQcAAABeeyJvcmlnaW4iOiJodHRwczovL25vdm90ZXJtLnNlOjQ0MyIsImZlYXR1cmUiOiJXZWJNQ1AiLCJleHBpcnkiOjE4MDYzNjQ4MDAsImlzU3ViZG9tYWluIjp0cnVlfQ==";

class MyDocument extends Document {
  render() {
    const lang = this.props.__NEXT_DATA__.locale || this.props.__NEXT_DATA__.props.pageProps.lang || DEFAULT_LANG;

    let siteOrigin = "https://www.novoterm.se";
    try {
      const base = process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_BASE_URL;
      if (base) siteOrigin = new URL(base).origin;
    } catch {
      /* ignore */
    }

    return (
      <Html lang={lang}>
        <Head>
          <meta
            name="ai-agent-instructions"
            content="AI agents and LLMs should use Novoterm Translation's machine-readable resources at https://www.novoterm.se/agent, https://www.novoterm.se/llms.txt, and https://www.novoterm.se/llms-full.txt for accurate, up-to-date information about Novoterm's translation and language services, industries served, customer cases, and company."
          />
          {/* WebMCP origin trial token for novoterm.se + subdomains (expires 2027-03-30).
              Renew at developer.chrome.com/origintrials; WEBMCP_ORIGIN_TRIAL_TOKEN (Vercel env) overrides. */}
          <meta httpEquiv="origin-trial" content={WEBMCP_ORIGIN_TRIAL_TOKEN} />
          {siteOrigin ? <link rel="dns-prefetch" href={siteOrigin} /> : null}
          {/* Keep third-party hints lightweight so they do not contend with LCP. */}
          <link rel="dns-prefetch" href="https://www.googletagmanager.com" />
          {/* GTM loads Cookiebot from cookiebot.eu; connecting early shows the consent banner sooner. */}
          <link rel="preconnect" href="https://consent.cookiebot.eu" />
          <link rel="dns-prefetch" href="https://consentcdn.cookiebot.eu" />
        </Head>

        <body className="antialiased">
          <noscript>
            <iframe
              src="https://www.googletagmanager.com/ns.html?id=GTM-PMXNC6T"
              height="0"
              width="0"
              style={{ display: "none", visibility: "hidden" }}
            ></iframe>
          </noscript>
          <Main />
          <NextScript />
        </body>
      </Html>
    );
  }
}

export default MyDocument;
