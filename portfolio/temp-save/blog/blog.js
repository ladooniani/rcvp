document.addEventListener("DOMContentLoaded", () => {
  // ---------- State ----------
  let currentLang = "en";
  let currentCat = null;
  let currentSlug = null;
  let categories = [];

  // Available posts cache: { categoryId: { en: [ {slug, title, date} ], ka: [...], ru: [...] } }
  const postsCache = {};

  // ---------- DOM ----------
  const viewCategories = document.getElementById("view-categories");
  const viewPosts = document.getElementById("view-posts");
  const viewPost = document.getElementById("view-post");
  const categoriesGrid = document.getElementById("categories-grid");
  const postsList = document.getElementById("posts-list");
  const noPosts = document.getElementById("no-posts");
  const postContent = document.getElementById("post-content");
  const postMeta = document.getElementById("post-meta");
  const currentCategoryTitle = document.getElementById("current-category-title");
  const currentCategoryDesc = document.getElementById("current-category-desc");
  const blogSubtitle = document.getElementById("blog-subtitle");
  const langSwitcher = document.getElementById("lang-switcher");
  const backToCategories = document.getElementById("back-to-categories");
  const backToPosts = document.getElementById("back-to-posts");
  const copyPostLinkBtn = document.getElementById("copy-post-link");
  const copyPostFeedback = document.getElementById("copy-post-feedback");

  // ---------- Helpers ----------
  function getParams() {
    return new URLSearchParams(window.location.search);
  }

  function buildUrl({ cat, lang, slug } = {}) {
    const url = new URL(window.location.href);
    url.search = "";
    if (lang) url.searchParams.set("lang", lang);
    if (cat) url.searchParams.set("cat", cat);
    if (slug) url.searchParams.set("slug", slug);
    return url.toString();
  }

  function updateUrl({ cat, lang, slug } = {}) {
    const newUrl = buildUrl({ cat, lang, slug });
    history.replaceState(null, "", newUrl);
  }

  async function copyToClipboard(text, feedbackEl) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    if (feedbackEl) {
      feedbackEl.classList.remove("hidden");
      setTimeout(() => feedbackEl.classList.add("hidden"), 1500);
    }
  }

  function showView(name) {
    viewCategories.classList.add("hidden");
    viewPosts.classList.add("hidden");
    viewPost.classList.add("hidden");
    if (name === "categories") viewCategories.classList.remove("hidden");
    if (name === "posts") viewPosts.classList.remove("hidden");
    if (name === "post") viewPost.classList.remove("hidden");
  }

  function setActiveLangButton() {
    langSwitcher.querySelectorAll(".lang-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.lang === currentLang);
    });
  }

  // ---------- Parse frontmatter (simple) ----------
  function parseMarkdown(raw) {
    let meta = {};
    let body = raw;

    if (raw.startsWith("---")) {
      const end = raw.indexOf("---", 3);
      if (end !== -1) {
        const fm = raw.slice(3, end).trim();
        body = raw.slice(end + 3).trim();
        fm.split("\n").forEach((line) => {
          const idx = line.indexOf(":");
          if (idx > -1) {
            const key = line.slice(0, idx).trim();
            let val = line.slice(idx + 1).trim();
            // remove quotes if present
            if (
              (val.startsWith('"') && val.endsWith('"')) ||
              (val.startsWith("'") && val.endsWith("'"))
            ) {
              val = val.slice(1, -1);
            }
            meta[key] = val;
          }
        });
      }
    }

    // If no title in frontmatter, try first H1
    if (!meta.title) {
      const m = body.match(/^#\s+(.+)$/m);
      if (m) meta.title = m[1].trim();
    }

    return { meta, body };
  }

  // ---------- Load posts for a category + language ----------
  // We discover posts by trying a small known list first, then you can expand.
  // Better long-term: a generate-blog.js that writes posts.json per category.
  // For now we use a simple convention + optional posts.json

  async function loadPostsForCategory(catId) {
    if (postsCache[catId]) return postsCache[catId];

    const result = { en: [], ka: [], ru: [] };

    // Try to load a posts.json if it exists (future-proof)
    try {
      const res = await fetch(`${catId}/posts.json`);
      if (res.ok) {
        const data = await res.json();
        // Expected format: { "en": [ { "slug": "...", "title": "...", "date": "..." } ], ... }
        ["en", "ka", "ru"].forEach((lang) => {
          if (Array.isArray(data[lang])) result[lang] = data[lang];
        });
        postsCache[catId] = result;
        return result;
      }
    } catch (_) {}

    // Fallback: known sample files (you will replace this with generate script later)
    const known = {
      literature: {
        en: [{ slug: "sample-post", title: "Sample Literary Text", date: "2024-11-12" }],
        ka: [{ slug: "sample-post", title: "ნიმუშის ლიტერატურული ტექსტი", date: "2024-11-12" }],
        ru: [{ slug: "sample-post", title: "Образец литературного текста", date: "2024-11-12" }],
      },
      poetry: {
        en: [{ slug: "evening-light", title: "Evening Light", date: "2025-03-18" }],
        ka: [{ slug: "evening-light", title: "საღამოს სინათლე", date: "2025-03-18" }],
        ru: [{ slug: "evening-light", title: "Вечерний свет", date: "2025-03-18" }],
      },
      publications: {
        en: [{ slug: "on-static-sites", title: "On Static Sites and Longevity", date: "2025-09-02" }],
        ka: [],
        ru: [],
      },
      essays: {
        en: [],
        ka: [],
        ru: [],
      },
      notes: {
        en: [{ slug: "short-note", title: "A Short Note", date: "2026-01-10" }],
        ka: [],
        ru: [],
      },
    };

    if (known[catId]) {
      postsCache[catId] = known[catId];
      return known[catId];
    }

    postsCache[catId] = result;
    return result;
  }

  // ---------- Render categories ----------
  function renderCategories() {
    categoriesGrid.innerHTML = "";
    categories.forEach((cat) => {
      const title = cat.titles[currentLang] || cat.titles.en;
      const desc = cat.descriptions[currentLang] || cat.descriptions.en;

      const card = document.createElement("a");
      card.href = "#";
      card.className = "cat-card block border border-gray-200 p-5 hover:border-black";
      card.innerHTML = `
        <h3 class="text-lg font-serif mb-2">${title}</h3>
        <p class="text-sm text-gray-600">${desc}</p>
      `;
      card.addEventListener("click", (e) => {
        e.preventDefault();
        openCategory(cat.id);
      });
      categoriesGrid.appendChild(card);
    });
  }

  // ---------- Open category (post list) ----------
  async function openCategory(catId) {
    currentCat = catId;
    currentSlug = null;
    updateUrl({ cat: catId, lang: currentLang });

    const cat = categories.find((c) => c.id === catId);
    if (!cat) return;

    currentCategoryTitle.textContent = cat.titles[currentLang] || cat.titles.en;
    currentCategoryDesc.textContent =
      cat.descriptions[currentLang] || cat.descriptions.en;

    const allPosts = await loadPostsForCategory(catId);
    const list = allPosts[currentLang] || [];

    postsList.innerHTML = "";
    if (list.length === 0) {
      noPosts.classList.remove("hidden");
    } else {
      noPosts.classList.add("hidden");
      // Sort by date descending
      list
        .slice()
        .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
        .forEach((post) => {
          const a = document.createElement("a");
          a.href = "#";
          a.className = "post-link block border-b border-gray-100 py-3";
          a.innerHTML = `
            <span class="font-serif text-base">${post.title}</span>
            ${post.date ? `<span class="text-sm text-gray-500 ml-3">${post.date}</span>` : ""}
          `;
          a.addEventListener("click", (e) => {
            e.preventDefault();
            openPost(catId, post.slug);
          });
          postsList.appendChild(a);
        });
    }

    showView("posts");
  }

  // ---------- Open single post ----------
  async function openPost(catId, slug) {
    currentCat = catId;
    currentSlug = slug;
    updateUrl({ cat: catId, lang: currentLang, slug });

    postContent.innerHTML = "<p class='text-center text-gray-500'>Loading…</p>";
    showView("post");

    try {
      const res = await fetch(`${catId}/${currentLang}/${slug}.md`);
      if (!res.ok) throw new Error("not found");
      const raw = await res.text();
      const { meta, body } = parseMarkdown(raw);

      // Render Markdown
      postContent.innerHTML = marked.parse(body);

      // Meta line
      const dateStr = meta.date || "";
      const titleStr = meta.title || slug;
      postMeta.textContent = dateStr
        ? `${titleStr} · ${dateStr} · © Lado Oniani`
        : `${titleStr} · © Lado Oniani`;
    } catch (err) {
      postContent.innerHTML = `
        <p class="text-center text-gray-600">
          This text is not available in the selected language yet.
        </p>
        <p class="text-center mt-4">
          <button id="try-en" class="underline text-sm">Show English version</button>
        </p>
      `;
      const tryEn = document.getElementById("try-en");
      if (tryEn) {
        tryEn.addEventListener("click", () => {
          currentLang = "en";
          setActiveLangButton();
          openPost(catId, slug);
        });
      }
    }
  }

  // ---------- Language switch ----------
  langSwitcher.addEventListener("click", (e) => {
    const btn = e.target.closest(".lang-btn");
    if (!btn) return;
    const lang = btn.dataset.lang;
    if (lang === currentLang) return;

    currentLang = lang;
    setActiveLangButton();

    // Update subtitle
    const subtitles = {
      en: "Literature, poetry, publications and notes",
      ka: "ლიტერატურა, პოეზია, პუბლიკაციები და შენიშვნები",
      ru: "Литература, поэзия, публикации и заметки",
    };
    blogSubtitle.textContent = subtitles[currentLang] || subtitles.en;

    // Re-render current view
    if (currentSlug && currentCat) {
      openPost(currentCat, currentSlug);
    } else if (currentCat) {
      openCategory(currentCat);
    } else {
      renderCategories();
      updateUrl({ lang: currentLang });
    }
  });

  // ---------- Navigation buttons ----------
  backToCategories.addEventListener("click", () => {
    currentCat = null;
    currentSlug = null;
    updateUrl({ lang: currentLang });
    renderCategories();
    showView("categories");
  });

  backToPosts.addEventListener("click", () => {
    if (currentCat) {
      openCategory(currentCat);
    } else {
      backToCategories.click();
    }
  });

  copyPostLinkBtn.addEventListener("click", () => {
    const url = buildUrl({
      cat: currentCat,
      lang: currentLang,
      slug: currentSlug,
    });
    copyToClipboard(url, copyPostFeedback);
  });

  // ---------- Init ----------
  async function init() {
    try {
      const res = await fetch("categories.json");
      categories = await res.json();
    } catch {
      categories = [];
    }

    // Read URL params
    const params = getParams();
    const urlLang = params.get("lang");
    const urlCat = params.get("cat");
    const urlSlug = params.get("slug");

    if (urlLang && ["en", "ka", "ru"].includes(urlLang)) {
      currentLang = urlLang;
    }
    setActiveLangButton();

    const subtitles = {
      en: "Literature, poetry, publications and notes",
      ka: "ლიტერატურა, პოეზია, პუბლიკაციები და შენიშვნები",
      ru: "Литература, поэзия, публикации и заметки",
    };
    blogSubtitle.textContent = subtitles[currentLang] || subtitles.en;

    renderCategories();

    if (urlCat && urlSlug) {
      openPost(urlCat, urlSlug);
    } else if (urlCat) {
      openCategory(urlCat);
    } else {
      showView("categories");
      updateUrl({ lang: currentLang });
    }
  }

  init();
});
