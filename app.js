"use strict";

const stages = ["Параметры", "КБЖУ", "Бюджет", "Меню", "Покупки"];
const weekdays = [["Пн","Понедельник"], ["Вт","Вторник"], ["Ср","Среда"],
  ["Чт","Четверг"], ["Пт","Пятница"], ["Сб","Суббота"], ["Вс","Воскресенье"]];
const mealNames = ["Завтрак", "Обед", "Ужин"];
const initialBudget = ["3500", "5000"];
const budgetPresets = [[2000, 4000], [3000, 5000], [5000, 6000], [5000, 7000],
  [6000, 8000], [5000, 10000], [10000, 15000]];
const numberFormat = new Intl.NumberFormat("ru-RU", {maximumFractionDigits:0});
const macroFormat = new Intl.NumberFormat("ru-RU", {minimumFractionDigits:1, maximumFractionDigits:1});
const currencyFormat = new Intl.NumberFormat("ru-RU", {
  style:"currency", currency:"RUB", minimumFractionDigits:0, maximumFractionDigits:2,
});
const n = number => numberFormat.format(number);
const rub = number => currencyFormat.format(number);
const estimate = number => `≈ ${rub(Math.round(number / 50) * 50)}`;
const home = document.querySelector("#home");
const workspace = document.querySelector("#workspace");
const progress = document.querySelector("#progress");
const stage = document.querySelector("#stage");
const dialog = document.querySelector("#meal-dialog");
const announcement = document.querySelector("#announcement");

const state = {
  step: -1,
  profile: {age:"", height:"", weight:"", sex:"", activity:"", goal:"maintain"},
  budgetMin: initialBudget[0],
  budgetMax: initialBudget[1],
  excluded: [],
  target: null,
  plans: [],
  planIndex: 0,
  day: 0,
  checked: new Set(),
};

function metrics(values, daily = false) {
  const labels = ["Калории", "Белки", "Жиры", "Углеводы"];
  return `<dl class="metrics">${metricKeys.map((key, index) =>
    `<div><dt>${labels[index]}</dt><dd>${daily && index ? macroFormat.format(values[key]) : n(values[key])} <small>${index === 0 ? "ккал" : "г"}</small></dd></div>`,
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
  if (step === 2) {
    syncExclusionGroups();
    syncBudgetPresets();
  }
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
    <p class="muted target-note">Приблизительная оценка для взрослых вне беременности и грудного вскармливания.</p>
    ${actions("Указать бюджет и вкусы", 0)}
  </section>`;
}

function budgetForm() {
  return `<section class="panel">
    ${panel("Бюджет и предпочтения", "Задай диапазон расходов на 7 дней для одного человека. Подберём меню с разной стоимостью покупок.")}
    <form id="budget-form" autocomplete="off">
      <fieldset><legend>Бюджет на неделю</legend>
      <div class="choices budget-presets">
        ${budgetPresets.map(([min, max]) => `<button type="button" class="button button-outline" data-action="budget-preset"
          data-min="${min}" data-max="${max}" aria-pressed="false">${n(min)}–${n(max)} ₽</button>`).join("")}
      </div>
      <div class="form-grid two-column">
        ${renderNumberField("budgetMin", "От, ₽", state.budgetMin, 1, 100000, "Например, 3 500…")}
        ${renderNumberField("budgetMax", "До, ₽", state.budgetMax, 1, 100000, "Например, 5 000…")}
      </div>
      </fieldset>
      <h2 class="sheet-heading">Какие продукты исключить?</h2>
      ${exclusionGroups.map(([name, ids, allLabel], index) => `<fieldset class="exclusion-group"><legend>${name}</legend>
        <div class="choices">
          ${allLabel ? `<label class="choice"><input type="checkbox" data-exclusion-group="${index}">${allLabel}</label>` : ""}
          ${ids.map(id => {
            const [,label] = exclusions.find(item => item[0] === id);
            return `<label class="choice"><input type="checkbox" name="excluded" value="${id}" ${state.excluded.includes(id) ? "checked" : ""}>${label}</label>`;
          }).join("")}
        </div></fieldset>`).join("")}
      <p class="error" id="budget-error" role="alert" tabindex="-1"></p>
      ${actions("Подобрать меню", 1, "submit")}
    </form>
  </section>`;
}

function getPlan() {
  return state.plans[state.planIndex];
}

function budgetPosition(total) {
  if (total < Number(state.budgetMin)) return "Ниже диапазона";
  if (total > Number(state.budgetMax)) return "Выше диапазона";
  return "";
}

function budgetNote(total) {
  const range = `${rub(Number(state.budgetMin))}–${rub(Number(state.budgetMax))}`;
  const position = budgetPosition(total);
  return position
    ? `<p class="notice warn">${position} ${range}.</p>`
    : `<p class="notice">В пределах ${range}.</p>`;
}

function mealMacros(values) {
  return `${n(values.kcal)} ккал · Белки ${n(values.protein)} г · Жиры ${n(values.fat)} г · Углеводы ${n(values.carbs)} г`;
}

function menuView() {
  const plan = getPlan();
  const daily = plan.days[state.day];
  const totals = sumNutrition(daily);
  const gap = nutritionGap(totals, state.target);
  const noBudgetMatch = state.plans.every(option => budgetPosition(option.cost));
  return `<section class="panel">
    ${panel("Меню на неделю", "Сравни варианты по стоимости. Открой любой день, чтобы посмотреть порции или заменить блюдо.")}
    <div class="nutrition-goal">
      <h2>Дневная цель</h2>
      <p>${mealMacros(state.target)}</p>
    </div>
    <div class="plan-choices" role="group" aria-label="Варианты меню">
      ${state.plans.map((option, index) => {
        const position = budgetPosition(option.cost);
        return `<button type="button" id="plan-${index}" class="button plan-choice"
        data-action="plan" data-index="${index}" aria-pressed="${index === state.planIndex}">
        <span>${option.name}</span><span class="plan-cost">${estimate(option.cost)}</span>
        ${position ? `<small class="plan-over">${position}</small>` : ""}</button>`;
      }).join("")}
    </div>
    ${noBudgetMatch ? '<p class="muted">С текущими ограничениями нашлись только ближайшие по цене варианты.</p>' : ""}
    ${budgetNote(plan.cost)}
    <div class="days" role="group" aria-label="Дни недели">
      ${weekdays.map(([short, full], index) => `<button type="button" id="day-${index}"
        aria-label="${full}" aria-pressed="${index === state.day}" data-action="day" data-index="${index}">${short}</button>`).join("")}
    </div>
    <h2 class="sheet-heading">${weekdays[state.day][1]}</h2>
    ${metrics(totals, true)}
    ${gap > mealTolerance ? `<p class="notice warn">В этот день максимальное отклонение от цели составляет ${Math.ceil(gap * 100)}%.</p>` : ""}
    <ul class="meal-list">
      ${daily.map((meal, slot) => `<li class="meal-row">
        <div><p class="meal-slot">${mealNames[slot]}</p><h3>${meal.name}</h3>
          <p class="muted">${mealMacros(meal.nutrition)}</p></div>
        <div class="meal-actions">
          <button type="button" class="button button-quiet" data-action="recipe" id="recipe-${slot}" data-slot="${slot}" aria-label="Рецепт: ${meal.name}">Рецепт</button>
          <button type="button" class="button button-outline" data-action="replace" id="replace-${slot}" data-slot="${slot}" aria-label="Заменить блюдо: ${meal.name}">Заменить</button>
        </div></li>`).join("")}
    </ul>
    ${actions("К списку покупок", 2)}
  </section>`;
}

function shoppingAmount(item) {
  const {amount, unit, packs, size} = item;
  if (unit === "weighed") return `${n(amount)} г на развес`;
  const measurement = unit === "piece" ? "шт." : unit === "volume" ? "мл" : "г";
  const packageName = unit === "volume" ? "бут." : "уп.";
  return `Нужно ${n(amount)} ${measurement} · купить ${n(packs)} ${packageName} по ${n(size)} ${measurement}`;
}

function priceReference(item) {
  const [label, url] = priceSources[item.source];
  const {unit, size, price} = item;
  const basis = unit === "weighed" ? "1 кг" : `${n(size)} ${unit === "piece" ? "шт." : unit === "volume" ? "мл" : "г"}`;
  return `<li><strong>${item.name}</strong> · ${rub(price)} за ${basis} · <a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a></li>`;
}

function basketView() {
  const {items, total} = makeBasket(getPlan().days);
  const groups = [...new Set(items.map(item => item.group))].sort((a,b) => a.localeCompare(b, "ru"));
  return `<section class="panel">
    <div class="basket-head">
      <div>${panel("Список покупок", "Собрали продукты из всех блюд. Покупки можно отмечать галочкой.")}</div>
      <div class="basket-price">${estimate(total)}</div>
    </div>
    ${budgetNote(total)}
    <p class="muted">Весовые продукты посчитаны по нужному весу, фасованные — целыми упаковками. Цены ориентировочные.</p>
    <div class="basket-list">${groups.map(group =>
      `<section class="basket-section"><h3>${group}</h3><ul class="basket-list">
      ${items.filter(item => item.group === group).map(item =>
        `<li class="basket-item">
          <label><input type="checkbox" name="grocery" value="${item.id}" ${state.checked.has(item.id) ? "checked" : ""}>
            <span><span class="item-name">${item.name}</span><small>${shoppingAmount(item)}</small></span>
          </label>
          <strong>${rub(item.cost)}</strong>
        </li>`,
      ).join("")}</ul></section>`,
    ).join("")}</div>
    <details class="price-sources">
      <summary>Источники цен</summary>
      <p>Проверено 6 декабря 2026 г. Основные источники — открытые каталоги «Пятёрочки» и «Магнита». У каждой позиции указана использованная цена и её источник. Цена и наличие зависят от адреса и даты заказа.</p>
      ${items.some(item => item.source === "lamb") ? '<p>Цену на мякоть баранины взяли у казанского «Мясника»: в доступных каталогах двух сетей её подтвердить не удалось.</p>' : ""}
      <ul>${items.map(priceReference).join("")}</ul>
    </details>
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
    const min = values.get("budgetMin");
    const max = values.get("budgetMax");
    const excluded = values.getAll("excluded");
    if (min !== state.budgetMin || max !== state.budgetMax || excluded.join() !== state.excluded.join()) {
      state.budgetMin = min;
      state.budgetMax = max;
      state.excluded = excluded;
      state.plans = [];
    }
  }
}

function buildPlan() {
  const budget = {min:Number(state.budgetMin), max:Number(state.budgetMax)};
  state.plans = makePlans(state.target, budget, getAllowedRecipes(state.excluded));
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
    if (Number(state.budgetMin) > Number(state.budgetMax)) {
      showError("budget-error", "Укажи максимальную сумму не меньше минимальной.");
      return;
    }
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
  if (event.target.hasAttribute("data-exclusion-group")) {
    const field = event.target.closest("fieldset");
    field.querySelectorAll('input[name="excluded"]').forEach(input => { input.checked = event.target.checked; });
  }
  if (event.target.name === "excluded" || event.target.hasAttribute("data-exclusion-group")) {
    syncExclusionGroups();
  }
});

stage.addEventListener("input", event => {
  if (event.target.name === "budgetMin" || event.target.name === "budgetMax") syncBudgetPresets();
});

function syncBudgetPresets() {
  const min = stage.querySelector('[name="budgetMin"]').value;
  const max = stage.querySelector('[name="budgetMax"]').value;
  stage.querySelectorAll('[data-action="budget-preset"]').forEach(button => {
    button.setAttribute("aria-pressed", String(min === button.dataset.min && max === button.dataset.max));
  });
}

function syncExclusionGroups() {
  stage.querySelectorAll("[data-exclusion-group]").forEach(control => {
    const group = Array.from(control.closest("fieldset").querySelectorAll('input[name="excluded"]'));
    control.checked = group.every(input => input.checked);
    control.indeterminate = !control.checked && group.some(input => input.checked);
  });
}

function getReplacement(id, slot, plan) {
  const daily = plan.days[state.day].map((current, position) =>
    position === slot ? getMeal(id, slot, state.target) : current,
  );
  const fitted = fitDay(daily, state.target, slot);
  const days = changeMeal(plan.days, state.day, slot, fitted[slot]);
  return {days, replacement:fitted[slot], cost:makeBasket(days).total,
    gap:nutritionGap(sumNutrition(fitted), state.target)};
}

function openMeal(slot, editing) {
  const plan = getPlan();
  const meal = plan.days[state.day][slot];
  const title = editing ? `Замена · ${mealNames[slot].toLowerCase()}` : meal.name;
  let content = `<p>${meal.directions}</p><ul class="ingredients">${Object.entries(meal.ingredients).map(([id, grams]) =>
    `<li>${products[id][0]} — ${priceBook[id][0] === "piece"
      ? `${n(purchaseAmount(id, grams))} шт.`
      : priceBook[id][0] === "volume" ? `${n(purchaseAmount(id, grams))} мл` : `${n(grams)} г`}</li>`,
  ).join("")}</ul><p class="muted">Указан вес съедобной части до приготовления.</p>`;
  if (editing) {
    const type = slot === 0 ? "breakfast" : "main";
    const options = getAllowedRecipes(state.excluded)
      .filter(id => id !== meal.id && recipes[id][1] === type)
      .map(id => {
        const {replacement, cost, gap} = getReplacement(id, slot, plan);
        const kcal = Math.round(replacement.nutrition.kcal - meal.nutrition.kcal);
        const [protein, fat, carbs] = ["protein", "fat", "carbs"].map(key =>
          Math.round(replacement.nutrition[key] - meal.nutrition[key]),
        );
        return {id, replacement, cost, gap, kcal, protein, fat, carbs};
      })
      .sort((a, b) => a.gap - b.gap || a.cost - b.cost);
    content = options.length ? `<p class="muted">Изменения КБЖУ за день и суммы покупок за неделю.</p>
      <ul class="option-list">${options.map(({id, replacement, cost, gap, kcal, protein, fat, carbs}) => {
        const delta = value => value === 0 ? "0" : `${value > 0 ? "+" : "−"}${n(Math.abs(value))}`;
        return `<li class="option-row"><div><h3>${replacement.name}</h3>
          <p class="muted">${delta(kcal)} ккал · Б ${delta(protein)} г · Ж ${delta(fat)} г · У ${delta(carbs)} г<br>Корзина ${estimate(cost)}${gap > mealTolerance ? ` · отклонение дня до ${Math.ceil(gap * 100)}%` : ""}</p></div>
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
  if (action === "budget-preset") {
    stage.querySelector('[name="budgetMin"]').value = button.dataset.min;
    stage.querySelector('[name="budgetMax"]').value = button.dataset.max;
    syncBudgetPresets();
  }
  if (action === "start") {
    persistForm(stage.querySelector("form"));
    showStep(state.step === -1 ? 0 : state.step);
  }
  if (action === "demo") {
    state.profile = {age:"27", height:"178", weight:"74", sex:"male", activity:"1.4", goal:"maintain"};
    [state.budgetMin, state.budgetMax] = initialBudget;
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
    const plan = getPlan();
    const {days, cost} = getReplacement(id, Number(slot), plan);
    plan.days = days;
    plan.cost = cost;
    state.checked.clear();
    dialog.close();
    showStep(3, false);
    focusById(`replace-${slot}`);
    status(`Блюдо заменено. Корзина ${estimate(plan.cost)}.`);
  }
});

function returnHome() {
  persistForm(stage.querySelector("form"));
  showStep(-1);
}
document.querySelector(".brand").addEventListener("click", returnHome);
document.querySelector(".nav-link").addEventListener("click", returnHome);
