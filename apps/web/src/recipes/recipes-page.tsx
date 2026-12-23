import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { DISH_GROUPS } from '@meal-today/meals-domain';

import { LINK_BUTTON, SMALL_MAIN_BUTTON, SMALL_OTHER_BUTTON } from '../components/button-styles';
import { FridgeLayout } from '../meals/components/fridge-layout';
import { unbanDish } from '../meals/meal-actions';
import { today, useDay, useHistory, useRecipeBook } from '../meals/meals';
import { lastEaten } from '../meals/when';

const TILTS = [
  '-rotate-2',
  'rotate-[1.5deg]',
  'rotate-1',
  '-rotate-[1.5deg]',
  '-rotate-1',
  'rotate-2',
];
const PINS = [
  'bg-[#ffcf3f]',
  'bg-[#ff7a6b]',
  'bg-[#5b8def]',
  'bg-[#9ad86b]',
  'bg-[#c58cf2]',
  'bg-[#ff9f45]',
];

export default function RecipesPage() {
  const { t } = useTranslation();
  const date = today();
  const book = useRecipeBook();
  const day = useDay(date);
  const history = useHistory();
  const dishes = [...book.available].sort((a, b) => a.name.value.localeCompare(b.name.value));
  const cantToday = dishes.filter(dish => dish.needsAnyOf(day.missingIngredients)).length;
  // By kind, when there are kinds; the dishes with none, last.
  const sections = [
    ...DISH_GROUPS.map(group => ({
      key: group,
      title: t(`groups.${group}`),
      dishes: dishes.filter(dish => dish.group?.key === group),
    })),
    { key: 'none', title: t('groups.none'), dishes: dishes.filter(dish => !dish.group) },
  ].filter(section => section.dishes.length > 0);

  return (
    <FridgeLayout>
      <title>{t('recipes.title')}</title>
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-bold text-[26px]">{t('recipes.title')}</h1>
          <p className="font-medium text-muted text-sm">
            {t('recipes.count', { count: dishes.length })}
            {cantToday > 0 && ` · ${t('recipes.missingToday', { count: cantToday })}`}
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Link to="/recipes/catalogue" className={SMALL_OTHER_BUTTON}>
            {t('recipes.fromList')}
          </Link>
          <Link to="/recipes/new" className={SMALL_MAIN_BUTTON}>
            {t('recipes.add')}
          </Link>
        </div>
      </header>

      {dishes.length === 0 ? (
        <div className="mt-10 flex flex-col items-center gap-1 text-center">
          <p className="text-muted">{t('recipes.empty')}</p>
          <Link to="/recipes/catalogue" className={LINK_BUTTON}>
            {t('recipes.pickFromList')}
          </Link>
        </div>
      ) : (
        <div className="mt-2 flex flex-col">
          {sections.map(section => (
            <section key={section.key} aria-label={section.title} className="mt-4 first:mt-2">
              {sections.length > 1 && (
                <h2 className="mb-4 font-semibold text-muted text-sm uppercase tracking-wide">
                  {section.title}
                </h2>
              )}
              <ul className="grid grid-cols-2 gap-x-3.5 gap-y-5">
                {section.dishes.map(dish => {
                  const index = dishes.indexOf(dish);
                  const missing = day.missingIngredients.find(ingredient => dish.needs(ingredient));
                  const isToday = day.meal?.dishId.isEqualTo(dish.id);

                  return (
                    <li key={dish.id.toPrimitives()}>
                      <Link
                        to={`/recipes/${dish.id.toPrimitives()}`}
                        className={`paper relative flex min-h-24 flex-col gap-0.5 bg-surface px-3 pt-[18px] pb-2.5 font-hand shadow-[0_4px_10px_rgba(35,64,58,0.16)] ${TILTS[index % TILTS.length]} ${missing ? 'opacity-55' : ''}`}
                      >
                        <span
                          aria-hidden="true"
                          className={`-top-2.5 -translate-x-1/2 absolute left-1/2 size-5 rounded-full shadow-[0_2px_3px_rgba(0,0,0,0.25)] ${PINS[index % PINS.length]}`}
                        />
                        <strong className="font-normal text-[22px] text-pen leading-[1.05]">
                          {dish.name.value}
                        </strong>
                        <span className="text-base text-faint">
                          {isToday
                            ? t('when.today')
                            : missing
                              ? t('recipes.missing', { name: missing.name })
                              : lastEaten(t, history, dish.id, date)}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      {book.banned.length > 0 && (
        <section
          aria-labelledby="banned-title"
          className="mt-8 rounded-[12px] border-[1.5px] border-line border-dashed bg-raised/50 p-3"
        >
          <h2 id="banned-title" className="font-semibold text-muted text-sm">
            {t('recipes.banned')}
          </h2>
          <ul className="mt-1">
            {book.banned.map(dish => (
              <li key={dish.id.toPrimitives()} className="flex min-h-11 items-center gap-2">
                <Link
                  to={`/recipes/${dish.id.toPrimitives()}`}
                  className="flex-1 text-faint line-through"
                >
                  {dish.name.value}
                </Link>
                <button
                  type="button"
                  onClick={() => unbanDish(dish.id)}
                  className="h-9 cursor-pointer rounded-[10px] bg-raised px-3 font-semibold text-[13px]"
                >
                  {t('recipes.unban')}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </FridgeLayout>
  );
}
