// Alt text for images whose WordPress media items have no alt text yet.
//
// The WordPress alt field always wins: set it in the media library and that
// text is used instead. The lists below only cover images that are on the
// site today without one (checked 2026-12-17), matched by file name, so a
// replaced image never inherits a description written for another picture.

const fileStem = (src) => {
  const url = typeof src === "object" && src ? src.url || src.source_url || "" : String(src || "");
  const file = decodeURIComponent(url.split("?")[0].split("/").pop() || "");
  return file.replace(/\.[a-z0-9]+$/i, "").toLowerCase();
};

const wpAlt = (src) => (typeof src === "object" && src ? (src.alt || src.alt_text || "").trim() : "");

// Content photos (Swedish and English pages).
const PHOTO_ALTS = {
  "source_dsc_8633-scaled": {
    sv: "En medarbetare på Novoterm arbetar vid sin laptop på kontoret",
    en: "A Novoterm team member working at a laptop in the office",
  },
  "eb783d3f9c1bff2fa8e1076032ed8787a5659c87-scaled": {
    sv: "Tre kollegor på Novoterm samtalar vid ett mötesbord",
    en: "Three Novoterm colleagues talking at a meeting table",
  },
  "novoterm-img": {
    sv: "Novoterms team arbetar tillsammans vid ett långt arbetsbord",
    en: "The Novoterm team working together at a long table",
  },
};

// Client logos in the logo strip, by file stem without "_logo-black".
// Names marked "confirm" are not written out anywhere else on the site and
// were read from the file name — check them before release.
const CLIENT_NAMES = {
  diamyd: "Diamyd Medical",
  clearlii: "Clearlii",
  addira: "Addira",
  true_stories: "True Stories AB",
  optapad: "Optapad Nordic AB",
  mildef: "MilDef",
  mapei: "MAPEI",
  flinks: "Flincks Järn",
  imagon: "Imagon", // confirm
  art_ery: "Art & Ery", // confirm
  pandox: "Pandox", // confirm
  ostergotland: "Region Östergötland", // confirm
  orrefors: "Orrefors", // confirm
  nordicpaper: "Nordic Paper", // confirm
  allback: "Allbäck", // confirm
  kostaboda: "Kosta Boda", // confirm
};

/** Alt text for a content photo: WordPress alt, else a known description, else the fallback. */
export function photoAlt(src, lang = "sv", fallback = "") {
  const own = wpAlt(src);
  if (own) return own;
  const known = PHOTO_ALTS[fileStem(src)];
  return known ? known[lang === "en" ? "en" : "sv"] : fallback;
}

/** Alt text for a client logo: WordPress alt, else "<client> logotyp/logo", else "". */
export function clientLogoAlt(src, lang = "sv") {
  const own = wpAlt(src);
  if (own) return own;
  const stem = fileStem(src).replace(/_logo-black$|-logo$|_logo$/, "");
  const name = CLIENT_NAMES[stem];
  if (!name) return "";
  return lang === "en" ? `${name} logo` : `${name} logotyp`;
}

/** Alt text for a social media icon link, from the link URL. */
export function socialIconAlt(url, lang = "sv") {
  const u = String(url || "").toLowerCase();
  const network = u.includes("linkedin")
    ? "LinkedIn"
    : u.includes("facebook")
      ? "Facebook"
      : u.includes("instagram")
        ? "Instagram"
        : u.includes("youtube")
          ? "YouTube"
          : u.includes("x.com") || u.includes("twitter")
            ? "X"
            : "";
  if (!network) return lang === "en" ? "Novoterm on social media" : "Novoterm i sociala medier";
  return lang === "en" ? `Novoterm on ${network}` : `Novoterm på ${network}`;
}

export const BRAND_LOGO_ALT = "Novoterm Translation";
