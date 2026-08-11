/* ==========================================================================
   SPARKS ACADEMY — PUBLIC DATA HYDRATION
   Hydrates index.html from Supabase on page load.
   Falls back to hardcoded HTML if Supabase is unreachable or not configured.
   ========================================================================== */

(async function sparksHydrate() {
  'use strict';

  /* ---------------------------------------------------------------------- */
  /* Guard: skip hydration if config placeholders are still in place        */
  /* ---------------------------------------------------------------------- */
  if (
    typeof SUPABASE_URL  === 'undefined' ||
    typeof SUPABASE_ANON === 'undefined' ||
    SUPABASE_URL.startsWith('REPLACE_') ||
    SUPABASE_ANON.startsWith('REPLACE_')
  ) {
    console.info('[Sparks] Supabase not configured — using hardcoded content.');
    return;
  }

  /* ---------------------------------------------------------------------- */
  /* Dynamically import supabase-js from CDN (ESM)                          */
  /* ---------------------------------------------------------------------- */
  let createClient;
  try {
    const mod = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm');
    createClient = mod.createClient;
  } catch (err) {
    console.warn('[Sparks] Could not load supabase-js:', err.message);
    return;
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON);

  /* ---------------------------------------------------------------------- */
  /* Helper: safe fetch — never throws, returns null on failure              */
  /* ---------------------------------------------------------------------- */
  async function safeFetch(table, query) {
    try {
      const { data, error } = await query;
      if (error) {
        console.warn(`[Sparks] Supabase error (${table}):`, error.message);
        return null;
      }
      return data;
    } catch (e) {
      console.warn(`[Sparks] Network error (${table}):`, e.message);
      return null;
    }
  }

  /* ---------------------------------------------------------------------- */
  /* 1. Hydrate site_content key/value pairs                                 */
  /* ---------------------------------------------------------------------- */
  const contentRows = await safeFetch(
    'site_content',
    supabase.from('site_content').select('key, value')
  );

  if (contentRows && contentRows.length > 0) {
    const kv = Object.fromEntries(contentRows.map(r => [r.key, r.value]));

    /* Contact numbers — "Call Us Direct" info-item */
    const callEl = document.getElementById('contact-phones');
    if (callEl && (kv['contact_phone_1'] || kv['contact_phone_2'])) {
      const p1 = kv['contact_phone_1'] || '';
      const p2 = kv['contact_phone_2'] || '';
      let html = '';
      if (p1) html += `<a href="tel:+91${p1}" class="sparks-tel-link">+91 ${p1}</a>`;
      if (p1 && p2) html += ' / ';
      if (p2) html += `<a href="tel:+91${p2}" class="sparks-tel-link">+91 ${p2}</a>`;
      callEl.innerHTML = html;
    }

    /* Floating call button */
    const floatCallBtn = document.getElementById('float-call-btn');
    if (floatCallBtn && kv['contact_phone_1']) {
      floatCallBtn.href = `tel:+91${kv['contact_phone_1']}`;
    }

    /* WhatsApp button */
    const floatWaBtn = document.getElementById('float-wa-btn');
    if (floatWaBtn && kv['contact_phone_1']) {
      floatWaBtn.href = `https://wa.me/91${kv['contact_phone_1']}`;
    }

    /* Contact address */
    const addrEl = document.getElementById('contact-address-text');
    if (addrEl && kv['contact_address']) {
      addrEl.textContent = kv['contact_address'];
    }

    /* Contact email */
    const emailEl = document.getElementById('contact-email-text');
    if (emailEl && kv['contact_email']) {
      emailEl.textContent = kv['contact_email'];
    }
  }

  /* ---------------------------------------------------------------------- */
  /* 2. Hydrate students gallery (featured rankers)                           */
  /* ---------------------------------------------------------------------- */
  const students = await safeFetch(
    'students',
    supabase
      .from('students')
      .select('*')
      .eq('featured', true)
      .order('sort_order', { ascending: true })
      .limit(8)
  );

  if (students && students.length > 0) {
    const resultsGrid = document.getElementById('results-grid-dynamic');
    if (resultsGrid) {
      resultsGrid.innerHTML = students.map((s, i) => {
        const delay = i > 0 ? ` delay-${Math.min(i, 5)}` : '';
        const photoUrl = s.photo_url
          ? s.photo_url
          : 'images/ranker-1.svg'; /* fallback SVG */
        return `
          <div class="ranker-card reveal${delay}">
            <div class="ranker-badge">${escHtml(s.rank)}</div>
            <img src="${escHtml(photoUrl)}" alt="${escHtml(s.name)}" class="ranker-img" loading="lazy">
            <h3 class="ranker-name">${escHtml(s.name)}</h3>
            <div class="ranker-exam">${escHtml(s.exam)}</div>
            <div class="ranker-stats">
              <div class="stat-item">
                <strong>${escHtml(s.score)}</strong>
                <span>Score / Percentile</span>
              </div>
              <div class="stat-item">
                <strong>${escHtml(s.rank)}</strong>
                <span>Rank</span>
              </div>
            </div>
          </div>`;
      }).join('');

      /* Re-observe newly added elements for scroll reveal */
      resultsGrid.querySelectorAll('.reveal').forEach(el => {
        if (window._sparksRevealObserver) window._sparksRevealObserver.observe(el);
      });
    }
  }

  /* ---------------------------------------------------------------------- */
  /* 3. Hydrate gallery section (student photos tab)                          */
  /* ---------------------------------------------------------------------- */
  const galleryItems = await safeFetch(
    'gallery',
    supabase
      .from('gallery')
      .select('*')
      .eq('category', 'students')
      .order('sort_order', { ascending: true })
      .limit(12)
  );

  if (galleryItems && galleryItems.length > 0) {
    const studentGalleryGrid = document.getElementById('student-gallery-grid');
    if (studentGalleryGrid) {
      studentGalleryGrid.innerHTML = galleryItems.map((g, i) => {
        const delay = i > 0 && i <= 5 ? ` delay-${i}` : '';
        return `
          <div class="gallery-item reveal${delay}" data-category="students">
            <img src="${escHtml(g.image_url)}" alt="${escHtml(g.title)}" loading="lazy">
            <div class="gallery-overlay">
              <h4>${escHtml(g.title)}</h4>
              <p>${escHtml(g.caption)}</p>
            </div>
          </div>`;
      }).join('');

      /* Re-observe for scroll reveal */
      studentGalleryGrid.querySelectorAll('.reveal').forEach(el => {
        if (window._sparksRevealObserver) window._sparksRevealObserver.observe(el);
      });
    }
  }

  /* ---------------------------------------------------------------------- */
  /* Utility: escape HTML                                                    */
  /* ---------------------------------------------------------------------- */
  function escHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

})();
