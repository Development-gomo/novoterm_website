import "@/styles/globals.css";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";

import {
  getHeaderData,
  getMainMenu,
  getFooterData,
  getHamburgerMenu,
  getMegaMenu,
  DEFAULT_LANG,
} from "../../lib/api";
import { captureUtmParams } from "../../lib/utm";

import Header from "../../components/Header/Header";
import Footer from "../../components/Footer/Footer";
import HiddenFooterContent from "../../components/Footer/HiddenFooterContent";
import DeferredGtm from "../../components/DeferredGtm";
// DeferredCookiebot removed - GTM handles Cookiebot via its integration (implementation=gtm)
import DelayedSpeedInsights from "../../components/DelayedSpeedInsights";
import PreviewBanner from "../../components/PreviewBanner";
import HreflangTags from "../../components/SEO/HreflangTags";
import DelayedFormPopup from "../../components/ui/DelayedFormPopup";
import RouteProgressBar from "../../components/ui/RouteProgressBar";
import WebMCPTools from "../../components/WebMCPTools";

import { Montserrat, Cabin, Merriweather } from "next/font/google";

// const archivo = Archivo({
//   subsets: ["latin"],
//   weight: ["400", "600", "700"],
//   variable: "--font-archivo",
//   display: "swap",
// });

const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-montserrat",
  display: "swap",
});

const merriweather = Merriweather({
  // "latin" covers Swedish and English and is the subset that gets preloaded;
  // latin-ext characters still load on demand.
  subsets: ["latin"],
  style: ["normal", "italic"],
  weight: ["300", "400", "600"],
  variable: "--font-merriweather",
  display: "swap",
});

const cabin = Cabin({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-cabin",
  display: "swap",
});

function buildHeaderData(header, menu) {
  return {
    logo: header.logo?.url,
    cta: { text: header.cta_text, url: header.cta_url },
    languages: Object.values(header.languages || {}),
    menu: Array.isArray(menu.items) ? menu.items : menu,
  };
}

function LogoOnlyHeader({ logo }) {
  if (!logo) return null;

  return (
    <header className="absolute top-0 left-0 z-[9999] w-full">
      <div className="web-width mx-auto flex items-center py-4 px-6 lg:px-0">
        <Link href="/" className="shrink-0" aria-label="Novoterm home">
          <Image
            src={logo}
            alt="Novoterm Logo"
            width={186}
            height={32}
            sizes="(max-width: 1024px) 148px, 186px"
            className="h-7 md:h-[30px] lg:h-8 w-auto"
            priority
          />
        </Link>
      </div>
    </header>
  );
}

export default function MyApp({
  Component,
  pageProps,
  initialHeader,
  initialFooter,
  initialHamburgerMenu,
  initialMegaMenu,
}) {
  const router = useRouter();
  const lang = router.locale || DEFAULT_LANG;
  const layoutOptions = pageProps.layoutOptions || {};
  const hideHeader = Boolean(layoutOptions.hideHeader);
  const hideFooter = Boolean(layoutOptions.hideFooter);
  const hiddenFooterContent = layoutOptions.hiddenFooterContent || layoutOptions.fallbackFooterText || null;
  const showHiddenFooterContent = hideFooter && hiddenFooterContent;
  const popupConfig = layoutOptions.popup || null;

  const [headerData, setHeaderData] = useState(initialHeader || null);
  const [footerData, setFooterData] = useState(initialFooter || null);
  const [hamburgerMenuData, setHamburgerMenuData] = useState(initialHamburgerMenu || null);
  const [megaMenuData, setMegaMenuData] = useState(initialMegaMenu || null);
  useEffect(() => {
    if (initialMegaMenu) {
      setMegaMenuData(initialMegaMenu);
      return;
    }
    async function loadMegaMenu() {
      try {
        const data = await getMegaMenu(lang);
        setMegaMenuData(data?.items || []);
      } catch (err) {
        console.error("MEGA MENU LOAD ERROR:", err);
      }
    }
    loadMegaMenu();
  }, [lang, initialMegaMenu]);

  // Remember UTM params from the landing URL so forms on later pages can send them
  useEffect(() => {
    captureUtmParams();
  }, [router.asPath]);

  // Keep <html lang> in sync with the active locale
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // Re-fetch header + menu on client-side locale changes
  useEffect(() => {
    // Prefer server-provided data for each route/locale transition.
    // This avoids stale menu state while waiting for client fetches.
    if (initialHeader) {
      setHeaderData(initialHeader);
      return;
    }

    async function loadHeader() {
      try {
        const [header, menu] = await Promise.all([
          getHeaderData(lang),
          getMainMenu(lang),
        ]);
        setHeaderData(buildHeaderData(header, menu));
      } catch (err) {
        console.error("HEADER LOAD ERROR:", err);
      }
    }
    loadHeader();
  }, [lang, initialHeader]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (initialFooter) {
      setFooterData(initialFooter);
      return;
    }

    async function loadFooter() {
      try {
        const footer = await getFooterData(lang);
        setFooterData(footer);
      } catch (err) {
        console.error("FOOTER LOAD ERROR:", err);
      }
    }
    loadFooter();
  }, [lang, initialFooter]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (initialHamburgerMenu) {
      setHamburgerMenuData(initialHamburgerMenu);
      return;
    }
    async function loadHamburgerMenu() {
      try {
        const data = await getHamburgerMenu(lang);
        setHamburgerMenuData(data);
      } catch (err) {
        console.error("HAMBURGER MENU LOAD ERROR:", err);
      }
    }
    loadHamburgerMenu();
  }, [lang, initialHamburgerMenu]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      {/* Cookiebot is handled by GTM via its integration (implementation=gtm) */}
      {/* GTM — consent-gated internally via GTM's Cookiebot integration */}
      <DeferredGtm />
      <RouteProgressBar />
      <WebMCPTools />
      {!pageProps.isPreview && !pageProps.noindex && (
        <HreflangTags translations={pageProps.translations} />
      )}

    <div className={`${montserrat.variable} ${merriweather.variable} ${cabin.variable} relative`}>
      {!hideHeader && headerData && (
        <Header
          {...headerData}
          {...hamburgerMenuData}
          megaMenuData={megaMenuData}
          translations={pageProps.translations || null}
        />
      )}
      {hideHeader && headerData && <LogoOnlyHeader logo={headerData.logo} />}
      {pageProps.isPreview && <PreviewBanner />}
      <Component {...pageProps} lang={lang} />
      {!hideFooter && footerData && <Footer data={footerData} />}
      {showHiddenFooterContent && <HiddenFooterContent data={hiddenFooterContent} />}
      <DelayedFormPopup key={router.asPath} config={popupConfig} />
      <DelayedSpeedInsights />
    </div>
    </>
  );
}

MyApp.getInitialProps = async ({ Component, ctx }) => {
  const lang = ctx.locale || DEFAULT_LANG;

  // Fetch header, menu, footer, hamburger menu, mega menu in parallel on the server
  const [header, menu, footer, hamburgerMenu, megaMenu] = await Promise.all([
    getHeaderData(lang).catch(() => null),
    getMainMenu(lang).catch(() => null),
    getFooterData(lang).catch(() => null),
    getHamburgerMenu(lang).catch(() => null),
    getMegaMenu(lang).catch(() => null),
  ]);

  let pageProps = {};
  if (Component.getInitialProps) {
    pageProps = await Component.getInitialProps(ctx);
  }

  return {
    pageProps,
    initialHeader: header && menu ? buildHeaderData(header, menu) : null,
    initialFooter: footer,
    initialHamburgerMenu: hamburgerMenu,
    initialMegaMenu: megaMenu?.items || [],
  };
};
