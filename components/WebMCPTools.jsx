import { useEffect } from "react";
import { useRouter } from "next/router";

// WebMCP (imperative API): registers a small set of site-wide tools so AI
// agents can find Novoterm's key actions on every page, including pages
// without a form (e.g. the homepage). Does nothing in browsers without WebMCP.
// Tools only navigate; nothing is submitted on the user's behalf.

const CONTACT_PATH = { sv: "/kontakta-oss", en: "/en/contact-us" };

function textResult(text) {
  return { content: [{ type: "text", text }] };
}

export default function WebMCPTools() {
  const router = useRouter();
  const lang = router.locale === "en" ? "en" : "sv";

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const modelContext = document.modelContext || navigator.modelContext;
    if (!modelContext?.registerTool) return undefined;

    const sv = lang === "sv";
    const controller = new AbortController();
    const unregisters = [];

    const tools = [
      {
        name: "open_contact_page",
        description: sv
          ? "Öppnar Novoterms kontaktsida, där man kan begära offert på översättning eller ställa en fråga till Novoterm."
          : "Opens Novoterm's contact page, where a user can request a translation quote or send Novoterm a question.",
        inputSchema: { type: "object", properties: {} },
        annotations: { readOnlyHint: true },
        execute: async () => {
          const path = CONTACT_PATH[lang];
          router.push(path);
          return textResult(sv ? `Öppnade ${path}` : `Opened ${path}`);
        },
      },
    ];

    for (const tool of tools) {
      try {
        // Newer drafts take an AbortSignal for unregistering; older ones
        // return an object with unregister(). Support both.
        const registration = modelContext.registerTool(tool, { signal: controller.signal });
        if (registration?.unregister) unregisters.push(() => registration.unregister());
      } catch (err) {
        console.warn("WebMCP registerTool failed:", tool.name, err);
      }
    }

    return () => {
      controller.abort();
      unregisters.forEach((fn) => {
        try {
          fn();
        } catch {
          /* already removed */
        }
      });
      if (!unregisters.length && modelContext.unregisterTool) {
        tools.forEach((tool) => {
          try {
            modelContext.unregisterTool(tool.name);
          } catch {
            /* already removed */
          }
        });
      }
    };
  }, [lang]); // eslint-disable-line react-hooks/exhaustive-deps

  return null;
}
