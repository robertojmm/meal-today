import { type MouseEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';

import {
  DISH_GROUPS,
  type Dish,
  type DishGroupKey,
  type MealDay,
  type MealHistory,
  toMatchingKey,
} from '@meal-today/meals-domain';

import {
  FIELD_BOX,
  FIELD_INPUT,
  LINK_BUTTON,
  SMALL_MAIN_BUTTON,
  SMALL_OTHER_BUTTON,
} from '../components/button-styles';
import { Icon } from '../components/icon';
import { FridgeLayout } from '../meals/components/fridge-layout';
import { GroupChips } from '../meals/components/group-chips';
import { magnetLook } from '../meals/components/magnet';
import { Note } from '../meals/components/note';
import { PIN_COLORS, Pin, type PinColor } from '../meals/components/pin';
import { chooseDish, unbanAll, unbanDish } from '../meals/meal-actions';
import { today, useDay, useHistory, useRecipeBook } from '../meals/meals';
import { lastEaten } from '../meals/when';

/** On a computer, a click opens the dish beside the door, and a double click edits it. */
const isWide = () => window.matchMedia('(min-width: 1024px)').matches;

const TILTS = [
  '-rotate-2',
  'rotate-[1.5deg]',
  'rotate-1',
  '-rotate-[1.5deg]',
  '-rotate-1',
  'rotate-2',
];

export default function RecipesPage() {
  const { t } = useTranslation();
  const date = today();
  const book = useRecipeBook();
  const day = useDay(date);
  const history = useHistory();
  const navigate = useNavigate();
  const [group, setGroup] = useState<DishGroupKey>();
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string>();
  const searched = search.trim() && toMatchingKey(search);
  const all = [...book.available].sort((a, b) => a.name.value.localeCompare(b.name.value));
  const dishes = all.filter(
    dish =>
      (!group || dish.group?.key === group) &&
      (!searched ||
        toMatchingKey(dish.name.value).includes(searched) ||
        dish.ingredients.some(ingredient => ingredient.key.includes(searched))),
  );
  const groups = DISH_GROUPS.filter(each => all.some(dish => dish.group?.key === each));
  const open = all.find(dish => dish.id.toPrimitives() === openId);
  const pinOf = (dish: Dish) => PIN_COLORS[Math.max(0, all.indexOf(dish)) % PIN_COLORS.length];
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
    <FridgeLayout isWide>
      <title>{t('recipes.title')}</title>
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 id="recipes-title" className="font-bold text-[26px] lg:text-[34px]">
            {t('recipes.title')}
          </h1>
          <p className="font-medium text-muted text-sm">
            {t('recipes.count', { count: all.length })}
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

      {all.length > 0 && (
        <div className="mt-5 hidden flex-wrap items-center gap-3 lg:flex">
          <label className={`h-11 w-80 px-3.5 ${FIELD_BOX}`}>
            <Icon name="search" className="size-[18px] text-muted" />
            <span className="sr-only">{t('recipes.search')}</span>
            <input
              type="search"
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder={t('recipes.search')}
              className={FIELD_INPUT}
            />
          </label>
          {groups.length > 1 && (
            <GroupChips
              groups={groups}
              selected={group}
              onChange={setGroup}
              labelledBy="recipes-title"
            />
          )}
        </div>
      )}

      <div className="lg:flex lg:items-start lg:gap-10">
        <div className="lg:min-w-0 lg:flex-[3]">
          {all.length > 0 && dishes.length === 0 ? (
            <p className="mt-10 text-center text-muted">{t('recipes.noneFound')}</p>
          ) : all.length === 0 && book.banned.length > 0 ? (
            <p className="mt-10 text-center text-muted">{t('recipes.allBanned')}</p>
          ) : all.length === 0 ? (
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
                  <ul className="grid grid-cols-2 gap-x-3.5 gap-y-6 lg:grid-cols-3 lg:gap-x-5 lg:gap-y-10 xl:grid-cols-4">
                    {section.dishes.map(dish => {
                      const index = all.indexOf(dish);
                      const id = dish.id.toPrimitives();
                      const missing = day.missingIngredients.find(ingredient =>
                        dish.needs(ingredient),
                      );
                      const isToday = day.meal?.dishId.isEqualTo(dish.id);

                      return (
                        <li key={dish.id.toPrimitives()}>
                          <Link
                            to={`/recipes/${id}`}
                            aria-current={open === dish ? 'true' : undefined}
                            onClick={(event: MouseEvent) => {
                              if (isWide() && !event.metaKey && !event.ctrlKey) {
                                event.preventDefault();
                                setOpenId(id);
                              }
                            }}
                            onDoubleClick={() => navigate(`/recipes/${id}`)}
                            className={`paper relative flex min-h-24 transition-transform lg:min-h-28 lg:hover:-translate-y-0.5 lg:aria-[current]:outline-[2.5px] lg:aria-[current]:outline-accent lg:aria-[current]:outline-offset-4 lg:aria-[current]:outline-dashed flex-col gap-0.5 bg-surface px-3 pt-[18px] pb-2.5 font-hand shadow-[0_4px_10px_rgba(35,64,58,0.16)] ${TILTS[index % TILTS.length]} ${missing ? 'opacity-55' : ''}`}
                          >
                            <Pin color={pinOf(dish)} size="small" />
                            <strong className="font-normal text-[22px] text-pen leading-[1.05] lg:text-[24px]">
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
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="banned-title" className="font-semibold text-muted text-sm">
                  {t('recipes.banned')}
                </h2>
                {book.banned.length > 1 && (
                  <button
                    type="button"
                    onClick={() => unbanAll()}
                    className="h-9 cursor-pointer rounded-[10px] px-2 font-semibold text-[13px] underline underline-offset-4"
                  >
                    {t('recipes.unbanAll')}
                  </button>
                )}
              </div>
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
        </div>

        <aside className="sticky top-6 mt-10 hidden max-w-sm flex-1 lg:block">
          {open ? (
            <OpenDish
              dish={open}
              pin={pinOf(open)}
              date={date}
              history={history}
              onToday={async () => {
                await chooseDish(date, open.id);
                navigate('/');
              }}
            />
          ) : (
            all.length > 0 && (
              <p className="rounded-[22px] border-2 border-line border-dashed px-5 py-8 text-center text-muted text-sm">
                {t('recipes.openHint')}
              </p>
            )
          )}
        </aside>
      </div>
    </FridgeLayout>
  );
}

interface OpenDishProps {
  dish: Dish;
  pin: PinColor;
  date: MealDay;
  history: MealHistory;
  onToday: () => void;
}

/** The dish opened beside the door, on a computer. */
function OpenDish({ dish, pin, date, history, onToday }: OpenDishProps) {
  const { t } = useTranslation();

  return (
    <Note pin={pin} tilt="rotate-[0.8deg]" className="flex flex-col gap-3 px-7 pt-10 pb-6">
      <h2 className="font-hand text-[40px] text-pen leading-none">{dish.name.value}</h2>
      <p className="font-hand text-[20px] text-muted">
        {lastEaten(t, history, dish.id, date)}
        {dish.group && ` · ${t(`groups.${dish.group.key}`)}`}
      </p>
      <h3 className="mt-1 font-semibold text-muted text-sm uppercase tracking-wide">
        {t('recipes.ingredients')}
      </h3>
      <ul className="flex flex-wrap gap-2">
        {dish.ingredients.map(ingredient => (
          <li
            key={ingredient.key}
            className={`inline-flex h-9 items-center rounded-[10px] px-3 font-semibold text-[15px] shadow-[0_3px_0_rgba(35,64,58,0.25)] ${magnetLook(ingredient.name)}`}
          >
            {ingredient.name}
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2.5">
        <Link to={`/recipes/${dish.id.toPrimitives()}`} className={SMALL_MAIN_BUTTON}>
          {t('recipes.edit')}
        </Link>
        <button type="button" onClick={onToday} className={SMALL_OTHER_BUTTON}>
          {t('recipes.forToday')}
        </button>
      </div>
      <p className="text-[13px] text-muted">{t('recipes.doubleClick')}</p>
    </Note>
  );
}
