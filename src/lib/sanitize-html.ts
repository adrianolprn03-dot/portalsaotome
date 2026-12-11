const DANGEROUS_CONTAINER_TAGS = ["script", "style", "iframe", "object", "embed", "svg", "noscript", "template"];
const DANGEROUS_VOID_TAGS = ["meta", "link", "base", "form", "input", "button", "textarea", "select"];

/**
 * Sanitizes rich HTML authored for news/articles before rendering with dangerouslySetInnerHTML.
 * Removes active scripts, embedded objects, event handlers, and unsafe URL schemes.
 */
export function sanitizeHtml(html: string): string {
    if (!html || typeof html !== "string") return "";

    let clean = html;

    for (const tag of DANGEROUS_CONTAINER_TAGS) {
        const pairRegex = new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}>`, "gi");
        clean = clean.replace(pairRegex, "");
        const singleRegex = new RegExp(`<\\/?${tag}\\b[^>]*>`, "gi");
        clean = clean.replace(singleRegex, "");
    }

    for (const tag of DANGEROUS_VOID_TAGS) {
        const tagRegex = new RegExp(`<\\/?${tag}\\b[^>]*>`, "gi");
        clean = clean.replace(tagRegex, "");
    }

    // Remove inline event handlers (onClick=, onload=, etc.)
    clean = clean.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");

    // Neutralize dangerous URI schemes in href/src/action/formaction/xlink:href
    clean = clean.replace(
        /(\s(?:href|src|action|formaction|xlink:href)\s*=\s*)(["'])\s*(?:javascript:|vbscript:|data:(?!image\/(?:png|jpeg|jpg|gif|webp);base64,))[^"']*\2/gi,
        "$1$2#$2"
    );
    clean = clean.replace(
        /(\s(?:href|src|action|formaction|xlink:href)\s*=\s*)(?:javascript:|vbscript:|data:text\/html)[^\s>]*/gi,
        '$1"#"'
    );

    // Prevent tabnabbing on external target=_blank links
    clean = clean.replace(/<a\b([^>]*\btarget\s*=\s*["']?_blank["']?[^>]*)>/gi, (match, attrs) => {
        if (/\brel\s*=/i.test(attrs)) return match;
        return `<a${attrs} rel="noopener noreferrer">`;
    });

    return clean;
}
