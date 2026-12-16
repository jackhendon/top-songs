/**
 * Turns JSON-LD into a string that is safe inside a <script> element.
 *
 * JSON.stringify does not escape "</script", "<!--" or the line separators
 * U+2028 and U+2029, so a value containing one can end the element early and
 * inject markup. Track titles come from scraping, and some contain "<".
 *
 * Escaping them as \\u00XX gives the same JSON with no way out of the element.
 */
export function toJsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export interface FaqEntry {
  question: string;
  answer: string;
}

/**
 * FAQPage markup. Google requires the answers to be on the page, so only pass
 * questions that are rendered.
 */
export function faqPageSchema(faq: FaqEntry[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((entry) => ({
      "@type": "Question",
      name: entry.question,
      acceptedAnswer: { "@type": "Answer", text: entry.answer },
    })),
  };
}
