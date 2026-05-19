(function () {
  const BLOCK_TAGS = new Set([
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "p",
    "li",
    "blockquote",
    "figcaption",
    "td",
    "th",
    "dt",
    "dd",
    "caption",
    "summary",
  ]);

  const SKIP_ANCESTORS = new Set([
    "nav",
    "header",
    "footer",
    "aside",
    "script",
    "style",
    "noscript",
    "template",
  ]);

  function escapeHtml(text) {
    return text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function isVisible(el) {
    if (!el || el.nodeType !== Node.ELEMENT_NODE) return false;
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
      return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function isInsideSkippedRegion(el) {
    let node = el.parentElement;
    while (node && node !== document.body) {
      const tag = node.tagName.toLowerCase();
      if (SKIP_ANCESTORS.has(tag)) return true;
      if (node.getAttribute("role") === "navigation") return true;
      if (node.closest("[aria-hidden='true']")) return true;
      node = node.parentElement;
    }
    return false;
  }

  function hasNestedBlockChild(el, tag) {
    for (const child of el.children) {
      const childTag = child.tagName.toLowerCase();
      if (BLOCK_TAGS.has(childTag) && childTag !== "li") {
        if (tag === "li" && (childTag === "ul" || childTag === "ol")) continue;
        return true;
      }
    }
    return false;
  }

  function normalizeText(text) {
    return text.replace(/\s+/g, " ").trim();
  }

  function buildHtml(tag, text, attrs = {}) {
    const attrStr = Object.entries(attrs)
      .map(([k, v]) => ` ${k}="${escapeHtml(v)}"`)
      .join("");
    if (tag === "title" || tag === "meta-description" || tag === "meta-keywords") {
      if (tag === "title") return `<title>${escapeHtml(text)}</title>`;
      const name = tag === "meta-description" ? "description" : "keywords";
      return `<meta name="${name}" content="${escapeHtml(text)}">`;
    }
    if (tag === "img-alt") {
      return `<img src="${escapeHtml(attrs.src || "")}" alt="${escapeHtml(text)}">`;
    }
    return `<${tag}${attrStr}>${escapeHtml(text)}</${tag}>`;
  }

  function extractMeta() {
    const items = [];
    const pageTitle = document.querySelector("title")?.textContent?.trim();
    if (pageTitle) {
      items.push({
        id: "meta-title",
        tag: "title",
        label: "Sayfa başlığı",
        text: pageTitle,
        html: buildHtml("title", pageTitle),
        category: "meta",
        order: 0,
      });
    }

    const desc =
      document.querySelector('meta[name="description"]')?.getAttribute("content")?.trim() ||
      document.querySelector('meta[property="og:description"]')?.getAttribute("content")?.trim();
    if (desc) {
      items.push({
        id: "meta-description",
        tag: "meta-description",
        label: "Meta açıklama",
        text: desc,
        html: buildHtml("meta-description", desc),
        category: "meta",
        order: 1,
      });
    }

    const keywords = document.querySelector('meta[name="keywords"]')?.getAttribute("content")?.trim();
    if (keywords) {
      items.push({
        id: "meta-keywords",
        tag: "meta-keywords",
        label: "Anahtar kelimeler",
        text: keywords,
        html: buildHtml("meta-keywords", keywords),
        category: "meta",
        order: 2,
      });
    }

    return items;
  }

  function extractImages() {
    const items = [];
    const seen = new Set();
    document.querySelectorAll("img[alt]").forEach((img, index) => {
      if (!isVisible(img) || isInsideSkippedRegion(img)) return;
      const alt = normalizeText(img.getAttribute("alt") || "");
      if (!alt || alt.length < 2) return;
      const src = img.currentSrc || img.src || "";
      const key = `${alt}|${src}`;
      if (seen.has(key)) return;
      seen.add(key);
      items.push({
        id: `img-alt-${index}`,
        tag: "img-alt",
        label: "Görsel alt metni",
        text: alt,
        html: buildHtml("img-alt", alt, { src }),
        category: "media",
        order: 10000 + index,
      });
    });
    return items;
  }

  function extractBlocks() {
    const items = [];
    const seen = new Set();
    let order = 10;

    const candidates = document.body
      ? document.body.querySelectorAll(
          "h1, h2, h3, h4, h5, h6, p, li, blockquote, figcaption, td, th, dt, dd, caption, summary"
        )
      : [];

    candidates.forEach((el, index) => {
      const tag = el.tagName.toLowerCase();
      if (!BLOCK_TAGS.has(tag)) return;
      if (!isVisible(el) || isInsideSkippedRegion(el)) return;
      if (hasNestedBlockChild(el, tag)) return;

      const text = normalizeText(el.innerText || el.textContent || "");
      if (!text || text.length < 2) return;

      const key = `${tag}::${text.slice(0, 120)}`;
      if (seen.has(key)) return;
      seen.add(key);

      items.push({
        id: `${tag}-${index}-${order}`,
        tag,
        label: tag.toUpperCase(),
        text,
        html: buildHtml(tag, text),
        category: tag.startsWith("h") ? "heading" : "content",
        order: order++,
      });
    });

    return items;
  }

  function extractContent() {
    const meta = extractMeta();
    const blocks = extractBlocks();
    const images = extractImages();
    const all = [...meta, ...blocks, ...images].sort((a, b) => a.order - b.order);

    return {
      url: location.href,
      hostname: location.hostname,
      pathname: location.pathname,
      pageTitle: document.title || "",
      extractedAt: new Date().toISOString(),
      itemCount: all.length,
      items: all,
      stats: {
        headings: all.filter((i) => i.category === "heading").length,
        content: all.filter((i) => i.category === "content").length,
        meta: all.filter((i) => i.category === "meta").length,
        media: all.filter((i) => i.category === "media").length,
      },
    };
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === "EXTRACT_CONTENT") {
      try {
        sendResponse({ ok: true, data: extractContent() });
      } catch (err) {
        sendResponse({ ok: false, error: err?.message || String(err) });
      }
    }
    return true;
  });
})();
