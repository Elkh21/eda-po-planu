"use strict";

const stages = ["Параметры", "КБЖУ", "Бюджет", "Меню", "Покупки"];
const weekdays = [["Пн","Понедельник"], ["Вт","Вторник"], ["Ср","Среда"],
  ["Чт","Четверг"], ["Пт","Пятница"], ["Сб","Суббота"], ["Вс","Воскресенье"]];
const mealNames = ["Завтрак", "Обед", "Ужин"];
const numberFormat = new Intl.NumberFormat("ru-RU", {maximumFractionDigits:0});
const currencyFormat = new Intl.NumberFormat("ru-RU", {
  style:"currency", currency:"RUB", maximumFractionDigits:0,
});
const n = number => numberFormat.format(number);
const rub = number => currencyFormat.format(number);
const home = document.querySelector("#home");
const workspace = document.querySelector("#workspace");
const progress = document.querySelector("#progress");
const stage = document.querySelector("#stage");
const dialog = document.querySelector("#meal-dialog");
const announcement = document.querySelector("#announcement");

const state = {
  step: -1,
  profile: {age:"", height:"", weight:"", sex:"", activity:"", goal:"maintain"},
  budget: "",
  excluded: [],
  target: null,
  plans: [],
  planIndex: 0,
  day: 0,
  checked: new Set(),
};

function metrics(values) {
  const labels = ["Калории", "Белки", "Жиры", "Углеводы"];
  return `<dl class="metrics">${metricKeys.map((key, index) =>
    `<div><dt>${labels[index]}</dt><dd>${n(values[key])} <small>${index === 0 ? "ккал" : "г"}</small></dd></div>`,
  ).join("")}</dl>`;
}

function focusById(id) {
  document.getElementById(id)?.focus({preventScroll:true});
}

function status(message) {
  announcement.textContent = message;
}

function panel(title, intro = "") {
  return `<h1 class="stage-title" id="stage-title" tabindex="-1">${title}</h1>
    ${intro ? `<p class="intro">${intro}</p>` : ""}`;
}

function actions(next, backStep, nextAction = "next") {
  return `<div class="actions">
    ${backStep >= 0 ? `<button type="button" class="button button-outline" data-action="step" data-step="${backStep}">Назад</button>` : ""}
    ${next ? `<button ${nextAction === "submit" ? 'type="submit"' : `type="button" data-action="${nextAction}"`} class="button button-primary">${next}</button>` : ""}
  </div>`;
}

function getMaxStep() {
  if (state.plans.length) return 4;
  return state.target ? 2 : 0;
}

function showStep(step, focus = true) {
  state.step = step;
  home.hidden = step !== -1;
  workspace.hidden = step === -1;
  if (step === -1) return;
  const max = getMaxStep();
  progress.innerHTML = `<ol class="steps">${stages.map((label, index) => {
    if (index === step) return `<li><span aria-current="step">${label}</span></li>`;
    if (index > max) return `<li><span>${label}</span></li>`;
    return `<li><button type="button" data-action="step" data-step="${index}">${label}</button></li>`;
  }).join("")}</ol>`;
  stage.innerHTML = [profileForm, targetPreview, budgetForm, menuView, basketView][step]();
  if (focus) {
    focusById("stage-title");
    window.scrollTo({top:0, behavior:"instant"});
  }
}

function renderNumberField(name, label, value, min, max, placeholder, step = 1) {
  return `<label class="field">${label}
    <input required name="${name}" type="number" inputmode="${step === 1 ? "numeric" : "decimal"}"
      min="${min}" max="${max}" step="${step}" value="${value}" placeholder="${placeholder}">
  </label>`;
}

function profileForm() {
  const {age, height, weight, sex, activity, goal} = state.profile;
  return `<section class="panel">
    ${panel("Расчёт КБЖУ", "Укажи параметры, чтобы оценить дневной ориентир для твоей цели. Калькулятор рассчитан на взрослых.")}
    <form id="profile-form" autocomplete="off">
      <div class="form-grid">
        ${renderNumberField("age", "Возраст, лет", age, 18, 90, "Например, 27…")}
        ${renderNumberField("height", "Рост, см", height, 120, 230, "Например, 178…")}
        ${renderNumberField("weight", "Вес, кг", weight, 35, 250, "Например, 74…", 0.1)}
      </div>
      <div class="form-grid two-column">
        <label class="field">Пол для расчёта
          <select required name="sex">
            <option value="">Выбери вариант</option>
            <option value="female" ${sex === "female" ? "selected" : ""}>Женский</option>
            <option value="male" ${sex === "male" ? "selected" : ""}>Мужской</option>
          </select>
        </label>
        <label class="field">Физическая активность
          <select required name="activity" aria-describedby="activity-tip">
            <option value="">Выбери уровень</option>
            ${activityLevels.map(([id, label]) => `<option value="${id}" ${activity === id ? "selected" : ""}>${label}</option>`).join("")}
          </select>
        </label>
      </div>
      <p class="muted" id="activity-tip">${activityLevels.find(([id]) => id === activity)?.[2] || "Учитывай повседневное движение и тренировки."}</p>
      <fieldset class="choice-row"><legend>Цель</legend>
        <div class="choices">${Object.entries(goals).map(([id, item]) =>
          `<label class="choice"><input type="radio" name="goal" value="${id}" ${id === goal ? "checked" : ""}>${item.label}</label>`,
        ).join("")}</div>
      </fieldset>
      <p class="error" id="profile-error" role="alert" tabindex="-1"></p>
      ${actions("Рассчитать КБЖУ", -1, "submit")}
    </form>
  </section>`;
}

function targetPreview() {
  return `<section class="panel">
    ${panel("Твой дневной ориентир", `Цель — ${goals[state.profile.goal].label.toLowerCase()}. Для поддержания веса расчёт даёт около ${n(state.target.maintenance)} ккал в день.`)}
    ${metrics(state.target)}
    <details class="method">
      <summary>Как рассчитаны цифры</summary>
      <p>Оцениваем расход в покое по формуле Миффлина — Сан Жеора и учитываем активность. В прототипе для снижения и набора веса применяем поправку −10% и +10% соответственно. Белки, жиры и углеводы распределяем в пределах общих диапазонов для взрослых.</p>
      <p>Результат приблизительный. Калькулятор рассчитан на взрослых вне беременности и грудного вскармливания.</p>
      <p><a href="https://pubmed.ncbi.nlm.nih.gov/2305711/?dopt=Abstract" target="_blank" rel="noopener noreferrer">Формула</a> ·
        <a href="https://www.efsa.europa.eu/sites/default/files/2017_09_DRVs_summary_report.pdf#page=22" target="_blank" rel="noopener noreferrer">Уровни активности</a> ·
        <a href="https://www.canada.ca/en/health-canada/services/food-nutrition/healthy-eating/dietary-reference-intakes/tables/reference-values-macronutrients.html" target="_blank" rel="noopener noreferrer">Диапазоны БЖУ</a></p>
    </details>
    ${actions("Указать бюджет и вкусы", 0)}
  </section>`;
}

function budgetForm() {
  return `<section class="panel">
    ${panel("Бюджет и предпочтения", "Задай бюджет на 7 дней для одного человека. Из выбранных ограничений подберём блюда и варианты замены.")}
    <form id="budget-form" autocomplete="off">
      <div class="form-grid two-column">
        ${renderNumberField("budget", "Бюджет на неделю, ₽", state.budget, 1, 100000, "Например, 3 500…")}
      </div>
      <fieldset><legend>Какие продукты исключить?</legend>
        <div class="choices">${exclusions.map(([id, label]) =>
          `<label class="choice"><input type="checkbox" name="excluded" value="${id}" ${state.excluded.includes(id) ? "checked" : ""}>${label}</label>`,
        ).join("")}</div>
      </fieldset>
      <p class="error" id="budget-error" role="alert" tabindex="-1"></p>
      ${actions("Подобрать меню", 1, "submit")}
    </form>
  </section>`;
}

function getPlan() {
  return state.plans[state.planIndex];
}

function budgetNote(total) {
  const difference = state.budget - total;
  return difference < 0
    ? `<p class="notice warn">На ${rub(-difference)} выше бюджета. Можно выбрать более экономное блюдо или изменить бюджет.</p>`
    : `<p class="notice">${difference ? `В пределах бюджета, запас ${rub(difference)}.` : "Столько и было запланировано."}</p>`;
}

function menuView() {
  const plan = getPlan();
  const daily = plan.days[state.day];
  return `<section class="panel">
    ${panel("Меню на неделю", "Сравни варианты по стоимости. Открой любой день, чтобы посмотреть порции или заменить блюдо.")}
    <div class="plan-choices" role="group" aria-label="Варианты меню">
      ${state.plans.map((option, index) => `<button type="button" id="plan-${index}" class="button plan-choice"
        data-action="plan" data-index="${index}" aria-pressed="${index === state.planIndex}">
        <span>${option.name}</span><span>${rub(option.cost)}</span></button>`).join("")}
    </div>
    ${budgetNote(plan.cost)}
    <h2 class="sheet-heading">Среднее за день</h2>
    <p class="muted">Цель ${n(state.target.kcal)} ккал · Б ${n(state.target.protein)} г · Ж ${n(state.target.fat)} г · У ${n(state.target.carbs)} г</p>
    ${metrics(sumNutrition(plan.days.flat(), 7))}
    <div class="days" role="group" aria-label="Дни недели">
      ${weekdays.map(([short, full], index) => `<button type="button" id="day-${index}"
        aria-label="${full}" aria-pressed="${index === state.day}" data-action="day" data-index="${index}">${short}</button>`).join("")}
    </div>
    <h2 class="sheet-heading">${weekdays[state.day][1]}</h2>
    <ul class="meal-list">
      ${daily.map((meal, slot) => `<li class="meal-row">
        <div><p class="meal-slot">${mealNames[slot]}</p><h3>${meal.name}</h3>
          <p class="muted">${n(meal.nutrition.kcal)} ккал · ${n(meal.nutrition.protein)} г белка</p></div>
        <div class="meal-actions">
          <button type="button" class="button button-quiet" data-action="recipe" id="recipe-${slot}" data-slot="${slot}" aria-label="Рецепт: ${meal.name}">Рецепт</button>
          <button type="button" class="button button-outline" data-action="replace" id="replace-${slot}" data-slot="${slot}" aria-label="Заменить блюдо: ${meal.name}">Заменить</button>
        </div></li>`).join("")}
    </ul>
    ${actions("К списку покупок", 2)}
  </section>`;
}

function basketView() {
  const {items, total} = makeBasket(getPlan().days);
  const groups = [...new Set(items.map(item => item.group))].sort((a,b) => a.localeCompare(b, "ru"));
  return `<section class="panel">
    <div class="basket-head">
      <div>${panel("Список покупок", "Собрали продукты из всех блюд. Покупки можно отмечать галочкой.")}</div>
      <div class="basket-price">≈ ${rub(total)}</div>
    </div>
    ${budgetNote(total)}
    <p class="muted">В сумме учтены целые упаковки. Цены демонстрационные.</p>
    <div class="basket-list">${groups.map(group =>
      `<section class="basket-section"><h3>${group}</h3><ul class="basket-list">
      ${items.filter(item => item.group === group).map(item =>
        `<li class="basket-item">
          <label><input type="checkbox" name="grocery" value="${item.id}" ${state.checked.has(item.id) ? "checked" : ""}>
            <span><span class="item-name">${item.name}</span><small>Нужно ${n(item.grams)} г · купить ${n(item.packs)} × ${n(item.pack)} г</small></span>
          </label>
          <strong>${rub(item.cost)}</strong>
        </li>`,
      ).join("")}</ul></section>`,
    ).join("")}</div>
    ${actions("", 3)}
  </section>`;
}

function persistForm(form) {
  if (!form) return;
  const values = new FormData(form);
  if (form.id === "profile-form") {
    const profile = Object.fromEntries(values);
    if (JSON.stringify(profile) !== JSON.stringify(state.profile)) {
      state.profile = profile;
      state.target = null;
      state.plans = [];
    }
  }
  if (form.id === "budget-form") {
    const budget = values.get("budget");
    const excluded = values.getAll("excluded");
    if (budget !== state.budget || excluded.join() !== state.excluded.join()) {
      state.budget = budget;
      state.excluded = excluded;
      state.plans = [];
    }
  }
}

function buildPlan() {
  state.plans = makePlans(state.target, Number(state.budget), getAllowedRecipes(state.excluded));
  state.planIndex = 0;
  state.day = 0;
  state.checked.clear();
}

function showError(id, message) {
  document.getElementById(id).textContent = message;
  focusById(id);
}

stage.addEventListener("submit", event => {
  event.preventDefault();
  const form = event.target;
  persistForm(form);
  if (form.id === "profile-form") {
    const {height, weight, goal} = state.profile;
    const bmi = weight / ((height / 100) ** 2);
    const target = calculateTarget(state.profile);
    if (target.kcal < 1000) {
      showError("profile-error", "Получилась слишком низкая оценка для недельного меню. Проверь рост, вес и уровень активности.");
      return;
    }
    if (goal === "loss" && bmi < 18.5) {
      showError("profile-error", "Для этих параметров прототип не предлагает снижение калорий. Проверь данные или выбери цель «Поддерживать вес».");
      return;
    }
    state.target = target;
    showStep(1);
  } else {
    if (!state.plans.length) buildPlan();
    if (!state.plans.length) {
      showError("budget-error", "В каталоге мало блюд для такого набора ограничений. Измени ограничения, чтобы увидеть недельное меню.");
      return;
    }
    showStep(3);
  }
});

stage.addEventListener("change", event => {
  if (event.target.name === "grocery") {
    if (event.target.checked) state.checked.add(event.target.value);
    else state.checked.delete(event.target.value);
  }
  if (event.target.name === "activity") {
    const description = activityLevels.find(([id]) => id === event.target.value);
    document.getElementById("activity-tip").textContent = description?.[2] || "Учитывай повседневное движение и тренировки.";
  }
});

function openMeal(slot, editing) {
  const plan = getPlan();
  const meal = plan.days[state.day][slot];
  const title = editing ? `Замена · ${mealNames[slot].toLowerCase()}` : meal.name;
  let content = `<p>${meal.directions}</p><ul class="ingredients">${Object.entries(meal.ingredients).map(([id, grams]) =>
    `<li>${products[id][0]} — ${n(grams)} г</li>`,
  ).join("")}</ul><p class="muted">Количество указано до приготовления.</p>`;
  if (editing) {
    const type = slot === 0 ? "breakfast" : "main";
    const options = getAllowedRecipes(state.excluded)
      .filter(id => id !== meal.id && recipes[id][1] === type)
      .map(id => {
        const replacement = getMeal(id, slot, state.target);
        const cost = makeBasket(changeMeal(plan.days, state.day, slot, replacement)).total;
        const kcal = Math.round(replacement.nutrition.kcal - meal.nutrition.kcal);
        const [protein, fat, carbs] = ["protein", "fat", "carbs"].map(key =>
          Math.round(replacement.nutrition[key] - meal.nutrition[key]),
        );
        return {id, replacement, cost, kcal, protein, fat, carbs};
      })
      .sort((a, b) => Math.abs(a.protein) - Math.abs(b.protein) || a.cost - b.cost);
    content = options.length ? `<p class="muted">Изменения КБЖУ за день и суммы покупок за неделю.</p>
      <ul class="option-list">${options.map(({id, replacement, cost, kcal, protein, fat, carbs}) => {
        const delta = value => value === 0 ? "0" : `${value > 0 ? "+" : "−"}${n(Math.abs(value))}`;
        return `<li class="option-row"><div><h3>${replacement.name}</h3>
          <p class="muted">${delta(kcal)} ккал · Б ${delta(protein)} г · Ж ${delta(fat)} г · У ${delta(carbs)} г<br>Корзина ${rub(cost)} (${delta(cost - plan.cost)} ₽)</p></div>
          <button type="button" class="button button-outline" data-action="apply-meal" data-slot="${slot}" data-id="${id}" aria-label="Выбрать блюдо: ${replacement.name}">Выбрать</button></li>`;
      }).join("")}</ul>` : '<p class="notice">Для этого приёма пищи в каталоге нет другой подходящей замены.</p>';
  }
  dialog.innerHTML = `<div class="dialog-head">
    <h2 id="meal-dialog-title">${title}</h2><form method="dialog"><button class="button button-outline" autofocus>Закрыть</button></form>
  </div>${content}`;
  dialog.showModal();
}

document.addEventListener("click", event => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const {action, index, step, slot, id} = button.dataset;
  if (action === "start") {
    persistForm(stage.querySelector("form"));
    showStep(state.step === -1 ? 0 : state.step);
  }
  if (action === "demo") {
    state.profile = {age:"27", height:"178", weight:"74", sex:"male", activity:"1.4", goal:"maintain"};
    state.budget = "3500";
    state.excluded = ["fish"];
    state.target = calculateTarget(state.profile);
    buildPlan();
    showStep(1);
  }
  if (action === "next") showStep(state.step + 1);
  if (action === "step") {
    persistForm(stage.querySelector("form"));
    if (Number(step) <= getMaxStep()) showStep(Number(step));
    else showStep(state.step);
  }
  if (action === "plan" || action === "day") {
    if (action === "plan") {
      if (state.planIndex !== Number(index)) state.checked.clear();
      state.planIndex = Number(index);
    } else state.day = Number(index);
    showStep(3, false);
    focusById(`${action}-${index}`);
  }
  if (action === "recipe" || action === "replace") openMeal(Number(slot), action === "replace");
  if (action === "apply-meal") {
    const meal = getMeal(id, Number(slot), state.target);
    const plan = getPlan();
    plan.days = changeMeal(plan.days, state.day, Number(slot), meal);
    plan.cost = makeBasket(plan.days).total;
    state.checked.clear();
    dialog.close();
    showStep(3, false);
    focusById(`replace-${slot}`);
    status(`Блюдо заменено. Корзина ${rub(plan.cost)}.`);
  }
});

function returnHome() {
  persistForm(stage.querySelector("form"));
  showStep(-1);
}
document.querySelector(".brand").addEventListener("click", returnHome);
document.querySelector(".nav-link").addEventListener("click", returnHome);
