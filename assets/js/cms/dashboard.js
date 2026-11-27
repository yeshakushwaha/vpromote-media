import { supabase, requireAdmin, escapeHTML } from './supabase.js';

const $ = selector => document.querySelector(selector);

function showError(message) {
  const target = $('#recentBlogs');
  if (target) {
    target.innerHTML = `<div class="cms-empty">${escapeHTML(message)}</div>`;
  }
}

function setText(selector, value) {
  const element = $(selector);
  if (element) element.textContent = String(value);
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString();
}

async function loadDashboard() {
  const session = await requireAdmin();
  if (!session) return;

  const userLabel = $('#userLabel');
  if (userLabel) {
    userLabel.textContent =
      `${session.profile.full_name || session.profile.email || session.user.email} · ${session.profile.role}`;
  }

  const logout = $('#logout');
  if (logout) {
    logout.onclick = async () => {
      logout.disabled = true;
      const { error } = await supabase.auth.signOut();
      if (error) {
        console.error('Logout failed:', error);
        logout.disabled = false;
        showError('Unable to log out. Please try again.');
        return;
      }
      location.href = 'login.html';
    };
  }

  try {
    // Fetch the latest 8 rows for the recent-blogs table.
    // Counts are queried separately so they represent the entire RLS-visible table.
    const [blogsResult, totalResult, publishedResult, draftResult] = await Promise.all([
      supabase
        .from('blogs')
        .select('id, title, slug, status, created_at')
        .order('created_at', { ascending: false })
        .limit(8),
      supabase.from('blogs').select('*', { count: 'exact', head: true }),
      supabase.from('blogs').select('*', { count: 'exact', head: true }).eq('status', 'published'),
      supabase.from('blogs').select('*', { count: 'exact', head: true }).eq('status', 'draft')
    ]);

    const failedQuery = [blogsResult, totalResult, publishedResult, draftResult]
      .find(result => result.error);

    if (failedQuery) {
      console.error('Dashboard query failed:', failedQuery.error);
      showError(failedQuery.error.message || 'Unable to load dashboard data.');
      return;
    }

    setText('#totalCount', totalResult.count ?? 0);
    setText('#publishedCount', publishedResult.count ?? 0);
    setText('#draftCount', draftResult.count ?? 0);

    const recentBlogs = $('#recentBlogs');
    if (!recentBlogs) return;

    const blogs = blogsResult.data || [];

    if (!blogs.length) {
      recentBlogs.innerHTML =
        '<div class="cms-empty">No articles yet. Create your first blog to get started.</div>';
      return;
    }

    const allowedStatuses = new Set(['published', 'draft', 'pending', 'archived']);

    recentBlogs.innerHTML = `
      <table class="cms-table">
        <thead>
          <tr>
            <th>Article</th>
            <th>Status</th>
            <th>Created</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          ${blogs.map(blog => {
            const status = allowedStatuses.has(blog.status) ? blog.status : 'unknown';
            const id = encodeURIComponent(String(blog.id));
            return `
              <tr>
                <td>
                  <strong>${escapeHTML(blog.title || 'Untitled')}</strong>
                  <span class="cms-help">/${escapeHTML(blog.slug || '')}</span>
                </td>
                <td>
                  <span class="cms-pill ${status}">${escapeHTML(blog.status || 'unknown')}</span>
                </td>
                <td>${escapeHTML(formatDate(blog.created_at))}</td>
                <td>
                  <a class="cms-btn secondary" href="create-blog.html?id=${id}">Edit</a>
                </td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    `;
  } catch (error) {
    console.error('Dashboard loading failed:', error);
    showError('Something went wrong while loading the dashboard. Please refresh and try again.');
  }
}

loadDashboard();
