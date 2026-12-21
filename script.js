// Supabase: публичный URL проекта и Publishable key.
// Publishable key разрешено использовать в браузере при настроенных RLS-политиках.
const SUPABASE_URL = 'https://ssygtfwvwipriktrftfy.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_zp5GSxV8xJBxHg1Q3Z82FQ_ZoncKrm2';

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);

// Навигация между разделами
const navButtons = document.querySelectorAll('.nav-btn');
const sections = document.querySelectorAll('.section');

navButtons.forEach((button) => {
  button.addEventListener('click', () => {
    navButtons.forEach((item) => item.classList.remove('active'));
    sections.forEach((section) => section.classList.remove('active'));

    button.classList.add('active');
    document.getElementById(button.dataset.section).classList.add('active');

    if (button.dataset.section === 'gallery') {
      loadGallery();
    }
  });
});

// Записи блога
const posts = [
{
    date: '22 декабря 2026, 02:01 (ЕКБ)',
    text: 'Не удержался и прямо сейчас добавил описание к картинкам в разделе "Галерея"!'
  },
  {
    date: '22 декабря 2026',
    text: 'Наступил новый день (по ЕКБ, GMT+05) и я добавил раздел "Галерея"! Возможно, это будет выглядить сыровато, но это уже топ! Могу заливать картинки на хостинг и они отображаются в специальном разделе. Скоро попробую добавить картинки и в блоге, прям тут. Но это скоро.... Как говорится: "Следите за обновлениями!" А, ещё: Добавил иконку смайлика ebalo на вкладке. Днём добавлю подписи к картинкам в "Галерее". Пост выложил где-то в 00:30 по ЕКБ. Со следующего поста буду добавлять ещё и время.'
  },
  {
    date: '21 декабря 2026',
    text: 'Ухожу с телеграма. Создаю САЙТ. Ждите обновлений, пока первая версия сайта такая. Примитивная, но мне нравится - ничем не перегружена, рекламы нет и прочего. Обновлять, конечно же, буду. Ну в телеге я буду постить иногда что-то, просто решил сделать сайт с некоторыми разделами. Нужно будет добавить: Ссылки на меня, возможность добавления картинок и хуё моё. Постараюсь починить страницу с отображением плеера Твичта и чата справа.'
  }
];

const postsContainer = document.getElementById('posts');

posts.forEach((post) => {
  const postElement = document.createElement('article');
  postElement.className = 'post';

  const dateElement = document.createElement('div');
  dateElement.className = 'post-date';
  dateElement.textContent = post.date;

  const textElement = document.createElement('div');
  textElement.className = 'post-text';
  textElement.textContent = post.text;

  postElement.append(dateElement, textElement);
  postsContainer.appendChild(postElement);
});

// Галерея Supabase
const loginForm = document.getElementById('login-form');
const uploadForm = document.getElementById('upload-form');
const logoutButton = document.getElementById('logout-btn');
const adminControls = document.getElementById('admin-controls');
const galleryGrid = document.getElementById('gallery-grid');
const galleryMessage = document.getElementById('gallery-message');

function showMessage(message, isError = false) {
  galleryMessage.textContent = message;
  galleryMessage.style.color = isError ? '#a32626' : '#276b35';
}

function updateAdminInterface(user) {
  loginForm.hidden = Boolean(user);
  adminControls.hidden = !user;
}

async function loadGallery() {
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

  const { data: authData } = await supabaseClient.auth.getUser();
  const isAdmin = Boolean(authData.user);

  data.forEach((item) => {
    const { data: publicUrlData } = supabaseClient.storage
      .from('gallery')
      .getPublicUrl(item.file_path);

    const card = document.createElement('div');
    card.className = 'gallery-card';

    const image = document.createElement('img');
    image.src = publicUrlData.publicUrl;
    image.alt = item.file_name || 'Изображение из галереи';
    image.loading = 'lazy';
    image.addEventListener('click', () => window.open(publicUrlData.publicUrl, '_blank', 'noopener'));

    card.appendChild(image);

// Название фотографии
if (item.title) {
  const title = document.createElement('h3');
  title.className = 'gallery-title';
  title.textContent = item.title;
  card.appendChild(title);
}

// Описание фотографии
if (item.description) {
  const description = document.createElement('p');
  description.className = 'gallery-description';
  description.textContent = item.description;
  card.appendChild(description);
}

    if (isAdmin) {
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

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  showMessage('Выполняется вход…');

  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;

  const { error } = await supabaseClient.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    showMessage('Не удалось войти: ' + error.message, true);
    return;
  }

  loginForm.reset();
  showMessage('Вход выполнен.');
  const { data } = await supabaseClient.auth.getUser();
  updateAdminInterface(data.user);
  await loadGallery();
});

logoutButton.addEventListener('click', async () => {
  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    showMessage('Ошибка выхода: ' + error.message, true);
    return;
  }

  updateAdminInterface(null);
  showMessage('Вы вышли из аккаунта.');
  await loadGallery();
});

uploadForm.addEventListener('submit', async (event) => {
  event.preventDefault();

  const files = Array.from(document.getElementById('image-files').files || []);
  if (files.length === 0) {
    showMessage('Сначала выбери изображения.', true);
    return;
  }

  for (const file of files) {
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
      showMessage('Можно загружать только JPG, PNG, WEBP и GIF.', true);
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showMessage('Файл "' + file.name + '" больше лимита 10 МБ.', true);
      return;
    }
  }

  const { data: authData } = await supabaseClient.auth.getUser();
  if (!authData.user) {
    showMessage('Сначала войди в аккаунт администратора.', true);
    return;
  }

  const submitButton = uploadForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;

  let uploadedCount = 0;

  try {
    for (const file of files) {
      showMessage('Загрузка: ' + file.name);

      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const filePath = `${Date.now()}-${crypto.randomUUID()}-${safeName}`;

      const { error: uploadError } = await supabaseClient.storage
        .from('gallery')
        .upload(filePath, file, {
          cacheControl: '3600',
          upsert: false,
          contentType: file.type
        });

      if (uploadError) {
        throw new Error('Не удалось загрузить "' + file.name + '": ' + uploadError.message);
      }

      const { error: insertError } = await supabaseClient
  .from('gallery')
  .insert({
    file_name: file.name,
    file_path: filePath,
    title: document.getElementById('image-title').value.trim(),
    description: document.getElementById('image-description').value.trim()
  });

      if (insertError) {
        await supabaseClient.storage.from('gallery').remove([filePath]);
        throw new Error('Файл загружен, но запись не создана: ' + insertError.message);
      }

      uploadedCount += 1;
    }

    uploadForm.reset();
    showMessage('Готово! Загружено изображений: ' + uploadedCount + '.');
    await loadGallery();
  } catch (error) {
    showMessage(error.message, true);
    await loadGallery();
  } finally {
    submitButton.disabled = false;
  }
});

async function deleteImage(item) {
  const confirmed = window.confirm('Удалить изображение "' + item.file_name + '"?');
  if (!confirmed) return;

  showMessage('Удаляем изображение…');

  const { error: storageError } = await supabaseClient.storage
    .from('gallery')
    .remove([item.file_path]);

  if (storageError) {
    showMessage('Не удалось удалить файл: ' + storageError.message, true);
    return;
  }

  const { error: rowError } = await supabaseClient
    .from('gallery')
    .delete()
    .eq('id', item.id);

  if (rowError) {
    showMessage('Файл удалён, но запись в таблице не удалена: ' + rowError.message, true);
    return;
  }

  showMessage('Изображение удалено.');
  await loadGallery();
}

// Проверяем, не была ли сохранена активная сессия администратора
supabaseClient.auth.getSession().then(({ data, error }) => {
  if (error) {
    showMessage('Ошибка проверки сессии: ' + error.message, true);
    return;
  }

  updateAdminInterface(data.session?.user ?? null);
  loadGallery();
});

supabaseClient.auth.onAuthStateChange((_event, session) => {
  updateAdminInterface(session?.user ?? null);
});
