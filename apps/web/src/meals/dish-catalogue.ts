import { type DishGroupKey, toMatchingKey } from '@meal-today/meals-domain';

export interface CatalogueDish {
  name: string;
  ingredients: readonly string[];
}

export interface CatalogueGroup {
  group: DishGroupKey;
  dishes: readonly CatalogueDish[];
}

/** A dish of the catalogue as it is added: with the kind of its group. */
export interface PickedDish extends CatalogueDish {
  group?: DishGroupKey;
}

export type CatalogueLanguage = 'es' | 'en';

/**
 * Everyday dishes to pick from, so that a new recipe book does not start empty. Nothing is added
 * without being picked: what is in a recipe book is always what its owner chose.
 */
export const DISH_CATALOGUE: Record<CatalogueLanguage, readonly CatalogueGroup[]> = {
  es: [
    {
      group: 'spoon',
      dishes: [
        {
          name: 'Lentejas con chorizo',
          ingredients: ['lentejas', 'chorizo', 'zanahoria', 'patata'],
        },
        { name: 'Garbanzos con espinacas', ingredients: ['garbanzos', 'espinacas', 'ajo'] },
        { name: 'Crema de calabacín', ingredients: ['calabacín', 'puerro', 'patata', 'queso'] },
        { name: 'Sopa de fideos', ingredients: ['fideos', 'pollo', 'zanahoria'] },
        { name: 'Fabada', ingredients: ['alubias', 'chorizo', 'morcilla', 'panceta'] },
        { name: 'Cocido', ingredients: ['garbanzos', 'ternera', 'chorizo', 'repollo', 'fideos'] },
      ],
    },
    {
      group: 'pasta-rice',
      dishes: [
        { name: 'Pasta carbonara', ingredients: ['pasta', 'huevos', 'panceta', 'queso'] },
        {
          name: 'Macarrones con tomate',
          ingredients: ['macarrones', 'tomate', 'chorizo', 'queso'],
        },
        { name: 'Lasaña', ingredients: ['pasta', 'carne picada', 'tomate', 'queso'] },
        { name: 'Paella', ingredients: ['arroz', 'pollo', 'judías verdes', 'pimiento'] },
        { name: 'Arroz a la cubana', ingredients: ['arroz', 'huevos', 'tomate', 'plátano'] },
        { name: 'Risotto de setas', ingredients: ['arroz', 'setas', 'cebolla', 'queso'] },
      ],
    },
    {
      group: 'meat',
      dishes: [
        { name: 'Pollo al curry', ingredients: ['pollo', 'leche de coco', 'curry', 'arroz'] },
        {
          name: 'Albóndigas en salsa',
          ingredients: ['carne picada', 'tomate', 'cebolla', 'pan rallado'],
        },
        { name: 'Pollo asado con patatas', ingredients: ['pollo', 'patatas', 'limón'] },
        { name: 'Filetes empanados', ingredients: ['filetes', 'huevos', 'pan rallado'] },
        {
          name: 'Hamburguesas caseras',
          ingredients: ['carne picada', 'pan de hamburguesa', 'queso', 'lechuga'],
        },
        { name: 'Lomo con pimientos', ingredients: ['lomo', 'pimiento'] },
      ],
    },
    {
      group: 'fish',
      dishes: [
        { name: 'Salmón al horno', ingredients: ['salmón', 'limón', 'patata'] },
        { name: 'Merluza en salsa verde', ingredients: ['merluza', 'ajo', 'perejil'] },
        { name: 'Bacalao con tomate', ingredients: ['bacalao', 'tomate', 'cebolla'] },
        { name: 'Calamares a la romana', ingredients: ['calamares', 'harina', 'limón'] },
        { name: 'Atún encebollado', ingredients: ['atún', 'cebolla'] },
        { name: 'Gambas al ajillo', ingredients: ['gambas', 'ajo', 'guindilla'] },
      ],
    },
    {
      group: 'eggs-veg',
      dishes: [
        { name: 'Tortilla de patatas', ingredients: ['huevos', 'patatas', 'cebolla'] },
        {
          name: 'Pisto con huevo',
          ingredients: ['calabacín', 'pimiento', 'tomate', 'cebolla', 'huevos'],
        },
        { name: 'Huevos rotos con jamón', ingredients: ['huevos', 'patatas', 'jamón'] },
        { name: 'Revuelto de setas', ingredients: ['huevos', 'setas', 'ajo'] },
        { name: 'Judías verdes con patata', ingredients: ['judías verdes', 'patata'] },
        {
          name: 'Berenjenas rellenas',
          ingredients: ['berenjena', 'carne picada', 'tomate', 'queso'],
        },
      ],
    },
    {
      group: 'quick',
      dishes: [
        { name: 'Quesadillas de pollo', ingredients: ['tortillas de trigo', 'pollo', 'queso'] },
        { name: 'Ensalada de garbanzos', ingredients: ['garbanzos', 'tomate', 'cebolla', 'atún'] },
        { name: 'Ensalada César', ingredients: ['lechuga', 'pollo', 'pan', 'queso'] },
        { name: 'Pizza casera', ingredients: ['masa de pizza', 'tomate', 'queso'] },
        { name: 'Sándwich mixto', ingredients: ['pan de molde', 'jamón york', 'queso'] },
        { name: 'Wraps de atún', ingredients: ['tortillas de trigo', 'atún', 'lechuga', 'tomate'] },
      ],
    },
  ],
  en: [
    {
      group: 'spoon',
      dishes: [
        { name: 'Lentil soup', ingredients: ['lentils', 'carrot', 'onion', 'potato'] },
        { name: 'Chicken noodle soup', ingredients: ['chicken', 'noodles', 'carrot', 'celery'] },
        { name: 'Tomato soup', ingredients: ['tomato', 'onion', 'cream'] },
        { name: 'Beef stew', ingredients: ['beef', 'potato', 'carrot', 'onion'] },
        {
          name: 'Chilli con carne',
          ingredients: ['minced beef', 'kidney beans', 'tomato', 'chilli'],
        },
        { name: 'Butternut squash soup', ingredients: ['butternut squash', 'onion', 'cream'] },
      ],
    },
    {
      group: 'pasta-rice',
      dishes: [
        {
          name: 'Spaghetti bolognese',
          ingredients: ['spaghetti', 'minced beef', 'tomato', 'onion'],
        },
        { name: 'Carbonara', ingredients: ['pasta', 'eggs', 'bacon', 'cheese'] },
        { name: 'Lasagne', ingredients: ['pasta', 'minced beef', 'tomato', 'cheese'] },
        { name: 'Mac and cheese', ingredients: ['macaroni', 'cheese', 'milk', 'butter'] },
        { name: 'Fried rice', ingredients: ['rice', 'eggs', 'peas', 'soy sauce'] },
        { name: 'Mushroom risotto', ingredients: ['rice', 'mushrooms', 'onion', 'parmesan'] },
      ],
    },
    {
      group: 'meat',
      dishes: [
        { name: 'Chicken curry', ingredients: ['chicken', 'coconut milk', 'curry paste', 'rice'] },
        { name: 'Roast chicken', ingredients: ['chicken', 'potato', 'lemon'] },
        { name: 'Burgers', ingredients: ['minced beef', 'burger buns', 'cheese', 'lettuce'] },
        { name: 'Sausages and mash', ingredients: ['sausages', 'potato', 'butter', 'onion'] },
        { name: 'Shepherd’s pie', ingredients: ['minced lamb', 'potato', 'carrot', 'peas'] },
        { name: 'Chicken fajitas', ingredients: ['chicken', 'tortillas', 'pepper', 'onion'] },
      ],
    },
    {
      group: 'fish',
      dishes: [
        { name: 'Baked salmon', ingredients: ['salmon', 'lemon', 'potato'] },
        { name: 'Fish tacos', ingredients: ['white fish', 'tortillas', 'cabbage', 'lime'] },
        { name: 'Fish and chips', ingredients: ['white fish', 'potato', 'flour'] },
        { name: 'Tuna pasta bake', ingredients: ['pasta', 'tuna', 'sweetcorn', 'cheese'] },
        { name: 'Prawn stir-fry', ingredients: ['prawns', 'noodles', 'pepper', 'soy sauce'] },
        { name: 'Fish pie', ingredients: ['white fish', 'potato', 'milk', 'peas'] },
      ],
    },
    {
      group: 'eggs-veg',
      dishes: [
        { name: 'Omelette', ingredients: ['eggs', 'cheese', 'butter'] },
        { name: 'Vegetable stir-fry', ingredients: ['broccoli', 'pepper', 'onion', 'noodles'] },
        { name: 'Shakshuka', ingredients: ['eggs', 'tomato', 'pepper', 'onion'] },
        { name: 'Chickpea curry', ingredients: ['chickpeas', 'spinach', 'coconut milk', 'rice'] },
        { name: 'Stuffed peppers', ingredients: ['pepper', 'rice', 'minced beef', 'cheese'] },
        { name: 'Cauliflower cheese', ingredients: ['cauliflower', 'cheese', 'milk'] },
      ],
    },
    {
      group: 'quick',
      dishes: [
        { name: 'Chicken quesadillas', ingredients: ['tortillas', 'chicken', 'cheese'] },
        { name: 'Chickpea salad', ingredients: ['chickpeas', 'tomato', 'cucumber', 'tuna'] },
        { name: 'Caesar salad', ingredients: ['lettuce', 'chicken', 'bread', 'parmesan'] },
        { name: 'Homemade pizza', ingredients: ['pizza dough', 'tomato', 'cheese'] },
        { name: 'Toastie', ingredients: ['bread', 'ham', 'cheese'] },
        { name: 'Jacket potato', ingredients: ['potato', 'baked beans', 'cheese'] },
      ],
    },
  ],
};

export function catalogueFor(language: string | undefined): readonly CatalogueGroup[] {
  return DISH_CATALOGUE[language === 'es' ? 'es' : 'en'];
}

/** The kind a dish of the catalogue has, in either language, found by its name. */
export function catalogueGroupOf(key: string): DishGroupKey | undefined {
  for (const groups of Object.values(DISH_CATALOGUE)) {
    for (const { group, dishes } of groups) {
      if (dishes.some(dish => toMatchingKey(dish.name) === key)) {
        return group;
      }
    }
  }

  return undefined;
}
