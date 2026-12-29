'use strict';

const STORAGE_KEY = 'ilya-north-expedition-v1';
const fragments = ['С', 'И', 'Я', 'Н', 'И', 'Е'];
const defaultState = {
  started: false,
  solved: [],
  secrets: [],
  achievements: [],
  hints: [],
  mistakes: {},
  bestScore: 0,
  sound: false,
  completed: false,
  openedGifts: []
};

let state = loadState();
let activeMission = null;
let missionStep = 0;
let missionHadMistake = false;
let starClicks = 0;
let brandClicks = 0;
let audioContext = null;
let gameTimer = null;
let spawnTimer = null;
let gameRunning = false;
let gameScore = 0;
let gameTime = 30;
let answerLocked = false;

const missions = [
  {
    id: 'python', number: '01', type: 'PYTHON', title: 'Первый след', subtitle: 'Размяться и научиться читать код.', fragment: 'С',
    intro: 'Навигация обсерватории работает на Python. Восстанови два фрагмента — и маршрут откроется.',
    questions: [
      { text: 'Что выведет этот код?', code: 'gifts = [2, 4, 6, 8]\nprint(gifts[1:3])', options: ['[4, 6]', '[2, 4, 6]', '[4, 6, 8]', '[1, 2]'], answer: 0, hint: 'Срез начинается с индекса 1, а индекс 3 уже не входит.' },
      { text: 'Какое число появится на экране?', code: 'total = 0\nfor i in range(1, 6):\n    total += i\nprint(total)', answer: '15', placeholder: 'Введи число', hint: 'range(1, 6) даёт числа от 1 до 5. Сложи их.' }
    ]
  },
  {
    id: 'debug', number: '02', type: 'PYTHON', title: 'Гирлянда сбоила', subtitle: 'Найти ошибку и вернуть свет.', fragment: 'И',
    intro: 'На пульте мигает гирлянда. Программа должна посчитать только лампочки с чётными номерами.',
    questions: [
      { text: 'Какая строка исправит программу?', code: 'lights = [7, 2, 9, 4, 1]\ntotal = 0\nfor lamp in lights:\n    if lamp % 2 == 1:  # здесь ошибка\n        total += lamp\nprint(total)', options: ['if lamp % 2 == 0:', 'if lamp % 2 = 0:', 'if lamp / 2 == 0:', 'if total % 2 == 0:'], answer: 0, hint: 'Остаток от деления чётного числа на 2 равен нулю. Один знак = — присваивание.' },
      { text: 'Исправленная программа запущена. Что она выведет?', code: 'lights = [7, 2, 9, 4, 1]\n# суммируем только чётные числа', answer: '6', placeholder: 'Введи результат', hint: 'В списке чётные числа 2 и 4.' }
    ]
  },
  {
    id: 'select', number: '03', type: 'SQL', title: 'Склад подарков', subtitle: 'Один точный запрос вместо ручного поиска.', fragment: 'Я',
    intro: 'На складе тысячи коробок. Нужны только те, где подарков не меньше трёх. Сначала покажи самые заполненные.',
    questions: [
      { text: 'Выбери запрос, который вернёт названия и количество подарков по убыванию количества.', table: true, options: [
        'SELECT name, quantity\nFROM gifts\nWHERE quantity >= 3\nORDER BY quantity DESC;',
        'SELECT *\nFROM gifts\nORDER BY quantity;',
        'SELECT name, quantity\nFROM gifts\nWHERE quantity > 3\nORDER BY name;',
        'SELECT name, quantity\nFROM gifts\nHAVING quantity >= 3;'
      ], answer: 0, hint: 'Фильтр строк — WHERE, сортировка по убыванию — ORDER BY ... DESC. «Не меньше трёх» означает >= 3.' }
    ]
  },
  {
    id: 'aggregate', number: '04', type: 'SQL', title: 'Итоги на складе', subtitle: 'Сгруппировать, отфильтровать, посчитать.', fragment: 'Н',
    intro: 'Данные собраны. Теперь вычисли результат агрегатного запроса — без калькулятора всё вполне реально.',
    questions: [
      { text: 'Что вернёт этот запрос?', code: 'SELECT SUM(quantity)\nFROM gifts\nWHERE category = \'toys\'\n  AND quantity >= 3;', table: true, answer: '19', placeholder: 'Результат запроса', hint: 'Подходят «Санки» (4), «Конструктор» (7) и «Робот» (8). «Мишка» отсеивается условием.' }
    ]
  },
  {
    id: 'prefix', number: '05', type: 'АЛГОРИТМ', title: 'Ровный склон', subtitle: 'Префиксные суммы вместо полного перебора.', fragment: 'И',
    intro: 'В олимпиадной задаче мы искали место, где сумма слева равна сумме справа. Теперь склон состоит из чисел — найди точку баланса.',
    questions: [
      { text: 'На какой позиции (нумерация с 1) сумма слева равна сумме справа? Сам элемент не учитываем.', code: 'position:  1   2  3  4   5   6  7   8\nvalue:    -4  -3  0  3  -1  -4  0  -2', answer: '4', placeholder: 'Номер позиции', hint: 'Иди слева направо и храни сумму уже пройденных чисел. Перед позицией 4 получится −7, справа от неё тоже −7.', explanation: 'Общая сумма равна −11. На позиции 4 стоит 3: слева −4 − 3 + 0 = −7, справа −1 − 4 + 0 − 2 = −7. Для большого массива достаточно одного прохода: сравнивать префиксную сумму с total − prefix − current.' }
    ]
  },
  {
    id: 'binary', number: '06', type: 'ОЛИМПИАДА', title: 'Размен на двойках', subtitle: 'Степени двойки и жадная стратегия.', fragment: 'Е',
    intro: 'В автомате есть монеты номиналами 1, 2, 4, 8, 16… — все степени двойки. Запас каждого номинала не ограничен.',
    questions: [
      { text: 'Какое наименьшее число монет нужно, чтобы набрать 11?', code: '11 = 8 + 2 + 1', options: ['2', '3', '4', '11'], answer: 1, hint: 'Начни с самой большой степени двойки, которая не превышает 11.' },
      { text: 'А сколько монет понадобится для числа 45?', code: '45 = 32 + ? + ?\n\n# ответ — количество слагаемых', answer: '4', placeholder: 'Количество монет', hint: '45 − 32 = 13, а 13 = 8 + 4 + 1.', explanation: 'Жадный выбор работает: каждый раз берём наибольшую возможную степень двойки. 45 = 32 + 8 + 4 + 1. Это же количество единиц в двоичной записи: 45 = 101101₂.' }
    ]
  },
  {
    id: 'finale', number: '07', type: 'ФИНАЛ', title: 'Зажечь сияние', subtitle: 'Собрать код из шести фрагментов.', fragment: '',
    intro: 'Все шесть фрагментов собраны. Введи слово русскими буквами — без пробелов и кавычек.',
    questions: [{ text: 'Код запуска северного сияния', answer: 'СИЯНИЕ', placeholder: '______', hint: 'Читай фрагменты по порядку: с первой по шестую точку маршрута.' }]
  }
];

const achievementData = [
  { id: 'start', icon: '↗', title: 'Борт на связи', text: 'Начать экспедицию.' },
  { id: 'first', icon: '01', title: 'Hello, мир!', text: 'Решить первое испытание.' },
  { id: 'sql', icon: '⌗', title: 'Хранитель данных', text: 'Покорить оба SQL-запроса.' },
  { id: 'perfect', icon: '◇', title: 'С первого коммита', text: 'Три задания без ошибок и подсказок.' },
  { id: 'persistent', icon: '↻', title: 'Не сдался', text: 'Решить задание после трёх промахов.' },
  { id: 'gamer', icon: '×', title: 'Bug hunter', text: 'Набрать 15 очков в аркаде.' },
  { id: 'curious', icon: '?', title: 'Любопытный разум', text: 'Найти первый из трёх секретов.' },
  { id: 'hundred', icon: '100', title: 'Абсолютный результат', text: 'Завершить экспедицию на 100%.' }
];

const secretData = {
  star: 'Звездопад',
  logo: 'Секретный коммит',
  terminal: 'Желание загадано'
};

const giftData = {
  hours: { number: '35+ уроков', title: '7 месяцев занятий', text: 'Семь месяцев мы разбирали Python и SQL, решали олимпиадные задачи и шаг за шагом создавали ArcheryShop.', detail: 'Больше 35 уроков: от первых конструкций языка до собственного fullstack-проекта с базой данных, авторизацией и заказами.' },
  code: { number: '8 221', title: 'строка исходного кода', text: 'Именно столько строк Python, HTML, CSS и JavaScript сейчас в основном репозитории ArcheryShop.', detail: 'Python — 1 043 · HTML — 1 278 · CSS — 3 564 · JavaScript — 2 336. За каждой цифрой — интерфейс, логика и немало отладки.' },
  commits: { number: '23 коммита', title: 'шагов в истории проекта', text: 'Модели товаров, пользователи, аутентификация, загрузка фотографий, админка, корзина и заказы.', detail: 'Git запомнил не только результат, но и сам путь: от first commit до методов отображения заказа.' },
  olympiads: { number: '30+ задач', title: 'решено на олимпиадных заданиях', text: 'Муниципальные и пригласительные этапы, теория и программирование — больше 30 решённых олимпиадных задач для 9–11 классов.', detail: 'Префиксные суммы, жадные алгоритмы, степени двойки, логика и поиск эффективного решения. Два таких приёма спрятаны в этой экспедиции.' },
  project: { number: 'ArcheryShop', title: 'твой главный проект года', text: 'Полноценный интернет-магазин с каталогом, характеристиками товаров, регистрацией, JWT-аутентификацией и ролями.', detail: 'FastAPI + SQL + HTML/CSS/JS. Есть админка, загрузка изображений, корзина и заказы. Это уже настоящая fullstack-разработка.' },
  skills: { number: 'Python + SQL', title: 'два инструмента в рюкзаке', text: 'Python помогает строить алгоритмы и серверную логику. SQL — хранить данные и находить именно то, что нужно.', detail: 'А в ArcheryShop к ним добавились HTML, CSS и JavaScript. Ты связал технологии в один работающий продукт.' }
};

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved || typeof saved !== 'object') return { ...defaultState };
    return {
      ...defaultState,
      ...saved,
      solved: Array.isArray(saved.solved) ? saved.solved : [],
      secrets: Array.isArray(saved.secrets) ? saved.secrets : [],
      achievements: Array.isArray(saved.achievements) ? saved.achievements : [],
      hints: Array.isArray(saved.hints) ? saved.hints : [],
      mistakes: saved.mistakes && typeof saved.mistakes === 'object' ? saved.mistakes : {},
      openedGifts: Array.isArray(saved.openedGifts) ? saved.openedGifts : []
    };
  } catch {
    return { ...defaultState };
  }
}

function saveState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* Игра продолжит работать в текущей вкладке. */ }
}

function progress() {
  const main = state.solved.reduce((sum, id) => sum + (id === 'finale' ? 16 : 12), 0);
  return Math.min(100, main + state.secrets.length * 4);
}

function playTone(frequency = 440, duration = 0.08) {
  if (!state.sound) return;
  try {
    audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.05, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + duration);
    oscillator.connect(gain).connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + duration);
  } catch { /* Звук необязателен. */ }
}

function toast(title, text = '', label = 'НОВАЯ НАГРАДА') {
  const item = document.createElement('div');
  item.className = 'toast';
  const small = document.createElement('small');
  const strong = document.createElement('strong');
  small.textContent = label;
  strong.textContent = title;
  item.append(small, strong);
  if (text) {
    const p = document.createElement('p');
    p.textContent = text;
    item.append(p);
  }
  document.getElementById('toasts').append(item);
  setTimeout(() => item.remove(), 4500);
}

function unlockAchievement(id) {
  if (state.achievements.includes(id)) return;
  const achievement = achievementData.find(item => item.id === id);
  if (!achievement) return;
  state.achievements.push(id);
  playTone(660, .12);
  setTimeout(() => playTone(880, .16), 120);
  toast(achievement.title, achievement.text);
  saveState();
  updateUI();
}

function unlockSecret(id) {
  if (state.secrets.includes(id)) return;
  state.secrets.push(id);
  toast(secretData[id], `Секрет ${state.secrets.length} из 3 · +4% к экспедиции`, 'СЕКРЕТ НАЙДЕН');
  unlockAchievement('curious');
  saveState();
  updateUI();
  if (id === 'star') launchConfetti(50);
  checkCompletion();
}

function updateUI() {
  const value = progress();
  document.getElementById('progressText').textContent = `${value}%`;
  document.getElementById('progressFill').style.width = `${value}%`;
  document.getElementById('finalFill').style.width = `${value}%`;
  document.getElementById('finalPercent').textContent = `${value} / 100`;
  document.getElementById('achievementCount').textContent = `${state.achievements.length}/8`;
  document.getElementById('secretText').textContent = `${state.secrets.length} / 3 найдено`;
  document.getElementById('secretDots').textContent = [0, 1, 2].map(i => i < state.secrets.length ? '●' : '○').join(' ');
  document.getElementById('bestScore').textContent = state.bestScore;
  document.getElementById('startButton').innerHTML = state.started ? 'Продолжить экспедицию <span>↗</span>' : 'Начать экспедицию <span>↗</span>';
  document.getElementById('soundToggle').classList.toggle('enabled', state.sound);
  document.getElementById('soundToggle').textContent = state.sound ? '♫' : '♪';
  document.getElementById('soundToggle').setAttribute('aria-label', state.sound ? 'Выключить звук' : 'Включить звук');
  document.getElementById('finalBadge').classList.toggle('complete', value === 100);
  document.getElementById('finale').classList.toggle('complete', value === 100);
  document.getElementById('finalTitle').textContent = value === 100 ? 'Ты зажёг сияние.' : 'Сияние ждёт.';
  document.getElementById('finalText').innerHTML = value === 100
    ? 'Илья, пусть в новом году будет больше смелых идей,<br>сильных решений и задач, которые хочется решить.'
    : 'Пройди маршрут и найди секреты.<br>Здесь появится кое-что важное.';
  document.getElementById('finalButton').textContent = value === 100 ? 'Праздновать ещё раз ✦' : 'Вернуться к маршруту ↑';
  document.getElementById('giftCounter').textContent = `Открыто: ${state.openedGifts.length} / 6`;
  document.querySelectorAll('[data-gift]').forEach(gift => gift.classList.toggle('opened', state.openedGifts.includes(gift.dataset.gift)));
  renderMissions();
}

function isUnlocked(index) {
  if (index === 0) return true;
  return state.solved.includes(missions[index - 1].id);
}

function renderMissions() {
  const map = document.getElementById('missionMap');
  map.innerHTML = missions.map((mission, index) => {
    const solved = state.solved.includes(mission.id);
    const unlocked = isUnlocked(index);
    const fragment = solved && mission.fragment ? `<span class="mission-fragment">ФРАГМЕНТ: ${mission.fragment}</span>` : '';
    return `<button class="mission-card ${index === 6 ? 'final-card' : ''} ${solved ? 'solved' : ''} ${!unlocked ? 'locked' : ''}" data-mission="${mission.id}" ${!unlocked ? 'disabled' : ''}>
      <div class="mission-top"><span class="mission-number">${mission.number}</span><span class="mission-type">${unlocked ? mission.type : 'ЗАКРЫТО'}</span></div>
      <h3>${mission.title}</h3><p>${solved ? 'Точка пройдена. Можно вернуться и вспомнить решение.' : unlocked ? mission.subtitle : 'Сначала заверши предыдущую точку.'}</p>${fragment}<span class="mission-arrow">${solved ? '✓' : unlocked ? '↗' : '·'}</span>
    </button>`;
  }).join('');
}

function tableHTML() {
  return `<table class="data-table"><thead><tr><th>name</th><th>category</th><th>quantity</th></tr></thead><tbody>
    <tr><td>Санки</td><td>toys</td><td>4</td></tr><tr><td>Конструктор</td><td>toys</td><td>7</td></tr><tr><td>Мишка</td><td>toys</td><td>2</td></tr><tr><td>Платье</td><td>clothes</td><td>3</td></tr><tr><td>Книга</td><td>books</td><td>5</td></tr><tr><td>Робот</td><td>toys</td><td>8</td></tr>
  </tbody></table>`;
}

function openMission(id) {
  activeMission = missions.find(mission => mission.id === id);
  if (!activeMission) return;
  missionStep = 0;
  missionHadMistake = false;
  answerLocked = false;
  renderMission();
  document.getElementById('missionDialog').showModal();
}

function renderMission() {
  const container = document.getElementById('missionContent');
  answerLocked = false;
  if (state.solved.includes(activeMission.id)) {
    const lastExplanation = [...activeMission.questions].reverse().find(q => q.explanation)?.explanation;
    container.innerHTML = `<div class="modal-kicker">ТОЧКА ${activeMission.number} / ПРОЙДЕНО</div><div class="solved-banner"><h3>${activeMission.title}</h3><p>${lastExplanation || 'Решение засчитано. Фрагмент кода уже в твоей коллекции.'}</p></div>${activeMission.fragment ? `<div class="fragment-earned"><small>ТВОЙ ФРАГМЕНТ КОДА</small><strong>${activeMission.fragment}</strong></div>` : ''}`;
    return;
  }
  const question = activeMission.questions[missionStep];
  container.innerHTML = `<div class="modal-kicker">ТОЧКА ${activeMission.number} / ${activeMission.type}</div><h2>${activeMission.title}</h2><p class="modal-intro">${activeMission.intro}</p>
    <div class="mission-meta"><span>ШАГ ${missionStep + 1} / ${activeMission.questions.length}</span><span>+${activeMission.id === 'finale' ? 16 : 12}%</span></div>
    <div class="question-block"><span class="question-number">ЗАДАНИЕ ${missionStep + 1}</span><h3>${question.text}</h3>${question.code ? `<div class="code-block">${escapeHTML(question.code)}</div>` : ''}${question.table ? tableHTML() : ''}
    ${question.options ? `<div class="answer-options">${question.options.map((option, i) => `<button class="answer-option" data-answer="${i}"><code>${escapeHTML(option)}</code></button>`).join('')}</div>` : `<form class="answer-form" id="answerForm"><input id="answerInput" value="" placeholder="${question.placeholder || 'Ответ'}" autocomplete="off" aria-label="Ответ"><button class="primary-button" type="submit">Проверить →</button></form>`}
    <p class="feedback" id="feedback" aria-live="polite"></p><button class="hint-button" id="hintButton">Нужна подсказка</button><div id="hintContainer"></div></div>`;
  document.getElementById('answerInput')?.focus();
}

function escapeHTML(value) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function showHint() {
  if (!activeMission) return;
  const question = activeMission.questions[missionStep];
  const hintId = `${activeMission.id}-${missionStep}`;
  if (!state.hints.includes(hintId)) state.hints.push(hintId);
  missionHadMistake = true;
  saveState();
  document.getElementById('hintContainer').innerHTML = `<div class="hint-box">${question.hint}</div>`;
}

function registerMistake(message) {
  const id = activeMission.id;
  state.mistakes[id] = (state.mistakes[id] || 0) + 1;
  missionHadMistake = true;
  saveState();
  const feedback = document.getElementById('feedback');
  feedback.textContent = message;
  feedback.className = 'feedback error';
  document.querySelector('.question-block').classList.remove('shake');
  requestAnimationFrame(() => document.querySelector('.question-block').classList.add('shake'));
  playTone(170, .12);
}

function answerMission(answer, button = null) {
  if (!activeMission || answerLocked || state.solved.includes(activeMission.id)) return;
  const question = activeMission.questions[missionStep];
  const correct = question.options ? Number(answer) === question.answer : String(answer).trim().toUpperCase().replaceAll('Ё', 'Е') === question.answer;
  if (!correct) {
    button?.classList.add('wrong');
    setTimeout(() => button?.classList.remove('wrong'), 600);
    registerMistake(question.options ? 'Не совсем. Перечитай условие и попробуй ещё раз.' : 'Ответ не сошёлся. Проверь вычисления или возьми подсказку.');
    return;
  }
  button?.classList.add('correct');
  answerLocked = true;
  playTone(520, .09);
  const feedback = document.getElementById('feedback');
  feedback.textContent = 'Верно! Так держать.';
  feedback.className = 'feedback success';
  setTimeout(() => {
    missionStep++;
    if (missionStep < activeMission.questions.length) renderMission();
    else completeMission();
  }, 500);
}

function completeMission() {
  const completed = activeMission;
  if (!state.solved.includes(completed.id)) state.solved.push(completed.id);
  unlockAchievement('first');
  if (completed.id === 'aggregate') unlockAchievement('sql');
  if ((state.mistakes[completed.id] || 0) >= 3) unlockAchievement('persistent');
  saveState();
  const perfectCount = missions.slice(0, 6).filter(m => state.solved.includes(m.id) && !(state.mistakes[m.id] > 0) && !state.hints.some(h => h.startsWith(m.id))).length;
  if (perfectCount >= 3) unlockAchievement('perfect');
  const explanation = [...completed.questions].reverse().find(q => q.explanation)?.explanation;
  document.getElementById('missionContent').innerHTML = `<div class="modal-kicker">ТОЧКА ${completed.number} / ПРОЙДЕНО</div><div class="solved-banner"><h3>Есть контакт!</h3><p>${explanation || (completed.id === 'finale' ? 'Код принят. Сияние запущено!' : 'Отличная работа. Следующая точка маршрута открыта.')}</p></div>${completed.fragment ? `<div class="fragment-earned"><small>ПОЛУЧЕН ФРАГМЕНТ КОДА</small><strong>${completed.fragment}</strong></div>` : ''}<button class="primary-button" id="closeSolved" style="margin-top:25px">На карту →</button>`;
  updateUI();
  launchConfetti(completed.id === 'finale' ? 100 : 25);
  checkCompletion();
}

function checkCompletion() {
  if (progress() !== 100 || state.completed) return;
  state.completed = true;
  saveState();
  unlockAchievement('hundred');
  setTimeout(() => {
    launchConfetti(180);
    document.getElementById('finale').scrollIntoView({ behavior: 'smooth' });
  }, 1000);
}

function renderAchievements() {
  document.getElementById('achievementGrid').innerHTML = achievementData.map(item => {
    const unlocked = state.achievements.includes(item.id);
    return `<article class="achievement-item ${unlocked ? '' : 'locked'}"><div class="achievement-icon">${unlocked ? item.icon : '?'}</div><div><h3>${item.title}</h3><p>${item.text}</p></div></article>`;
  }).join('');
}

function launchConfetti(count = 80) {
  const canvas = document.getElementById('confetti');
  const context = canvas.getContext('2d');
  canvas.width = innerWidth;
  canvas.height = innerHeight;
  const colors = ['#e94f37', '#f3c94f', '#9ed6c5', '#fffdf8', '#2c7a67'];
  const particles = Array.from({ length: count }, () => ({ x: Math.random() * canvas.width, y: -20 - Math.random() * canvas.height * .3, vx: (Math.random() - .5) * 3, vy: 2 + Math.random() * 4, size: 4 + Math.random() * 7, color: colors[Math.floor(Math.random() * colors.length)], rotation: Math.random() * 6 }));
  let frame = 0;
  function draw() {
    context.clearRect(0, 0, canvas.width, canvas.height);
    particles.forEach(p => { p.x += p.vx; p.y += p.vy; p.rotation += .06; context.save(); context.translate(p.x, p.y); context.rotate(p.rotation); context.fillStyle = p.color; context.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * .6); context.restore(); });
    if (++frame < 180) requestAnimationFrame(draw);
    else context.clearRect(0, 0, canvas.width, canvas.height);
  }
  draw();
}

function createGarland() {
  const container = document.getElementById('garland');
  const colors = ['#f3c94f', '#e94f37', '#9ed6c5', '#76bdea'];
  for (let i = 0; i < 25; i++) {
    const bulb = document.createElement('span');
    bulb.className = 'garland-bulb';
    bulb.style.left = `${i * 4.15}%`;
    bulb.style.top = `${8 + Math.sin(i * .43) * 17 + (i % 3) * 2}px`;
    bulb.style.setProperty('--bulb', colors[i % colors.length]);
    bulb.style.animationDelay = `${(i % 5) * -.32}s`;
    container.append(bulb);
  }
}

function createSnow() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const container = document.getElementById('snow');
  for (let i = 0; i < 24; i++) {
    const flake = document.createElement('span');
    flake.className = 'snowflake';
    flake.textContent = '•';
    flake.style.left = `${Math.random() * 100}%`;
    flake.style.fontSize = `${8 + Math.random() * 12}px`;
    flake.style.animationDuration = `${9 + Math.random() * 14}s`;
    flake.style.animationDelay = `${-Math.random() * 20}s`;
    container.append(flake);
  }
}

function startGame() {
  clearGame();
  gameRunning = true;
  gameScore = 0;
  gameTime = 30;
  document.getElementById('arcadeScore').textContent = '0';
  document.getElementById('arcadeTime').textContent = '30';
  document.querySelector('.game-message')?.remove();
  spawnTarget();
  spawnTimer = setInterval(spawnTarget, 680);
  gameTimer = setInterval(() => {
    gameTime--;
    document.getElementById('arcadeTime').textContent = gameTime;
    if (gameTime <= 0) endGame();
  }, 1000);
}

function spawnTarget() {
  if (!gameRunning) return;
  const field = document.getElementById('gameField');
  if (field.querySelectorAll('.game-target').length > 8) return;
  const target = document.createElement('button');
  const isBug = Math.random() > .28;
  target.className = `game-target ${isBug ? 'bug' : 'commit'}`;
  target.setAttribute('aria-label', isBug ? 'Баг: поймать' : 'Коммит: не нажимать');
  target.style.left = `${Math.random() * Math.max(1, field.clientWidth - 65)}px`;
  target.style.top = `${Math.random() * Math.max(1, field.clientHeight - 65)}px`;
  target.addEventListener('click', () => {
    if (!gameRunning) return;
    gameScore += isBug ? 1 : -2;
    document.getElementById('arcadeScore').textContent = gameScore;
    playTone(isBug ? 500 : 150, .06);
    target.remove();
  }, { once: true });
  field.append(target);
  setTimeout(() => target.remove(), 1450);
}

function endGame() {
  if (!gameRunning) return;
  clearGame();
  const isRecord = gameScore > state.bestScore;
  if (isRecord) state.bestScore = Math.max(0, gameScore);
  saveState();
  updateUI();
  if (gameScore >= 15) unlockAchievement('gamer');
  const message = document.createElement('div');
  message.className = 'game-message';
  message.innerHTML = `<h2>${gameScore >= 15 ? 'Баги повержены!' : 'Хороший забег!'}</h2><p>Результат: ${gameScore}. ${isRecord ? 'Это новый рекорд!' : `Рекорд: ${state.bestScore}.`}</p><button class="primary-button" id="startGame">Ещё раз →</button>`;
  document.getElementById('gameField').append(message);
}

function clearGame() {
  gameRunning = false;
  clearInterval(gameTimer);
  clearInterval(spawnTimer);
  document.querySelectorAll('.game-target').forEach(target => target.remove());
}

function runTerminalCommand(raw) {
  const command = raw.trim().toLowerCase();
  const output = document.getElementById('terminalOutput');
  const line = document.createElement('div');
  line.textContent = `ilya@north:~$ ${raw}`;
  output.append(line);
  const response = document.createElement('div');
  if (command === 'help') response.innerHTML = 'Команды: <b>status</b> — прогресс, <b>snow</b> — снег, <b>wish</b> — ???, <b>clear</b> — очистить.';
  else if (command === 'status') response.textContent = `Прогресс: ${progress()}%. Задачи: ${state.solved.length}/7. Секреты: ${state.secrets.length}/3.`;
  else if (command === 'snow') { response.textContent = 'Снежный режим: ON ❄'; launchConfetti(60); }
  else if (command === 'wish') { response.textContent = 'Пусть всё задуманное компилируется. С Новым годом, Илья!'; unlockSecret('terminal'); }
  else if (command === 'clear') { output.innerHTML = ''; return; }
  else response.textContent = `Команда не найдена: ${command || '∅'}. Попробуй help.`;
  output.append(response);
  output.scrollTop = output.scrollHeight;
}

document.getElementById('missionMap').addEventListener('click', event => {
  const card = event.target.closest('[data-mission]');
  if (card && !card.disabled) openMission(card.dataset.mission);
});

document.getElementById('missionContent').addEventListener('click', event => {
  if (event.target.closest('#hintButton')) showHint();
  if (event.target.closest('#closeSolved')) document.getElementById('missionDialog').close();
  const option = event.target.closest('[data-answer]');
  if (option) answerMission(option.dataset.answer, option);
});

document.getElementById('missionContent').addEventListener('submit', event => {
  if (event.target.id !== 'answerForm') return;
  event.preventDefault();
  answerMission(document.getElementById('answerInput').value);
});

document.getElementById('startButton').addEventListener('click', () => {
  state.started = true;
  saveState();
  unlockAchievement('start');
  document.getElementById('route').scrollIntoView({ behavior: 'smooth' });
});

document.getElementById('soundToggle').addEventListener('click', () => {
  state.sound = !state.sound;
  saveState();
  updateUI();
  playTone(600, .12);
});

document.getElementById('northStar').addEventListener('click', () => {
  starClicks++;
  playTone(400 + starClicks * 70, .1);
  if (starClicks < 5 && starClicks >= 2) toast(`Звезда отвечает: ${starClicks}/5`, 'Кажется, она хочет ещё.', 'СИГНАЛ');
  if (starClicks >= 5) unlockSecret('star');
});

document.getElementById('brand').addEventListener('click', () => {
  brandClicks++;
  if (brandClicks === 3) toast('Обнаружен скрытый коммит', 'Ещё два нажатия по логотипу.', 'GIT LOG');
  if (brandClicks >= 5) unlockSecret('logo');
});

document.getElementById('openAchievements').addEventListener('click', () => {
  renderAchievements();
  document.getElementById('achievementsDialog').showModal();
});

document.getElementById('openTerminal').addEventListener('click', () => {
  document.getElementById('terminalDialog').showModal();
  setTimeout(() => document.getElementById('terminalInput').focus(), 50);
});

document.getElementById('terminalForm').addEventListener('submit', event => {
  event.preventDefault();
  const input = document.getElementById('terminalInput');
  runTerminalCommand(input.value);
  input.value = '';
});

document.getElementById('playArcade').addEventListener('click', () => document.getElementById('arcadeDialog').showModal());
document.querySelector('.gifts-grid').addEventListener('click', event => {
  const gift = event.target.closest('[data-gift]');
  if (!gift || document.querySelector('.gift.is-opening')) return;
  const data = giftData[gift.dataset.gift];
  const pageScrollY = window.scrollY;
  gift.classList.add('is-opening');
  playTone(620, .12);
  setTimeout(() => {
    if (!state.openedGifts.includes(gift.dataset.gift)) state.openedGifts.push(gift.dataset.gift);
    saveState();
    updateUI();
    document.getElementById('giftContent').innerHTML = `<div class="modal-kicker">ПОДАРОК ОТКРЫТ / ИТОГ 2026</div><div class="gift-result">${data.number}</div><h2>${data.title}</h2><p>${data.text}</p><div class="gift-detail">${data.detail}</div>`;
    document.getElementById('giftDialog').showModal();
    document.getElementById('giftDialog').focus({ preventScroll: true });
    window.scrollTo({ top: pageScrollY, left: 0, behavior: 'instant' });
    gift.classList.remove('is-opening');
  }, 420);
});
document.getElementById('arcadeDialog').addEventListener('click', event => { if (event.target.id === 'startGame') startGame(); });
document.getElementById('arcadeDialog').addEventListener('close', clearGame);

document.getElementById('finalButton').addEventListener('click', () => {
  if (progress() === 100) launchConfetti(180);
  else document.getElementById('route').scrollIntoView({ behavior: 'smooth' });
});

document.getElementById('resetProgress').addEventListener('click', () => document.getElementById('confirmDialog').showModal());
document.getElementById('cancelReset').addEventListener('click', () => document.getElementById('confirmDialog').close());
document.getElementById('confirmReset').addEventListener('click', () => {
  localStorage.removeItem(STORAGE_KEY);
  state = { ...defaultState, solved: [], secrets: [], achievements: [], hints: [], mistakes: {}, openedGifts: [] };
  starClicks = 0;
  brandClicks = 0;
  saveState();
  updateUI();
  document.getElementById('confirmDialog').close();
  scrollTo({ top: 0, behavior: 'smooth' });
  toast('Маршрут снова открыт', 'Можно начать с первой точки.', 'НОВАЯ ЭКСПЕДИЦИЯ');
});

document.querySelectorAll('.modal').forEach(dialog => {
  dialog.querySelector('.modal-close')?.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
});

document.addEventListener('keydown', event => {
  if (event.key === '`' && !document.querySelector('dialog[open]') && !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
    event.preventDefault();
    document.getElementById('openTerminal').click();
  }
});

createGarland();
createSnow();
updateUI();
