import Link from "next/link";
import Head from "next/head";
import { useRouter } from "next/router";

// Shown when /api/preview cannot open a preview (expired or broken link,
// or the draft could not be loaded). Styled like the 404 page.
const COPY = {
  sv: {
    expired: {
      title: "Förhandsvisningslänken har gått ut",
      text: "Den här länken var bara giltig en begränsad tid. Be personen som delade den om en ny länk.",
    },
    invalid: {
      title: "Ogiltig förhandsvisningslänk",
      text: "Länken är ofullständig eller felaktig. Kontrollera att du kopierat hela länken, eller be om en ny.",
    },
    failed: {
      title: "Förhandsvisningen kunde inte öppnas",
      text: "Något gick fel när utkastet skulle hämtas. Försök igen om en stund.",
    },
    home: "Tillbaka till startsidan",
    label: "Förhandsvisning",
  },
  en: {
    expired: {
      title: "This preview link has expired",
      text: "This link was only valid for a limited time. Ask the person who shared it for a new link.",
    },
    invalid: {
      title: "Invalid preview link",
      text: "The link is incomplete or incorrect. Check that you copied the whole link, or ask for a new one.",
    },
    failed: {
      title: "The preview could not be opened",
      text: "Something went wrong while loading the draft. Please try again in a moment.",
    },
    home: "Back to homepage",
    label: "Preview",
  },
};

export default function PreviewError() {
  const router = useRouter();
  const isEN = router.locale === "en";
  const copy = isEN ? COPY.en : COPY.sv;
  const reason = ["expired", "invalid", "failed"].includes(router.query.reason)
    ? router.query.reason
    : "invalid";
  const { title, text } = copy[reason];

  return (
    <>
      <Head>
        <title>{`${title} | Novoterm`}</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>

      <div
        className="min-h-screen flex items-center justify-center px-4 relative"
        style={{
          backgroundImage: "url('/404-img.webp')",
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        <div className="relative z-10 text-center max-w-2xl mx-auto">
          <p className="font-montserrat text-sm uppercase tracking-[0.2em] text-white/80 mb-4">
            {copy.label}
          </p>

          <h1 className="font-montserrat text-4xl md:text-5xl font-bold text-white mb-6">
            {title}
          </h1>

          <p className="font-montserrat text-lg text-white mb-8 max-w-md mx-auto">
            {text}
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
            <Link href="/" locale={isEN ? "en" : "sv"} className="btn-primary lg:mt-[6px] w-fit">
              {copy.home}
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
