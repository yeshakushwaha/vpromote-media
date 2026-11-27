import { supabase, requireAdmin, escapeHTML } from "./supabase.js";
const session = await requireAdmin();
if (session) {
  document.querySelector("#logout").onclick = async () => {
    await supabase.auth.signOut();
    location.href = "login.html";
  };
  await load();
}
async function load() {
  const { data, error } = await supabase
    .from("blogs")
    .select("id,title,slug,status,created_at,published_at")
    .order("created_at", { ascending: false });
  const root = document.querySelector("#blogTable");
  if (error) {
    root.innerHTML = `<div class="cms-empty">${escapeHTML(error.message)}</div>`;
    return;
  }
  if (!data?.length) {
    root.innerHTML =
      '<div class="cms-empty">No blogs found. Create your first article.</div>';
    return;
  }
  root.innerHTML = `<table class="cms-table"><thead><tr><th>Article</th><th>Status</th><th>Publish date</th><th>Created</th><th>Actions</th></tr></thead><tbody>${data.map((b) => `<tr><td><strong>${escapeHTML(b.title)}</strong><span class="cms-help">/${escapeHTML(b.slug)}</span></td><td><span class="cms-pill ${b.status}">${escapeHTML(b.status)}</span></td><td>${b.published_at ? new Date(b.published_at).toLocaleDateString() : "—"}</td><td>${new Date(b.created_at).toLocaleDateString()}</td><td><div class="cms-actions"><a href="create-blog.html?id=${b.id}">Edit</a><a href="../blog-detail.html?slug=${encodeURIComponent(b.slug)}" target="_blank">View</a><button data-delete="${b.id}">Delete</button></div></td></tr>`).join("")}</tbody></table>`;
  root.querySelectorAll("[data-delete]").forEach(
    (btn) =>
      (btn.onclick = async () => {
        if (!confirm("Delete this blog permanently?")) return;
        const { error } = await supabase
          .from("blogs")
          .delete()
          .eq("id", btn.dataset.delete);
        if (error) alert(error.message);
        else load();
      }),
  );
}
