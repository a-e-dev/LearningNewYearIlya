# Илья // Код-экспедиция

Новогодняя игра с заданиями на Python, SQL и алгоритмы. Сайт статический: сборка и сервер не нужны.

## Запуск локально

Откройте `index.html` в браузере или запустите в папке проекта:

```bash
python -m http.server 8000
```

Затем откройте http://localhost:8000.

## Публикация на GitHub Pages

1. Создайте новый репозиторий на GitHub, например `ilya-new-year`.
2. Загрузите в него файлы проекта и отправьте ветку `main`:

```bash
git init
git add index.html styles.css night.css app.js README.md .nojekyll
git commit -m "Новогодняя код-экспедиция"
git branch -M main
git remote add origin https://github.com/ВАШ_ЛОГИН/ilya-new-year.git
git push -u origin main
```

3. В репозитории откройте **Settings → Pages**.
4. В разделе **Build and deployment** выберите **Deploy from a branch**, ветку **main** и папку **/(root)**. Нажмите **Save**.
5. Через 1–2 минуты сайт будет доступен по адресу `https://ВАШ_ЛОГИН.github.io/ilya-new-year/`.

Прогресс сохраняется в `localStorage` текущего браузера. Кнопка «Начать заново» внизу страницы очищает его.
