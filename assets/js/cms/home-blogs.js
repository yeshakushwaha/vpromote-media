import { supabase, escapeHTML } from './supabase.js';

const root = document.querySelector('#homeBlogGrid');

const formatDate = value => {
  if (!value) return '';
  return new Date(value).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric'
  });
};

function revealCards() {
  const cards = root.querySelectorAll('.blog-card');

  if (!('IntersectionObserver' in window)) {
    cards.forEach(card => card.classList.add('is-visible'));
    return;
  }

  const observer = new IntersectionObserver((entries, instance) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        instance.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -35px 0px' });

  cards.forEach((card, index) => {
    card.style.setProperty('--card-delay', `${(index % 3) * 120}ms`);
    observer.observe(card);
  });
}

async function loadHomeBlogs() {
  if (!root) return;

  const { data, error } = await supabase
    .from('blogs')
    .select('title,slug,excerpt,featured_image,published_at')
    .eq('status', 'published')
    .not('published_at', 'is', null)
    .lte('published_at', new Date().toISOString())
    .order('published_at', { ascending: false })
    .limit(3);

  if (error) {
    console.error('Unable to load homepage blogs:', error);
    root.innerHTML = '<p class="vp-blog-empty">Unable to load articles right now.</p>';
    return;
  }

  if (!data?.length) {
    root.innerHTML = '<p class="vp-blog-empty">Our first insights are coming soon. Check back shortly.</p>';
    return;
  }

  root.innerHTML = data.map((post, index) => `
    <a href="blog-detail.html?slug=${encodeURIComponent(post.slug)}"
       class="blog-card"
       aria-label="Read ${escapeHTML(post.title)}">
      <div class="blog-image">
        ${post.featured_image
          ? `<img src="${escapeHTML(post.featured_image)}"
                  alt="${escapeHTML(post.title)}"
                  loading="lazy">`
          : '<div class="vp-blog-image-placeholder" aria-hidden="true"></div>'}
        <span class="vp-blog-image-index">${String(index + 1).padStart(2, '0')}</span>
        <span class="blog-arrow" aria-hidden="true"></span>
      </div>
      <div class="vp-blog-card-copy">        
        <h3>${escapeHTML(post.title)}</h3>
        ${post.excerpt ? `<p>${escapeHTML(post.excerpt)}</p>` : ''}
        <div class="vp-blog-meta">
        <span class="vp-blog-read-more">Read Article <span aria-hidden="true">↗</span></span>
          ${post.published_at ? `<time datetime="${escapeHTML(post.published_at)}">${formatDate(post.published_at)}</time>` : ''}
        </div>
      </div>
    </a>
  `).join('');

  revealCards();
}

loadHomeBlogs();
