"use strict";
(() => {
  const $ = (s) => document.querySelector(s),
    main = $("main"),
    dialog = $("dialog");
  const paths = {
    lock: "M7 10V7a5 5 0 0 1 10 0v3M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2zM12 14v3",
    erase: "M9 5h11q2 0 2 2v10q0 2-2 2H9l-7-7zM11 9l6 6m0-6-6 6",
    enter: "M4 12h16m-7-7 7 7-7 7",
    search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6",
    alert: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v6m0 3v.1",
    home: "M3 11q0-1.6 1.3-2.6l6-4.8q1.7-1.4 3.4 0l6 4.8Q21 9.4 21 11v7q0 3-3 3h-3v-5q0-1.5-1.5-1.5h-3Q9 14.5 9 16v5H6q-3 0-3-3Z",
    cal: "M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM7 3v4m10-4v4M3 10h18M8 14h1m4 0h1m-6 3h1",
    task: "M8 5H6Q4 5 4 7v12q0 2 2 2h12q2 0 2-2V7q0-2-2-2h-2M10 3h4q2 0 2 2t-2 2h-4q-2 0-2-2t2-2ZM8 14l3 3 5-6",
    note: "M7 3h10q3 0 3 3v9l-6 6H7q-3 0-3-3V6q0-3 3-3ZM14 21v-4q0-2 2-2h4M8 8h8m-8 4h5",
    plus: "M5 12h14M12 5v14",
    close: "M6 6l12 12M6 18 18 6",
    settings:
      "M10 2h4l.7 2.5 2 .9 2.4-1 2.2 3.7-2 1.8v4.2l2 1.8-2.2 3.7-2.4-1-2 .9L14 22h-4l-.7-2.5-2-.9-2.4 1-2.2-3.7 2-1.8V9.9l-2-1.8 2.2-3.7 2.4 1 2-.9ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0",
    clock: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2",
    pin: "M19 10q0 5-7 12Q5 15 5 10a7 7 0 1 1 14 0M14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0",
    arrow: "M9 6l6 6-6 6",
    check: "M5 12l5 5L20 6",
    fix: "M9 3h12l-3 3-1 6 2 3H5l3-3 4-6ZM12 15l-4 7",
    math: "M5 7h6M8 4v6m6-3h6M5 14l6 6m-6 0 6-6m3 1h6m-6 4h6",
    book: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
    globe:
      "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18M12 3q-8 9 0 18 8-9 0-18",
    science: "M9 3h6m-5 0v7L4 20q0 1 1 1h14q1 0 1-1l-6-10V3M8 14h8",
    pen: "M4 16 17 3l4 4L8 20l-5 1ZM14 6l4 4",
  };
  const icon = (k) =>
    `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`;
  const esc = (v) =>
    String(v)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  const days = [
    "Понедельник",
    "Вторник",
    "Среда",
    "Четверг",
    "Пятница",
    "Суббота",
    "Воскресенье",
  ];
  const tabs = ["Сегодня", "Расписание", "ДЗ", "Заметки"];
  const pad = (n) => String(n).padStart(2, "0");
  const key = "posle-zvonka:" + location.pathname.replace(/index\.html$/, "");
  const blank = () => ({
    version: 1,
    theme: 0,
    lessons: [],
    tasks: [],
    notes: [],
  });
  const uid = () =>
    Date.now().toString(36) + Math.random().toString(36).slice(2);
  let now = new Date(),
    tab = 0,
    selected = (now.getDay() + 6) % 7,
    done = false,
    query = "",
    tomorrow = false,
    vault = null,
    saving = false,
    revision = null,
    preview = true,
    db,
    timer;
  function date(n = 0) {
    const d = new Date(now);
    d.setDate(d.getDate() + n);
    return [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join("-");
  }
  const pretty = (v) =>
    new Date(v + "T12:00").toLocaleDateString("ru", {
      day: "numeric",
      month: "long",
      ...(v.slice(0, 4) !== date().slice(0, 4) ? { year: "numeric" } : {}),
    });
  const subjects = [
    "Алгебра",
    "Русский язык",
    "Английский язык",
    "Физика",
    "История",
    "Литература",
    "Химия",
    "География",
  ];
  function demo() {
    const d = blank();
    for (let day = 0; day < 5; day++)
      ["08:30", "09:25", "10:30", "11:25", "12:30"].forEach((start, i) => {
        const j = (i + [2, 3, 1, 0, 0][day]) % 8;
        d.lessons.push({
          id: uid(),
          day,
          subject: subjects[j],
          room: String([204, 312, 215, 108, 301, 309, 105, 217][j]),
          start,
          end: ["09:15", "10:10", "11:15", "12:10", "13:15"][i],
        });
      });
    d.tasks = [
      "Решить уравнения № 312–315",
      "Упражнение 154, стр. 82",
      "Выучить слова из модуля 4",
      "Прочитать § 18, ответить на вопросы",
    ].map((title, i) => ({
      id: uid(),
      subject: subjects[i],
      title,
      details: "",
      due: date(i === 3 ? -1 : 0),
      done: false,
    }));
    d.notes = [
      {
        id: uid(),
        title: "Для проекта по истории",
        details:
          "Найти фотографии старого города и подготовить три вопроса для интервью.",
        pinned: true,
      },
    ];
    return d;
  }
  function valid(d) {
    const ids = new Set(),
      str = (s, max, optional = false) =>
        typeof s === "string" && s.length <= max && (optional || !!s.trim());
    const time = (s) =>
      typeof s === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
    function list(k, test) {
      return (
        Array.isArray(d[k]) &&
        d[k].every((x) => {
          if (
            !x ||
            !str(x.id, 64) ||
            !/^[a-z0-9-]+$/i.test(x.id) ||
            ids.has(x.id)
          )
            return false;
          ids.add(x.id);
          return test(x);
        })
      );
    }
    return (
      d?.version === 1 &&
      [0, 1, 2].includes(d.theme) &&
      list(
        "lessons",
        (x) =>
          str(x.subject, 80) &&
          str(x.room, 60, true) &&
          Number.isInteger(x.day) &&
          x.day >= 0 &&
          x.day < 7 &&
          time(x.start) &&
          time(x.end) &&
          x.start < x.end,
      ) &&
      list(
        "tasks",
        (x) =>
          str(x.subject, 80) &&
          str(x.title, 160) &&
          str(x.details, 10000, true) &&
          typeof x.done === "boolean" &&
          typeof x.due === "string" &&
          /^[1-9]\d{3}-\d\d-\d\d$/.test(x.due) &&
          new Date(x.due + "T00:00Z").toISOString().slice(0, 10) === x.due,
      ) &&
      list(
        "notes",
        (x) =>
          str(x.title, 160) &&
          str(x.details, 10000, true) &&
          typeof x.pinned === "boolean",
      )
    );
  }
  function toast(msg, undo) {
    clearTimeout(timer);
    const t = $("#toast");
    t.hidden = false;
    t.textContent = msg;
    if (undo) {
      t.insertAdjacentHTML("beforeend", " · <button>Отменить</button>");
      t.querySelector("button").onclick = () => {
        t.hidden = true;
        undo();
      };
    }
    timer = setTimeout(() => (t.hidden = true), 5500);
  }
  async function commit(next) {
    if (saving || !vault) return false;
    const session = vault;
    saving = true;
    try {
      if (!valid(next)) throw Error();
      const encrypted = JSON.stringify(await session.seal(next));
      if (localStorage.getItem(key) !== revision) {
        lock();
        message("Данные изменились. Войдите снова.", true);
        return false;
      }
      localStorage.setItem(key, encrypted);
      if (vault !== session) return false;
      revision = encrypted;
    } catch {
      const msg = "Не удалось сохранить. Проверьте данные и доступное место.";
      if (dialog.open) $("#error").textContent = msg;
      else toast(msg);
      return false;
    } finally {
      saving = false;
    }
    db = next;
    preview = false;
    $("#toast").hidden = true;
    render();
    return true;
  }
  function change(fn) {
    const next = JSON.parse(JSON.stringify(db));
    fn(next);
    return commit(next);
  }
  const byDay = (i) =>
    db.lessons
      .filter((x) => x.day === i)
      .sort((a, b) => a.start.localeCompare(b.start));
  const tasks = (state) =>
    db.tasks
      .filter((x) => x.done === state)
      .sort((a, b) => a.due.localeCompare(b.due));
  function color(s) {
    const i = subjects.indexOf(s);
    return i < 0 ? s.length % 5 : [0, 1, 2, 3, 4, 1, 3, 2][i];
  }
  const empty = (msg, action, label) =>
    `<div class="card empty"><span class="symbol">${icon({ lessons: "cal", tasks: "task", notes: "note" }[action])}</span>${msg}<button class="primary" data-a="${action}">${icon("plus")}${label}</button></div>`;
  function task(x) {
    const late = !x.done && x.due < date();
    return `<div class="card task"><button class="tick" aria-label="${x.done ? "Вернуть к сдаче" : "Отметить выполненным"} — ${esc(x.title)}" aria-pressed="${x.done}" data-a="tick" data-id="${x.id}"><span>${x.done ? icon("check") : ""}</span></button>
 <button class="body" data-a="tasks" data-id="${x.id}"><span class="text"><span class="tag c${color(x.subject)}">${esc(x.subject)}</span><strong>${esc(x.title)}</strong>${tab && x.details ? `<small>${esc(x.details)}</small>` : ""}</span><span class="due ${late ? "late" : ""}">${icon(late ? "alert" : "cal")}${late ? "Просрочено" : x.due === date() ? "Сегодня" : x.due === date(1) ? "Завтра" : pretty(x.due)}</span></button></div>`;
  }
  function lesson(x, grid = false, focus = false) {
    const c = color(x.subject);
    return `<button class="lesson ${focus ? "next" : ""} ${grid ? "card gridlesson" : ""}" data-a="lessons" data-id="${x.id}"><span class="tile c${c}">${icon(["math", "pen", "globe", "science", "book"][c])}</span><span class="subject">${esc(x.subject)}<small>${x.room ? "Каб. " + esc(x.room) : "Без кабинета"}</small></span><span class="time">${x.start} – ${x.end}</span></button>`;
  }
  function today(i) {
    const hm = pad(now.getHours()) + ":" + pad(now.getMinutes());
    let offset = tomorrow ? 1 : 0,
      list = byDay((i + offset) % 7),
      free = !list.length,
      x = tomorrow ? list[0] : list.find((l) => l.end > hm);
    while (!x && offset < 7) {
      offset++;
      list = byDay((i + offset) % 7);
      x = list[0];
    }
    const when = offset === 1 ? "Завтра" : pretty(date(offset)),
      due = tasks(false)
        .filter((t) => (tomorrow ? t.due === date(1) : t.due <= date()))
        .sort((a, b) => b.due.localeCompare(a.due));
    const current = !offset && x.start <= hm;
    const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
    const remaining = offset
      ? 0
      : minutes(current ? x.end : x.start) - minutes(hm);
    const countdown =
      remaining > 0 && remaining <= 60
        ? " · " + (current ? "осталось " : "через ") + remaining + " мин"
        : "";
    const noClass = tomorrow ? "Завтра уроков нет" : "Сегодня уроков нет";
    const status = free
      ? noClass
      : tomorrow
        ? "Первый урок"
        : offset
          ? "Следующий урок · " + when.toLowerCase()
          : (current ? "Сейчас идёт" : "Следующий урок") + countdown;
    const rosterTitle = !offset
      ? "Уроки сегодня"
      : offset === 1
        ? "Уроки завтра"
        : "Уроки · " + when;
    return `<section class="hero"><div>${
      x
        ? `<span class="status"><i></i>${status}</span>
 <h2>${esc(x.subject)}</h2><div class="info">${free ? `<span>${when}</span>` : ""}<span>${icon("clock")}${x.start} – ${x.end}</span>${x.room ? `<span>${icon("pin")}Каб. ${esc(x.room)}</span>` : ""}</div>`
        : `<h2>${noClass}</h2><button data-a="lessons" data-n="${(i + Number(tomorrow)) % 7}">Добавить урок</button>`
    }</div></section>
 <div class="columns"><section><div class="row"><h2>Домашние задания ${due.length ? `<b>${due.length}</b>` : ""}</h2><button data-a="tab" data-n="2">Все ДЗ ${icon("arrow")}</button></div>
 ${due.map(task).join("") || empty(tomorrow ? "На завтра заданий нет" : "На сегодня заданий нет", "tasks", "Добавить ДЗ")}</section>
 <section><div class="row"><h2>${x ? rosterTitle : tomorrow ? "Уроки завтра" : "Уроки сегодня"}</h2><button data-a="tab" data-n="1">Расписание ${icon("arrow")}</button></div>
 ${x ? '<div class="card roster">' + list.map((l) => lesson(l, false, l === x)).join("") + "</div>" : empty("Расписание пока пустое", "lessons", "Добавить урок")}</section></div>`;
  }
  function schedule(i) {
    return (
      '<div class="week">' +
      days
        .map(
          (d, j) =>
            `<div class="day ${j === selected ? "selected" : ""}"><button data-a="day" data-n="${j}" aria-label="${d}" aria-pressed="${j === selected}" ${j === i ? 'aria-current="date"' : ""}>${["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"][j]} <strong>${+date(j - i).slice(-2)}</strong></button><div class="entries">${
              byDay(j)
                .map((x) => lesson(x, true))
                .join("") || "<small>Уроков нет</small>"
            }<button data-a="lessons" data-n="${j}" aria-label="Добавить урок, ${d}">${icon("plus")} Урок</button></div></div>`,
        )
        .join("") +
      "</div>"
    );
  }
  function notes() {
    const n = db.notes
      .filter((x) =>
        (x.title + " " + x.details)
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
      )
      .sort((a, b) => b.pinned - a.pinned);
    return (
      n
        .map(
          (x) =>
            `<article class="card"><button class="body" data-a="notes" data-id="${x.id}"><strong>${esc(x.title)}</strong><small>${esc(x.details)}</small></button><button data-a="fix" data-id="${x.id}" aria-label="${x.pinned ? "Открепить" : "Закрепить"}" aria-pressed="${x.pinned}">${icon("fix")}</button></article>`,
        )
        .join("") ||
      empty(
        query ? "Ничего не найдено" : "Заметок пока нет",
        "notes",
        "Создать заметку",
      )
    );
  }

  const dark = matchMedia("(prefers-color-scheme: dark)");
  function theme() {
    const night = db?.theme === 2 || (!db?.theme && dark.matches);
    document.documentElement.classList.toggle("dark", night);
    $("meta[name=theme-color]").content = night ? "#11121C" : "#F5F5FA";
  }
  dark.addEventListener("change", theme);
  function render() {
    if (!db) return;
    theme();
    const dueCount = db.tasks.filter((t) => !t.done && t.due <= date()).length;
    const badge = $("#dueCount");
    badge.hidden = !dueCount;
    badge.textContent = dueCount > 99 ? "99+" : dueCount;
    badge.parentElement.setAttribute(
      "aria-label",
      dueCount ? "ДЗ, к сдаче сегодня или раньше: " + dueCount : "ДЗ",
    );
    $("#welcome").hidden = !preview;
    const i = (now.getDay() + 6) % 7;
    moveLens(tab);
    document
      .querySelectorAll("nav button")
      .forEach((b, j) => b.setAttribute("aria-pressed", j === tab));
    main.dataset.tab = tab;
    main.classList.toggle("tomorrow", tab === 0 && tomorrow);
    main.innerHTML =
      `<div class="title"><h1>${tab === 0 && tomorrow ? "Завтра" : tabs[tab]}</h1>${tab === 0 ? `<span class="date">${icon("cal")}${days[(i + Number(tomorrow)) % 7]}, ${pretty(date(Number(tomorrow)))}</span><button class="dayFlip" data-a="flip">${tomorrow ? icon("arrow") + "Сегодня" : "Завтра" + icon("arrow")}</button>` : `<button data-a="${["", "lessons", "tasks", "notes"][tab]}">${icon("plus")}${["", "Добавить урок", "Добавить ДЗ", "Создать заметку"][tab]}</button>`}</div>` +
      [
        () => today(i),
        () => schedule(i),
        () =>
          `<div class="filters">${["К сдаче", "Готово"].map((l, j) => `<button aria-pressed="${done === !!j}" data-a="filter" data-n="${j}">${l}</button>`).join("")}</div>` +
          (tasks(done).map(task).join("") ||
            empty(
              done ? "Выполненных заданий пока нет" : "Заданий пока нет",
              "tasks",
              "Добавить ДЗ",
            )),
        () =>
          `<div class="search">${icon("search")}<input type="search" aria-label="Поиск по заметкам" placeholder="Поиск по заметкам" value="${esc(query)}"></div><div id="results">${notes()}</div>`,
      ][tab]();
    if (tab === 3)
      $("input[type=search]").oninput = (e) => {
        query = e.target.value;
        $("#results").innerHTML = notes();
      };
  }
  const labels = {
    lessons: "Добавить урок",
    tasks: "Записать ДЗ",
    notes: "Создать заметку",
  };
  const menu = (a, l, k = "") =>
    `<button class="option" data-a="${a}">${k ? icon(k) : ""}${l}${icon("arrow")}</button>`;
  function sheet(title, body, save = "", fn) {
    dialog.innerHTML = `<form><div class="sheethead glass"><h2 id="heading">${title}</h2><button type="button" class="round" data-a="close" aria-label="Закрыть">${icon("close")}</button></div><div class="fields">${body}</div><div id="error" role="alert"></div>${save ? `<footer><button class="primary">${save}</button></footer>` : ""}</form>`;
    dialog.querySelectorAll("[data-a]").forEach((b) => (b.type = "button"));
    $("form").onsubmit = (e) => {
      e.preventDefault();
      if (fn) fn(new FormData(e.target));
    };
    if (!dialog.open) dialog.showModal();
    fit();
    $(".fields").scrollTop = 0;
    $(".sheethead button").focus({ preventScroll: true });
  }
  function fit() {
    const v = window.visualViewport;
    if (v && dialog.open) {
      dialog.style.setProperty("--vh", v.height + "px");
      dialog.style.top = v.offsetTop + "px";
    }
  }
  window.visualViewport?.addEventListener("resize", fit);
  window.visualViewport?.addEventListener("scroll", fit);
  function edit(k, id, n) {
    const x = db[k].find((l) => l.id === id) || {};
    const field = (
      name,
      label,
      type = "text",
      max = 80,
      value = "",
      optional = false,
    ) =>
      `<label>${label}<input name="${name}" type="${type}" maxlength="${max}" value="${esc(x[name] ?? value)}" ${optional ? "" : "required"} ${name === "subject" ? 'list="subjects"' : ""} ${type === "date" ? 'min="1000-01-01" max="9999-12-31"' : ""}></label>`;
    let html =
      k === "notes"
        ? ""
        : field("subject", "Предмет") +
          '<datalist id="subjects">' +
          [...new Set([...db.lessons.map((l) => l.subject), ...subjects])]
            .map((s) => `<option value="${esc(s)}"></option>`)
            .join("") +
          "</datalist>";
    if (k === "lessons")
      html +=
        `<label>День недели<select name="day">${days.map((d, i) => `<option value="${i}" ${(x.day ?? n ?? selected) === i ? "selected" : ""}>${d}</option>`).join("")}</select></label><div class="pair">${field("start", "Начало", "time", 8, "08:30") + field("end", "Конец", "time", 8, "09:15")}</div>` +
        field("room", "Кабинет", "text", 60, "", true);
    else
      html +=
        field("title", k === "tasks" ? "Название" : "Заголовок", "text", 160) +
        `<label>${k === "tasks" ? "Подробности" : "Текст"}<textarea maxlength="10000" name="details" rows="4">${esc(x.details || "")}</textarea></label>` +
        (k === "tasks"
          ? field(
              "due",
              "Дата сдачи",
              "date",
              10,
              date(Number(tab === 0 && tomorrow)),
            )
          : "");
    if (id) html += '<button class="danger" data-a="delete">Удалить</button>';
    sheet(id ? "Редактировать" : labels[k], html, "Сохранить", async (fd) => {
      const item = {
        id: id || uid(),
        ...Object.fromEntries([...fd].map(([a, b]) => [a, b.trim()])),
      };
      if (k === "lessons") {
        item.day = +item.day;
        if (item.start >= item.end) {
          $("#error").textContent = "Конец урока должен быть позже начала.";
          return;
        }
      } else if (k === "tasks") item.done = x.done ?? false;
      else item.pinned = x.pinned ?? false;
      if (item.subject === "" || item.title === "") {
        $("#error").textContent = "Заполните обязательные поля.";
        return;
      }
      if (
        await change((d) => {
          if (id) d[k][d[k].findIndex((y) => y.id === id)] = item;
          else d[k].unshift(item);
        })
      ) {
        dialog.close();
        if (k === "lessons") selected = item.day;
        if (k === "tasks") done = item.done;
        if (k === "notes") query = "";
        render();
        toast("Сохранено");
      }
    });
    $("form").dataset.kind = k;
    if (id) $("form").dataset.record = id;
    if (id)
      $("[data-a=delete]").onclick = async () => {
        if (
          confirm("Удалить запись?") &&
          (await change((d) => (d[k] = d[k].filter((y) => y.id !== id))))
        )
          dialog.close();
      };
  }
  function settings() {
    sheet(
      "Настройки",
      `<label>Тема<select id="theme">${["Как в системе", "Светлая", "Тёмная"].map((s, i) => `<option ${db.theme === i ? "selected" : ""}>${s}</option>`).join("")}</select></label>
 <h3>Резервная копия</h3><p>Записи и новые копии зашифрованы. Синхронизации между устройствами нет.</p>${menu("export", "Экспорт в JSON") + menu("import", "Импорт из JSON")}<input type="file" hidden accept=".json,application/json" id="file">`,
    );
    $("#theme").onchange = (e) => {
      const value = e.target.selectedIndex;
      if (preview) {
        db.theme = value;
        theme();
        return;
      }
      change((d) => (d.theme = value));
    };
    $("#file").onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      e.target.value = "";
      try {
        const d = await vault.read(JSON.parse(await file.text()));
        if (!valid(d)) throw Error();
        if (
          dialog.open &&
          $("#file") === e.target &&
          confirm(
            `Заменить все записи и настройки? В копии уроков — ${d.lessons.length}, заданий — ${d.tasks.length}, заметок — ${d.notes.length}.`,
          ) &&
          (await commit(d))
        ) {
          dialog.close();
          query = "";
          done = false;
          render();
          toast("Копия загружена");
        }
      } catch {
        if ($("#file") === e.target)
          $("#error").textContent = "Некорректная копия. Данные не изменены.";
      }
    };
  }
  let switching = 0;
  // Follow a horizontal drag without cancelling a vertical page scroll.
  const nav = $("nav"),
    lens = $("#pill");
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let drag;
  function moveLens(n) {
    nav.style.setProperty("--tab", n);
    nav.style.setProperty("--skip", n >= 2 ? 1 : 0);
  }
  nav.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary || e.button !== 0 || reduceMotion.matches) return;
    drag = { id: e.pointerId, x: e.clientX, active: false };
  });
  nav.addEventListener("pointermove", (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    if (!drag.active && Math.abs(e.clientX - drag.x) < 6) return;
    if (!drag.active) {
      nav.setPointerCapture(e.pointerId);
      drag.active = true;
      nav.classList.add("dragging");
    }
    const targets = Array.from(nav.querySelectorAll("button"), (button) => {
      const rect = button.getBoundingClientRect();
      return rect.x + rect.width / 2;
    });
    const distances = targets.map((x) => Math.abs(x - e.clientX));
    drag.n = distances.indexOf(Math.min(...distances));
    const x = Math.min(targets[3], Math.max(targets[0], e.clientX));
    lens.style.transform = "translateX(" + (x - targets[0]) + "px)";
  });
  function endDrag(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const target = drag.active && e.type === "pointerup" ? drag.n : tab;
    drag = null;
    lens.style.removeProperty("transform");
    nav.classList.remove("dragging");
    moveLens(target);
    navigate(target);
  }
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"])
    nav.addEventListener(name, endDrag);
  nav.addEventListener("pointerleave", (e) => {
    if (!drag?.active) endDrag(e);
  });
  nav.addEventListener("keydown", (e) => {
    if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    e.preventDefault();
    const n = (+e.target.dataset.n + (e.key === "ArrowLeft" ? 3 : 1)) % 4;
    nav.querySelectorAll("button")[n].focus({ preventScroll: true });
    navigate(n);
  });
  for (const surface of [nav, $("#plus")]) {
    surface.addEventListener("pointermove", (e) => {
      if (reduceMotion.matches) return;
      const rect = surface.getBoundingClientRect();
      surface.style.setProperty(
        "--shine",
        ((e.clientX - rect.left) / rect.width) * 100 + "%",
      );
    });
    surface.addEventListener("pointerleave", () =>
      surface.style.removeProperty("--shine"),
    );
  }
  function navigate(n) {
    if (!db || (tab === n && !(n === 0 && tomorrow))) return;
    if (n === 0) tomorrow = false;
    if (n === 1 && tab === 0)
      selected = (now.getDay() + 6 + Number(tomorrow)) % 7;
    if (n === 2 && tab === 0) done = false;
    tab = n;
    moveLens(tab);
    const seq = ++switching;
    const motion = !reduceMotion.matches;
    if (motion) {
      lens.animate(
        [{ scale: "1 1" }, { scale: "1.14 .94" }, { scale: "1 1" }],
        260,
      );
      main.animate([{ opacity: 1 }, { opacity: 0 }], 80);
    }
    setTimeout(
      () => {
        if (seq !== switching) return;
        render();
        window.scrollTo(0, 0);
        if (motion)
          main.animate(
            [
              { opacity: 0, transform: "translateY(6px)" },
              { opacity: 1, transform: "none" },
            ],
            150,
          );
      },
      motion ? 78 : 0,
    );
  }
  document.addEventListener("click", async (e) => {
    if (!vault || !db || saving) return;
    const b = e.target.closest("button[data-a]");
    if (!b) return;
    const { a, id } = b.dataset,
      n = b.hasAttribute("data-n") ? +b.dataset.n : undefined;
    if (labels[a]) return edit(a, id, n);
    switch (a) {
      case "lock":
        lock(true);
        break;
      case "flip":
        tomorrow = !tomorrow;
        render();
        $(".dayFlip").focus({ preventScroll: true });
        break;
      case "close":
        dialog.close();
        break;
      case "demo":
        if (await commit(db)) toast("Демо загружено");
        break;
      case "blank":
        await commit({ ...blank(), theme: db.theme });
        break;
      case "settings":
        settings();
        break;
      case "export": {
        // Save only encrypted JSON, including when exporting the sample planner.
        const current = vault;
        const link = document.createElement("a");
        let backup;
        try {
          backup = await current.seal(db);
        } catch {
          if ($("#error"))
            $("#error").textContent = "Не удалось создать копию.";
          return;
        }
        if (current !== vault) return;
        link.download = "После звонка " + date() + ".json";
        link.href = URL.createObjectURL(
          new Blob([JSON.stringify(backup, null, 2)], {
            type: "application/json",
          }),
        );
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 60000);
        break;
      }
      case "import":
        $("#file").click();
        break;
      case "tab":
        navigate(n);
        break;
      case "day":
        selected = n;
        render();
        $("[data-a=day][aria-pressed=true]").focus({ preventScroll: true });
        break;
      case "filter":
        done = !!n;
        render();
        $(".filters [aria-pressed=true]").focus();
        break;
      case "plus":
        if (tab === 2) edit("tasks");
        else
          sheet(
            "Добавить",
            Object.keys(labels)
              .map((k, i) => menu(k, labels[k], ["cal", "task", "note"][i]))
              .join(""),
          );
        break;
      case "fix":
        change((d) => {
          const x = d.notes.find((v) => v.id === id);
          x.pinned = !x.pinned;
        });
        break;
      case "tick": {
        const value = !db.tasks.find((x) => x.id === id).done;
        const set = (v) =>
          change((d) => (d.tasks.find((x) => x.id === id).done = v));
        if (await set(value))
          toast(value ? "Выполнено" : "Возвращено к сдаче", () => set(!value));
        break;
      }
    }
  });
  $("nav").insertAdjacentHTML(
    "beforeend",
    tabs
      .map(
        (t, i) =>
          `<button data-a="tab" data-n="${i}">${icon(["home", "cal", "task", "note"][i])}${t}${i === 2 ? '<span id="dueCount" hidden></span>' : ""}</button>`,
      )
      .join(""),
  );
  $("#plus").innerHTML = icon("plus");
  $("[data-a=settings]").innerHTML = icon("settings");
  $("[data-a=lock]").innerHTML = icon("lock");
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });
  function refresh() {
    if (!db) return;
    const before = date();
    now = new Date();
    if (date() !== before) selected = (now.getDay() + 6) % 7;
    if (
      !dialog.open &&
      (tab === 0 || (date() !== before && tab !== 3)) &&
      !document.hidden
    )
      render();
  }
  setInterval(() => {
    if (new Date().getMinutes() !== now.getMinutes()) refresh();
  }, 10000);
  // Lock management below handles visibility changes.
  if ("serviceWorker" in navigator && location.protocol !== "file:")
    navigator.serviceWorker
      .register("./sw.js", { scope: "./" })
      .catch(() => toast("Офлайн-доступ пока недоступен"));

  // The planner starts hidden. Never render a record before a successful unlock.
  const gate = $("#gate"),
    planner = $("#planner"),
    promptLabel = $("#prompt");
  const attemptsKey = key + ":attempts",
    lockKey = key + ":lock";
  let draft = null;
  let pin = "",
    spare = false,
    checking = false,
    generation = 0,
    idleTimer,
    cooldownTimer,
    expires = 0;
  $(".appmark span").innerHTML = icon("lock");
  $("#pad").innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9, "erase", 0, "enter"]
    .map((k) =>
      typeof k === "number"
        ? `<button data-key="${k}">${k}</button>`
        : `<button data-key="${k}" aria-label="${k === "erase" ? "Стереть цифру" : "Войти"}">${icon(k)}</button>`,
    )
    .join("");

  function message(text, error = false) {
    promptLabel.textContent = text;
    promptLabel.classList.toggle("wrong", error);
  }
  function defaultMessage() {
    message(spare ? "Введите запасной код" : "Введите код доступа");
  }
  function drawPin() {
    $("#pins").innerHTML = Array.from(
      { length: spare ? 4 : 6 },
      (_, i) => `<i class="${i < pin.length ? "filled" : ""}"></i>`,
    ).join("");
    $("#backup").textContent = spare ? "Основной код" : "Запасной код";
    $('[data-key="enter"]').disabled = checking || ![4, 6].includes(pin.length);
    $('[data-key="erase"]').disabled = checking || !pin;
    gate.classList.toggle("checking", checking);
  }
  function attempts() {
    const raw = JSON.parse(localStorage.getItem(attemptsKey) || "null");
    return raw || { count: 0, until: 0 };
  }
  function cooldown() {
    clearTimeout(cooldownTimer);
    if (!planner.hidden) return false;
    const seconds = Math.ceil((attempts().until - Date.now()) / 1000);
    gate.classList.toggle("cooling", seconds > 0);
    if (seconds <= 0) return false;
    message("Повторите через " + seconds + " с", true);
    cooldownTimer = setTimeout(() => {
      if (!cooldown()) defaultMessage();
    }, 1000);
    return true;
  }
  function resetTimer() {
    if (!vault) return;
    clearTimeout(idleTimer);
    expires = Date.now() + 5 * 60000;
    idleTimer = setTimeout(() => lock(), 5 * 60000);
  }
  function lock(broadcast = false) {
    // Keep an unfinished edit only in this page, sealed before discarding the session.
    const form = dialog.querySelector("form[data-kind]");
    if (vault && dialog.open && form && !saving) {
      draft = vault
        .seal({
          kind: form.dataset.kind,
          id: form.dataset.record,
          tab,
          tomorrow,
          selected,
          done,
          values: Object.fromEntries(new FormData(form)),
          source: revision ? JSON.parse(revision).iv : null,
        })
        .catch(() => null);
    }
    generation++;
    checking = false;
    clearTimeout(idleTimer);
    clearTimeout(timer);
    switching++;
    pin = "";
    spare = false;
    vault = null;
    db = null;
    revision = null;
    query = "";
    tab = 0;
    tomorrow = false;
    done = false;
    drag = null;
    planner.hidden = true;
    document.body.classList.add("locked");
    if (dialog.open) dialog.close();
    dialog.replaceChildren();
    main.replaceChildren();
    $("#toast").hidden = true;
    $("#toast").replaceChildren();
    $("#dueCount").hidden = true;
    $("#dueCount").textContent = "";
    $("#dueCount").parentElement.removeAttribute("aria-label");
    nav.classList.remove("dragging");
    lens.style.removeProperty("transform");
    gate.hidden = false;
    window.scrollTo(0, 0);
    drawPin();
    defaultMessage();
    try {
      if (broadcast) localStorage.setItem(lockKey, uid());
      cooldown();
    } catch {
      message("Разрешите хранение данных в браузере.", true);
    }
  }
  async function unlock() {
    if (checking || ![4, 6].includes(pin.length)) return;
    const run = ++generation;
    checking = true;
    drawPin();
    message("Проверяем код…");
    try {
      const session = await openVault(pin);
      if (run !== generation) return;
      pin = "";
      if (!session) {
        const count = attempts().count + 1;
        const delay =
          count < 5 ? 0 : Math.min(300, 30 * 2 ** Math.floor((count - 5) / 2));
        localStorage.setItem(
          attemptsKey,
          JSON.stringify({ count, until: Date.now() + delay * 1000 }),
        );
        if (!cooldown()) message("Неверный код. Попробуйте ещё раз.", true);
        if (!reduceMotion.matches)
          $("#pins").animate(
            [0, -7, 7, -4, 4, 0].map((x) => ({
              transform: "translateX(" + x + "px)",
            })),
            260,
          );
        return;
      }
      localStorage.removeItem(attemptsKey);
      now = new Date();
      selected = (now.getDay() + 6) % 7;
      let saved = localStorage.getItem(key);
      const record = saved === null ? null : JSON.parse(saved);
      const contents = saved === null ? demo() : await session.read(record);
      if (!valid(contents)) throw Error();
      // Replace v1 in place only after successful validation and encryption.
      if (record?.version === 1) {
        const encrypted = JSON.stringify(await session.seal(contents));
        if (localStorage.getItem(key) !== saved) throw Error();
        localStorage.setItem(key, encrypted);
        saved = encrypted;
      }
      const sealedDraft = await draft;
      const resume = sealedDraft
        ? await session.read(sealedDraft).catch(() => null)
        : null;
      if (run !== generation || document.hidden) return;
      if (localStorage.getItem(key) !== saved) throw Error();
      draft = null;
      const canRestore =
        resume &&
        resume.source === (saved ? JSON.parse(saved).iv : null) &&
        (!resume.id ||
          contents[resume.kind].some((item) => item.id === resume.id));
      if (canRestore) ({ tab, tomorrow, selected, done } = resume);
      preview = saved === null;
      revision = saved;
      db = contents;
      vault = session;
      render();
      resetTimer();
      planner.hidden = false;
      gate.hidden = true;
      document.body.classList.remove("locked");
      if (canRestore) {
        edit(resume.kind, resume.id);
        for (const [name, value] of Object.entries(resume.values))
          $("form").elements.namedItem(name).value = value;
      }
      if (!reduceMotion.matches)
        planner.animate([{ opacity: 0.4 }, { opacity: 1 }], 220);
    } catch {
      if (run === generation) {
        vault = null;
        db = null;
        message(
          "Не удалось открыть хранилище. Проверьте доступ к данным.",
          true,
        );
      }
    } finally {
      if (run === generation) {
        pin = "";
        checking = false;
        drawPin();
      }
    }
  }
  function press(k) {
    if (gate.hidden || checking || saving || !globalThis.crypto?.subtle) return;
    try {
      if (cooldown()) return;
    } catch {
      message("Разрешите хранение данных в браузере.", true);
      return;
    }
    defaultMessage();
    if (k === "enter") return unlock();
    if (k === "erase") pin = pin.slice(0, -1);
    if (k === "backup") {
      spare = !spare;
      pin = "";
      defaultMessage();
    }
    if (k === "clear") pin = "";
    if (/^\d$/.test(k)) pin += k;
    drawPin();
    if (pin.length === (spare ? 4 : 6)) unlock();
  }
  $("#pad").onclick = (e) => {
    const button = e.target.closest("[data-key]");
    if (button) press(button.dataset.key);
  };
  $("#backup").onclick = () => press("backup");
  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (gate.hidden) return;
    if (e.key === "Enter" && (!pin || e.target.closest("button:focus-visible")))
      return;
    const k = /^\d$/.test(e.key)
      ? e.key
      : {
          Backspace: "erase",
          Delete: "erase",
          Escape: "clear",
          Enter: "enter",
        }[e.key];
    if (k) {
      e.preventDefault();
      if (!e.repeat) press(k);
    }
  });
  for (const event of ["pointerdown", "keydown", "input", "scroll"]) {
    document.addEventListener(
      event,
      () => {
        if (!vault) return;
        if (Date.now() >= expires) lock();
        else resetTimer();
      },
      { capture: true, passive: true },
    );
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) lock();
  });
  window.addEventListener("pagehide", () => lock());
  window.addEventListener("storage", (e) => {
    if (e.key === lockKey || (vault && (e.key === key || e.key === null)))
      lock();
    if (e.key === attemptsKey && !gate.hidden) cooldown();
  });
  theme();
  lock();
  if (!globalThis.crypto?.subtle)
    message(
      "Для входа нужен Web Crypto. Откройте сайт через HTTPS или localhost.",
      true,
    );
})();
