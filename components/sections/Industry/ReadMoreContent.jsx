import React, { useRef, useState, useEffect } from "react";
import { useRouter } from "next/router";
import { DEFAULT_LANG } from "../../../lib/api";

// Max height for collapsed content (in px)
const COLLAPSED_HEIGHT = 320;
const SCROLL_DURATION = 2000; // ms

// `children` (e.g. a CTA button) render in the same row as the toggle button,
// spaced apart when both are shown.
export default function ReadMoreContent({ html, textColor, isDark = false, children }) {
  const router = useRouter();
  const contentRef = useRef(null);
  const [expanded, setExpanded] = useState(false);
  const [showButton, setShowButton] = useState(false);
  const [lang, setLang] = useState(router.locale || DEFAULT_LANG);

  useEffect(() => {
    setLang(router.locale || DEFAULT_LANG);
  }, [router.locale]);

  useEffect(() => {
    if (contentRef.current) {
      setShowButton(contentRef.current.scrollHeight > COLLAPSED_HEIGHT + 10);
    }
  }, [html]);

  // Smooth scroll to content on expand/collapse
  const handleToggle = () => {
    if (!expanded) {
      setExpanded(true);
      setTimeout(() => {
        if (contentRef.current) {
          contentRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 10);
    } else {
      setExpanded(false);
      setTimeout(() => {
        if (contentRef.current) {
          contentRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 10);
    }
  };

  // Button text by language
  const btnText = expanded
    ? (lang === 'sv' ? 'Läs mindre' : 'Read less')
    : (lang === 'sv' ? 'Läs mer' : 'Read more');

  return (
    <>
      <div className="relative">
        <div
          ref={contentRef}
          className={`font-body text-[14px] sm:text-[15px] md:text-[16px] leading-[1.6] md:leading-[1.7] mb-6 [&_em]:text-[#2655C4] [&_a]:text-[#2655C4] [&_a]:underline [&_h2]:font-heading [&_h2]:font-semibold [&_h2]:text-[22px] [&_h2]:md:text-[26px] [&_h2]:leading-snug [&_h2]:mb-3 [&_h3]:font-heading [&_h3]:font-semibold [&_h3]:text-[18px] [&_h3]:md:text-[22px] [&_h3]:leading-snug [&_h3]:mb-3 [&_h4]:font-heading [&_h4]:font-semibold [&_h4]:text-[16px] [&_h4]:md:text-[18px] [&_h4]:mb-2 [&_p]:mb-4 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:mb-4 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:mb-4 [&_li]:mb-1 [&_strong]:font-semibold [&_br]:block ${textColor} ${!expanded && showButton ? "max-h-[220px] overflow-hidden" : ""}`}
          style={{ position: "relative", transition: `max-height ${SCROLL_DURATION}ms` }}
          dangerouslySetInnerHTML={{ __html: html }}
        />
        {!expanded && showButton && (
          <div
            className="pointer-events-none absolute bottom-0 left-0 w-full h-14"
            style={{ background: `linear-gradient(to bottom, transparent, ${isDark ? '#061837' : '#e3edff'})` }}
          />
        )}
      </div>
      {(showButton || children) && (
        <div className="flex flex-wrap items-start gap-4">
          {showButton && (
            <button
              suppressHydrationWarning
              className="btn-primary mb-2 focus:outline-none"
              onClick={handleToggle}
              type="button"
            >
              {btnText}
            </button>
          )}
          {children}
        </div>
      )}
    </>
  );
}