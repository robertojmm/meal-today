import { useTranslation } from 'react-i18next';

import { DISH_GROUPS, type DishGroupKey } from '@meal-today/meals-domain';

interface GroupChipsProps {
  selected?: DishGroupKey;
  /** Only these, in the usual order; all of them by default. */
  groups?: readonly DishGroupKey[];
  /** Tapping the one selected gives `undefined`, for no kind. */
  onChange: (group: DishGroupKey | undefined) => void;
  labelledBy?: string;
}

/** The kinds of dish, as buttons that stay pressed: at most one is. */
export function GroupChips({
  selected,
  groups = DISH_GROUPS,
  onChange,
  labelledBy,
}: GroupChipsProps) {
  const { t } = useTranslation();

  return (
    <ul aria-labelledby={labelledBy} className="flex flex-wrap gap-2">
      {DISH_GROUPS.filter(group => groups.includes(group)).map(group => {
        const isSelected = group === selected;

        return (
          <li key={group}>
            <button
              type="button"
              aria-pressed={isSelected}
              onClick={() => onChange(isSelected ? undefined : group)}
              className={`inline-flex h-9 cursor-pointer items-center rounded-full px-3.5 font-semibold text-sm ${
                isSelected
                  ? 'bg-ink text-raised'
                  : 'bg-raised text-ink shadow-[inset_0_0_0_1.5px_var(--color-line)] hover:bg-surface'
              }`}
            >
              {t(`groups.${group}`)}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
