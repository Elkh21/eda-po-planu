"use strict";

// Nutrition per 100 g of the listed raw product, followed by pack weight and demo price.
const products = {
  oats: ["Овсяные хлопья", "Крупы и хлеб", 370, 13, 7, 64, 500, 94],
  rice: ["Рис", "Крупы и хлеб", 350, 7, 1, 78, 900, 146],
  buckwheat: ["Гречка", "Крупы и хлеб", 343, 13, 3.4, 71, 800, 140],
  pasta: ["Цельнозерновая паста", "Крупы и хлеб", 348, 13, 2.5, 68, 450, 122],
  bread: ["Цельнозерновой хлеб", "Крупы и хлеб", 247, 10, 4, 42, 350, 94],
  chicken: ["Куриное филе", "Белковые продукты", 120, 23, 2.6, 0, 500, 235],
  turkey: ["Филе индейки", "Белковые продукты", 115, 23, 2.5, 0, 500, 329],
  fish: ["Филе минтая", "Белковые продукты", 72, 16, 0.9, 0, 400, 228],
  egg: ["Яйца", "Белковые продукты", 143, 13, 10, 0.7, 500, 135],
  chickpeas: ["Нут сухой", "Белковые продукты", 364, 19, 6, 61, 450, 139],
  lentils: ["Чечевица", "Белковые продукты", 352, 25, 1.1, 63, 450, 146],
  yogurt: ["Натуральный йогурт", "Молочные продукты", 69, 5, 3, 5.5, 350, 106],
  curd: ["Творог 5%", "Молочные продукты", 121, 17, 5, 1.8, 200, 125],
  apple: ["Яблоки", "Овощи, фрукты и ягоды", 52, 0.3, 0.2, 14, 500, 89],
  banana: ["Бананы", "Овощи, фрукты и ягоды", 89, 1.1, 0.3, 23, 500, 96],
  berries: ["Ягоды замороженные", "Овощи, фрукты и ягоды", 50, 0.8, 0.4, 12, 300, 225],
  carrot: ["Морковь", "Овощи, фрукты и ягоды", 41, 0.9, 0.2, 10, 500, 49],
  tomato: ["Томаты", "Овощи, фрукты и ягоды", 18, 0.9, 0.2, 3.9, 500, 139],
  cucumber: ["Огурцы", "Овощи, фрукты и ягоды", 15, 0.7, 0.1, 3.6, 500, 119],
  broccoli: ["Брокколи замороженная", "Овощи, фрукты и ягоды", 34, 2.8, 0.4, 6.6, 400, 139],
  potato: ["Картофель", "Овощи, фрукты и ягоды", 77, 2, 0.1, 17, 1000, 90],
  pepper: ["Сладкий перец", "Овощи, фрукты и ягоды", 31, 1, 0.3, 6, 400, 149],
  onion: ["Лук", "Овощи, фрукты и ягоды", 40, 1.1, 0.1, 9.3, 500, 43],
  oil: ["Подсолнечное масло", "Масла и добавки", 884, 0, 100, 0, 450, 119],
  nuts: ["Грецкие орехи", "Масла и добавки", 654, 15, 65, 14, 100, 155],
  seeds: ["Семена подсолнечника", "Масла и добавки", 584, 21, 51, 20, 150, 69],
};

const exclusions = [
  ["meat", "Мясо и птица", ["chicken", "turkey"]],
  ["fish", "Рыба", ["fish"]],
  ["dairy", "Молочные продукты", ["yogurt", "curd"]],
  ["eggs", "Яйца", ["egg"]],
  ["nuts", "Орехи", ["nuts"]],
  ["wheat", "Пшеница", ["bread", "pasta"]],
];

const recipes = {
  berryOats: ["Овсянка с ягодами и йогуртом", "breakfast", {oats:70, yogurt:150, berries:80, nuts:15}, "Свари хлопья на воде. Добавь йогурт, ягоды и рубленые орехи."],
  appleOats: ["Овсянка с яблоком и семечками", "breakfast", {oats:85, apple:140, seeds:24}, "Свари хлопья на воде, нарежь яблоко и посыпь кашу семечками."],
  eggsToast: ["Омлет с томатами и тостом", "breakfast", {egg:150, tomato:120, bread:100, oil:8}, "Потуши томаты, добавь взбитые яйца и доведи до готовности. Подай с тостом."],
  curdBanana: ["Творог с бананом и орехами", "breakfast", {curd:200, banana:140, oats:35, nuts:15}, "Смешай творог с бананом. Добавь хлопья и орехи."],
  buckEgg: ["Гречка с яйцом и огурцом", "breakfast", {buckwheat:90, egg:100, cucumber:120, oil:8}, "Свари гречку и яйца. Подай с нарезанным огурцом и маслом."],
  bananaOats: ["Овсянка с бананом и семечками", "breakfast", {oats:85, banana:140, seeds:24}, "Свари хлопья. Разомни банан и добавь его в кашу вместе с семечками."],
  chickToast: ["Тосты с нутом и огурцом", "breakfast", {chickpeas:65, bread:90, cucumber:130, oil:10}, "Замочи нут на ночь и отвари до мягкости. Разомни с маслом, выложи на хлеб и добавь огурец."],
  curdBerry: ["Творог с ягодами и овсянкой", "breakfast", {curd:190, berries:95, oats:65, seeds:16}, "Свари хлопья. Подай с творогом, ягодами и семечками."],
  chickenRice: ["Курица с рисом и морковью", "main", {chicken:180, rice:95, carrot:120, onion:40, oil:12}, "Отвари рис. Обжарь лук и морковь, добавь кусочки филе и готовь до полной готовности."],
  chickenBuck: ["Курица с гречкой и брокколи", "main", {chicken:190, buckwheat:90, broccoli:150, oil:12}, "Отвари гречку, приготовь филе и брокколи на сковороде. Соедини перед подачей."],
  chickenPasta: ["Паста с курицей и томатами", "main", {pasta:105, chicken:155, tomato:160, onion:45, oil:12}, "Отвари пасту. Потуши кусочки курицы с томатами и луком. Смешай с пастой."],
  turkeyBuck: ["Индейка с гречкой и перцем", "main", {turkey:170, buckwheat:95, pepper:125, oil:14}, "Отвари гречку. Потуши индейку с перцем и подай вместе с крупой."],
  turkeyRice: ["Рис с индейкой и брокколи", "main", {turkey:180, rice:100, broccoli:130, oil:12}, "Свари рис. Приготовь индейку с брокколи на сковороде и смешай с рисом."],
  fishPotato: ["Минтай с картофелем и брокколи", "main", {fish:205, potato:355, broccoli:155, oil:17}, "Запеки картофель с маслом. Добавь рыбу и брокколи и доведи всё до готовности."],
  fishRice: ["Минтай с рисом и морковью", "main", {fish:200, rice:100, carrot:125, oil:14}, "Свари рис. Потуши минтай и морковь с небольшим количеством воды."],
  lentilRice: ["Рис с чечевицей и морковью", "main", {lentils:100, rice:65, carrot:120, onion:55, oil:12}, "Отвари рис и чечевицу. Обжарь морковь и лук, затем смешай с крупами."],
  lentilStew: ["Чечевичное рагу с картофелем", "main", {lentils:100, potato:250, tomato:150, onion:60, oil:15}, "Потуши лук и томаты, добавь чечевицу, картофель и воду. Вари до мягкости."],
  chickBowl: ["Боул с нутом, рисом и огурцом", "main", {chickpeas:95, rice:65, cucumber:130, tomato:100, oil:12}, "Замочи нут на ночь и отвари. Приготовь рис, нарежь овощи и собери боул."],
  chickPepper: ["Нут с перцем и гречкой", "main", {chickpeas:90, buckwheat:75, pepper:130, carrot:80, oil:12}, "Замочи и отвари нут, отдельно свари гречку. Потуши овощи и соедини ингредиенты."],
  eggPotato: ["Картофель с яйцами и томатами", "main", {egg:160, potato:320, tomato:150, onion:55, oil:11}, "Отвари картофель и яйца. Потуши томаты с луком и подай всё вместе."],
  turkeyPotato: ["Запечённая индейка с картофелем", "main", {turkey:185, potato:360, carrot:130, oil:15}, "Запеки картофель и морковь с маслом, добавь индейку и доведи до готовности."],
  pastaLentil: ["Паста с чечевицей и томатами", "main", {pasta:90, lentils:80, tomato:160, onion:50, oil:12}, "Отвари пасту и чечевицу. Потуши томаты с луком, затем смешай всё."],
  pepperEgg: ["Яйца с перцем, томатами и тостом", "main", {egg:160, pepper:100, tomato:150, bread:110, oil:9}, "Потуши овощи, добавь яйца и доведи до готовности под крышкой. Подай с хлебом."],
};

const weeklyTemplates = [
  [
    ["appleOats","chickenRice","lentilStew"], ["eggsToast","chickenBuck","chickBowl"],
    ["bananaOats","fishRice","chickenRice"], ["buckEgg","lentilRice","eggPotato"],
    ["appleOats","chickenBuck","chickBowl"], ["eggsToast","chickenRice","fishPotato"],
    ["bananaOats","lentilStew","chickenBuck"],
  ],
  [
    ["berryOats","turkeyBuck","fishPotato"], ["eggsToast","chickenPasta","chickBowl"],
    ["curdBanana","turkeyRice","lentilStew"], ["chickToast","fishRice","chickenBuck"],
    ["curdBerry","turkeyPotato","pepperEgg"], ["buckEgg","pastaLentil","turkeyBuck"],
    ["bananaOats","chickenPasta","chickPepper"],
  ],
  [
    ["bananaOats","chickenBuck","lentilRice"], ["buckEgg","chickenRice","eggPotato"],
    ["appleOats","lentilStew","chickenBuck"], ["eggsToast","lentilRice","chickenRice"],
    ["bananaOats","chickenBuck","eggPotato"], ["buckEgg","chickenRice","lentilStew"],
    ["appleOats","lentilRice","chickenRice"],
  ],
  [
    ["curdBerry","chickenRice","chickPepper"], ["berryOats","turkeyPotato","lentilRice"],
    ["buckEgg","chickenPasta","fishPotato"], ["chickToast","turkeyBuck","pastaLentil"],
    ["curdBanana","turkeyRice","eggPotato"], ["eggsToast","fishRice","chickBowl"],
    ["appleOats","chickenBuck","pepperEgg"],
  ],
];
