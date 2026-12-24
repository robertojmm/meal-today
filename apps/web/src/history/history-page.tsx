import { useTranslation } from 'react-i18next';

import { BackButton } from '../components/back-button';
import { FridgeLayout } from '../meals/components/fridge-layout';
import { Note } from '../meals/components/note';
import { today, useHistory } from '../meals/meals';
import { dayName } from '../meals/when';

const SHOWN_DAYS = 60;

export default function HistoryPage() {
  const { t, i18n } = useTranslation();
  const date = today();
  // What is planned for the days to come is not eaten yet.
  const days = useHistory()
    .days.filter(day => !date.isBefore(day.date))
    .slice(0, SHOWN_DAYS);

  return (
    <FridgeLayout>
      <title>{t('history.title')}</title>
      <header className="flex items-center gap-2.5">
        <BackButton />
        <h1 className="font-bold text-2xl">{t('history.title')}</h1>
      </header>
      <div className="pt-8">
        <Note
          pin="blue"
          tilt="rotate-[0.6deg]"
          className="bg-[repeating-linear-gradient(transparent_0_39px,#dce6f2_39px_40px)] bg-position-[0_22px] font-hand"
        >
          {days.length === 0 ? (
            <p className="text-[22px] text-faint">{t('history.empty')}</p>
          ) : (
            <ol>
              {days.map(day => (
                <li key={day.date.toPrimitives()} className="flex min-h-10 items-baseline gap-3">
                  <span className="w-28 shrink-0 text-[19px] text-faint">
                    {day.date.isEqualTo(date)
                      ? t('when.today')
                      : day.date.daysUntil(date) === 1
                        ? t('when.yesterday')
                        : dayName(i18n.language, day.date)}
                  </span>
                  <span className="text-[23px] text-pen leading-tight">{day.meal?.dishName}</span>
                </li>
              ))}
            </ol>
          )}
        </Note>
      </div>
    </FridgeLayout>
  );
}
