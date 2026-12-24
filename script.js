// Supabase: публичный publishable key предназначен для браузера.
// Защита данных обеспечивается RLS-политиками в Supabase, а не скрытием элементов интерфейса.
const SUPABASE_URL = 'https://ssygtfwvwipriktrftfy.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_zp5GSxV8xJBxHg1Q3Z82FQ_ZoncKrm2';
const ADMIN_UID = '47ed1e95-e9c6-44b9-8221-87ffedf4e26f';

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);

const $ = (id) => document.getElementById(id);
let currentUser = null;
let editingPostId = null;

// Навигация
document.querySelectorAll('.nav-btn').forEach((button) => {
  button.addEventListener('click', () => {
    document.querySelectorAll('.nav-btn').forEach((item) => item.classList.remove('active'));
    document.querySelectorAll('.section').forEach((section) => section.classList.remove('active'));
    button.classList.add('active');
    $(button.dataset.section).classList.add('active');

    if (button.dataset.section === 'gallery') loadGallery();
    if (button.dataset.section === 'blog') loadPosts();
    if (button.dataset.section === 'streams') loadStreamSheets();
  });
});

// Вход администратора через адрес #admin
// Права администратора проверяются отдельно через Supabase.

function handleAdminRoute() {
  const requested = window.location.hash.toLowerCase() === '#admin';

  if (requested && !isAdmin()) {
    $('login-modal').hidden = false;
    $('login-email').focus();
  } else {
    $('login-modal').hidden = true;
  }
}

window.addEventListener('hashchange', handleAdminRoute);

$('close-login').addEventListener('click', closeLogin);
$('login-modal').addEventListener('click', (event) => {
  if (event.target === $('login-modal')) closeLogin();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeLogin();
});

function closeLogin() {
  $('login-modal').hidden = true;
  $('login-message').textContent = '';

  if (window.location.hash.toLowerCase() === '#admin') {
    history.replaceState(
      null,
      '',
      window.location.pathname + window.location.search
    );
  }
}

function isAdmin() {
  return Boolean(currentUser && currentUser.id === ADMIN_UID);
}

function showGalleryMessage(message, isError = false) {
  $('gallery-message').textContent = message;
  $('gallery-message').style.color = isError ? '#a32626' : '#276b35';
}

function showBlogMessage(message, isError = false) {
  $('blog-message').textContent = message;
  $('blog-message').style.color = isError ? '#a32626' : '#276b35';
}

function updateAdminInterface() {
  const admin = isAdmin();
  $('blog-admin').hidden = !admin;
  $('admin-area').hidden = !admin;
  if (!admin) {
    $('login-modal').hidden = true;
    resetPostEditor();
  }
}

// Старые три записи автоматически переносятся в Supabase только если таблица пуста.
// Даты приведены к UTC с учётом указанного в старых записях времени Екатеринбурга (UTC+5).
const legacyPosts = [
  {
    title: 'Обновление галереи',
    content: '<p>Не удержался и прямо сейчас добавил описание к картинкам в разделе "Галерея"!</p>',
    created_at: '2026-12-21T21:01:00.000Z',
    published: true
  },
  {
    title: 'Добавлен раздел «Галерея»',
    content: '<p>Наступил новый день (по ЕКБ, GMT+05) и я добавил раздел "Галерея"! Возможно, это будет выглядить сыровато, но это уже топ! Могу заливать картинки на хостинг и они отображаются в специальном разделе. Скоро попробую добавить картинки и в блоге, прям тут. Но это скоро.... Как говорится: "Следите за обновлениями!" А, ещё: Добавил иконку смайлика ebalo на вкладке. Днём добавлю подписи к картинкам в "Галерее". Пост выложил где-то в 00:30 по ЕКБ. Со следующего поста буду добавлять ещё и время.</p>',
    created_at: '2026-12-21T19:30:00.000Z',
    published: true
  },
  {
    title: 'Я создаю сайт',
    content: '<p>Ухожу с телеграма. Создаю САЙТ. Ждите обновлений, пока первая версия сайта такая. Примитивная, но мне нравится - ничем не перегружена, рекламы нет и прочего. Обновлять, конечно же, буду. Ну в телеге я буду постить иногда что-то, просто решил сделать сайт с некоторыми разделами. Нужно будет добавить: Ссылки на меня, возможность добавления картинок и хуё моё. Постараюсь починить страницу с отображением плеера Твичта и чата справа.</p>',
    created_at: '2026-12-20T19:00:00.000Z',
    published: true
  }
];

async function migrateLegacyPostsIfEmpty() {
  const { count, error } = await supabaseClient
    .from('posts')
    .select('id', { count: 'exact', head: true });

  if (error) {
    console.error('Проверка старых публикаций:', error.message);
    return;
  }
  if (count === 0) {
    const { error: insertError } = await supabaseClient.from('posts').insert(legacyPosts);
    if (insertError) console.error('Перенос старых публикаций:', insertError.message);
  }
}

function formatPostDate(value) {
  const date = new Date(value);
  const datePart = date.toLocaleDateString('ru-RU', {
    timeZone: 'Asia/Yekaterinburg',
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  });
  const timePart = date.toLocaleTimeString('ru-RU', {
    timeZone: 'Asia/Yekaterinburg',
    hour: '2-digit',
    minute: '2-digit'
  });
  // У третьей старой записи в исходнике было указано только число, без времени.
  return timePart === '00:00' ? datePart : `${datePart}, ${timePart} (ЕКБ)`;
}

function safeHtml(html) {
  if (window.DOMPurify) {
    return DOMPurify.sanitize(html, {
      USE_PROFILES: { html: true },
      ADD_ATTR: ['target', 'rel']
    });
  }
  // Без DOMPurify показываем содержимое как обычный текст, не исполняя HTML.
  const escaped = document.createElement('div');
  escaped.textContent = html;
  return escaped.innerHTML;
}

async function loadPosts() {
  const container = $('posts');
  container.textContent = 'Загружаем публикации…';

  const { data, error } = await supabaseClient
    .from('posts')
    .select('id, title, content, image_url, created_at, published')
    .order('created_at', { ascending: false });

  if (error) {
    container.textContent = 'Не удалось загрузить блог: ' + error.message;
    return;
  }

  container.replaceChildren();
  const visiblePosts = (data || []).filter((post) => post.published || isAdmin());

  if (visiblePosts.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'gallery-empty';
    empty.textContent = 'Пока здесь нет публикаций.';
    container.appendChild(empty);
  }

  visiblePosts.forEach((post) => {
    const article = document.createElement('article');
    article.className = 'post';

    const heading = document.createElement('h3');
    heading.className = 'post-title';
    heading.textContent = post.title;

    const date = document.createElement('div');
    date.className = 'post-date';
    date.textContent = formatPostDate(post.created_at) + (post.published ? '' : ' · Черновик');

    const content = document.createElement('div');
    content.className = 'post-text';
    content.innerHTML = safeHtml(post.content || '');

    article.append(heading, date, content);

    if (isAdmin()) {
      const actions = document.createElement('div');
      actions.className = 'post-admin-actions';

      const edit = document.createElement('button');
      edit.type = 'button';
      edit.className = 'secondary-btn';
      edit.textContent = 'Редактировать';
      edit.addEventListener('click', () => editPost(post));

      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'delete-btn';
      remove.textContent = 'Удалить';
      remove.addEventListener('click', () => deletePost(post));

      actions.append(edit, remove);
      article.appendChild(actions);
    }

    container.appendChild(article);
  });

  if (isAdmin()) renderAdminPostList(data || []);
}

function renderAdminPostList(posts) {
  const list = $('admin-post-list');
  list.replaceChildren();

  if (!posts.length) {
    list.textContent = 'Публикаций пока нет.';
    return;
  }

  posts.forEach((post) => {
    const row = document.createElement('div');
    row.className = 'admin-post-row';

    const name = document.createElement('span');
    name.textContent = `${post.title} — ${post.published ? 'опубликовано' : 'черновик'}`;

    const edit = document.createElement('button');
    edit.type = 'button';
    edit.className = 'secondary-btn';
    edit.textContent = 'Открыть';
    edit.addEventListener('click', () => editPost(post));

    row.append(name, edit);
    list.appendChild(row);
  });
}

function resetPostEditor() {
  if (!$('post-form')) return;
  $('post-form').reset();
  $('post-content').innerHTML = '';
  editingPostId = null;
  $('publish-post').textContent = 'Опубликовать';
  $('cancel-edit').hidden = true;
}

function editPost(post) {
  if (!isAdmin()) return;
  editingPostId = post.id;
  $('post-title').value = post.title;
  $('post-content').innerHTML = safeHtml(post.content || '');
  $('publish-post').textContent = post.published ? 'Сохранить изменения' : 'Опубликовать';
  $('cancel-edit').hidden = false;
  $('blog-admin').scrollIntoView({ behavior: 'smooth', block: 'start' });
  $('post-title').focus();
}

$('cancel-edit').addEventListener('click', resetPostEditor);

async function savePost(published) {
  if (!isAdmin()) {
    showBlogMessage('Нет прав администратора.', true);
    return;
  }

  const title = $('post-title').value.trim();
  const rawContent = $('post-content').innerHTML.trim();
  const content = safeHtml(rawContent);

  if (!title || !content || content === '<br>') {
    showBlogMessage('Добавь заголовок и текст публикации.', true);
    return;
  }

  const payload = {
    title,
    content,
    published
  };

  let result;
  if (editingPostId) {
    result = await supabaseClient.from('posts').update(payload).eq('id', editingPostId);
  } else {
    result = await supabaseClient.from('posts').insert(payload);
  }

  if (result.error) {
    showBlogMessage('Не удалось сохранить публикацию: ' + result.error.message, true);
    return;
  }

  showBlogMessage(published ? 'Публикация сохранена и опубликована.' : 'Черновик сохранён.');
  resetPostEditor();
  await loadPosts();
}

$('post-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  await savePost(true);
});
$('save-draft').addEventListener('click', () => savePost(false));

document.querySelectorAll('.editor-toolbar [data-command]').forEach((button) => {
  button.addEventListener('click', () => {
    $('post-content').focus();
    document.execCommand(button.dataset.command, false, null);
  });
});

$('insert-link').addEventListener('click', () => {
  const url = window.prompt('Вставь адрес ссылки (https://...)');
  if (!url) return;
  try {
    const parsed = new URL(url);
    if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error();
    $('post-content').focus();
    document.execCommand('createLink', false, parsed.href);
  } catch {
    showBlogMessage('Нужна корректная ссылка, начинающаяся с http:// или https://.', true);
  }
});

$('insert-image').addEventListener('click', () => $('post-image-file').click());
$('post-image-file').addEventListener('change', async (event) => {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file || !isAdmin()) return;
  if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
    showBlogMessage('Можно добавлять JPG, PNG, WEBP и GIF.', true);
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    showBlogMessage('Размер изображения не должен превышать 10 МБ.', true);
    return;
  }

  showBlogMessage('Загружаю изображение…');
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const path = `blog/${Date.now()}-${crypto.randomUUID()}-${safeName}`;
  const { error } = await supabaseClient.storage.from('blog-images').upload(path, file, {
    cacheControl: '3600',
    upsert: false,
    contentType: file.type
  });

  if (error) {
    showBlogMessage('Не удалось загрузить изображение: ' + error.message, true);
    return;
  }

  const { data } = supabaseClient.storage.from('blog-images').getPublicUrl(path);
  $('post-content').focus();
  document.execCommand('insertHTML', false,
    `<p><img src="${data.publicUrl}" alt="${safeName.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}" loading="lazy"></p>`);
  showBlogMessage('Изображение добавлено в публикацию.');
});

async function deletePost(post) {
  if (!isAdmin()) return;
  if (!window.confirm(`Удалить публикацию «${post.title}»?`)) return;

  const { error } = await supabaseClient.from('posts').delete().eq('id', post.id);
  if (error) {
    showBlogMessage('Не удалось удалить публикацию: ' + error.message, true);
    return;
  }
  showBlogMessage('Публикация удалена.');
  if (editingPostId === post.id) resetPostEditor();
  await loadPosts();
}

// Галерея Supabase — используется существующая таблица gallery и bucket gallery.
async function loadGallery() {
  const galleryGrid = $('gallery-grid');
  galleryGrid.textContent = 'Загружаем галерею…';

  const { data, error } = await supabaseClient
    .from('gallery')
    .select('id, file_name, file_path, title, description, created_at')
    .order('created_at', { ascending: false });

  if (error) {
    galleryGrid.textContent = 'Не удалось загрузить галерею: ' + error.message;
    return;
  }

  galleryGrid.replaceChildren();
  if (!data || data.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'gallery-empty';
    empty.textContent = 'Пока здесь нет фотографий.';
    galleryGrid.appendChild(empty);
    return;
  }

  data.forEach((item) => {
    const { data: publicUrlData } = supabaseClient.storage.from('gallery').getPublicUrl(item.file_path);
    const card = document.createElement('div');
    card.className = 'gallery-card';

    const image = document.createElement('img');
    image.src = publicUrlData.publicUrl;
    image.alt = item.file_name || 'Изображение из галереи';
    image.loading = 'lazy';
    image.addEventListener('click', () => window.open(publicUrlData.publicUrl, '_blank', 'noopener'));
    card.appendChild(image);

    if (item.title) {
      const title = document.createElement('h3');
      title.className = 'gallery-title';
      title.textContent = item.title;
      card.appendChild(title);
    }
    if (item.description) {
      const description = document.createElement('p');
      description.className = 'gallery-description';
      description.textContent = item.description;
      card.appendChild(description);
    }
    if (isAdmin()) {
      const deleteButton = document.createElement('button');
      deleteButton.type = 'button';
      deleteButton.className = 'delete-btn';
      deleteButton.textContent = 'Удалить';
      deleteButton.addEventListener('click', () => deleteImage(item));
      card.appendChild(deleteButton);
    }
    galleryGrid.appendChild(card);
  });
}

$('login-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  $('login-message').textContent = 'Выполняется вход…';

  const email = $('login-email').value.trim();
  const password = $('login-password').value;
  const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });

  if (error) {
    $('login-message').textContent = 'Не удалось войти: ' + error.message;
    return;
  }

  if (data.user?.id !== ADMIN_UID) {
    await supabaseClient.auth.signOut();
    $('login-message').textContent = 'Этот аккаунт не является администратором.';
    return;
  }

  currentUser = data.user;
  $('login-form').reset();
  closeLogin();
  updateAdminInterface();
  showGalleryMessage('Вход администратора выполнен.');
  await migrateLegacyPostsIfEmpty();
  await Promise.all([loadPosts(), loadGallery()]);
});

$('logout-btn').addEventListener('click', async () => {
  const { error } = await supabaseClient.auth.signOut();
  if (error) {
    showGalleryMessage('Ошибка выхода: ' + error.message, true);
    return;
  }
  currentUser = null;
  updateAdminInterface();
  showGalleryMessage('Вы вышли из аккаунта.');
  await Promise.all([loadPosts(), loadGallery()]);
});

$('upload-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!isAdmin()) return;

  const files = Array.from($('image-files').files || []);
  if (!files.length) {
    showGalleryMessage('Сначала выбери изображения.', true);
    return;
  }

  for (const file of files) {
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
      showGalleryMessage('Можно загружать только JPG, PNG, WEBP и GIF.', true);
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showGalleryMessage(`Файл "${file.name}" больше лимита 10 МБ.`, true);
      return;
    }
  }

  const submitButton = $('upload-form').querySelector('button[type="submit"]');
  submitButton.disabled = true;
  let uploadedCount = 0;

  try {
    for (const file of files) {
      showGalleryMessage('Загрузка: ' + file.name);
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const filePath = `${Date.now()}-${crypto.randomUUID()}-${safeName}`;

      const { error: uploadError } = await supabaseClient.storage.from('gallery').upload(filePath, file, {
        cacheControl: '3600',
        upsert: false,
        contentType: file.type
      });
      if (uploadError) throw new Error('Не удалось загрузить "' + file.name + '": ' + uploadError.message);

      const { error: insertError } = await supabaseClient.from('gallery').insert({
        file_name: file.name,
        file_path: filePath,
        title: $('image-title').value.trim(),
        description: $('image-description').value.trim()
      });

      if (insertError) {
        await supabaseClient.storage.from('gallery').remove([filePath]);
        throw new Error('Файл загружен, но запись не создана: ' + insertError.message);
      }
      uploadedCount += 1;
    }

    $('upload-form').reset();
    showGalleryMessage('Готово! Загружено изображений: ' + uploadedCount + '.');
    await loadGallery();
  } catch (error) {
    showGalleryMessage(error.message, true);
    await loadGallery();
  } finally {
    submitButton.disabled = false;
  }
});

async function deleteImage(item) {
  if (!isAdmin()) return;
  if (!window.confirm('Удалить изображение "' + item.file_name + '"?')) return;

  showGalleryMessage('Удаляем изображение…');
  const { error: storageError } = await supabaseClient.storage.from('gallery').remove([item.file_path]);
  if (storageError) {
    showGalleryMessage('Не удалось удалить файл: ' + storageError.message, true);
    return;
  }

  const { error: rowError } = await supabaseClient.from('gallery').delete().eq('id', item.id);
  if (rowError) {
    showGalleryMessage('Файл удалён, но запись не удалена: ' + rowError.message, true);
    return;
  }

  showGalleryMessage('Изображение удалено.');
  await loadGallery();
}


/* ===== РЕДАКТОР ЗАПИСЕЙ СТРИМОВ: НАЧАЛО ===== */

let streamSheets = [];
let activeStreamSheetId = null;
let selectedStreamRow = null;
let selectedStreamColumn = null;


let activeStreamCell = null;

function sanitizeStreamCell(html) {
  if (!window.DOMPurify) {
    const element = document.createElement('div');
    element.textContent = html || '';
    return element.innerHTML;
  }

  return DOMPurify.sanitize(html || '', {
    ALLOWED_TAGS: ['b', 'strong', 'i', 'em', 'u', 'span', 'a', 'br'],
    ALLOWED_ATTR: ['href', 'target', 'rel', 'style']
  });
}


function getActiveStreamSheet() {
  return streamSheets.find(sheet => sheet.id === activeStreamSheetId);
}

async function loadStreamSheets() {
  const wrapper = $('stream-table-wrapper');
  if (!wrapper) return;

  wrapper.textContent = 'Загружаем таблицы…';

  const { data, error } = await supabaseClient
    .from('stream_sheets')
    .select('*')
    .order('position', { ascending: true });

  if (error) {
    wrapper.textContent = 'Ошибка загрузки таблиц: ' + error.message;
    return;
  }

  streamSheets = data || [];

  if (!streamSheets.length) {
    wrapper.textContent = 'Пока нет листов. Нажми +, чтобы создать первый.';
    renderStreamTabs();
    return;
  }

  if (!streamSheets.some(sheet => sheet.id === activeStreamSheetId)) {
    activeStreamSheetId = streamSheets[0].id;
  }

  renderStreamSheets();
}


function renderStreamSheets() {
  renderStreamTabs();

  const wrapper = $('stream-table-wrapper');
  const sheet = getActiveStreamSheet();

  if (!sheet) {
    wrapper.textContent = 'Выбери или создай лист.';
    return;
  }

  const table = document.createElement('table');
  table.className = 'stream-table';

  const thead = document.createElement('thead');
  const headerRow = document.createElement('tr');

  const numberHeader = document.createElement('th');
  numberHeader.className = 'stream-row-number';
  numberHeader.textContent = '№';
  headerRow.appendChild(numberHeader);

  (sheet.columns || []).forEach((column, index) => {
    const th = document.createElement('th');
    th.textContent = column.name || `Столбец ${index + 1}`;
    th.style.width = `${column.width || 160}px`;

    th.addEventListener('click', () => {
      selectedStreamColumn = index;
      selectedStreamRow = null;
      renderStreamSheets();
    });

    if (selectedStreamColumn === index) {
      th.style.background = '#dce8f8';
    }

    headerRow.appendChild(th);
  });

  thead.appendChild(headerRow);
  table.appendChild(thead);

  const tbody = document.createElement('tbody');

  (sheet.rows || []).forEach((row, rowIndex) => {
    const tr = document.createElement('tr');

    const numberCell = document.createElement('td');
    numberCell.className = 'stream-row-number';
    numberCell.textContent = rowIndex + 1;

    numberCell.addEventListener('click', () => {
      selectedStreamRow = rowIndex;
      selectedStreamColumn = null;
      renderStreamSheets();
    });

    if (selectedStreamRow === rowIndex) {
      numberCell.style.background = '#dce8f8';
    }

    tr.appendChild(numberCell);

    (sheet.columns || []).forEach((column, columnIndex) => {
      const td = document.createElement('td');

      td.innerHTML = sanitizeStreamCell(row[columnIndex] ?? '');

      td.querySelectorAll('a').forEach(link => {
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      });

      if (isAdmin()) {
        td.addEventListener('dblclick', () => {
          activeStreamCell = td;
          td.contentEditable = 'true';
          td.focus();
        });

        td.addEventListener('blur', async () => {
          if (td.contentEditable !== 'true') return;

          td.contentEditable = 'false';

          sheet.rows[rowIndex][columnIndex] =
            sanitizeStreamCell(td.innerHTML);

          await saveStreamSheet(sheet);
          activeStreamCell = null;
        });

        td.addEventListener('keydown', event => {
          if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault();
            td.blur();
          }
        });
      }

      tr.appendChild(td);
    });

    tbody.appendChild(tr);
  });

  table.appendChild(tbody);
  wrapper.replaceChildren(table);

  const admin = isAdmin();
  $('stream-toolbar').hidden = !admin;
  $('add-stream-sheet').hidden = !admin;
}


function renderStreamTabs() {
  const tabs = $('stream-tabs');
  if (!tabs) return;

  tabs.replaceChildren();

  streamSheets.forEach(sheet => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'stream-tab';
    button.textContent = sheet.name;
    if (sheet.id === activeStreamSheetId) {
      button.classList.add('active');
    }

    button.addEventListener('click', () => {
      activeStreamSheetId = sheet.id;
      selectedStreamRow = null;
      selectedStreamColumn = null;
      renderStreamSheets();
    });

    if (isAdmin()) {
      button.addEventListener('dblclick', async () => {
        const name = prompt('Новое название листа:', sheet.name);
        if (!name || !name.trim()) return;

        sheet.name = name.trim();
        await saveStreamSheet(sheet);
        renderStreamSheets();
      });
    }

    tabs.appendChild(button);
  });
}

async function saveStreamSheet(sheet) {
  if (!isAdmin()) return;

  const { error } = await supabaseClient
    .from('stream_sheets')
    .update({
      name: sheet.name,
      columns: sheet.columns,
      rows: sheet.rows,
      updated_at: new Date().toISOString()
    })
    .eq('id', sheet.id);

  if (error) {
    alert('Не удалось сохранить таблицу: ' + error.message);
  }
}

async function addStreamSheet() {
  if (!isAdmin()) return;

  const name = prompt('Название нового листа:', `Лист ${streamSheets.length + 1}`);
  if (!name || !name.trim()) return;

  const { data, error } = await supabaseClient
    .from('stream_sheets')
    .insert({
      name: name.trim(),
      position: streamSheets.length,
      columns: [
        { id: crypto.randomUUID(), name: 'Название', width: 200 },
        { id: crypto.randomUUID(), name: 'Ссылка', width: 260 },
        { id: crypto.randomUUID(), name: 'Примечание', width: 200 }
      ],
      rows: []
    })
    .select()
    .single();

  if (error) {
    alert('Не удалось создать лист: ' + error.message);
    return;
  }

  streamSheets.push(data);
  activeStreamSheetId = data.id;
  renderStreamSheets();
}

async function deleteStreamSheet() {
  if (!isAdmin()) return;

  const sheet = getActiveStreamSheet();
  if (!sheet) return;

  if (streamSheets.length <= 1) {
    alert('Нельзя удалить последний лист.');
    return;
  }

  if (!confirm(`Удалить лист «${sheet.name}»? Это действие нельзя отменить.`)) return;

  const { error } = await supabaseClient
    .from('stream_sheets')
    .delete()
    .eq('id', sheet.id);

  if (error) {
    alert('Не удалось удалить лист: ' + error.message);
    return;
  }

  streamSheets = streamSheets.filter(item => item.id !== sheet.id);
  activeStreamSheetId = streamSheets[0].id;
  renderStreamSheets();
}

function addStreamRow() {
  if (!isAdmin()) return;

  const sheet = getActiveStreamSheet();
  if (!sheet) return;

  sheet.rows.push((sheet.columns || []).map(() => ''));
  saveStreamSheet(sheet);
  selectedStreamRow = sheet.rows.length - 1;
  renderStreamSheets();
}

function deleteStreamRow() {
  if (!isAdmin()) return;

  const sheet = getActiveStreamSheet();
  if (!sheet || selectedStreamRow === null) {
    alert('Сначала нажми на номер строки, которую нужно удалить.');
    return;
  }

  if (!confirm('Удалить выбранную строку?')) return;

  sheet.rows.splice(selectedStreamRow, 1);
  selectedStreamRow = null;
  saveStreamSheet(sheet);
  renderStreamSheets();
}

function addStreamColumn() {
  if (!isAdmin()) return;

  const sheet = getActiveStreamSheet();
  if (!sheet) return;

  const name = prompt('Название нового столбца:', 'Новый столбец');
  if (!name || !name.trim()) return;

  sheet.columns.push({
    id: crypto.randomUUID(),
    name: name.trim(),
    width: 180
  });

  sheet.rows.forEach(row => row.push(''));
  saveStreamSheet(sheet);
  renderStreamSheets();
}

function renameStreamColumn() {
  if (!isAdmin()) return;

  const sheet = getActiveStreamSheet();
  if (!sheet || selectedStreamColumn === null) {
    alert('Сначала нажми на заголовок столбца.');
    return;
  }

  const column = sheet.columns[selectedStreamColumn];
  const name = prompt('Новое название столбца:', column.name);
  if (!name || !name.trim()) return;

  column.name = name.trim();
  saveStreamSheet(sheet);
  renderStreamSheets();
}

function deleteStreamColumn() {
  if (!isAdmin()) return;

  const sheet = getActiveStreamSheet();
  if (!sheet || selectedStreamColumn === null) {
    alert('Сначала нажми на заголовок столбца.');
    return;
  }

  if (sheet.columns.length <= 1) {
    alert('В таблице должен остаться хотя бы один столбец.');
    return;
  }

  if (!confirm('Удалить выбранный столбец и его данные?')) return;

  sheet.columns.splice(selectedStreamColumn, 1);
  sheet.rows.forEach(row => row.splice(selectedStreamColumn, 1));
  selectedStreamColumn = null;

  saveStreamSheet(sheet);
  renderStreamSheets();
}

function parseStreamCSV(text) {
  const result = [];
  let row = [];
  let cell = '';
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];

    if (char === '"' && quoted && text[i + 1] === '"') {
      cell += '"';
      i++;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === ',' && !quoted) {
      row.push(cell);
      cell = '';
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      if (row.some(value => value !== '')) result.push(row);
      row = [];
      cell = '';
    } else {
      cell += char;
    }
  }

  row.push(cell);
  if (row.some(value => value !== '')) result.push(row);

  return result;
}

async function importStreamCSV(file) {
  if (!isAdmin() || !file) return;

  const sheet = getActiveStreamSheet();
  if (!sheet) return;

  const text = await file.text();
  const parsed = parseStreamCSV(text.replace(/^\uFEFF/, ''));

  if (!parsed.length) {
    alert('CSV-файл пустой.');
    return;
  }

  if (!confirm('Импорт заменит содержимое текущего листа. Продолжить?')) return;

  const headers = parsed[0];
  const maxColumns = Math.max(...parsed.map(row => row.length));

  sheet.columns = Array.from({ length: maxColumns }, (_, index) => ({
    id: crypto.randomUUID(),
    name: (headers[index] || `Столбец ${index + 1}`).trim(),
    width: 180
  }));

  sheet.rows = parsed.slice(1).map(row =>
    Array.from({ length: maxColumns }, (_, index) => row[index] || '')
  );

  await saveStreamSheet(sheet);
  renderStreamSheets();
  alert('CSV успешно импортирован!');
}

$('add-stream-sheet')?.addEventListener('click', addStreamSheet);
$('add-stream-row')?.addEventListener('click', addStreamRow);
$('add-stream-column')?.addEventListener('click', addStreamColumn);
$('rename-stream-column')?.addEventListener('click', renameStreamColumn);
$('delete-stream-column')?.addEventListener('click', deleteStreamColumn);
$('delete-stream-row')?.addEventListener('click', deleteStreamRow);
$('import-stream-csv')?.addEventListener('click', () => $('stream-csv-file').click());

$('stream-csv-file')?.addEventListener('change', async event => {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (file) await importStreamCSV(file);
});

// Добавляем две кнопки управления листами в панель.
const streamToolbar = $('stream-toolbar');
if (streamToolbar) {
  
  // Панель форматирования текста
  const formatToolbar = document.createElement('div');
  formatToolbar.className = 'stream-format-toolbar';

  function addFormatButton(label, command, title) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.title = title;

    button.addEventListener('mousedown', event => {
      event.preventDefault();
    });

    button.addEventListener('click', () => {
      if (!isAdmin() || !activeStreamCell) {
        alert('Сначала дважды щёлкни по ячейке.');
        return;
      }

      activeStreamCell.focus();
      document.execCommand('styleWithCSS', false, true);
      document.execCommand(command, false, null);
    });

    formatToolbar.appendChild(button);
  }

  addFormatButton('B', 'bold', 'Жирный');
  addFormatButton('I', 'italic', 'Курсив');
  addFormatButton('U', 'underline', 'Подчёркнутый');

  const colorButton = document.createElement('button');
  colorButton.type = 'button';
  colorButton.textContent = 'Цвет текста';

  colorButton.addEventListener('mousedown', event => {
    event.preventDefault();
  });

  colorButton.addEventListener('click', () => {
    if (!isAdmin() || !activeStreamCell) {
      alert('Сначала дважды щёлкни по ячейке.');
      return;
    }

    const color = prompt('Введи HEX-цвет, например #ff0000:', '#ff0000');

    if (!color) return;

    if (!/^#[0-9a-f]{6}$/i.test(color)) {
      alert('Нужен цвет в формате #RRGGBB.');
      return;
    }

    activeStreamCell.focus();
    document.execCommand('styleWithCSS', false, true);
    document.execCommand('foreColor', false, color);
  });

  formatToolbar.appendChild(colorButton);

  const linkButton = document.createElement('button');
  linkButton.type = 'button';
  linkButton.textContent = 'Вставить ссылку';
  linkButton.addEventListener('mousedown', event => {
    event.preventDefault();
  });

  linkButton.addEventListener('click', () => {
    if (!isAdmin() || !activeStreamCell) {
      alert('Сначала дважды щёлкни по ячейке.');
      return;
    }

    const selection = window.getSelection();

    if (!selection || !selection.toString().trim()) {
      alert('Сначала выдели текст, который станет ссылкой.');
      return;
    }

    const url = prompt('Вставь адрес ссылки (https://...)');
    if (!url) return;

    try {
      const parsed = new URL(url);

      if (!['http:', 'https:'].includes(parsed.protocol)) {
        throw new Error();
      }

      activeStreamCell.focus();
      document.execCommand('createLink', false, parsed.href);

      activeStreamCell.querySelectorAll('a').forEach(link => {
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      });
    } catch {
      alert('Укажи корректную ссылку, начинающуюся с http:// или https://.');
    }
  });

  formatToolbar.appendChild(linkButton);

  streamToolbar.appendChild(formatToolbar);

  const renameSheetButton = document.createElement('button');
  renameSheetButton.type = 'button';
  renameSheetButton.textContent = 'Переименовать лист';
  renameSheetButton.addEventListener('click', async () => {
    const sheet = getActiveStreamSheet();
    if (!sheet || !isAdmin()) return;

    const name = prompt('Новое название листа:', sheet.name);
    if (!name || !name.trim()) return;

    sheet.name = name.trim();
    await saveStreamSheet(sheet);
    renderStreamSheets();
  });

  const deleteSheetButton = document.createElement('button');
  deleteSheetButton.type = 'button';
  deleteSheetButton.textContent = 'Удалить лист';
  deleteSheetButton.addEventListener('click', deleteStreamSheet);

  streamToolbar.append(renameSheetButton, deleteSheetButton);
}

/* ===== РЕДАКТОР ЗАПИСЕЙ СТРИМОВ: КОНЕЦ ===== */


// Восстановление сессии и проверка точного UUID администратора.
async function initialize() {
  const { data, error } = await supabaseClient.auth.getSession();
  if (error) console.error('Ошибка проверки сессии:', error.message);

  const sessionUser = data.session?.user ?? null;
  if (sessionUser && sessionUser.id === ADMIN_UID) {
    currentUser = sessionUser;
  } else {
    currentUser = null;
    if (sessionUser) await supabaseClient.auth.signOut();
  }

  updateAdminInterface();
  handleAdminRoute();
  // Перенос старых записей выполняется только после входа администратора,
  // поскольку публичным посетителям запрещено добавлять строки в таблицу.
  if (isAdmin()) await migrateLegacyPostsIfEmpty();
  await Promise.all([loadPosts(), loadGallery(), loadStreamSheets()]);
}

supabaseClient.auth.onAuthStateChange((_event, session) => {
  const sessionUser = session?.user ?? null;
  currentUser = sessionUser?.id === ADMIN_UID ? sessionUser : null;

  updateAdminInterface();

  if (
    _event === 'SIGNED_IN' ||
    _event === 'SIGNED_OUT' ||
    _event === 'TOKEN_REFRESHED'
  ) {
    Promise.resolve().then(async () => {
      await Promise.all([
        loadPosts(),
        loadGallery(),
        loadStreamSheets()
      ]);
    });
  }
});
initialize();

// Дата и часы Екатеринбурга
function updateEkaterinburgClock() {
  const clock = document.getElementById('ekb-clock');
  if (!clock) return;

  const now = new Date();

  clock.textContent = new Intl.DateTimeFormat('ru-RU', {
    timeZone: 'Asia/Yekaterinburg',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  }).format(now).replace(',', '');
}

updateEkaterinburgClock();
setInterval(updateEkaterinburgClock, 1000);

/* ===== НОВОГОДНИЙ СНЕГОПАД: НАЧАЛО ===== */

(function createWinterSnow() {
    // Не запускаем анимацию, если пользователь отключил движение
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return;
    }

    const snowContainer = document.createElement('div');
    snowContainer.id = 'winter-snow';
    snowContainer.setAttribute('aria-hidden', 'true');

    document.body.appendChild(snowContainer);

    for (let i = 0; i < 35; i++) {
        const snowflake = document.createElement('span');

        snowflake.textContent = '❄';

        snowflake.style.setProperty('--snow-left', `${Math.random() * 100}vw`);
        snowflake.style.setProperty('--snow-duration', `${8 + Math.random() * 12}s`);
        snowflake.style.setProperty('--snow-delay', `${Math.random() * -20}s`);
        snowflake.style.setProperty('--snow-size', `${10 + Math.random() * 14}px`);

        snowContainer.appendChild(snowflake);
    }
})();

/* ===== НОВОГОДНИЙ СНЕГОПАД: КОНЕЦ ===== */


/* ===== ТАЙМЕР ДО НОВОГО 2027 ГОДА: НАЧАЛО ===== */

(function newYearCountdown() {
    // 1 января 2027, 00:00 по Екатеринбургу (UTC+5)
    const newYearDate = new Date('2027-01-01T00:00:00+05:00');

    const countdown = document.getElementById('new-year-countdown');
    const greeting = document.getElementById('new-year-greeting');

    if (!countdown || !greeting) return;

    function updateCountdown() {
        const now = new Date();
        const difference = newYearDate.getTime() - now.getTime();

        if (difference <= 0) {
            countdown.hidden = true;
            greeting.hidden = false;
            return;
        }

        const days = Math.floor(difference / (1000 * 60 * 60 * 24));
        const hours = Math.floor((difference / (1000 * 60 * 60)) % 24);
        const minutes = Math.floor((difference / (1000 * 60)) % 60);
        const seconds = Math.floor((difference / 1000) % 60);

        document.getElementById('ny-days').textContent = days;
        document.getElementById('ny-hours').textContent = String(hours).padStart(2, '0');
        document.getElementById('ny-minutes').textContent = String(minutes).padStart(2, '0');
        document.getElementById('ny-seconds').textContent = String(seconds).padStart(2, '0');
    }

    updateCountdown();
    setInterval(updateCountdown, 1000);
})();

/* ===== ТАЙМЕР ДО НОВОГО 2027 ГОДА: КОНЕЦ ===== */

// ===== ПЕРЕКЛЮЧЕНИЕ ВИДЕО =====

function switchStreamPlayer(player) {
  const iframe = document.getElementById('twitch-player');

  const players = {
    twitch: 'https://player.twitch.tv/?channel=etozheygryk&parent=etozheygryk.github.io',
    goodgame: 'https://goodgame.ru/player?188606',
    kick: 'https://player.kick.com/etozheygryk'
  };

  if (!iframe || !players[player]) return;

  iframe.src = players[player];

  document.querySelectorAll('.player-switcher button')
    .forEach(button => {
      button.classList.toggle(
        'active',
        button.textContent.trim().toLowerCase() === player
      );
    });
}


// ===== ПЕРЕКЛЮЧЕНИЕ ЧАТА =====

function switchStreamChat(chat) {
  const iframe = document.getElementById('stream-chat');

  const chats = {
    twitch: 'https://www.twitch.tv/embed/etozheygryk/chat?parent=etozheygryk.github.io',
    goodgame: 'https://goodgame.ru/chat/188606',
    kick: 'https://kick.com/popout/etozheygryk/chat'
  };

  if (!iframe || !chats[chat]) return;

  iframe.src = chats[chat];

  document.querySelectorAll('.chat-switcher button')
    .forEach(button => {
      button.classList.toggle(
        'active',
        button.textContent.trim().toLowerCase() === chat
      );
    });
}





