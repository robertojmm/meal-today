import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useNavigate } from 'react-router';

import type { MealDay, MealHistory } from '@meal-today/meals-domain';

import { useSession } from '../auth/auth-client';
import { Cloche, OPENING_IN_MS } from '../components/cloche';
import { Icon } from '../components/icon';
import { FridgeLayout } from '../meals/components/fridge-layout';
import { Me } from '../meals/components/me';
import { Note } from '../meals/components/note';
import { isTyping } from '../meals/keys';
import { forgetMeal } from '../meals/meal-actions';
import { today, useDay, useHistory, useIsWelcomed, useShoppingList } from '../meals/meals';
import { dayName, weekOf } from '../meals/when';
import { ShoppingItems } from '../shopping/components/shopping-items';
import { playLidSound } from '../sound/lid-sound';

export function Home() {
  const { t, i18n } = useTranslation();
  const date = today();
  const day = useDay(date);
  const history = useHistory();
  // The next day with a meal planned: history is newest first.
  const next = [...history.days].reverse().find(each => date.isBefore(each.date));
  const nextLabel =
    next &&
    (next.date.isEqualTo(date.plusDays(1))
      ? t('when.tomorrow')
      : dayName(i18n.language, next.date));
  const list = useShoppingList();
  const toBuy = list.toBuy.length;
  const isWelcomed = useIsWelcomed();
  const session = useSession();
  const navigate = useNavigate();
  const [isOpening, setIsOpening] = useState(false);
  const isOpeningNow = useRef(false);

  // The lid comes off first, and then the ideas: unless motion is better kept to a minimum.
  const lift = () => {
    if (isOpeningNow.current) {
      return;
    }
    isOpeningNow.current = true;
    const isCalm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setIsOpening(true);
    playLidSound();
    setTimeout(() => navigate('/ideas'), isCalm ? 0 : OPENING_IN_MS);
  };
  const liftRef = useRef(lift);
  liftRef.current = lift;

  // On a computer, the space bar lifts it too.
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (event.key === ' ' && !isTyping(event) && !event.repeat) {
        event.preventDefault();
        liftRef.current();
      }
    };
    window.addEventListener('keydown', press);

    return () => window.removeEventListener('keydown', press);
  }, []);

  // The very first time, dishes to pick from; signed in, they come from the account instead.
  if (!isWelcomed && !session.isPending && !session.data) {
    return <Navigate to="/welcome" replace />;
  }

  return (
    <FridgeLayout isWide>
      <title>{t('home.title')}</title>
      <header className="flex items-center justify-between">
        <div className="flex flex-col gap-1.5">
          <span className="font-semibold text-[15px] text-muted lg:font-bold lg:text-[32px] lg:text-ink">
            {dayName(i18n.language, date)}
          </span>
          {session.data && <Me user={session.data.user} className="-ml-1 self-start lg:hidden" />}
        </div>
        <Link
          to="/settings"
          aria-label={t('settings.title')}
          className="inline-flex size-11 items-center justify-center rounded-[12px] bg-raised/65 hover:bg-raised lg:hidden"
        >
          <Icon name="settings" />
        </Link>
      </header>

      <div className="flex flex-1 flex-col gap-6 lg:flex-none lg:flex-row lg:items-start lg:gap-12">
        <div className="flex flex-1 flex-col items-center justify-center gap-6 py-8 lg:flex-[3] lg:py-6">
          {day.meal ? (
            <Note
              paper="yellow"
              pin="blue"
              tilt="rotate-[1.5deg]"
              className="w-full font-hand lg:mt-10 lg:max-w-xl lg:px-9 lg:pt-10 lg:pb-7"
            >
              <p className="text-[#7a6a1e] text-xl lg:text-2xl">{t('home.todayIs')}</p>
              <h1 className="mt-1 text-[42px] text-pen leading-none lg:text-[64px]">
                {day.meal.dishName}
              </h1>
              <div className="mt-3 flex flex-wrap gap-x-5 font-sans font-semibold text-sm">
                <Link
                  to="/ideas"
                  className="inline-flex min-h-9 items-center underline underline-offset-4"
                >
                  {t('home.changeIdea')}
                </Link>
                <button
                  type="button"
                  onClick={() => forgetMeal(date)}
                  className="inline-flex min-h-9 cursor-pointer items-center text-[#7a6a1e] underline underline-offset-4"
                >
                  {t('home.clearMeal')}
                </button>
              </div>
            </Note>
          ) : (
            <>
              <Link
                to="/ideas"
                onClick={event => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) {
                    return;
                  }
                  event.preventDefault();
                  lift();
                }}
                className="group flex flex-col items-center gap-3.5 rounded-[24px] px-4 pt-2 pb-3 text-center"
              >
                <Cloche
                  isOpen={isOpening}
                  className="w-[270px] transition-transform active:translate-y-1 lg:w-[380px]"
                />
                <h1 className="font-bold text-[30px] leading-[1.05] lg:text-[44px]">
                  {t('home.question')}
                </h1>
              </Link>
              <p className="font-medium text-[15px] text-muted lg:text-lg">
                <span className="lg:hidden">{t('home.tapForIdeas')}</span>
                <span className="hidden lg:inline">
                  {t('home.clickForIdeas')}{' '}
                  <kbd className="rounded-md border-[1.5px] border-line bg-raised px-2 font-sans">
                    {t('keys.space')}
                  </kbd>
                </span>
              </p>
            </>
          )}
        </div>

        {/* On a computer the list is always in sight, ready to tick off. */}
        <Note
          paper="yellow"
          pin="green"
          tilt="rotate-[1.2deg]"
          className="mt-12 hidden max-w-md flex-[2] px-7 pt-9 pb-5 lg:block"
        >
          <h2 className="font-hand text-[30px] text-negative">{t('shopping.title')}</h2>
          {list.items.length === 0 ? (
            <p className="font-hand text-[22px] text-faint">{t('shopping.empty')}</p>
          ) : (
            <ShoppingItems list={list} date={date} canRemove={false} />
          )}
          <Link
            to="/shopping"
            className="mt-2 inline-flex min-h-11 items-center font-semibold text-sm underline underline-offset-4"
          >
            {t('home.wholeList')}
          </Link>
        </Note>
      </div>

      <Week date={date} history={history} todayMeal={day.meal?.dishName} />

      <div className="grid grid-cols-2 gap-3.5 lg:hidden">
        <Link to="/week" className="block">
          <Note pin="blue" tilt="-rotate-2" className="h-full px-3.5 pt-5 pb-3 font-hand">
            <p className="text-[17px] text-faint">{next ? nextLabel : t('home.weekNote')}</p>
            <p className="text-[23px] text-pen leading-tight">
              {next?.meal?.dishName ?? t('home.planTheWeek')}
            </p>
          </Note>
        </Link>
        <Link to="/shopping" className="block">
          <Note
            paper="yellow"
            pin="green"
            tilt="rotate-[1.8deg]"
            className="h-full px-3.5 pt-5 pb-3 font-hand"
          >
            <p className="text-[17px] text-faint">{t('home.shopping')}</p>
            <p className="text-[23px] text-pen leading-tight">
              {toBuy === 0 ? t('home.nothingToBuy') : t('home.thingsToBuy', { count: toBuy })}
            </p>
          </Note>
        </Link>
      </div>
    </FridgeLayout>
  );
}

const TILTS = ['-rotate-1', 'rotate-[0.8deg]', '-rotate-[0.6deg]', 'rotate-0', 'rotate-1'];

/** This week on a computer, day by day: what was eaten, and today and what is to come, to plan. */
function Week({
  date,
  history,
  todayMeal,
}: {
  date: MealDay;
  history: MealHistory;
  todayMeal?: string;
}) {
  const { t, i18n } = useTranslation();

  return (
    <section aria-labelledby="week-title" className="mt-6 hidden flex-col gap-4 lg:flex">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="week-title" className="font-semibold text-muted text-sm uppercase tracking-wide">
          {t('home.week')}
        </h2>
        <Link to="/week" className="font-semibold text-sm underline underline-offset-4">
          {t('home.planTheWeek')}
        </Link>
      </div>
      <ol className="grid grid-cols-7 gap-4">
        {weekOf(date).map((each, index) => {
          const isToday = each.isEqualTo(date);
          const isPast = each.isBefore(date);
          const meal = isToday
            ? todayMeal
            : history.days.find(day => day.date.isEqualTo(each))?.meal?.dishName;
          const look = `flex min-h-20 flex-col px-3.5 pt-3 pb-3.5 shadow-[0_4px_10px_rgba(35,64,58,0.14)] ${TILTS[index % TILTS.length]} ${
            isToday
              ? 'bg-raised outline-[2.5px] outline-accent outline-offset-[3px] outline-dashed'
              : isPast || meal
                ? 'bg-surface'
                : 'bg-surface/45 shadow-none hover:bg-surface/80'
          }`;
          const content = (
            <>
              <span className="font-semibold text-[13px] text-muted">
                {dayName(i18n.language, each)}
              </span>
              <span className="mt-1 font-hand text-[20px] text-pen leading-tight">
                {meal ?? (isToday ? t('home.notChosen') : '')}
              </span>
              {!isPast && !isToday && !meal && (
                <span className="mt-auto font-semibold text-faint text-xs">{t('week.pick')}</span>
              )}
            </>
          );

          return (
            <li key={each.toPrimitives()} aria-current={isToday ? 'date' : undefined}>
              {isPast ? (
                <div className={`h-full ${look}`}>{content}</div>
              ) : (
                <Link
                  to={isToday ? '/ideas' : `/ideas?day=${each.toPrimitives()}`}
                  state={{ from: '/' }}
                  className={`h-full transition-transform hover:-translate-y-0.5 ${look}`}
                >
                  {content}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
