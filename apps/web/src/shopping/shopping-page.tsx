import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { FIELD_BOX, FIELD_INPUT, LINK_BUTTON } from '../components/button-styles';
import { Icon } from '../components/icon';
import { FridgeLayout } from '../meals/components/fridge-layout';
import { Note } from '../meals/components/note';
import {
  addToShoppingList,
  clearBought,
  removeFromShoppingList,
  tickItem,
  untickItem,
} from '../meals/meal-actions';
import { today, useDay, useShoppingList } from '../meals/meals';

export default function ShoppingPage() {
  const { t } = useTranslation();
  const date = today();
  const day = useDay(date);
  const list = useShoppingList();
  const [draft, setDraft] = useState('');
  const hasBought = list.items.some(item => item.bought);

  async function add(event: FormEvent) {
    event.preventDefault();
    if (draft.trim()) {
      await addToShoppingList(draft);
      setDraft('');
    }
  }

  return (
    <FridgeLayout>
      <title>{t('shopping.title')}</title>
      <div className="flex flex-1 flex-col gap-8 pt-5">
        {day.meal && (
          <Note paper="yellow" pin="blue" tilt="rotate-[1.5deg]" className="font-hand">
            <p className="text-[#7a6a1e] text-xl">{t('home.todayIs')}</p>
            <p className="text-[36px] text-pen leading-none">{day.meal.dishName}</p>
            <Link
              to="/ideas"
              className="mt-2 inline-block font-sans font-semibold text-sm underline underline-offset-4"
            >
              {t('home.changeIdea')}
            </Link>
          </Note>
        )}

        <Note
          tilt="-rotate-1"
          className="bg-[repeating-linear-gradient(transparent_0_39px,#dce6f2_39px_40px)] bg-position-[0_22px]"
        >
          <h1 className="font-hand text-[28px] text-negative">{t('shopping.title')}</h1>
          {list.items.length === 0 ? (
            <p className="font-hand text-[22px] text-faint">{t('shopping.empty')}</p>
          ) : (
            <ul className="flex flex-col">
              {list.items.map(({ ingredient, bought }) => (
                <li key={ingredient.key} className="flex min-h-10 items-center gap-2">
                  <button
                    type="button"
                    aria-pressed={bought}
                    onClick={() =>
                      bought ? untickItem(ingredient.name) : tickItem(date, ingredient.name)
                    }
                    className="flex flex-1 cursor-pointer items-center gap-2.5 text-left font-hand text-[23px] text-pen"
                  >
                    <span
                      aria-hidden="true"
                      className={`flex size-5 items-center justify-center rounded border-2 border-pen ${bought ? 'bg-pen text-raised' : ''}`}
                    >
                      {bought && <Icon name="check" className="size-3.5" strokeWidth={3} />}
                    </span>
                    <span className={bought ? 'line-through opacity-50' : ''}>
                      {ingredient.name}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={t('shopping.remove', { name: ingredient.name })}
                    onClick={() => removeFromShoppingList(ingredient.name)}
                    className="inline-flex size-9 cursor-pointer items-center justify-center rounded-lg text-faint hover:bg-ink/5"
                  >
                    <Icon name="close" className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <form onSubmit={add} className={`mt-3 h-11 px-3 ${FIELD_BOX}`}>
            <label className="contents">
              <span className="sr-only">{t('shopping.add')}</span>
              <input
                value={draft}
                maxLength={40}
                onChange={event => setDraft(event.target.value)}
                placeholder={t('shopping.add')}
                className={FIELD_INPUT}
              />
            </label>
            <button type="submit" aria-label={t('shopping.add')} className="cursor-pointer">
              <Icon name="plus" />
            </button>
          </form>
          <p className="mt-3 text-faint text-[13px]">{t('shopping.how')}</p>
        </Note>

        {hasBought && (
          <button
            type="button"
            onClick={() => clearBought()}
            className={`${LINK_BUTTON} self-center`}
          >
            {t('shopping.clearBought')}
          </button>
        )}
      </div>
    </FridgeLayout>
  );
}
