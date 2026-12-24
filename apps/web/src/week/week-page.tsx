import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import type { MealDay } from '@meal-today/meals-domain';

import { FridgeLayout } from '../meals/components/fridge-layout';
import { forgetMeal } from '../meals/meal-actions';
import { today, useHistory } from '../meals/meals';
import { dayName, weekOf } from '../meals/when';

const TILTS = ['-rotate-1', 'rotate-[0.8deg]', '-rotate-[0.6deg]', 'rotate-[0.4deg]', 'rotate-1'];

/** This week and the next, day by day: what was eaten, and what is planned. */
export default function WeekPage() {
  const { t } = useTranslation();
  const date = today();
  const thisWeek = weekOf(date);
  const nextWeek = weekOf(date.plusDays(7));

  return (
    <FridgeLayout isWide>
      <title>{t('week.title')}</title>
      <header className="flex flex-col gap-1">
        <h1 className="font-bold text-[26px] lg:text-[34px]">{t('week.title')}</h1>
        <p className="font-medium text-muted text-sm leading-snug lg:text-base">{t('week.hint')}</p>
      </header>
      <Days title={t('week.thisWeek')} days={thisWeek} date={date} />
      <Days title={t('week.nextWeek')} days={nextWeek} date={date} />
      <Link
        to="/history"
        className="mt-8 self-start font-semibold text-sm underline underline-offset-4"
      >
        {t('week.history')}
      </Link>
    </FridgeLayout>
  );
}

function Days({ title, days, date }: { title: string; days: MealDay[]; date: MealDay }) {
  const { t, i18n } = useTranslation();
  const history = useHistory();
  const id = `week-${days[0]?.toPrimitives()}`;

  return (
    <section aria-labelledby={id} className="mt-7 flex flex-col gap-4">
      <h2 id={id} className="font-semibold text-muted text-sm uppercase tracking-wide">
        {title}
      </h2>
      <ol className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        {days.map((each, index) => {
          const isToday = each.isEqualTo(date);
          const isPast = each.isBefore(date);
          const meal = history.days.find(day => day.date.isEqualTo(each))?.meal;
          const label = isToday
            ? t('when.today')
            : each.isEqualTo(date.plusDays(1))
              ? t('when.tomorrow')
              : dayName(i18n.language, each);
          const ideas = isToday ? '/ideas' : `/ideas?day=${each.toPrimitives()}`;

          return (
            <li
              key={each.toPrimitives()}
              aria-current={isToday ? 'date' : undefined}
              className={`flex flex-col gap-1 px-4 pt-3 pb-3 shadow-[0_4px_10px_rgba(35,64,58,0.14)] lg:min-h-24 ${isPast ? 'min-h-0' : 'min-h-24'} ${TILTS[index % TILTS.length]} ${
                isToday
                  ? 'bg-raised outline-[2.5px] outline-accent outline-offset-[3px] outline-dashed'
                  : isPast
                    ? 'bg-surface/55 shadow-none'
                    : 'bg-surface'
              }`}
            >
              <p className="font-semibold text-[13px] text-muted">{label}</p>
              <p
                className={`font-hand text-[22px] leading-tight ${meal ? 'text-pen' : 'text-faint'}`}
              >
                {meal?.dishName ?? (isPast ? '' : t('week.nothing'))}
              </p>
              {!isPast && (
                <div className="mt-auto flex flex-wrap gap-x-3 pt-1">
                  <Link
                    to={ideas}
                    state={{ from: '/week' }}
                    aria-label={`${t(meal ? 'week.change' : 'week.pick')} · ${label}`}
                    className="inline-flex min-h-9 items-center font-semibold text-sm underline underline-offset-4"
                  >
                    {t(meal ? 'week.change' : 'week.pick')}
                  </Link>
                  {meal && (
                    <button
                      type="button"
                      onClick={() => forgetMeal(each)}
                      aria-label={t('week.removeLabel', { dish: meal.dishName, day: label })}
                      className="inline-flex min-h-9 cursor-pointer items-center font-semibold text-faint text-sm underline underline-offset-4"
                    >
                      {t('week.remove')}
                    </button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
