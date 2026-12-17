import { useEffect, useRef, useState } from "react";
import { Swiper } from "swiper/react";

/**
 * Swiper that starts only when it is close to the viewport.
 *
 * Swiper measures the page when it starts, which forces a full layout during
 * page load. Until the carousel is near, this renders the same markup Swiper
 * renders on the server, so the slides stay in the HTML (SEO) and look the same.
 * Only for one-slide-at-a-time carousels: other layouts need Swiper's sizing.
 */
export default function DeferredSwiper({ children, className = "", rootMargin = "600px", ...swiperProps }) {
  const ref = useRef(null);
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (active || !ref.current) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setActive(true);
      },
      { rootMargin }
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [active, rootMargin]);

  if (active) {
    return (
      <Swiper className={className} {...swiperProps}>
        {children}
      </Swiper>
    );
  }

  return (
    <div ref={ref} className={`swiper ${className}`}>
      <div className="swiper-wrapper">{children}</div>
    </div>
  );
}
