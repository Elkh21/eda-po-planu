"use strict";

const activityLevels = [
  ["1.4", "Низкая", "Преимущественно сижу, мало хожу"],
  ["1.6", "Умеренная", "Гуляю почти каждый день или тренируюсь несколько раз в неделю"],
  ["1.8", "Высокая", "Много двигаюсь в течение дня или регулярно тренируюсь"],
  ["2", "Очень высокая", "Физическая работа или интенсивные тренировки почти ежедневно"],
];
const goals = {
  loss: {label:"Снизить вес", energy:0.9, shares:[0.25, 0.30, 0.45]},
  maintain: {label:"Поддерживать вес", energy:1, shares:[0.20, 0.30, 0.50]},
  gain: {label:"Набрать массу", energy:1.1, shares:[0.25, 0.25, 0.50]},
};
const mealShares = [0.28, 0.38, 0.34];
const metricKeys = ["kcal", "protein", "fat", "carbs"];

function calculateTarget(profile) {
  const {age, height, weight, sex, activity, goal} = profile;
  const sexFactor = sex === "male" ? 5 : -161;
  const resting = 10 * weight + 6.25 * height - 5 * age + sexFactor;
  const maintenance = resting * Number(activity);
  const goalSettings = goals[goal];
  const kcal = Math.round(maintenance * goalSettings.energy / 10) * 10;
  const [protein, fat, carbs] = goalSettings.shares.map((share, index) =>
    Math.round(kcal * share / [4, 9, 4][index]),
  );
  return {kcal, protein, fat, carbs, maintenance:Math.round(maintenance)};
}

function getAllowedRecipes(excluded) {
  const blockedProducts = new Set(exclusions.flatMap(([id, , productIds]) =>
    excluded.includes(id) ? productIds : [],
  ));
  return Object.keys(recipes).filter(id =>
    Object.keys(recipes[id][2]).every(product => !blockedProducts.has(product)),
  );
}

function getNutrition(ingredients) {
  const totals = {kcal:0, protein:0, fat:0, carbs:0};
  for (const [id, grams] of Object.entries(ingredients)) {
    metricKeys.forEach((key, index) => {
      totals[key] += products[id][index + 2] * grams / 100;
    });
  }
  return totals;
}

function getMeal(id, slot, target) {
  const [name, , base, directions] = recipes[id];
  const portion = target.kcal * mealShares[slot] / getNutrition(base).kcal;
  const ingredients = Object.fromEntries(Object.entries(base).map(([product, grams]) =>
    [product, Math.max(1, Math.round(grams * portion))],
  ));
  return {id, name, ingredients, directions, nutrition:getNutrition(ingredients)};
}

function sumNutrition(meals, divisor = 1) {
  return Object.fromEntries(metricKeys.map(key =>
    [key, meals.reduce((total, meal) => total + meal.nutrition[key], 0) / divisor],
  ));
}

function makeBasket(days) {
  const totals = {};
  for (const {ingredients} of days.flat()) {
    for (const [id, grams] of Object.entries(ingredients)) {
      totals[id] = (totals[id] || 0) + grams;
    }
  }
  const items = Object.entries(totals).map(([id, grams]) => {
    const [name, group, , , , , pack, price] = products[id];
    const packs = Math.ceil(grams / pack);
    return {id, name, group, grams, pack, price, packs, cost:packs * price};
  });
  items.sort((a, b) => a.name.localeCompare(b.name, "ru"));
  return {items, total:items.reduce((sum, item) => sum + item.cost, 0)};
}

function makePlans(target, budget, allowed) {
  const breakfasts = allowed.filter(id => recipes[id][1] === "breakfast");
  const mains = allowed.filter(id => recipes[id][1] === "main");
  if (!breakfasts.length || !mains.length) return [];

  const allowedSet = new Set(allowed);
  const distinct = new Map();
  weeklyTemplates.forEach((template, style) => {
    const days = template.map((day, dayIndex) => day.map((id, slot) => {
      const pool = slot === 0 ? breakfasts : mains;
      const choice = allowedSet.has(id) ? id : pool[(style + dayIndex + slot) % pool.length];
      return getMeal(choice, slot, target);
    }));
    const ids = days.flat().map(meal => meal.id);
    distinct.set(ids.join("|"), {
      days,
      cost:makeBasket(days).total,
      variety:new Set(ids).size,
    });
  });
  const candidates = [...distinct.values()].sort((a,b) => a.cost - b.cost);
  const [cheapest, ...alternatives] = candidates;
  const inBudget = alternatives.filter(plan => plan.cost <= budget);
  const second = inBudget.length
    ? inBudget.sort((a,b) => b.variety - a.variety || a.cost - b.cost)[0]
    : alternatives[0];
  return [
    {...cheapest, name:"Экономный"},
    ...(second ? [{...second, name:"Альтернатива"}] : []),
  ];
}

function changeMeal(days, day, slot, meal) {
  return days.map((meals, dayIndex) => dayIndex === day
    ? meals.map((current, position) => position === slot ? meal : current)
    : meals,
  );
}
