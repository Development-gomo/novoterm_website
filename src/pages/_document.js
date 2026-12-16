// pages/_document.js
import Document, { Html, Head, Main, NextScript } from "next/document";
import { DEFAULT_LANG } from "../../lib/api";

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
          {/* WebMCP origin trial token (register at developer.chrome.com/origintrials). */}
          {process.env.NEXT_PUBLIC_WEBMCP_ORIGIN_TRIAL_TOKEN ? (
            <meta httpEquiv="origin-trial" content={process.env.NEXT_PUBLIC_WEBMCP_ORIGIN_TRIAL_TOKEN} />
          ) : null}
          {siteOrigin ? <link rel="dns-prefetch" href={siteOrigin} /> : null}
          {/* Keep third-party hints lightweight so they do not contend with LCP. */}
          <link rel="dns-prefetch" href="https://www.googletagmanager.com" />
          <link rel="dns-prefetch" href="https://consent.cookiebot.com" />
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
