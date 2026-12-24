import { useTranslation } from 'react-i18next';

import type { MealDay, ShoppingList } from '@meal-today/meals-domain';

import { Icon } from '../../components/icon';
import { removeFromShoppingList, tickItem, untickItem } from '../../meals/meal-actions';

interface ShoppingItemsProps {
  list: ShoppingList;
  date: MealDay;
  /** Without the button to take an item off, as on the home page. */
  canRemove?: boolean;
  className?: string;
}

/** The items of the shopping list, each ticked off with a tap. */
export function ShoppingItems({
  list,
  date,
  canRemove = true,
  className = '',
}: ShoppingItemsProps) {
  const { t } = useTranslation();

  return (
    <ul className={`flex flex-col ${className}`}>
      {list.items.map(({ ingredient, bought }) => (
        <li
          key={ingredient.key}
          className="group flex min-h-10 break-inside-avoid items-center gap-2"
        >
          <button
            type="button"
            aria-pressed={bought}
            onClick={() => (bought ? untickItem(ingredient.name) : tickItem(date, ingredient.name))}
            className="flex flex-1 cursor-pointer items-center gap-2.5 text-left font-hand text-[23px] text-pen"
          >
            <span
              aria-hidden="true"
              className={`flex size-5 shrink-0 items-center justify-center rounded border-2 border-pen ${bought ? 'bg-pen text-raised' : ''}`}
            >
              {bought && <Icon name="check" className="size-3.5" strokeWidth={3} />}
            </span>
            <span className={bought ? 'line-through opacity-50' : ''}>{ingredient.name}</span>
          </button>
          {canRemove && (
            <button
              type="button"
              aria-label={t('shopping.remove', { name: ingredient.name })}
              onClick={() => removeFromShoppingList(ingredient.name)}
              className="inline-flex size-9 cursor-pointer items-center justify-center rounded-lg text-faint hover:bg-ink/5 lg:opacity-0 lg:focus-visible:opacity-100 lg:group-hover:opacity-100 print:hidden"
            >
              <Icon name="close" className="size-4" />
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

/** The list as plain text, one item a line, to paste in a message. */
export function asText(list: ShoppingList): string {
  return list.toBuy.map(ingredient => `- ${ingredient.name}`).join('\n');
}
