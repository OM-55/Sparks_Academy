/* ==========================================================================
   SPARKS ACADEMY — ADMIN PANEL CONTROLLER
   Uses supabase-js v2 via CDN ESM. Requires js/config.js loaded first.
   ========================================================================== */

(async function sparksAdmin() {
  'use strict';

  /* ---------------------------------------------------------------------- */
  /* 0. Guard: Supabase must be configured                                   */
  /* ---------------------------------------------------------------------- */
  const configured =
    typeof SUPABASE_URL  !== 'undefined' &&
    typeof SUPABASE_ANON !== 'undefined' &&
    !SUPABASE_URL.startsWith('REPLACE_') &&
    !SUPABASE_ANON.startsWith('REPLACE_');

  const loginError = document.getElementById('login-error');

  if (!configured) {
    if (loginError) {
      loginError.style.display = 'block';
      loginError.textContent =
        'Supabase is not configured. Open js/config.js and paste your project URL and anon key, then reload.';
    }
    return;
  }

  /* ---------------------------------------------------------------------- */
  /* 1. Import supabase-js from CDN                                          */
  /* ---------------------------------------------------------------------- */
  let supabase;
  try {
    const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm');
    supabase = createClient(SUPABASE_URL, SUPABASE_ANON, {
      auth: { persistSession: true, autoRefreshToken: true }
    });
  } catch (err) {
    showLoginError('Failed to load Supabase SDK: ' + err.message);
    return;
  }

  /* ---------------------------------------------------------------------- */
  /* 2. Auth helpers                                                          */
  /* ---------------------------------------------------------------------- */
  function showLoginError(msg) {
    if (loginError) { loginError.style.display = 'block'; loginError.textContent = msg; }
  }

  async function checkSession() {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      return session;
    } catch { return null; }
  }

  function showApp() {
    document.getElementById('login-screen').style.display = 'none';
    document.getElementById('admin-app').style.display = 'flex';
    loadSection('content');
  }

  function showLogin() {
    document.getElementById('login-screen').style.display = 'flex';
    document.getElementById('admin-app').style.display = 'none';
  }

  /* Check existing session */
  const existingSession = await checkSession();
  if (existingSession) showApp();

  /* Listen for auth state changes */
  supabase.auth.onAuthStateChange((_event, session) => {
    if (session) showApp(); else showLogin();
  });

  /* ---------------------------------------------------------------------- */
  /* 3. Login form                                                            */
  /* ---------------------------------------------------------------------- */
  const loginForm = document.getElementById('login-form');
  const loginBtn  = document.getElementById('login-btn');

  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (loginError) loginError.style.display = 'none';
      const email    = document.getElementById('admin-email').value.trim();
      const password = document.getElementById('admin-password').value;
      loginBtn.disabled = true;
      loginBtn.textContent = 'Signing in…';

      try {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          showLoginError(error.message || 'Login failed. Check your email and password.');
        }
      } catch (err) {
        showLoginError('Unexpected error: ' + err.message);
      } finally {
        loginBtn.disabled = false;
        loginBtn.textContent = 'Sign In';
      }
    });
  }

  /* ---------------------------------------------------------------------- */
  /* 4. Sign out                                                              */
  /* ---------------------------------------------------------------------- */
  document.getElementById('signout-btn')?.addEventListener('click', async () => {
    await supabase.auth.signOut();
  });

  /* ---------------------------------------------------------------------- */
  /* 5. Sidebar navigation                                                    */
  /* ---------------------------------------------------------------------- */
  document.querySelectorAll('.sidebar-link[data-section]').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      document.querySelectorAll('.sidebar-link').forEach(l => l.classList.remove('active'));
      link.classList.add('active');
      loadSection(link.dataset.section);
    });
  });

  function loadSection(name) {
    document.querySelectorAll('.admin-section').forEach(s => s.classList.remove('active'));
    const sec = document.getElementById('section-' + name);
    if (sec) sec.classList.add('active');

    if (name === 'content')  loadContent();
    if (name === 'students') loadStudents();
    if (name === 'gallery')  loadGallery();
  }

  /* ---------------------------------------------------------------------- */
  /* 6. Toast                                                                 */
  /* ---------------------------------------------------------------------- */
  let toastTimer;
  function toast(msg, type = 'success') {
    const el = document.getElementById('admin-toast');
    if (!el) return;
    clearTimeout(toastTimer);
    el.textContent = msg;
    el.className = 'admin-toast toast-' + type;
    el.style.display = 'block';
    toastTimer = setTimeout(() => { el.style.display = 'none'; }, 4000);
  }

  /* ---------------------------------------------------------------------- */
  /* 7. Auth fetch helpers — bypass supabase-js session propagation issues  */
  /* ---------------------------------------------------------------------- */

  /** Get current access token or throw */
  async function getToken() {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) {
      await supabase.auth.signOut();
      throw new Error('Session expired. Please sign in again.');
    }
    return session.access_token;
  }

  /** Authenticated fetch to PostgREST */
  async function dbFetch(method, table, body, matchCol, matchVal) {
    const token = await getToken();
    let url = `${SUPABASE_URL}/rest/v1/${table}`;
    if (matchCol && matchVal) url += `?${matchCol}=eq.${encodeURIComponent(matchVal)}`;
    const res = await fetch(url, {
      method,
      headers: {
        'apikey': SUPABASE_ANON,
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=minimal'
      },
      body: body ? JSON.stringify(body) : undefined
    });
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      throw new Error(d.message || d.hint || `DB error ${res.status}`);
    }
  }

  /** Authenticated file upload to Supabase Storage */
  async function uploadFile(storagePath, file) {
    const token = await getToken();
    const res = await fetch(
      `${SUPABASE_URL}/storage/v1/object/sparks-media/${storagePath}`,
      {
        method: 'POST',
        headers: {
          'apikey': SUPABASE_ANON,
          'Authorization': `Bearer ${token}`,
          'Content-Type': file.type || 'application/octet-stream',
          'x-upsert': 'true'
        },
        body: file
      }
    );
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      throw new Error(d.message || d.error || `Upload error ${res.status}`);
    }
    const { data } = supabase.storage.from('sparks-media').getPublicUrl(storagePath);
    return data.publicUrl;
  }

  /* ---------------------------------------------------------------------- */
  /* 8. SITE CONTENT section                                                  */
  /* ---------------------------------------------------------------------- */
  const CONTENT_LABELS = {
    hero_headline:    'Hero Headline',
    hero_subheading:  'Hero Subheading',
    about_text:       'About Text',
    contact_phone_1:  'Contact Phone 1',
    contact_phone_2:  'Contact Phone 2',
    contact_email:    'Contact Email',
    contact_address:  'Contact Address'
  };

  async function loadContent() {
    const loadEl   = document.getElementById('content-loading');
    const formEl   = document.getElementById('content-form');
    const fieldsEl = document.getElementById('content-fields');
    if (!loadEl || !formEl || !fieldsEl) return;

    loadEl.style.display = 'block';
    formEl.style.display = 'none';

    try {
      const { data, error } = await supabase.from('site_content').select('key, value').order('key');
      if (error) throw error;

      fieldsEl.innerHTML = '';
      (data || []).forEach(row => {
        const label = CONTENT_LABELS[row.key] || row.key;
        const isLong = row.key.includes('text') || row.key.includes('subheading') || row.key.includes('address');
        fieldsEl.innerHTML += `
          <div class="form-group">
            <label class="form-label" for="cf-${esc(row.key)}">${esc(label)}</label>
            ${isLong
              ? `<textarea id="cf-${esc(row.key)}" class="form-control" rows="3" data-key="${esc(row.key)}">${esc(row.value)}</textarea>`
              : `<input type="text" id="cf-${esc(row.key)}" class="form-control" value="${esc(row.value)}" data-key="${esc(row.key)}">`
            }
          </div>`;
      });

      loadEl.style.display = 'none';
      formEl.style.display = 'block';
    } catch (err) {
      loadEl.textContent = 'Error loading content: ' + err.message;
    }
  }

  document.getElementById('content-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('[type="submit"]');
    btn.disabled = true; btn.textContent = 'Saving…';
    const inputs = document.querySelectorAll('#content-fields [data-key]');
    try {
      for (const inp of inputs) {
        await dbFetch('PATCH', 'site_content',
          { value: inp.value, updated_at: new Date().toISOString() },
          'key', inp.dataset.key);
      }
      toast('Site content saved successfully!');
    } catch (err) {
      toast('Error: ' + err.message, 'error');
    } finally {
      btn.disabled = false; btn.textContent = 'Save All Changes';
    }
  });

  /* ---------------------------------------------------------------------- */
  /* 8. STUDENTS section                                                      */
  /* ---------------------------------------------------------------------- */
  document.getElementById('add-student-btn')?.addEventListener('click', () => openStudentForm(null));
  document.getElementById('student-form-cancel')?.addEventListener('click', closeStudentForm);

  function openStudentForm(student) {
    const card = document.getElementById('student-form-card');
    if (!card) return;
    document.getElementById('student-form-title').textContent = student ? 'Edit Student' : 'Add Student';
    document.getElementById('student-id').value     = student?.id || '';
    document.getElementById('s-name').value         = student?.name || '';
    document.getElementById('s-rank').value         = student?.rank || '';
    document.getElementById('s-exam').value         = student?.exam || '';
    document.getElementById('s-score').value        = student?.score || '';
    document.getElementById('s-batch').value        = student?.batch || '';
    document.getElementById('s-sort').value         = student?.sort_order ?? 0;
    document.getElementById('s-featured').checked  = student?.featured || false;

    const preview = document.getElementById('s-photo-preview');
    const previewImg = document.getElementById('s-photo-img');
    if (student?.photo_url) {
      previewImg.src = student.photo_url;
      preview.style.display = 'flex';
    } else {
      preview.style.display = 'none';
    }

    card.style.display = 'block';
    card.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function closeStudentForm() {
    const card = document.getElementById('student-form-card');
    if (card) card.style.display = 'none';
    document.getElementById('student-form')?.reset();
  }

  async function loadStudents() {
    const loadEl    = document.getElementById('students-loading');
    const tableWrap = document.getElementById('students-table-wrap');
    const tbody     = document.getElementById('students-tbody');
    const emptyEl   = document.getElementById('students-empty');
    if (!loadEl || !tableWrap || !tbody) return;

    loadEl.style.display = 'block';
    tableWrap.style.display = 'none';

    try {
      const { data, error } = await supabase.from('students').select('*').order('sort_order');
      if (error) throw error;

      tbody.innerHTML = '';
      if (!data || data.length === 0) {
        emptyEl.style.display = 'block';
      } else {
        emptyEl.style.display = 'none';
        data.forEach(s => {
          const tr = document.createElement('tr');
          tr.innerHTML = `
            <td><img class="thumb" src="${s.photo_url || 'images/ranker-1.svg'}" alt="${esc(s.name)}"></td>
            <td><strong>${esc(s.name)}</strong></td>
            <td>${esc(s.rank)}</td>
            <td>${esc(s.exam)}</td>
            <td><span class="badge ${s.featured ? 'badge-yes' : 'badge-no'}">${s.featured ? 'Yes' : 'No'}</span></td>
            <td>
              <div class="action-btns">
                <button class="btn btn-secondary btn-sm" data-action="edit" data-id="${esc(s.id)}">Edit</button>
                <button class="btn btn-danger btn-sm" data-action="delete" data-id="${esc(s.id)}">Delete</button>
              </div>
            </td>`;
          tr.querySelector('[data-action="edit"]').addEventListener('click', () => openStudentForm(s));
          tr.querySelector('[data-action="delete"]').addEventListener('click', () => deleteStudent(s));
          tbody.appendChild(tr);
        });
      }

      loadEl.style.display = 'none';
      tableWrap.style.display = 'block';
    } catch (err) {
      loadEl.textContent = 'Error loading students: ' + err.message;
    }
  }

  document.getElementById('student-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('[type="submit"]');
    btn.disabled = true; btn.textContent = 'Saving…';

    try {
      const id        = document.getElementById('student-id').value;
      const fileInput = document.getElementById('s-photo');
      let photo_url   = document.getElementById('s-photo-img').src || '';
      /* strip blob: URLs — only keep real https URLs */
      if (photo_url.startsWith('blob:')) photo_url = '';

      if (fileInput.files.length > 0) {
        const file = fileInput.files[0];
        const path = `students/${Date.now()}-${file.name.replace(/\s/g, '_')}`;
        photo_url = await uploadFile(path, file);
      }

      const payload = {
        name:       document.getElementById('s-name').value.trim(),
        rank:       document.getElementById('s-rank').value.trim(),
        exam:       document.getElementById('s-exam').value.trim(),
        score:      document.getElementById('s-score').value.trim(),
        batch:      document.getElementById('s-batch').value.trim(),
        sort_order: parseInt(document.getElementById('s-sort').value, 10) || 0,
        featured:   document.getElementById('s-featured').checked,
        photo_url
      };

      if (id) {
        await dbFetch('PATCH', 'students', payload, 'id', id);
      } else {
        await dbFetch('POST', 'students', payload);
      }

      toast('Student saved!');
      closeStudentForm();
      loadStudents();
    } catch (err) {
      toast('Error: ' + err.message, 'error');
    } finally {
      btn.disabled = false; btn.textContent = 'Save Student';
    }
  });

  async function deleteStudent(student) {
    if (!confirm(`Delete "${student.name}"? This cannot be undone.`)) return;
    try {
      await dbFetch('DELETE', 'students', null, 'id', student.id);
      if (student.photo_url) deleteStorageFile(student.photo_url);
      toast('Student deleted.');
      loadStudents();
    } catch (err) {
      toast('Delete failed: ' + err.message, 'error');
    }
  }

  /* Photo preview for student */
  document.getElementById('s-photo')?.addEventListener('change', function () {
    const file = this.files[0];
    if (!file) return;
    const preview = document.getElementById('s-photo-preview');
    const previewImg = document.getElementById('s-photo-img');
    previewImg.src = URL.createObjectURL(file);
    preview.style.display = 'flex';
  });

  document.getElementById('s-photo-delete')?.addEventListener('click', () => {
    document.getElementById('s-photo').value = '';
    document.getElementById('s-photo-img').src = '';
    document.getElementById('s-photo-preview').style.display = 'none';
  });

  /* ---------------------------------------------------------------------- */
  /* 9. GALLERY section                                                       */
  /* ---------------------------------------------------------------------- */
  document.getElementById('add-gallery-btn')?.addEventListener('click', () => openGalleryForm(null));
  document.getElementById('gallery-form-cancel')?.addEventListener('click', closeGalleryForm);

  function openGalleryForm(item) {
    const card = document.getElementById('gallery-form-card');
    if (!card) return;
    document.getElementById('gallery-form-title').textContent = item ? 'Edit Gallery Image' : 'Add Gallery Image';
    document.getElementById('gallery-id').value    = item?.id || '';
    document.getElementById('g-title').value       = item?.title || '';
    document.getElementById('g-caption').value     = item?.caption || '';
    document.getElementById('g-category').value    = item?.category || 'students';
    document.getElementById('g-sort').value        = item?.sort_order ?? 0;

    const preview = document.getElementById('g-photo-preview');
    const previewImg = document.getElementById('g-photo-img');
    if (item?.image_url) {
      previewImg.src = item.image_url;
      preview.style.display = 'flex';
    } else {
      preview.style.display = 'none';
    }

    card.style.display = 'block';
    card.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function closeGalleryForm() {
    const card = document.getElementById('gallery-form-card');
    if (card) card.style.display = 'none';
    document.getElementById('gallery-form')?.reset();
  }

  async function loadGallery() {
    const loadEl    = document.getElementById('gallery-loading');
    const gridWrap  = document.getElementById('gallery-grid-wrap');
    const grid      = document.getElementById('admin-gallery-grid');
    const emptyEl   = document.getElementById('gallery-empty');
    if (!loadEl || !gridWrap || !grid) return;

    loadEl.style.display = 'block';
    gridWrap.style.display = 'none';

    try {
      const { data, error } = await supabase.from('gallery').select('*').order('sort_order');
      if (error) throw error;

      grid.innerHTML = '';
      if (!data || data.length === 0) {
        emptyEl.style.display = 'block';
      } else {
        emptyEl.style.display = 'none';
        data.forEach(g => {
          const div = document.createElement('div');
          div.className = 'admin-gallery-item';
          div.innerHTML = `
            <img src="${esc(g.image_url)}" alt="${esc(g.title)}">
            <div class="admin-gallery-info">
              <strong>${esc(g.title)}</strong>
              <p>${esc(g.category)}</p>
              <div class="admin-gallery-actions">
                <button class="btn btn-secondary btn-sm" data-action="edit">Edit</button>
                <button class="btn btn-danger btn-sm" data-action="delete">Delete</button>
              </div>
            </div>`;
          div.querySelector('[data-action="edit"]').addEventListener('click', () => openGalleryForm(g));
          div.querySelector('[data-action="delete"]').addEventListener('click', () => deleteGalleryItem(g));
          grid.appendChild(div);
        });
      }

      loadEl.style.display = 'none';
      gridWrap.style.display = 'block';
    } catch (err) {
      loadEl.textContent = 'Error loading gallery: ' + err.message;
    }
  }

  document.getElementById('gallery-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('[type="submit"]');
    btn.disabled = true; btn.textContent = 'Saving…';

    try {
      const id        = document.getElementById('gallery-id').value;
      const fileInput = document.getElementById('g-photo');
      let image_url   = document.getElementById('g-photo-img').src || '';
      if (image_url.startsWith('blob:')) image_url = '';

      if (fileInput.files.length > 0) {
        const file = fileInput.files[0];
        const path = `gallery/${Date.now()}-${file.name.replace(/\s/g, '_')}`;
        image_url = await uploadFile(path, file);
      }

      if (!image_url && !id) {
        toast('Please select an image.', 'error');
        btn.disabled = false; btn.textContent = 'Save Image';
        return;
      }

      const payload = {
        title:      document.getElementById('g-title').value.trim(),
        caption:    document.getElementById('g-caption').value.trim(),
        category:   document.getElementById('g-category').value,
        sort_order: parseInt(document.getElementById('g-sort').value, 10) || 0,
        image_url
      };

      if (id) {
        await dbFetch('PATCH', 'gallery', payload, 'id', id);
      } else {
        await dbFetch('POST', 'gallery', payload);
      }

      toast('Gallery item saved!');
      closeGalleryForm();
      loadGallery();
    } catch (err) {
      toast('Error: ' + err.message, 'error');
    } finally {
      btn.disabled = false; btn.textContent = 'Save Image';
    }
  });

  async function deleteGalleryItem(item) {
    if (!confirm(`Delete "${item.title}"? This cannot be undone.`)) return;
    try {
      await dbFetch('DELETE', 'gallery', null, 'id', item.id);
      if (item.image_url) deleteStorageFile(item.image_url);
      toast('Gallery item deleted.');
      loadGallery();
    } catch (err) {
      toast('Delete failed: ' + err.message, 'error');
    }
  }

  /* Photo preview for gallery */
  document.getElementById('g-photo')?.addEventListener('change', function () {
    const file = this.files[0];
    if (!file) return;
    const preview = document.getElementById('g-photo-preview');
    const previewImg = document.getElementById('g-photo-img');
    previewImg.src = URL.createObjectURL(file);
    preview.style.display = 'flex';
  });

  document.getElementById('g-photo-delete')?.addEventListener('click', () => {
    document.getElementById('g-photo').value = '';
    document.getElementById('g-photo-img').src = '';
    document.getElementById('g-photo-preview').style.display = 'none';
  });

  /* ---------------------------------------------------------------------- */
  /* 10. Storage helper — delete a file by its public URL                    */
  /* ---------------------------------------------------------------------- */
  async function deleteStorageFile(publicUrl) {
    try {
      const marker = '/sparks-media/';
      const idx = publicUrl.indexOf(marker);
      if (idx === -1) return;
      const storagePath = decodeURIComponent(publicUrl.slice(idx + marker.length));
      const token = await getToken().catch(() => null);
      if (!token) return;
      await fetch(
        `${SUPABASE_URL}/storage/v1/object/sparks-media/${storagePath}`,
        { method: 'DELETE', headers: { 'apikey': SUPABASE_ANON, 'Authorization': `Bearer ${token}` } }
      );
    } catch { /* non-fatal */ }
  }

  /* ---------------------------------------------------------------------- */
  /* 11. Escape HTML utility                                                  */
  /* ---------------------------------------------------------------------- */
  function esc(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

})();
