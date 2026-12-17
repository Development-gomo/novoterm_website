    import { useEffect, useState } from "react";
    import { useRouter } from "next/router";
    import Link from "next/link";
    import InsightsSlider from "../../Sliders/Homepage_sliders/InsightsSlider";
    import LazyWhenVisible from "../../ui/LazyWhenVisible";
    import DotIndicator from "../../ui/DotIndicator";
    import { DEFAULT_LANG, localePath, wpToPath, wpRestUrl } from "../../../lib/api";
    import { plainTextFromHtml } from "../../../lib/html";
    import { visiblePosts } from "../../../lib/posts";

    const MAX_SLIDES = 7;

    function formatPostToSlide(post, lang) {
    const category =
        plainTextFromHtml(post?._embedded?.["wp:term"]?.[0]?.[0]?.name || "General");

    const fm = post?._embedded?.["wp:featuredmedia"]?.[0];
    const image =
        fm?.source_url ||
        fm?.media_details?.sizes?.["2048x2048"]?.source_url ||
        fm?.media_details?.sizes?.["1536x1536"]?.source_url ||
        fm?.media_details?.sizes?.large?.source_url ||
        fm?.media_details?.sizes?.medium_large?.source_url ||
        "/default-blog.jpg";

    const clean = plainTextFromHtml(post?.content?.rendered || "");
    // Server-prefetched posts carry a wordCount instead of their full content.
    const words = typeof post?.wordCount === "number"
        ? post.wordCount
        : clean.trim() ? clean.trim().split(/\s+/).length : 0;
    const readTimeLabel = lang === "en" ? "min read" : "min läsning";

    return {
        title: plainTextFromHtml(post?.title?.rendered || ""),
        excerpt: plainTextFromHtml(post?.excerpt?.rendered || "").slice(0, 120) + "...",
        url: localePath("article", post?.slug, lang),
        image,
        category,
        date: post?.date,
        readTime: `${Math.max(1, Math.ceil(words / 200))} ${readTimeLabel}`,
    };
    }

    export default function InsightsSection({
    section_title,
    heading,
    paragraph,
    button,
    button_url,
    initialSlides = null,
    }) {
    const router = useRouter();
    const lang = router.locale || DEFAULT_LANG;
    // The page already ships these posts (refreshed every minute), so only ask
    // WordPress from the browser when the server prefetch came back empty.
    const hasPrefetchedPosts = Array.isArray(initialSlides) && initialSlides.length > 0;
    const [fetchedSlides, setFetchedSlides] = useState([]);
    const slides = hasPrefetchedPosts
        ? visiblePosts(initialSlides).slice(0, MAX_SLIDES).map((post) => formatPostToSlide(post, lang))
        : fetchedSlides;

    useEffect(() => {
        if (hasPrefetchedPosts) return undefined;

        let cancelled = false;
        async function loadPosts() {
        try {
            const res = await fetch(
            wpRestUrl(`wp/v2/posts?acf_format=standard&_embed=wp:featuredmedia,wp:term&_fields=id,title,excerpt,content,date,slug,acf,_links,_embedded&lang=${lang}&per_page=20&page=1&orderby=date&order=desc`)
            );

            if (!res.ok) throw new Error(`HTTP ${res.status}`);

            const data = await res.json();
            if (!Array.isArray(data)) return;

            const formatted = visiblePosts(data)
            .slice(0, MAX_SLIDES)
            .map((post) => formatPostToSlide(post, lang));

            if (!cancelled && formatted.length > 0) {
            setFetchedSlides(formatted);
            }
        } catch (e) {
            console.log("INSIGHTS FETCH ERROR:", e);
        }
        }

        loadPosts();
        return () => {
        cancelled = true;
        };
    }, [lang, hasPrefetchedPosts]);

    return (
        <section className="relative w-full py-15 md:py-[100px] bg-[#E3EDFF]">
        <div className="web-width mx-auto px-6 md:px-0">

            {/* DOT LABEL */}
            <div className="flex items-center gap-2 mb-6">
            <DotIndicator/>

            <span className="uppercase font-montserrat font-medium text-[10px] sm:text-[10px] md:text-[12px] tracking-wider text-black">
                {section_title}
            </span>
            </div>

            {/* HEADING */}
            <h2
            className="text-[35px] md:text-[40px] font-heading font-semibold text-[#000] leading-[1.15] max-w-[561px] mb-4"
            dangerouslySetInnerHTML={{ __html: heading }}
            />

            {/* PARAGRAPH */}
            <div
            className="text-[16px] text-[#000] leading-[1.7] max-w-[533px] mb-12"
            dangerouslySetInnerHTML={{ __html: paragraph }}
            />

            {/* SLIDER */}
            {slides.length > 0 && (
            <LazyWhenVisible minHeight={400}>
                <InsightsSlider slides={slides} lang={lang} />
            </LazyWhenVisible>
            )}

            {/* BUTTON */}
            {button && (
            <div className="text-center mt-10">
                <Link href={wpToPath(button_url) || "#"} locale={lang} className="btn-primary inline-block">
                {button}
                </Link>
            </div>
            )}
            
        </div>
        </section>
    );
    }
