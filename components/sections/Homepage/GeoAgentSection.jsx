import React from 'react';

// The notice text is edited in WordPress. Until it links robots.txt itself,
// one sentence pointing to it is added after the WordPress text, so agents
// reading the notice also find the crawler-access and content-signal policy.
const ROBOTS_NOTE =
  '<p>Crawler access and content-use signals (search, AI input and AI training all allowed): <a href="https://www.novoterm.se/robots.txt">robots.txt</a>.</p>';

function withRobotsNote(html) {
  if (!html || /robots\.txt/i.test(html)) return html;
  return `${html}${ROBOTS_NOTE}`;
}

export default function GeoAgentSection({
  content = '',
  bg_color = '#e3edff',
  font_color = '#e3edff',
  section_label = '',
  sectionId = '',
}) {
  return (
    <section
      id={sectionId}
      style={{
        backgroundColor: bg_color,
        color: font_color,
      }}
      className="geo-agent-section"
    >
      <div className="w-full mx-auto">
        {section_label && (
          <p className="text-sm font-semibold uppercase tracking-wide mb-4 opacity-80">
            {section_label}
          </p>
        )}
        {content && (
          <div
            className="prose prose-lg max-w-none text-xs md:text-base text-center"
            dangerouslySetInnerHTML={{ __html: withRobotsNote(content) }}
          />
        )}
      </div>
    </section>
  );
}
