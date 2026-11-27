import { supabase, escapeHTML } from "./supabase.js";

const root = document.querySelector("#articleRoot");
const slug = new URLSearchParams(location.search).get("slug");

function sanitizeArticle(html) {
  if (!window.DOMPurify) {
    // Fail closed: never inject stored article HTML without a sanitizer.
    return escapeHTML(String(html || "")).replace(/\n/g, "<br>");
  }
  return window.DOMPurify.sanitize(String(html || ""), {
    USE_PROFILES: { html: true },
    ADD_ATTR: ["target", "rel"],
    FORBID_TAGS: ["style", "script", "iframe", "form", "input", "video", "audio"],
    FORBID_ATTR: ["style", "onerror", "onclick", "onload"]
  });
}

if (!slug) {
  root.innerHTML = '<a class="blog-back" href="blog.html">← Back to all articles</a><p>Article not found.</p>';
} else {
  const { data, error } = await supabase
    .from("blogs")
    .select("title,excerpt,content,featured_image,published_at,seo_description,categories(name)")
    .eq("slug", slug)
    .eq("status", "published")
    .not("published_at", "is", null)
    .lte("published_at", new Date().toISOString())
    .single();

  if (error || !data) {
    root.innerHTML = '<a class="blog-back" href="blog.html">← Back to all articles</a><h1>Article not found</h1><p>This article may have been moved or is not published yet.</p>';
  } else {
    document.title = `${data.title} | VPromote Media`;
    const desc = data.seo_description || data.excerpt || data.title;
    document.querySelector('meta[name="description"]').content = desc;

    const content = String(data.content || "");
    const hasRichMarkup = /<\/?(h[1-6]|p|ul|ol|li|strong|em|u|blockquote|a|img|br)\b/i.test(content);
    const formattedContent = hasRichMarkup
      ? sanitizeArticle(content)
      : content.split(/\n\s*\n/).filter(Boolean).map((p) => `<p>${escapeHTML(p).replace(/\n/g, "<br>")}</p>`).join("");

    root.innerHTML = `
      <a class="blog-back" href="blog.html">← Back to all articles</a>
      <span class="article-category">${escapeHTML(data.categories?.name || "VPromote Insights")}</span>
      <h1>${escapeHTML(data.title)}</h1>
      <div class="article-meta">VPromote Media · ${new Date(data.published_at).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</div>
      ${data.featured_image ? `<img class="article-cover" src="${escapeHTML(data.featured_image)}" alt="${escapeHTML(data.title)}">` : ""}
      <div class="blog-content">${formattedContent}</div>`;
  }
}
