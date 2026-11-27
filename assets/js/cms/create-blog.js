import { supabase, requireAdmin, slugify } from "./supabase.js";

const session = await requireAdmin();
if (!session) throw new Error("Authentication required");

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const blogId = params.get("id");
let existing = null;
let selectedImage = null;
let quill = null;

const msg = (text, error = false) => {
  $("message").textContent = text;
  $("message").className = `cms-message show${error ? " error" : ""}`;
};

if (!window.Quill) {
  msg("The article editor could not load. Please refresh the page or check your internet connection.", true);
  throw new Error("Quill editor library did not load");
}

quill = new Quill("#contentEditor", {
  theme: "snow",
  placeholder: "Start writing your article… Add headings, paragraphs, lists, quotes and images.",
  modules: {
    toolbar: {
      container: "#contentToolbar",
      handlers: {
        image: uploadInlineImage
      }
    }
  }
});

function safePreview(html) {
  if (!window.DOMPurify) return "";
  return window.DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
    ADD_ATTR: ["target", "rel"],
    FORBID_TAGS: ["style", "script", "iframe", "form", "input", "video", "audio"],
    FORBID_ATTR: ["style", "onerror", "onclick", "onload"]
  });
}

function syncContent() {
  const html = quill.root.innerHTML;
  $("content").value = html === "<p><br></p>" ? "" : html;
  const clean = safePreview($("content").value);
  $("contentPreview").innerHTML = clean || '<p class="cms-preview-placeholder">Your formatted article will appear here.</p>';
}

quill.on("text-change", syncContent);

async function uploadInlineImage() {
  const picker = document.createElement("input");
  picker.type = "file";
  picker.accept = "image/jpeg,image/png,image/webp";
  picker.click();
  picker.addEventListener("change", async () => {
    const file = picker.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      msg("Please choose a JPG, PNG or WebP image.", true);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      msg("Inline images must be 5 MB or smaller.", true);
      return;
    }
    try {
      msg("Uploading image…");
      const ext = file.name.split(".").pop().toLowerCase();
      const path = `${session.user.id}/inline-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error } = await supabase.storage.from("blog-images").upload(path, file, {
        upsert: false,
        contentType: file.type
      });
      if (error) throw error;
      const { data } = supabase.storage.from("blog-images").getPublicUrl(path);
      const range = quill.getSelection(true);
      quill.insertEmbed(range.index, "image", data.publicUrl, "user");
      quill.setSelection(range.index + 1, 0, "silent");
      msg("Image uploaded and added to your article.");
    } catch (error) {
      msg(error.message || "Could not upload the article image.", true);
    }
  }, { once: true });
}

$("logout").onclick = async () => {
  await supabase.auth.signOut();
  location.href = "login.html";
};

const { data: cats, error: catError } = await supabase
  .from("categories")
  .select("id,name")
  .eq("is_active", true)
  .order("name");

if (catError) msg("Could not load categories: " + catError.message, true);
else (cats || []).forEach((c) => $("category").add(new Option(c.name, c.id)));

$("title").addEventListener("input", () => {
  if (!$("slug").dataset.edited) $("slug").value = slugify($("title").value);
});
$("slug").addEventListener("input", () => {
  $("slug").dataset.edited = "1";
  $("slug").value = slugify($("slug").value);
});
$("status").addEventListener("change", () => {
  $("scheduleField").style.display = $("status").value === "scheduled" ? "grid" : "none";
});

$("image").addEventListener("change", () => {
  selectedImage = $("image").files[0] || null;
  if (!selectedImage) return;
  if (!["image/jpeg", "image/png", "image/webp"].includes(selectedImage.type)) {
    msg("Please choose a JPG, PNG or WebP featured image.", true);
    selectedImage = null;
    $("image").value = "";
    return;
  }
  if (selectedImage.size > 5 * 1024 * 1024) {
    msg("Featured image must be 5 MB or smaller.", true);
    selectedImage = null;
    $("image").value = "";
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    $("imagePreview").src = reader.result;
    $("imagePreview").style.display = "block";
  };
  reader.readAsDataURL(selectedImage);
});

function setEditorContent(content = "") {
  const value = String(content || "").trim();
  if (!value) {
    quill.setText("");
    syncContent();
    return;
  }
  // Existing posts were plain text. Preserve their paragraph breaks while
  // accepting rich HTML for posts created with this editor.
  const isHtml = /<\/?(h[1-6]|p|ul|ol|li|strong|em|u|blockquote|a|img|br)\b/i.test(value);
  const html = isHtml
    ? value
    : value.split(/\n\s*\n/).filter(Boolean).map((paragraph) => `<p>${paragraph.split("\n").map((line) => line.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")).join("<br>")}</p>`).join("");
  quill.clipboard.dangerouslyPasteHTML(html);
  syncContent();
}

if (blogId) {
  $("pageTitle").textContent = "Edit blog";
  const { data, error } = await supabase.from("blogs").select("*").eq("id", blogId).single();
  if (error) {
    msg(error.message, true);
  } else {
    existing = data;
    for (const [id, value] of Object.entries({
      title: data.title,
      slug: data.slug,
      excerpt: data.excerpt || "",
      category: data.category_id || "",
      status: data.status,
      seoTitle: data.seo_title || "",
      seoDescription: data.seo_description || "",
      keyword: data.focus_keyword || ""
    })) {
      if ($(id)) $(id).value = value ?? "";
    }
    setEditorContent(data.content || "");
    $("featured").checked = !!data.is_featured;
    if (data.featured_image) {
      $("imagePreview").src = data.featured_image;
      $("imagePreview").style.display = "block";
    }
    if (data.scheduled_at) {
      $("scheduleField").style.display = "grid";
      $("scheduledAt").value = new Date(data.scheduled_at).toISOString().slice(0, 16);
    }
  }
} else {
  setEditorContent("");
}

$("blogForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  syncContent();

  const intent = e.submitter?.value || "draft";
  const status = intent === "publish" ? "published" : intent === "schedule" ? "scheduled" : "draft";
  const title = $("title").value.trim();
  const slug = slugify($("slug").value);
  const content = $("content").value.trim();

  if (!title || !slug || !content) {
    msg("Please enter a title, URL slug and article content.", true);
    return;
  }
  if (status === "scheduled" && !$("scheduledAt").value) {
    msg("Please choose a schedule date and time.", true);
    return;
  }

  const buttons = [...$("blogForm").querySelectorAll('button[type="submit"]')];
  const clickedButton = e.submitter;
  const originalButtonText = clickedButton?.textContent.trim() || "";
  const progressText = {
    draft: "Saving draft…",
    schedule: "Scheduling…",
    publish: "Publishing…"
  };
  buttons.forEach((button) => (button.disabled = true));
  if (clickedButton) clickedButton.textContent = progressText[intent] || "Saving…";

  try {
    let imageUrl = existing?.featured_image || null;
    if (selectedImage) {
      const ext = selectedImage.name.split(".").pop().toLowerCase();
      const path = `${session.user.id}/${Date.now()}-${slug}.${ext}`;
      const { error: uploadError } = await supabase.storage.from("blog-images").upload(path, selectedImage, {
        upsert: true,
        contentType: selectedImage.type
      });
      if (uploadError) throw uploadError;
      imageUrl = supabase.storage.from("blog-images").getPublicUrl(path).data.publicUrl;
    }

    const payload = {
      author_id: session.user.id,
      category_id: $("category").value || null,
      title,
      slug,
      excerpt: $("excerpt").value.trim(),
      content,
      featured_image: imageUrl,
      status,
      seo_title: $("seoTitle").value.trim() || title,
      seo_description: $("seoDescription").value.trim() || $("excerpt").value.trim(),
      focus_keyword: $("keyword").value.trim() || null,
      is_featured: $("featured").checked,
      published_at: status === "published" ? (existing?.published_at || new Date().toISOString()) : null,
      scheduled_at: status === "scheduled" ? new Date($("scheduledAt").value).toISOString() : null
    };

    const result = existing
      ? await supabase.from("blogs").update(payload).eq("id", blogId).select().single()
      : await supabase.from("blogs").insert(payload).select().single();

    if (result.error) throw result.error;
    existing = result.data;
    msg(status === "published" ? "Article published successfully." : status === "scheduled" ? "Blog saved as scheduled." : "Blog saved as draft.");
    if (clickedButton) {
      clickedButton.classList.add("is-complete");
      clickedButton.textContent = status === "published"
        ? "✓ Published"
        : status === "scheduled"
          ? "✓ Scheduled"
          : "✓ Draft saved";
    }
    if (!blogId) history.replaceState({}, "", `create-blog.html?id=${existing.id}`);
    $("pageTitle").textContent = "Edit blog";
  } catch (error) {
    if (clickedButton) clickedButton.textContent = originalButtonText;
    msg(error.message || "Something went wrong while saving.", true);
  } finally {
    buttons.forEach((button) => (button.disabled = false));
  }
});
