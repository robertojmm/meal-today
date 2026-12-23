import { type MouseEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useNavigate } from 'react-router';

import { nameOf, useSession } from '../auth/auth-client';
import { Cloche, OPENING_IN_MS } from '../components/cloche';
import { Icon } from '../components/icon';
import { FridgeLayout } from '../meals/components/fridge-layout';
import { Note } from '../meals/components/note';
import { today, useDay, useHistory, useIsWelcomed, useShoppingList } from '../meals/meals';
import { dayName } from '../meals/when';
import { useProfile } from '../profile/api';
import { Avatar } from '../profile/components/avatar';
import { playLidSound } from '../sound/lid-sound';

export function Home() {
  const { t, i18n } = useTranslation();
  const date = today();
  const day = useDay(date);
  const lastMeal = useHistory().days.find(each => each.date.isBefore(date));
  const toBuy = useShoppingList().toBuy.length;
  const isWelcomed = useIsWelcomed();
  const session = useSession();
  const navigate = useNavigate();
  const [isOpening, setIsOpening] = useState(false);

  // The lid comes off first, and then the ideas: unless motion is better kept to a minimum.
  const lift = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) {
      return;
    }
    event.preventDefault();
    if (isOpening) {
      return;
    }
    const isCalm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setIsOpening(true);
    playLidSound();
    setTimeout(() => navigate('/ideas'), isCalm ? 0 : OPENING_IN_MS);
  };

  // The very first time, dishes to pick from; signed in, they come from the account instead.
  if (!isWelcomed && !session.isPending && !session.data) {
    return <Navigate to="/welcome" replace />;
  }

  return (
    <FridgeLayout>
      <title>{t('home.title')}</title>
      <header className="flex items-center justify-between">
        <div className="flex flex-col gap-1.5">
          <span className="font-semibold text-[15px] text-muted">
            {dayName(i18n.language, date)}
          </span>
          {session.data && <Me user={session.data.user} />}
        </div>
        <Link
          to="/settings"
          aria-label={t('settings.title')}
          className="inline-flex size-11 items-center justify-center rounded-[12px] bg-raised/65 hover:bg-raised"
        >
          <Icon name="settings" />
        </Link>
      </header>

      <div className="flex flex-1 flex-col items-center justify-center gap-6 py-8">
        {day.meal ? (
          <Note paper="yellow" pin="blue" tilt="rotate-[1.5deg]" className="w-full font-hand">
            <p className="text-[#7a6a1e] text-xl">{t('home.todayIs')}</p>
            <h1 className="mt-1 text-[42px] text-pen leading-none">{day.meal.dishName}</h1>
            <Link
              to="/ideas"
              className="mt-3 inline-block font-sans font-semibold text-sm underline underline-offset-4"
            >
              {t('home.changeIdea')}
            </Link>
          </Note>
        ) : (
          <>
            <Link
              to="/ideas"
              onClick={lift}
              className="group flex flex-col items-center gap-3.5 rounded-[24px] px-4 pt-2 pb-3 text-center"
            >
              <Cloche
                isOpen={isOpening}
                className="w-[270px] transition-transform active:translate-y-1"
              />
              <h1 className="font-bold text-[30px] leading-[1.05]">{t('home.question')}</h1>
            </Link>
            <p className="font-medium text-[15px] text-muted">{t('home.tapForIdeas')}</p>
          </>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3.5">
        <Link to="/history" className="block">
          <Note pin="blue" tilt="-rotate-2" className="h-full px-3.5 pt-5 pb-3 font-hand">
            <p className="text-[17px] text-faint">{t('home.lastMeal')}</p>
            <p className="text-[23px] text-pen leading-tight">
              {lastMeal?.meal?.dishName ?? t('home.nothingYet')}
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

/** Who is using the app: their face and name, which lead to their account. */
function Me({ user }: { user: Parameters<typeof nameOf>[0] & { id: string } }) {
  const { t } = useTranslation();
  const profile = useProfile(user.id);
  const name = nameOf(user);

  return (
    <Link
      to="/account"
      aria-label={t('account.title')}
      className="-ml-1 flex items-center gap-2 self-start rounded-full py-1 pr-3 pl-1 hover:bg-raised/65"
    >
      <Avatar avatar={profile.data?.avatar} name={name} className="size-9 text-base" />
      <span className="font-bold text-[17px]">{name}</span>
    </Link>
  );
}
