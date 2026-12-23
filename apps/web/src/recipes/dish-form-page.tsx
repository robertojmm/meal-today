import { type FormEvent, type KeyboardEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate, useParams } from 'react-router';

import {
  type Dish,
  type DishGroupKey,
  DishId,
  DuplicateDishNameException,
  Ingredient,
  InvalidDishNameException,
  InvalidIngredientException,
  MAX_INGREDIENTS,
  type RecipeBook,
  TooManyIngredientsException,
  toMatchingKey,
  uniqueIngredients,
} from '@meal-today/meals-domain';

import { BackButton } from '../components/back-button';
import { FIELD_BOX, FIELD_INPUT, LINK_BUTTON, MAIN_BUTTON } from '../components/button-styles';
import { Icon } from '../components/icon';
import { FridgeLayout } from '../meals/components/fridge-layout';
import { GroupChips } from '../meals/components/group-chips';
import { Magnet, magnetLook } from '../meals/components/magnet';
import { Note } from '../meals/components/note';
import { banDish, deleteDish, saveDish, unbanDish } from '../meals/meal-actions';
import { useRecipeBook } from '../meals/meals';

const MAX_SUGGESTIONS = 6;

type Problem = 'duplicate' | 'name' | 'ingredient' | 'tooMany' | 'unexpected';

export default function DishFormPage() {
  const { dishId } = useParams();
  const book = useRecipeBook();
  const dish = dishId ? safeFind(book, dishId) : undefined;

  if (dishId && !dish) {
    return <Navigate to="/recipes" replace />;
  }

  return <DishForm key={dishId ?? 'new'} dish={dish} />;
}

function safeFind(book: RecipeBook, id: string): Dish | undefined {
  try {
    return book.find(DishId.fromString(id)) ?? undefined;
  } catch {
    return undefined;
  }
}

function DishForm({ dish }: { dish?: Dish }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const book = useRecipeBook();
  const [name, setName] = useState(dish?.name.value ?? '');
  const [ingredients, setIngredients] = useState(
    dish?.ingredients.map(ingredient => ingredient.name) ?? [],
  );
  const [draft, setDraft] = useState('');
  const [group, setGroup] = useState<DishGroupKey | undefined>(dish?.group?.key);
  const [problem, setProblem] = useState<Problem>();
  const [isDeleting, setIsDeleting] = useState(false);
  const draftKey = draft.trim() && toMatchingKey(draft);
  const chosenKeys = new Set(ingredients.map(toMatchingKey));
  const suggestions = draftKey
    ? book.ingredients
        .filter(each => each.key.startsWith(draftKey) && !chosenKeys.has(each.key))
        .slice(0, MAX_SUGGESTIONS)
    : [];

  function add(text: string) {
    const names = text.split(',').filter(each => each.trim());

    try {
      const added = uniqueIngredients(
        [...ingredients, ...names].map(each => Ingredient.fromName(each)),
      );

      if (added.length > MAX_INGREDIENTS) {
        setProblem('tooMany');
        return;
      }
      setIngredients(added.map(each => each.name));
      setDraft('');
      setProblem(undefined);
    } catch (error) {
      setProblem(error instanceof InvalidIngredientException ? 'ingredient' : 'unexpected');
    }
  }

  function onDraftKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      add(draft);
    } else if (event.key === 'Backspace' && !draft && ingredients.length > 0) {
      setIngredients(ingredients.slice(0, -1));
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    try {
      await saveDish({
        id: dish?.id.toPrimitives(),
        name,
        ingredients: draft.trim() ? [...ingredients, ...draft.split(',')] : ingredients,
        group,
      });
      navigate('/recipes');
    } catch (error) {
      setProblem(problemOf(error));
    }
  }

  async function remove() {
    if (!dish) {
      return;
    }
    if (!isDeleting) {
      setIsDeleting(true);
      return;
    }
    await deleteDish(dish.id);
    navigate('/recipes', { replace: true });
  }

  return (
    <FridgeLayout hasNavigation={false}>
      <title>{dish ? dish.name.value : t('dishForm.newTitle')}</title>
      <header className="flex items-center gap-2.5">
        <BackButton fallback="/recipes" />
        <h1 className="font-bold text-2xl">
          {dish ? t('dishForm.editTitle') : t('dishForm.newTitle')}
        </h1>
      </header>

      <form onSubmit={save} className="flex flex-1 flex-col gap-5 pt-6">
        <Note pin="green" tilt="-rotate-[0.8deg]" className="flex flex-col gap-3.5">
          <label className="flex flex-col gap-0.5">
            <span className="font-semibold text-[13px] text-faint">{t('dishForm.name')}</span>
            <input
              value={name}
              required
              maxLength={80}
              onChange={event => {
                setName(event.target.value);
                setProblem(undefined);
              }}
              placeholder={t('dishForm.namePlaceholder')}
              className="h-12 bg-transparent font-hand text-[34px] text-pen outline-none placeholder:text-pen/30"
            />
          </label>

          <div className="flex flex-col gap-2">
            <span id="ingredients-label" className="font-semibold text-[13px] text-faint">
              {t('dishForm.ingredients')}
            </span>
            <ul aria-labelledby="ingredients-label" className="flex flex-wrap gap-2">
              {ingredients.map(each => (
                <li
                  key={toMatchingKey(each)}
                  className={`inline-flex h-9 items-center gap-1 rounded-[10px] pr-1 pl-3 font-semibold text-[15px] shadow-[0_3px_0_rgba(35,64,58,0.25)] ${magnetLook(each)}`}
                >
                  {each}
                  <button
                    type="button"
                    aria-label={t('dishForm.removeIngredient', { name: each })}
                    onClick={() => setIngredients(ingredients.filter(other => other !== each))}
                    className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md bg-white/35"
                  >
                    <Icon name="close" className="size-3.5" />
                  </button>
                </li>
              ))}
            </ul>
            <label className={`h-11 px-3 ${FIELD_BOX} border-dashed`}>
              <span className="sr-only">{t('dishForm.addIngredient')}</span>
              <input
                value={draft}
                maxLength={120}
                enterKeyHint="enter"
                onChange={event => setDraft(event.target.value)}
                onKeyDown={onDraftKey}
                onBlur={() => draft.trim() && add(draft)}
                placeholder={t('dishForm.addIngredient')}
                className={FIELD_INPUT}
              />
            </label>
            {suggestions.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[13px] text-faint">{t('dishForm.alreadyUsed')}</span>
                {suggestions.map(each => (
                  <Magnet
                    key={each.key}
                    name={each.name}
                    onMouseDown={event => event.preventDefault()}
                    onClick={() => add(each.name)}
                  >
                    + {each.name}
                  </Magnet>
                ))}
              </div>
            )}
            <p className="text-[13px] text-faint leading-snug">{t('dishForm.ingredientsHint')}</p>
          </div>

          <div className="flex flex-col gap-2">
            <span id="group-label" className="font-semibold text-[13px] text-faint">
              {t('dishForm.group')}
            </span>
            <GroupChips selected={group} onChange={setGroup} labelledBy="group-label" />
            <p className="text-[13px] text-faint leading-snug">{t('dishForm.groupHint')}</p>
          </div>
        </Note>

        {problem && (
          <p role="alert" className="font-medium text-negative text-sm">
            {t(`dishForm.problems.${problem}`, { max: MAX_INGREDIENTS })}
          </p>
        )}

        <div className="mt-auto flex flex-col gap-2">
          <button type="submit" className={MAIN_BUTTON}>
            {dish ? t('dishForm.save') : t('dishForm.create')}
          </button>
          {dish && (
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => (dish.isBanned ? unbanDish(dish.id) : banDish(dish.id))}
                className={LINK_BUTTON}
              >
                {dish.isBanned ? t('dishForm.unban') : t('dishForm.ban')}
              </button>
              <button type="button" onClick={remove} className={`${LINK_BUTTON} text-negative`}>
                {isDeleting ? t('dishForm.confirmDelete') : t('dishForm.delete')}
              </button>
            </div>
          )}
        </div>
      </form>
    </FridgeLayout>
  );
}

function problemOf(error: unknown): Problem {
  if (error instanceof DuplicateDishNameException) {
    return 'duplicate';
  }
  if (error instanceof InvalidDishNameException) {
    return 'name';
  }
  if (error instanceof InvalidIngredientException) {
    return 'ingredient';
  }

  return error instanceof TooManyIngredientsException ? 'tooMany' : 'unexpected';
}
