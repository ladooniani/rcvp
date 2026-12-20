/**
 * generate-blog.js
 *
 * Scans blog/{category}/{lang}/*.md files and builds posts.json for each category.
 * Run from the blog/ folder:
 *   node generate-blog.js
 *
 * Frontmatter supported:
 * ---
 * title: My Title
 * date: 2025-03-18
 * lang: en
 * ---
 */

const fs = require("fs");
const path = require("path");

const blogDir = __dirname;
const categoriesFile = path.join(blogDir, "categories.json");

const categories = JSON.parse(fs.readFileSync(categoriesFile, "utf8"));
const langs = ["en", "ka", "ru"];

function parseFrontmatter(raw) {
  const meta = {};
  if (!raw.startsWith("---")) return meta;
  const end = raw.indexOf("---", 3);
  if (end === -1) return meta;
  const fm = raw.slice(3, end).trim();
  fm.split("\n").forEach((line) => {
    const idx = line.indexOf(":");
    if (idx > -1) {
      const key = line.slice(0, idx).trim();
      let val = line.slice(idx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      meta[key] = val;
    }
  });
  return meta;
}

categories.forEach((cat) => {
  const catDir = path.join(blogDir, cat.id);
  if (!fs.existsSync(catDir)) {
    fs.mkdirSync(catDir, { recursive: true });
  }

  const result = { en: [], ka: [], ru: [] };

  langs.forEach((lang) => {
    const langDir = path.join(catDir, lang);
    if (!fs.existsSync(langDir)) {
      fs.mkdirSync(langDir, { recursive: true });
      return;
    }

    const files = fs
      .readdirSync(langDir)
      .filter((f) => f.toLowerCase().endsWith(".md"));

    files.forEach((file) => {
      const slug = file.replace(/\.md$/i, "");
      const raw = fs.readFileSync(path.join(langDir, file), "utf8");
      const meta = parseFrontmatter(raw);

      let title = meta.title || slug;
      // Fallback: first H1
      if (!meta.title) {
        const m = raw.match(/^#\s+(.+)$/m);
        if (m) title = m[1].trim();
      }

      result[lang].push({
        slug,
        title,
        date: meta.date || "",
      });
    });

    // Sort newest first
    result[lang].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  });

  fs.writeFileSync(
    path.join(catDir, "posts.json"),
    JSON.stringify(result, null, 2) + "\n",
  );

  console.log(
    `✓ ${cat.id}: en=${result.en.length}, ka=${result.ka.length}, ru=${result.ru.length}`,
  );
});

console.log("\nBlog posts.json files generated successfully.");
