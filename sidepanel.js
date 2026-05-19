const state = {
  data: null,
  selected: new Set(),
};

const $ = (id) => document.getElementById(id);

const els = {
  status: $("status"),
  pageInfo: $("page-info"),
  pageUrl: $("page-url"),
  stats: $("stats"),
  itemList: $("item-list"),
  selectedCount: $("selected-count"),
  btnDownload: $("btn-download"),
  btnRefresh: $("btn-refresh"),
  btnSelectAll: $("btn-select-all"),
  btnSelectNone: $("btn-select-none"),
  exportFormat: $("export-format"),
  filters: {
    heading: $("filter-heading"),
    content: $("filter-content"),
    meta: $("filter-meta"),
    media: $("filter-media"),
  },
};

function setStatus(message, isError = false) {
  els.status.textContent = message;
  els.status.classList.toggle("error", isError);
  els.status.hidden = false;
  els.itemList.hidden = true;
}

function getActiveFilters() {
  return {
    heading: els.filters.heading.checked,
    content: els.filters.content.checked,
    meta: els.filters.meta.checked,
    media: els.filters.media.checked,
  };
}

function itemPassesFilter(item) {
  const f = getActiveFilters();
  if (item.category === "heading") return f.heading;
  if (item.category === "content") return f.content;
  if (item.category === "meta") return f.meta;
  if (item.category === "media") return f.media;
  return true;
}

function getVisibleItems() {
  if (!state.data?.items) return [];
  return state.data.items.filter(itemPassesFilter);
}

function updateSelectedCount() {
  const count = state.selected.size;
  els.selectedCount.textContent = `${count} seçili`;
  els.btnDownload.disabled = count === 0;
}

function renderStats(stats) {
  els.stats.innerHTML = [
    `<span class="stat-pill">${stats.headings} başlık</span>`,
    `<span class="stat-pill">${stats.content} metin</span>`,
    `<span class="stat-pill">${stats.meta} meta</span>`,
    `<span class="stat-pill">${stats.media} görsel</span>`,
  ].join("");
}

function tagClass(tag) {
  return `tag-${tag.replace(/[^a-z0-9-]/gi, "-")}`;
}

function renderList() {
  const items = getVisibleItems();

  if (!items.length) {
    setStatus("Bu filtrelerle gösterilecek içerik yok. Filtreleri genişletin veya sayfayı yenileyin.");
    els.pageInfo.classList.add("hidden");
    updateSelectedCount();
    return;
  }

  els.status.hidden = true;
  els.itemList.hidden = false;
  els.pageInfo.classList.remove("hidden");

  els.itemList.innerHTML = items
    .map((item) => {
      const checked = state.selected.has(item.id);
      const preview = item.html.replace(/</g, "&lt;");
      const tagLabel = item.label || item.tag.toUpperCase();
      return `
        <li class="item-row ${checked ? "selected" : ""}" data-id="${item.id}">
          <input type="checkbox" ${checked ? "checked" : ""} aria-label="Seç: ${tagLabel}" />
          <div class="item-body">
            <span class="item-tag ${tagClass(item.tag)}">${tagLabel}</span>
            <p class="item-text">${escapeHtml(item.text)}</p>
            <p class="item-preview">${preview}</p>
          </div>
        </li>
      `;
    })
    .join("");

  els.itemList.querySelectorAll(".item-row").forEach((row) => {
    const id = row.dataset.id;
    const checkbox = row.querySelector('input[type="checkbox"]');

    const toggle = () => {
      if (state.selected.has(id)) {
        state.selected.delete(id);
        row.classList.remove("selected");
        checkbox.checked = false;
      } else {
        state.selected.add(id);
        row.classList.add("selected");
        checkbox.checked = true;
      }
      updateSelectedCount();
    };

    checkbox.addEventListener("click", (e) => e.stopPropagation());
    checkbox.addEventListener("change", toggle);
    row.addEventListener("click", (e) => {
      if (e.target === checkbox) return;
      toggle();
    });
  });

  updateSelectedCount();
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

async function extractFromPage() {
  setStatus("Sayfa taranıyor…");
  state.selected.clear();

  const tab = await getActiveTab();
  if (!tab?.id) {
    setStatus("Aktif sekme bulunamadı.", true);
    return;
  }

  if (
    !tab.url ||
    tab.url.startsWith("chrome://") ||
    tab.url.startsWith("chrome-extension://") ||
    tab.url.startsWith("edge://") ||
    tab.url.startsWith("about:")
  ) {
    setStatus("Bu sayfada çalışmıyor. Normal bir web sitesi açın (http/https).", true);
    return;
  }

  let response;
  try {
    response = await chrome.tabs.sendMessage(tab.id, { type: "EXTRACT_CONTENT" });
  } catch {
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ["content.js"],
      });
      response = await chrome.tabs.sendMessage(tab.id, { type: "EXTRACT_CONTENT" });
    } catch (err) {
      setStatus(
        "Sayfa okunamadı. Sayfayı yenileyip (F5) tekrar deneyin.\n\n" + (err?.message || ""),
        true
      );
      return;
    }
  }

  if (!response?.ok) {
    setStatus("Tarama hatası: " + (response?.error || "bilinmeyen"), true);
    return;
  }

  state.data = response.data;
  els.pageUrl.textContent = state.data.url;
  renderStats(state.data.stats);

  const visible = getVisibleItems();
  visible.forEach((item) => state.selected.add(item.id));

  if (!state.data.itemCount) {
    setStatus("Bu sayfada çıkarılacak başlık veya metin bulunamadı.");
    return;
  }

  renderList();
}

function selectAllVisible() {
  getVisibleItems().forEach((item) => state.selected.add(item.id));
  renderList();
}

function selectNone() {
  state.selected.clear();
  renderList();
}

function buildExport() {
  const format = els.exportFormat.value;
  const selectedItems = state.data.items.filter((item) => state.selected.has(item.id));
  const metaItems = selectedItems.filter((i) => i.category === "meta");
  const bodyItems = selectedItems.filter((i) => i.category !== "meta");

  const bodyLines = bodyItems.map((item) => item.html);
  const fragment = [...metaItems, ...bodyItems].map((item) => item.html).join("\n");

  const headerComment = [
    `<!-- SiteMover export`,
    `     Kaynak: ${state.data.url}`,
    `     Tarih: ${state.data.extractedAt}`,
    `     Öğe sayısı: ${selectedItems.length}`,
    `     SEO notu: Başlık hiyerarşisini (h1→h2→h3) yeni sitede aynı sırayla koruyun.`,
    `-->`,
  ].join("\n");

  if (format === "fragment") {
    return `${headerComment}\n\n${fragment}\n`;
  }

  const metaBlock = metaItems.map((i) => i.html).join("\n    ");
  const bodyHtml = bodyItems.map((i) => i.html);

  return `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  ${metaBlock || `<title>SiteMover - ${escapeHtml(state.data.hostname)}</title>`}
  ${headerComment}
</head>
<body>
${bodyHtml.map((line) => `  ${line}`).join("\n")}
</body>
</html>
`;
}

function downloadExport() {
  if (!state.selected.size || !state.data) return;

  const content = buildExport();
  const blob = new Blob([content], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  const host = state.data.hostname.replace(/[^a-z0-9.-]/gi, "_");
  const date = new Date().toISOString().slice(0, 10);
  const filename = `sitemover-${host}-${date}.html`;

  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

els.btnRefresh.addEventListener("click", extractFromPage);
els.btnSelectAll.addEventListener("click", selectAllVisible);
els.btnSelectNone.addEventListener("click", selectNone);
els.btnDownload.addEventListener("click", downloadExport);
els.exportFormat.addEventListener("change", () => {});

Object.values(els.filters).forEach((input) => {
  input.addEventListener("change", () => {
    if (state.data) renderList();
  });
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && state.data) {
    extractFromPage();
  }
});

extractFromPage();
