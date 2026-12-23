import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router';

import { DishName } from '@meal-today/meals-domain';

import { BackButton } from '../components/back-button';
import { LINK_BUTTON, MAIN_BUTTON } from '../components/button-styles';
import { Icon } from '../components/icon';
import { Logo } from '../components/logo';
import { FridgeLayout } from '../meals/components/fridge-layout';
import { type CatalogueDish, catalogueFor, type PickedDish } from '../meals/dish-catalogue';
import { addFromCatalogue, skipWelcome } from '../meals/meal-actions';
import { useRecipeBook } from '../meals/meals';

const TILTS = ['-rotate-1', 'rotate-1', 'rotate-[0.5deg]', '-rotate-[0.5deg]'];

/**
 * Everyday dishes to pick from. On the first launch it is the welcome, and can be skipped; from the
 * recipes, a quick way to add a few more. Dishes already in the recipe book are shown, not offered.
 */
export default function CataloguePage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const isWelcome = useLocation().pathname === '/welcome';
  const book = useRecipeBook();
  const [picked, setPicked] = useState<ReadonlyMap<string, PickedDish>>(new Map());
  const [isSaving, setIsSaving] = useState(false);
  const groups = catalogueFor(i18n.resolvedLanguage);
  const has = (dish: CatalogueDish) =>
    book.dishes.some(each => each.name.isSameAs(DishName.fromString(dish.name)));

  const toggle = (dish: PickedDish) =>
    setPicked(current => {
      const next = new Map(current);

      if (!next.delete(dish.name)) {
        next.set(dish.name, dish);
      }

      return next;
    });

  const add = async () => {
    setIsSaving(true);
    try {
      await addFromCatalogue([...picked.values()]);
      navigate(isWelcome ? '/' : '/recipes', { replace: true });
    } finally {
      setIsSaving(false);
    }
  };

  const skip = async () => {
    await skipWelcome();
    navigate('/recipes/new', { replace: true });
  };

  return (
    <FridgeLayout hasNavigation={!isWelcome}>
      <title>{t(isWelcome ? 'catalogue.welcomeTitle' : 'catalogue.title')}</title>
      <header className={isWelcome ? 'flex flex-col gap-3' : 'flex items-center gap-2.5'}>
        {isWelcome ? <Logo className="text-lg" /> : <BackButton fallback="/recipes" />}
        <h1 className="font-bold text-[26px] leading-tight">
          {t(isWelcome ? 'catalogue.welcomeTitle' : 'catalogue.title')}
        </h1>
      </header>
      <p className="mt-2 font-medium text-[15px] text-muted leading-snug">
        {t(isWelcome ? 'catalogue.welcomeHint' : 'catalogue.hint')}
      </p>

      {groups.map(group => (
        <section key={group.group} aria-label={t(`groups.${group.group}`)} className="mt-7">
          <h2 className="font-semibold text-muted text-sm uppercase tracking-wide">
            {t(`groups.${group.group}`)}
          </h2>
          <ul className="mt-3 grid grid-cols-2 gap-3">
            {group.dishes.map((dish, index) => {
              const isThere = has(dish);
              const isPicked = picked.has(dish.name);

              return (
                <li key={dish.name}>
                  <button
                    type="button"
                    aria-pressed={isThere || isPicked}
                    disabled={isThere}
                    onClick={() => toggle({ ...dish, group: group.group })}
                    className={`paper relative flex h-full min-h-24 w-full cursor-pointer flex-col gap-0.5 border-[2.5px] px-3 pt-3 pb-2.5 text-left font-hand shadow-[0_4px_10px_rgba(35,64,58,0.14)] transition-transform active:scale-[0.98] disabled:cursor-default ${TILTS[index % TILTS.length]} ${
                      isPicked ? 'border-ink bg-[#fff3a8]' : 'border-transparent bg-surface'
                    } ${isThere ? 'opacity-55' : ''}`}
                  >
                    {(isPicked || isThere) && (
                      <span className="-top-2.5 -right-2 absolute inline-flex size-7 items-center justify-center rounded-full bg-ink text-raised">
                        <Icon name="check" className="size-4" />
                      </span>
                    )}
                    <strong className="font-normal text-[21px] text-pen leading-[1.05]">
                      {dish.name}
                    </strong>
                    <span className="text-[15px] text-faint leading-tight">
                      {isThere ? t('catalogue.alreadyThere') : dish.ingredients.join(', ')}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <div className="sticky bottom-3 mt-8 flex flex-col items-center gap-1 rounded-[20px] bg-raised/85 p-3 shadow-[0_6px_18px_rgba(35,64,58,0.2)] backdrop-blur">
        <button
          type="button"
          className={`w-full ${MAIN_BUTTON}`}
          disabled={picked.size === 0 || isSaving}
          aria-busy={isSaving}
          onClick={add}
        >
          {picked.size === 0 ? t('catalogue.pickSome') : t('catalogue.add', { count: picked.size })}
        </button>
        {isWelcome && (
          <div className="flex flex-wrap items-center justify-center gap-x-4">
            <button type="button" className={LINK_BUTTON} onClick={skip}>
              {t('catalogue.skip')}
            </button>
            <Link to="/sign-in" className={LINK_BUTTON}>
              {t('catalogue.haveAccount')}
            </Link>
          </div>
        )}
      </div>
    </FridgeLayout>
  );
}
