// Навигация между разделами
const buttons = document.querySelectorAll('.nav-btn');
const sections = document.querySelectorAll('.section');

buttons.forEach(btn => {
  btn.addEventListener('click', () => {
    // Убираем активный класс
    buttons.forEach(b => b.classList.remove('active'));
    sections.forEach(s => s.classList.remove('active'));

    // Ставим активный
    btn.classList.add('active');
    const sectionId = btn.dataset.section;
    document.getElementById(sectionId).classList.add('active');
  });
});

// Пример постов для блога (потом будешь добавлять свои)
const posts = [

 {
    date: '22 декабря 2026',
    text: 'ПОКА НИЧЕГО НЕ ПРОИЗОШЛО.'
  },

  {
    date: '21 декабря 2026',
    text: 'Ухожу с телеграма. Создаю САЙТ. Ждите обновлений, пока первая версия сайта такая. Примитивная, но мне нравится - ничем не перегружена, рекламы нет и прочего. Обновлять, конечно же, буду. Сайт на Cloudflare, так что, вероятнее всего, сайт из России либо не работает, либо работает, но нестабильно (включайте обходняки). Ну в телеге я буду постить иногда что-то, просто решил сделать сайт с некоторыми разделами. Нужно будет добавить: Ссылки на меня, возможность добавления картинок и хуё моё. Постараюсь починить страницу с отображением плеера Твичта и чата справа.'
  },
 

];

const postsContainer = document.getElementById('posts');

posts.forEach(post => {
  const div = document.createElement('div');
  div.className = 'post';
  div.innerHTML = `
    <div class="post-date">${post.date}</div>
    <div class="post-text">${post.text}</div>
  `;
  postsContainer.appendChild(div);
});
