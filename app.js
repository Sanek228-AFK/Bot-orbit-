/* =====================================
   ORBIT HUB — application logic
   ===================================== */

(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);

  // Отдельное хранилище для каждого Telegram-пользователя
  const tgUser = window.Telegram?.WebApp?.initDataUnsafe?.user;
  const userKey = tgUser?.id ? `orbit_hub_${tgUser.id}` : "orbit_hub_guest";

  const defaultData = {
    tasks: [],
    notes: [],
    goals: [],
    habits: [],
    links: []
  };

  let data;

  try {
    data = {
      ...defaultData,
      ...JSON.parse(localStorage.getItem(userKey) || "{}")
    };
  } catch {
    data = { ...defaultData };
  }

  let taskFilter = "all";
  let timerSeconds = 25 * 60;
  let timerInterval = null;
  let toastTimeout = null;

  // Сохранение данных
  function save() {
    try {
      localStorage.setItem(userKey, JSON.stringify(data));
    } catch {
      showToast("Не удалось сохранить данные");
    }
    renderAll();
  }

  // Защита текста от HTML-вставок
  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[char]);
  }

  function makeId() {
    return Date.now().toString(36) +
      Math.random().toString(36).slice(2, 8);
  }

  function showToast(message) {
    const toast = $("toast");
    if (!toast) return;

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      toast.classList.remove("show");
    }, 2300);
  }

  function setEmpty(element, message, isEmpty) {
    if (!element) return;
    element.classList.toggle("empty", isEmpty);
    if (isEmpty) element.textContent = message;
  }

  // Переключение разделов
  function openView(name) {
    document.querySelectorAll(".view").forEach((view) => {
      view.classList.toggle("active", view.id === `view-${name}`);
    });

    document.querySelectorAll(".tab").forEach((tab) => {
      tab.classList.toggle("active", tab.dataset.view === name);
    });

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => openView(tab.dataset.view));
  });

  document.querySelectorAll("[data-go]").forEach((button) => {
    button.addEventListener("click", () => {
      openView(button.dataset.go);

      const input = {
        tasks: "taskInput",
        notes: "noteTitle",
        more: "goalInput"
      }[button.dataset.go];

      if (input) setTimeout(() => $(input)?.focus(), 150);
    });
  });

  // Статистика
  function renderStats() {
    $("statTasks").textContent = data.tasks.length;
    $("statDone").textContent = data.tasks.filter(t => t.done).length;
    $("statNotes").textContent = data.notes.length;
  }

  // Задачи
  function renderTasks() {
    const list = $("taskList");
    const home = $("homeTasks");

    const filtered = data.tasks.filter(task => {
      if (taskFilter === "active") return !task.done;
      if (taskFilter === "done") return task.done;
      return true;
    });

    setEmpty(list, "Задач пока нет.", filtered.length === 0);

    if (filtered.length) {
      list.innerHTML = filtered.map(task => `
        <div class="task ${task.done ? "done" : ""}">
          <input type="checkbox"
            data-action="toggle-task"
            data-id="${task.id}"
            ${task.done ? "checked" : ""}
            aria-label="Отметить задачу">

          <span class="task-name">${escapeHTML(task.text)}</span>

          <button class="icon-btn"
            data-action="edit-task"
            data-id="${task.id}"
            aria-label="Изменить">✎</button>

          <button class="icon-btn"
            data-action="delete-task"
            data-id="${task.id}"
            aria-label="Удалить">×</button>
        </div>
      `).join("");
    }

    const upcoming = data.tasks.filter(t => !t.done).slice(0, 3);

    setEmpty(home, "Пока задач нет. Добавь первую.", upcoming.length === 0);

    if (upcoming.length) {
      home.innerHTML = upcoming.map(task => `
        <div class="task">
          <span class="task-name">${escapeHTML(task.text)}</span>
          <button class="icon-btn"
            data-action="toggle-task"
            data-id="${task.id}">✓</button>
        </div>
      `).join("");
    }

    document.querySelectorAll("[data-filter]").forEach(button => {
      button.classList.toggle(
        "active",
        button.dataset.filter === taskFilter
      );
    });
  }

  $("taskForm").addEventListener("submit", (event) => {
    event.preventDefault();

    const input = $("taskInput");
    const text = input.value.trim();
    if (!text) return;

    data.tasks.unshift({
      id: makeId(),
      text,
      done: false
    });

    input.value = "";
    save();
    showToast("Задача добавлена");
  });

  document.querySelectorAll("[data-filter]").forEach(button => {
    button.addEventListener("click", () => {
      taskFilter = button.dataset.filter;
      renderTasks();
    });
  });

  // Заметки
  function renderNotes() {
    const list = $("noteList");
    setEmpty(list, "Заметок пока нет.", data.notes.length === 0);

    if (!data.notes.length) return;

    list.innerHTML = data.notes.map(note => `
      <article class="note-card">
        <h3>${escapeHTML(note.title)}</h3>
        <p>${escapeHTML(note.body || "Без текста")}</p>
        <div class="note-actions">
          <button class="ghost"
            data-action="edit-note"
            data-id="${note.id}">Изменить</button>
          <button class="danger-outline"
            data-action="delete-note"
            data-id="${note.id}">Удалить</button>
        </div>
      </article>
    `).join("");
  }

  $("noteForm").addEventListener("submit", (event) => {
    event.preventDefault();

    const title = $("noteTitle").value.trim();
    const body = $("noteBody").value.trim();

    if (!title) return;

    data.notes.unshift({
      id: makeId(),
      title,
      body
    });

    $("noteTitle").value = "";
    $("noteBody").value = "";

    save();
    showToast("Заметка сохранена");
  });

  // Цели
  function renderGoals() {
    const list = $("goalList");
    setEmpty(list, "Добавь цель и отмечай прогресс.", data.goals.length === 0);

    if (!data.goals.length) return;

    list.innerHTML = data.goals.map(goal => `
      <div class="goal">
        <div class="goal-main">
          <strong>${escapeHTML(goal.text)}</strong>
          <div class="progress">
            <span style="width:${goal.progress}%"></span>
          </div>
          <small>${goal.progress}% выполнено</small>
        </div>

        <div class="goal-controls">
          <button data-action="goal-minus" data-id="${goal.id}">−</button>
          <button data-action="goal-plus" data-id="${goal.id}">+</button>
          <button class="icon-btn"
            data-action="delete-goal"
            data-id="${goal.id}">×</button>
        </div>
      </div>
    `).join("");
  }

  $("goalForm").addEventListener("submit", (event) => {
    event.preventDefault();

    const input = $("goalInput");
    const text = input.value.trim();
    if (!text) return;

    data.goals.push({
      id: makeId(),
      text,
      progress: 0
    });

    input.value = "";
    save();
    showToast("Цель добавлена");
  });

  // Привычки
  function todayKey() {
    const date = new Date();
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function renderHabits() {
    const list = $("habitList");
    setEmpty(list, "Создай привычку для ежедневных отметок.", data.habits.length === 0);

    if (!data.habits.length) return;

    list.innerHTML = data.habits.map(habit => `
      <div class="habit">
        <label>
          <input type="checkbox"
            data-action="toggle-habit"
            data-id="${habit.id}"
            ${habit.lastDone === todayKey() ? "checked" : ""}>
          ${escapeHTML(habit.text)}
        </label>
        <button class="icon-btn"
          data-action="delete-habit"
          data-id="${habit.id}">×</button>
      </div>
    `).join("");
  }

  $("habitForm").addEventListener("submit", (event) => {
    event.preventDefault();

    const input = $("habitInput");
    const text = input.value.trim();
    if (!text) return;

    data.habits.push({
      id: makeId(),
      text,
      lastDone: ""
    });

    input.value = "";
    save();
    showToast("Привычка добавлена");
  });

  // Избранное
  function renderLinks() {
    const list = $("linkList");
    setEmpty(list, "Сохраняй полезные ссылки.", data.links.length === 0);

    if (!data.links.length) return;

    list.innerHTML = data.links.map(link => `
      <div class="link-item">
        <a href="${escapeHTML(link.url)}"
          target="_blank"
          rel="noopener noreferrer">
          ${escapeHTML(link.title)}
        </a>
        <button class="icon-btn"
          data-action="delete-link"
          data-id="${link.id}">×</button>
      </div>
    `).join("");
  }

  $("linkForm").addEventListener("submit", (event) => {
    event.preventDefault();

    const title = $("linkTitle").value.trim();
    const url = $("linkUrl").value.trim();

    if (!title || !url) return;

    try {
      const parsed = new URL(url);
      if (!["http:", "https:"].includes(parsed.protocol)) {
        throw new Error("Invalid URL");
      }

      data.links.unshift({
        id: makeId(),
        title,
        url: parsed.href
      });

      $("linkTitle").value = "";
      $("linkUrl").value = "";

      save();
      showToast("Ссылка сохранена");
    } catch {
      showToast("Проверь адрес ссылки");
    }
  });

  // Обработка кнопок внутри списков
  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-action]");
    if (!button) return;

    const { action, id } = button.dataset;

    if (action === "toggle-task") {
      const task = data.tasks.find(t => t.id === id);
      if (task) task.done = !task.done;
      save();
    }

    if (action === "delete-task") {
      if (!confirm("Удалить эту задачу?")) return;
      data.tasks = data.tasks.filter(t => t.id !== id);
      save();
      showToast("Задача удалена");
    }

    if (action === "edit-task") {
      const task = data.tasks.find(t => t.id === id);
      if (!task) return;

      const text = prompt("Измени задачу:", task.text);
      if (text === null || !text.trim()) return;

      task.text = text.trim();
      save();
      showToast("Задача изменена");
    }

    if (action === "delete-note") {
      if (!confirm("Точно удалить заметку?")) return;
      data.notes = data.notes.filter(n => n.id !== id);
      save();
      showToast("Заметка удалена");
    }

    if (action === "edit-note") {
      const note = data.notes.find(n => n.id === id);
      if (!note) return;

      const title = prompt("Название заметки:", note.title);
      if (title === null || !title.trim()) return;

      const body = prompt("Текст заметки:", note.body);
      if (body === null) return;

      note.title = title.trim();
      note.body = body;
      save();
      showToast("Заметка изменена");
    }

    if (action === "goal-plus" || action === "goal-minus") {
      const goal = data.goals.find(g => g.id === id);
      if (!goal) return;

      goal.progress = Math.max(
        0,
        Math.min(100, goal.progress + (action === "goal-plus" ? 10 : -10))
      );
      save();
    }

    if (action === "delete-goal") {
      data.goals = data.goals.filter(g => g.id !== id);
      save();
      showToast("Цель удалена");
    }

    if (action === "delete-habit") {
      data.habits = data.habits.filter(h => h.id !== id);
      save();
      showToast("Привычка удалена");
    }

    if (action === "delete-link") {
      data.links = data.links.filter(l => l.id !== id);
      save();
      showToast("Ссылка удалена");
    }
  });

  // Отметки привычек
  document.addEventListener("change", (event) => {
    const input = event.target.closest('[data-action="toggle-habit"]');
    if (!input) return;

    const habit = data.habits.find(h => h.id === input.dataset.id);
    if (!habit) return;

    habit.lastDone = input.checked ? todayKey() : "";
    save();
    showToast(input.checked ? "Привычка выполнена!" : "Отметка снята");
  });

  // Таймер Pomodoro
  function updateTimer() {
    const minutes = Math.floor(timerSeconds / 60);
    const seconds = timerSeconds % 60;

    $("timerDisplay").textContent =
      `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }

  $("timerStart").addEventListener("click", () => {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
      $("timerStart").textContent = "Продолжить";
      return;
    }

    if (timerSeconds <= 0) timerSeconds = 25 * 60;

    $("timerStart").textContent = "Пауза";

    timerInterval = setInterval(() => {
      timerSeconds--;
      updateTimer();

      if (timerSeconds <= 0) {
        clearInterval(timerInterval);
        timerInterval = null;
        $("timerStart").textContent = "Старт";
        showToast("Время фокуса закончилось!");
        alert("Отличная работа! Время фокуса завершено.");
      }
    }, 1000);
  });

  $("timerReset").addEventListener("click", () => {
    clearInterval(timerInterval);
    timerInterval = null;
    timerSeconds = 25 * 60;
    $("timerStart").textContent = "Старт";
    updateTimer();
  });

  // Полная очистка
  $("clearData").addEventListener("click", () => {
    if (!confirm("Удалить ВСЕ данные ORBIT HUB? Это действие нельзя отменить.")) {
      return;
    }

    data = {
      tasks: [],
      notes: [],
      goals: [],
      habits: [],
      links: []
    };

    save();
    showToast("Все данные удалены");
  });

  // Запуск приложения
  function renderAll() {
    renderStats();
    renderTasks();
    renderNotes();
    renderGoals();
    renderHabits();
    renderLinks();
  }

  if (window.Telegram?.WebApp) {
    window.Telegram.WebApp.ready();
    window.Telegram.WebApp.expand();
  }

  renderAll();
  updateTimer();

})();
