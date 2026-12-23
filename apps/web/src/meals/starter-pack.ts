export interface StarterDish {
  name: string;
  ingredients: readonly string[];
}

/** The dishes a new recipe book starts with, so that the first suggestion comes right away. */
export const STARTER_PACK: Record<'es' | 'en', readonly StarterDish[]> = {
  es: [
    { name: 'Lentejas con chorizo', ingredients: ['lentejas', 'chorizo', 'zanahoria', 'patata'] },
    { name: 'Tortilla de patatas', ingredients: ['huevos', 'patatas', 'cebolla'] },
    { name: 'Pasta carbonara', ingredients: ['pasta', 'huevos', 'panceta', 'queso'] },
    { name: 'Pollo al curry', ingredients: ['pollo', 'leche de coco', 'curry', 'arroz'] },
    { name: 'Crema de calabacín', ingredients: ['calabacín', 'puerro', 'patata', 'queso'] },
    { name: 'Salmón al horno', ingredients: ['salmón', 'limón', 'patata'] },
    { name: 'Lasaña', ingredients: ['pasta', 'carne picada', 'tomate', 'queso'] },
    { name: 'Quesadillas de pollo', ingredients: ['tortillas de trigo', 'pollo', 'queso'] },
    { name: 'Arroz a la cubana', ingredients: ['arroz', 'huevos', 'tomate', 'plátano'] },
    { name: 'Ensalada de garbanzos', ingredients: ['garbanzos', 'tomate', 'cebolla', 'atún'] },
    {
      name: 'Pisto con huevo',
      ingredients: ['calabacín', 'pimiento', 'tomate', 'cebolla', 'huevos'],
    },
    { name: 'Merluza en salsa verde', ingredients: ['merluza', 'ajo', 'perejil'] },
  ],
  en: [
    { name: 'Spaghetti bolognese', ingredients: ['spaghetti', 'minced beef', 'tomato', 'onion'] },
    { name: 'Chicken curry', ingredients: ['chicken', 'coconut milk', 'curry paste', 'rice'] },
    { name: 'Omelette', ingredients: ['eggs', 'cheese', 'butter'] },
    { name: 'Carbonara', ingredients: ['pasta', 'eggs', 'bacon', 'cheese'] },
    { name: 'Lentil soup', ingredients: ['lentils', 'carrot', 'onion', 'potato'] },
    { name: 'Baked salmon', ingredients: ['salmon', 'lemon', 'potato'] },
    { name: 'Lasagne', ingredients: ['pasta', 'minced beef', 'tomato', 'cheese'] },
    { name: 'Chicken quesadillas', ingredients: ['tortillas', 'chicken', 'cheese'] },
    { name: 'Fried rice', ingredients: ['rice', 'eggs', 'peas', 'soy sauce'] },
    { name: 'Chickpea salad', ingredients: ['chickpeas', 'tomato', 'cucumber', 'tuna'] },
    { name: 'Vegetable stir-fry', ingredients: ['broccoli', 'pepper', 'onion', 'noodles'] },
    { name: 'Fish tacos', ingredients: ['white fish', 'tortillas', 'cabbage', 'lime'] },
  ],
};
