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
  await Promise.all([loadPosts(), loadGallery()]);
}

supabaseClient.auth.onAuthStateChange((_event, session) => {
  const sessionUser = session?.user ?? null;
  currentUser = sessionUser?.id === ADMIN_UID ? sessionUser : null;
  updateAdminInterface();
  // Перезагрузка после смены сессии нужна, чтобы черновики не оставались видны после выхода.
  if (_event === 'SIGNED_IN' || _event === 'SIGNED_OUT' || _event === 'TOKEN_REFRESHED') {
    Promise.resolve().then(() => Promise.all([loadPosts(), loadGallery()]));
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

        document.getElementById('ny-days').textContent = String(days).padStart(3, '0');
        document.getElementById('ny-hours').textContent = String(hours).padStart(2, '0');
        document.getElementById('ny-minutes').textContent = String(minutes).padStart(2, '0');
        document.getElementById('ny-seconds').textContent = String(seconds).padStart(2, '0');
    }

    updateCountdown();
    setInterval(updateCountdown, 1000);
})();

/* ===== ТАЙМЕР ДО НОВОГО 2027 ГОДА: КОНЕЦ ===== */
