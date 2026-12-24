import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { type DishGroupKey, type Ingredient, toMatchingKey } from '@meal-today/meals-domain';

import { FIELD_BOX, FIELD_INPUT } from '../components/button-styles';
import { Icon } from '../components/icon';
import { GroupChips } from '../meals/components/group-chips';
import { Magnet } from '../meals/components/magnet';

interface CravingPickerProps {
  /** Every ingredient of every dish, repeated as many times as dishes use it. */
  ingredients: readonly Ingredient[];
  /** The kinds some dish that can be dealt today has. */
  groups: readonly DishGroupKey[];
  selectedGroup?: DishGroupKey;
  onPick: (name: string) => void;
  onPickGroup: (group: DishGroupKey | undefined) => void;
  /** Ids must be unique on the page: the dialog and the panel beside the note both show it. */
  idPrefix: string;
  /** Changing it empties the search, as when the dialog opens again. */
  resetKey?: unknown;
  listClassName?: string;
}

/** "I feel like…": a kind of dish, or an ingredient, the ones most dishes use first. */
export function CravingPicker({
  ingredients,
  groups,
  selectedGroup,
  onPick,
  onPickGroup,
  idPrefix,
  resetKey,
  listClassName = '',
}: CravingPickerProps) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');

  // The key is what empties it.
  useEffect(() => setSearch(''), [resetKey]);

  const counts = new Map<string, { ingredient: Ingredient; count: number }>();

  for (const ingredient of ingredients) {
    const seen = counts.get(ingredient.key);

    counts.set(ingredient.key, { ingredient, count: (seen?.count ?? 0) + 1 });
  }
  const searched = search.trim() && toMatchingKey(search);
  const options = [...counts.values()]
    .filter(({ ingredient }) => !searched || ingredient.key.includes(searched))
    .sort((a, b) => b.count - a.count || a.ingredient.name.localeCompare(b.ingredient.name));

  return (
    <>
      {groups.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 id={`${idPrefix}-kinds`} className="font-semibold text-muted text-sm">
            {t('ideas.kinds')}
          </h3>
          <GroupChips
            groups={groups}
            selected={selectedGroup}
            onChange={onPickGroup}
            labelledBy={`${idPrefix}-kinds`}
          />
        </div>
      )}
      <h3 className="font-semibold text-muted text-sm">{t('ideas.withIngredient')}</h3>
      <label className={`h-12 px-3.5 ${FIELD_BOX}`}>
        <span className="sr-only">{t('ideas.searchIngredient')}</span>
        <input
          type="search"
          value={search}
          onChange={event => setSearch(event.target.value)}
          placeholder={t('ideas.searchIngredient')}
          className={FIELD_INPUT}
        />
      </label>
      <ul className={`flex flex-wrap gap-x-2 gap-y-2.5 overflow-y-auto p-1 ${listClassName}`}>
        {options.map(({ ingredient }) => (
          <li key={ingredient.key}>
            <Magnet name={ingredient.name} onClick={() => onPick(ingredient.name)} />
          </li>
        ))}
        {options.length === 0 && (
          <li className="text-muted text-sm">{t('ideas.noIngredientFound')}</li>
        )}
      </ul>
    </>
  );
}

interface CravingDialogProps extends Omit<CravingPickerProps, 'idPrefix' | 'resetKey'> {
  isOpen: boolean;
  onClose: () => void;
}

/** The picker, on a phone: a sheet that comes up from the bottom. */
export function CravingDialog({ isOpen, onClose, ...picker }: CravingDialogProps) {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (isOpen) {
      dialog.current?.showModal();
    } else {
      dialog.current?.close();
    }
  }, [isOpen]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="craving-title"
      onClose={onClose}
      className="mx-auto mt-auto mb-0 max-h-[80dvh] w-full max-w-md rounded-t-3xl bg-surface p-0 text-ink shadow-[0_-6px_20px_rgba(35,64,58,0.2)] backdrop:bg-[#23403a]/35 dark:backdrop:bg-black/60"
    >
      <div className="flex flex-col gap-3.5 px-[18px] pt-5 pb-6">
        <div className="flex items-center justify-between">
          <h2 id="craving-title" className="font-bold text-[22px]">
            {t('ideas.cravingTitle')}
          </h2>
          <button
            type="button"
            aria-label={t('common.close')}
            onClick={onClose}
            className="inline-flex size-10 cursor-pointer items-center justify-center rounded-[12px] bg-raised"
          >
            <Icon name="close" />
          </button>
        </div>
        <CravingPicker
          {...picker}
          idPrefix="craving"
          resetKey={isOpen}
          listClassName="max-h-[45dvh]"
        />
      </div>
    </dialog>
  );
}
