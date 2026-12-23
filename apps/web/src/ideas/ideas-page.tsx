import { type PointerEvent, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';

import { type Dish, SuggestionDeck } from '@meal-today/meals-domain';

import { LINK_BUTTON, MAIN_BUTTON, OTHER_BUTTON } from '../components/button-styles';
import { Icon } from '../components/icon';
import { FridgeLayout } from '../meals/components/fridge-layout';
import { Magnet } from '../meals/components/magnet';
import { Note } from '../meals/components/note';
import {
  banDish,
  chooseDish,
  craveGroup,
  craveIngredient,
  forgetSkips,
  haveIngredient,
  missIngredient,
  restoreSnapshot,
  type Snapshot,
  skipDish,
  stopCraving,
  stopCravingGroup,
  stopCravings,
  takeSnapshot,
} from '../meals/meal-actions';
import { today, useDay, useHistory, useRecipeBook } from '../meals/meals';
import { lastEaten } from '../meals/when';
import { CravingDialog } from './craving-dialog';

/** How far the note has to be dragged to count as an answer. */
const SWIPE_IN_PX = 90;
const INTROS = ['ideas.intro1', 'ideas.intro2', 'ideas.intro3', 'ideas.intro4'] as const;

export default function IdeasPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const date = today();
  const book = useRecipeBook();
  const day = useDay(date);
  const history = useHistory();
  const deck = new SuggestionDeck(book, day, history);
  const dish = deck.next();
  const [undos, setUndos] = useState<Snapshot[]>([]);
  const [isBusy, setIsBusy] = useState(false);
  const [isCravingOpen, setIsCravingOpen] = useState(false);
  const drag = useSwipe(answer => {
    if (dish) {
      answer === 'yes' ? choose(dish) : act(() => skipDish(date, dish.id));
    }
  });

  async function act(work: () => Promise<unknown>, banned?: Dish) {
    if (isBusy) {
      return;
    }
    setIsBusy(true);
    try {
      const before = await takeSnapshot(date, banned?.id);

      await work();
      setUndos(all => [...all, before]);
    } finally {
      setIsBusy(false);
    }
  }

  async function undo() {
    const last = undos.at(-1);

    if (last && !isBusy) {
      setIsBusy(true);
      await restoreSnapshot(last).finally(() => setIsBusy(false));
      setUndos(all => all.slice(0, -1));
    }
  }

  async function choose(chosen: Dish) {
    await chooseDish(date, chosen.id);
    navigate('/');
  }

  const intro = t(INTROS[undos.length % INTROS.length] ?? 'ideas.intro1');

  return (
    <FridgeLayout hasNavigation={false}>
      <title>{t('ideas.title')}</title>
      <header className="flex items-center justify-between">
        <Link
          to="/"
          aria-label={t('common.close')}
          className="inline-flex size-11 items-center justify-center rounded-[12px] bg-raised/65 hover:bg-raised"
        >
          <Icon name="close" />
        </Link>
        <span className="font-semibold text-muted text-sm">
          {dish ? t('ideas.left', { count: deck.dishes.length }) : t('ideas.noIdeas')}
        </span>
        <button
          type="button"
          disabled={undos.length === 0 || isBusy}
          onClick={undo}
          className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-[12px] bg-raised/65 px-3 font-semibold text-sm hover:bg-raised disabled:cursor-default disabled:opacity-35"
        >
          <Icon name="undo" className="size-4" />
          {t('ideas.undo')}
        </button>
      </header>

      <div aria-live="polite" className="mt-3 flex min-h-10 flex-wrap items-center gap-1.5">
        {day.hasCraving || day.missingIngredients.length > 0 ? (
          <>
            <span className="font-semibold text-[13px] text-muted">{t('ideas.refining')}</span>
            {day.cravingGroup && (
              <button
                type="button"
                onClick={() => act(() => stopCravingGroup(date))}
                aria-label={t('ideas.removeKind', { name: t(`groups.${day.cravingGroup.key}`) })}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[9px] bg-ink px-2.5 font-semibold text-raised text-sm"
              >
                {t(`groups.${day.cravingGroup.key}`)}
                <Icon name="close" className="size-3.5" />
              </button>
            )}
            {day.craving && (
              <button
                type="button"
                onClick={() => act(() => stopCraving(date))}
                aria-label={t('ideas.removeCraving', { name: day.craving.name })}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[9px] bg-ink px-2.5 font-semibold text-raised text-sm"
              >
                {t('ideas.with', { name: day.craving.name })}
                <Icon name="close" className="size-3.5" />
              </button>
            )}
            {day.missingIngredients.map(ingredient => (
              <button
                key={ingredient.key}
                type="button"
                onClick={() => act(() => haveIngredient(date, ingredient.name))}
                aria-label={t('ideas.haveIt', { name: ingredient.name })}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[9px] bg-raised/60 px-2.5 font-semibold text-faint text-sm shadow-[inset_0_0_0_1.5px_var(--color-line)]"
              >
                <s>{ingredient.name}</s>
                <Icon name="close" className="size-3.5" />
              </button>
            ))}
          </>
        ) : (
          <span className="font-medium text-muted text-sm">{t('ideas.tapMagnet')}</span>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-center py-4">
        <div {...drag.handlers} style={drag.style} className="touch-pan-y select-none">
          <Note tilt={undos.length % 2 ? 'rotate-1' : '-rotate-[1.2deg]'} className="font-hand">
            {dish ? (
              <>
                <p className="text-[19px] text-faint">{intro}</p>
                <h1 className="mt-1.5 text-[42px] text-pen leading-none">{dish.name.value}</h1>
                <p className="mt-2 text-[19px] text-muted">
                  {lastEaten(t, history, dish.id, date)}
                </p>
                <ul
                  aria-label={t('ideas.ingredients')}
                  className="mt-3.5 flex flex-wrap gap-2 font-sans"
                >
                  {dish.ingredients.map(ingredient => (
                    <li key={ingredient.key}>
                      <Magnet
                        name={ingredient.name}
                        disabled={isBusy}
                        aria-label={t('ideas.dontHave', { name: ingredient.name })}
                        onClick={() => act(() => missIngredient(date, ingredient.name))}
                      />
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <EmptyDeck
                reason={deck.emptyReason}
                craving={day.craving?.name}
                kind={day.cravingGroup && t(`groups.${day.cravingGroup.key}`)}
                onStopCraving={() => act(() => stopCravings(date))}
                onStartAgain={() => act(() => forgetSkips(date))}
              />
            )}
          </Note>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <div className="grid grid-cols-[1.3fr_1fr] gap-2">
          <button
            type="button"
            disabled={!dish || isBusy}
            onClick={() => dish && choose(dish)}
            className={MAIN_BUTTON}
          >
            {t('ideas.choose')}
          </button>
          <button
            type="button"
            disabled={!dish || isBusy}
            onClick={() => dish && act(() => skipDish(date, dish.id))}
            className={OTHER_BUTTON}
          >
            {t('ideas.another')}
          </button>
        </div>
        <button
          type="button"
          onClick={() => setIsCravingOpen(true)}
          className="h-12 cursor-pointer rounded-[14px] border-2 border-ink border-dashed bg-raised/55 font-semibold text-base hover:bg-raised"
        >
          {t('ideas.craving')}
        </button>
        <button
          type="button"
          disabled={!dish || isBusy}
          onClick={() => dish && act(() => banDish(dish.id), dish)}
          className={`${LINK_BUTTON} self-center text-negative`}
        >
          {t('ideas.ban')}
        </button>
      </div>

      <CravingDialog
        isOpen={isCravingOpen}
        ingredients={book.available
          .flatMap(each => each.ingredients)
          .filter(ingredient => !day.isMissing(ingredient))}
        groups={[
          ...new Set(
            book.dishes
              .filter(each => day.allows(each))
              .flatMap(each => (each.group ? [each.group.key] : [])),
          ),
        ]}
        selectedGroup={day.cravingGroup?.key}
        onPick={name => {
          setIsCravingOpen(false);
          act(() => craveIngredient(date, name));
        }}
        onPickGroup={group => {
          setIsCravingOpen(false);
          act(() => (group ? craveGroup(date, group) : stopCravingGroup(date)));
        }}
        onClose={() => setIsCravingOpen(false)}
      />
    </FridgeLayout>
  );
}

interface EmptyDeckProps {
  reason: SuggestionDeck['emptyReason'];
  craving?: string;
  kind?: string;
  onStopCraving: () => void;
  onStartAgain: () => void;
}

function EmptyDeck({ reason, craving, kind, onStopCraving, onStartAgain }: EmptyDeckProps) {
  const { t } = useTranslation();
  const action =
    'mt-3 font-sans font-semibold text-base underline underline-offset-4 cursor-pointer';

  if (reason === 'no-dishes' || reason === 'all-banned') {
    return (
      <>
        <h1 className="text-[36px] text-negative leading-[1.05]">{t(`ideas.empty.${reason}`)}</h1>
        <div className="flex flex-wrap gap-x-5">
          {reason === 'no-dishes' && (
            <Link to="/recipes/catalogue" className={`inline-block ${action}`}>
              {t('ideas.pickFromList')}
            </Link>
          )}
          <Link to="/recipes/new" className={`inline-block ${action}`}>
            {t('ideas.addDish')}
          </Link>
        </div>
      </>
    );
  }
  if (reason === 'nothing-with-craving') {
    return (
      <>
        <h1 className="text-[36px] text-negative leading-[1.05]">
          {kind
            ? craving
              ? t('ideas.empty.nothingOfKindWith', { kind, name: craving })
              : t('ideas.empty.nothingOfKind', { kind })
            : t('ideas.empty.nothingWith', { name: craving })}
        </h1>
        <button type="button" onClick={onStopCraving} className={action}>
          {t('ideas.showTheRest')}
        </button>
      </>
    );
  }

  return (
    <>
      <h1 className="text-[36px] text-negative leading-[1.05]">{t('ideas.empty.nothingLeft')}</h1>
      <p className="mt-2 text-[19px] text-muted">{t('ideas.empty.nothingLeftHint')}</p>
      <button type="button" onClick={onStartAgain} className={action}>
        {t('ideas.startAgain')}
      </button>
    </>
  );
}

/** Dragging the note right means "yes", left means "another one", as with the buttons below. */
function useSwipe(onAnswer: (answer: 'yes' | 'no') => void) {
  const start = useRef<number | undefined>(undefined);
  const [offset, setOffset] = useState(0);

  const end = () => {
    if (Math.abs(offset) >= SWIPE_IN_PX) {
      onAnswer(offset > 0 ? 'yes' : 'no');
    }
    start.current = undefined;
    setOffset(0);
  };

  return {
    style: {
      transform: `translateX(${offset}px) rotate(${offset / 25}deg)`,
      transition: start.current === undefined ? 'transform 0.25s ease-out' : 'none',
    },
    handlers: {
      onPointerDown: (event: PointerEvent) => {
        if ((event.target as HTMLElement).closest('button, a')) {
          return;
        }
        start.current = event.clientX;
        event.currentTarget.setPointerCapture(event.pointerId);
      },
      onPointerMove: (event: PointerEvent) => {
        if (start.current !== undefined) {
          setOffset(event.clientX - start.current);
        }
      },
      onPointerUp: end,
      onPointerCancel: () => {
        start.current = undefined;
        setOffset(0);
      },
    },
  };
}
