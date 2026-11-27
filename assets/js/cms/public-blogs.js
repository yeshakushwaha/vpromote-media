import { supabase, escapeHTML } from "./supabase.js";
const grid = document.querySelector("#blogGrid"),
  filter = document.querySelector("#categoryFilter");
let posts = [];
const date = (v) =>
  new Date(v).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
async function init() {
  const [{ data: blogs, error }, { data: cats }] = await Promise.all([
    supabase
      .from("blogs")
      .select(
        "id,title,slug,excerpt,featured_image,published_at,category_id,categories(name)",
      )
      .eq("status", "published")
      .not("published_at", "is", null)
      .lte("published_at", new Date().toISOString())
      .order("published_at", { ascending: false }),
    supabase
      .from("categories")
      .select("id,name")
      .eq("is_active", true)
      .order("name"),
  ]);
  if (error) {
    grid.innerHTML = `<div class="cms-empty">Unable to load articles: ${escapeHTML(error.message)}</div>`;
    return;
  }
  posts = blogs || [];
  (cats || []).forEach((c) => filter.add(new Option(c.name, c.id)));
  render();
}
function render() {
  const selected = filter.value;
  const list = posts.filter((p) => !selected || p.category_id === selected);
  grid.innerHTML = list.length
    ? list
        .map(
          (p) =>
            `<a class="public-blog-card" href="blog-detail.html?slug=${encodeURIComponent(p.slug)}">${p.featured_image ? `<img src="${escapeHTML(p.featured_image)}" alt="${escapeHTML(p.title)}" loading="lazy">` : '<div style="height:210px;background:linear-gradient(135deg,#112249,#253d70)"></div>'}<div class="public-blog-copy"><small>${escapeHTML(p.categories?.name || "VPromote Insights")} · ${date(p.published_at)}</small><h2>${escapeHTML(p.title)}</h2><p>${escapeHTML(p.excerpt || "Read the latest insight from VPromote Media.")}</p><span style="font-size:12px;font-weight:600;color:#112249">Read article ↗</span></div></a>`,
        )
        .join("")
    : '<div class="cms-empty">No published articles in this category yet.</div>';
}
filter.addEventListener("change", render);
init();
