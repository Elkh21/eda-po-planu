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
const mealTolerance = 0.10;
const eggGrams = 50;
const oilGramsPerMl = 0.92;
const edibleShare = {avocado:0.72, salmon:0.86, trout:0.86, shrimp:0.90};
const planLimit = 4;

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
    [product, product === "egg"
      ? Math.max(1, Math.round(grams * portion / eggGrams)) * eggGrams
      : Math.max(1, Math.round(grams * portion))],
  ));
  return {id, name, ingredients, directions, nutrition:getNutrition(ingredients)};
}

function sumNutrition(meals, divisor = 1) {
  return Object.fromEntries(metricKeys.map(key =>
    [key, meals.reduce((total, meal) => total + meal.nutrition[key], 0) / divisor],
  ));
}

function nutritionGap(nutrition, target) {
  return Math.max(...metricKeys.map(key => Math.abs(nutrition[key] / target[key] - 1)));
}

// Fit daily macros while keeping ingredients in recognizable portions and
// preserving a useful split of calories across breakfast, lunch and dinner.
function fitDay(dishes, target, fixedSlot = -1) {
  const meals = dishes.map(meal => ({...meal, ingredients:{...meal.ingredients}}));
  const daily = sumNutrition(meals);
  const totalGoal = metricKeys.map(key => target[key]);
  const mealGoals = mealShares.map(share => target.kcal * share);
  const residual = metricKeys.map((key, index) => daily[key] / totalGoal[index] - 1)
    .concat(meals.map((meal, slot) => 0.35 * (meal.nutrition.kcal / mealGoals[slot] - 1)));
  const variables = meals.flatMap((meal, slot) => {
    if (fixedSlot >= 0 && slot !== fixedSlot) return [];
    return Object.entries(meal.ingredients).map(([product, grams]) => {
      const coefficients = totalGoal.map((value, index) => products[product][index + 2] * grams / (100 * value))
        .concat(mealGoals.map((value, index) => index === slot
          ? 0.35 * products[product][2] * grams / (100 * value) : 0));
      const isOil = product === "oil" || product === "olive";
      const lower = isOil ? 0.28 : 0.52;
      const upper = isOil ? 2.45 : 1.8;
      return {product, slot, grams, coefficients, lower, upper, scale:1,
        norm:coefficients.reduce((sum, value) => sum + value * value, 0)};
    });
  });
  const regularization = 0.002;
  for (let pass = 0; pass < 24; pass++) {
    for (const variable of variables) {
      const {product, grams, coefficients, lower, upper, scale, norm} = variable;
      const gradient = coefficients.reduce((sum, value, index) => sum + value * residual[index], 0);
      let next = Math.min(upper, Math.max(lower, scale - (gradient + regularization * (scale - 1)) / (norm + regularization)));
      if (product === "egg") next = Math.max(1, Math.round(next * grams / eggGrams)) * eggGrams / grams;
      coefficients.forEach((value, index) => { residual[index] += value * (next - scale); });
      variable.scale = next;
    }
  }
  for (const {product, slot, grams, scale} of variables) {
    meals[slot].ingredients[product] = Math.max(1, Math.round(grams * scale));
  }
  return meals.map(meal => ({...meal, nutrition:getNutrition(meal.ingredients)}));
}

function purchaseAmount(id, grams) {
  if (id === "egg") return Math.round(grams / eggGrams);
  if (priceBook[id][0] === "volume") return Math.ceil(grams / oilGramsPerMl);
  return Math.ceil(grams / (edibleShare[id] || 1));
}

function makeBasket(days) {
  const totals = {};
  for (const {ingredients} of days.flat()) {
    for (const [id, grams] of Object.entries(ingredients)) {
      totals[id] = (totals[id] || 0) + grams;
    }
  }
  const items = Object.entries(totals).map(([id, grams]) => {
    const [name, group] = products[id];
    const [unit, size, price, source] = priceBook[id];
    const amount = purchaseAmount(id, grams);
    const packs = unit === "weighed" ? 0 : Math.ceil(amount / size);
    const rawCost = unit === "weighed" ? amount * price / size : packs * price;
    return {id, name, group, amount, unit, size, price, source, packs, cost:Math.round(rawCost * 100) / 100};
  });
  items.sort((a, b) => a.name.localeCompare(b.name, "ru"));
  return {items, total:Math.round(items.reduce((sum, item) => sum + item.cost, 0) * 100) / 100};
}

function consumedCost(meal) {
  return Object.entries(meal.ingredients).reduce((total, [id, grams]) => {
    const [, size, price] = priceBook[id];
    return total + purchaseAmount(id, grams) * price / size;
  }, 0);
}

function getDayCandidates(target, breakfasts, mains) {
  const bySlot = [breakfasts, mains, mains].map((ids, slot) => ids.map(id => getMeal(id, slot, target)));
  const combinations = [];
  bySlot[0].forEach((breakfast, breakfastIndex) => {
    bySlot[1].forEach((lunch, lunchIndex) => {
      // Cover every breakfast and lunch with a spread of dinner proteins and prices.
      const count = Math.min(6, mains.length);
      for (let sample = 0; sample < count; sample++) {
        const dinner = bySlot[2][(breakfastIndex * 3 + lunchIndex * 5 + Math.floor(sample * mains.length / count)) % mains.length];
        if (dinner.id === lunch.id && mains.length > 1) continue;
        const meals = fitDay([breakfast,lunch,dinner], target);
        const gap = nutritionGap(sumNutrition(meals), target);
        combinations.push({meals, gap, cost:meals.reduce((total, meal) => total + consumedCost(meal), 0)});
      }
    });
  });
  const ranked = combinations.sort((a,b) => a.gap - b.gap);
  const matching = ranked.filter(day => day.gap <= mealTolerance);
  return (matching.length ? matching : ranked.slice(0, 60)).sort((a,b) => a.cost - b.cost || a.gap - b.gap);
}

function pickWeek(candidates, start, width, seed) {
  const band = candidates.slice(start, start + width);
  let available = band.slice();
  return Array.from({length:7}, () => {
    if (!available.length) available = band.slice();
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const index = Math.floor(seed / 4294967296 * available.length);
    return available.splice(index, 1)[0].meals;
  });
}

function chooseBudgetPlans(candidates, {min, max}) {
  const matches = candidates.filter(plan => plan.cost >= min && plan.cost <= max);
  const distanceToRange = cost => Math.max(min - cost, cost - max, 0);
  const pool = matches.length ? matches : candidates.slice().sort((a,b) =>
    distanceToRange(a.cost) - distanceToRange(b.cost) || a.gap - b.gap);
  const byEstimate = new Map();
  const priceKey = plan => Math.round(plan.cost / 50);
  for (const plan of pool) {
    const key = priceKey(plan);
    const current = byEstimate.get(key);
    if (!current || (matches.length && plan.variety > current.variety)) byEstimate.set(key, plan);
  }
  const unique = [...byEstimate.values()];
  if (!matches.length) return unique.slice(0, planLimit);
  const bottom = unique[0].cost;
  const top = unique.at(-1).cost;
  const count = Math.min(planLimit, unique.length);
  const selected = [];
  for (let index = 0; index < count; index++) {
    const position = count === 1 ? 0.5 : index / (count - 1);
    const ideal = bottom + (top - bottom) * position;
    unique.sort((a,b) => Math.abs(a.cost - ideal) - Math.abs(b.cost - ideal) || b.variety - a.variety || a.gap - b.gap);
    selected.push(unique.shift());
  }
  return selected.sort((a,b) => a.cost - b.cost);
}

function makePlans(target, budget, allowed) {
  const breakfasts = allowed.filter(id => recipes[id][1] === "breakfast");
  const mains = allowed.filter(id => recipes[id][1] === "main");
  if (!breakfasts.length || !mains.length) return [];
  const candidates = getDayCandidates(target, breakfasts, mains);
  if (!candidates.length) return [];
  const distinct = new Map();
  for (let seed = 0; seed < 480; seed++) {
    const width = Math.min(candidates.length, 8 + seed % 6 * 5);
    const band = Math.floor(seed / 12) / 39;
    const offset = Math.floor((candidates.length - width) * band);
    const days = pickWeek(candidates, offset, width, 7883 + seed * 739);
    const signature = days.map(day => day.map(meal => meal.id).join(",")).sort().join("|");
    if (distinct.has(signature)) continue;
    const variety = new Set(days.flat().map(meal => meal.id)).size;
    distinct.set(signature, {days, variety, cost:makeBasket(days).total,
      gap:Math.max(...days.map(day => nutritionGap(sumNutrition(day), target)))});
  }
  const byPrice = [...distinct.values()].sort((a,b) => a.cost - b.cost || a.gap - b.gap);
  return chooseBudgetPlans(byPrice, budget).map((plan, index) => ({...plan, name:`Меню ${index + 1}`}));
}

function changeMeal(days, day, slot, meal) {
  return days.map((meals, dayIndex) => dayIndex === day
    ? meals.map((current, position) => position === slot ? meal : current)
    : meals,
  );
}
