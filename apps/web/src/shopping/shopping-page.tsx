import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { useSession } from '../auth/auth-client';
import {
  FIELD_BOX,
  FIELD_INPUT,
  LINK_BUTTON,
  SMALL_OTHER_BUTTON,
} from '../components/button-styles';
import { Icon } from '../components/icon';
import { useFamily } from '../family/api';
import { namesOf, People } from '../family/components/people';
import { FridgeLayout } from '../meals/components/fridge-layout';
import { Note } from '../meals/components/note';
import { addToShoppingList, clearBought } from '../meals/meal-actions';
import { today, useDay, useShoppingList } from '../meals/meals';
import { asText, ShoppingItems } from './components/shopping-items';

const PANEL = 'flex flex-col gap-3 rounded-[22px] bg-raised/70 p-5';

export default function ShoppingPage() {
  const { t } = useTranslation();
  const date = today();
  const day = useDay(date);
  const list = useShoppingList();
  const session = useSession();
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
    <FridgeLayout isWide>
      <title>{t('shopping.title')}</title>
      <div className="flex flex-1 flex-col gap-8 pt-5 lg:flex-row lg:items-start lg:gap-10 lg:pt-12">
        <div className="flex flex-col gap-8 lg:max-w-3xl lg:flex-[3]">
          {day.meal && (
            <Note
              paper="yellow"
              pin="blue"
              tilt="rotate-[1.5deg]"
              className="font-hand lg:hidden print:hidden"
            >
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
            tilt="-rotate-1 lg:-rotate-[0.6deg]"
            className="bg-[repeating-linear-gradient(transparent_0_39px,#dce6f2_39px_40px)] bg-position-[0_22px] lg:bg-position-[0_20px] lg:px-10 lg:pt-10 lg:pb-7 print:rotate-0 print:shadow-none"
          >
            <h1 className="font-hand text-[28px] text-negative lg:text-[40px] lg:leading-[60px]">
              {t('shopping.title')}
            </h1>
            {list.items.length === 0 ? (
              <p className="font-hand text-[22px] text-faint">{t('shopping.empty')}</p>
            ) : (
              <ShoppingItems list={list} date={date} className="lg:block lg:columns-2 lg:gap-9" />
            )}
            <form onSubmit={add} className={`mt-3 h-11 px-3 lg:h-12 ${FIELD_BOX} print:hidden`}>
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
            <p className="mt-3 text-[13px] text-faint lg:hidden print:hidden">
              {t('shopping.how')}
            </p>
          </Note>

          {hasBought && (
            <button
              type="button"
              onClick={() => clearBought()}
              className={`${LINK_BUTTON} self-center lg:self-start print:hidden`}
            >
              {t('shopping.clearBought')}
            </button>
          )}
        </div>

        <aside className="hidden flex-col gap-4 lg:flex lg:max-w-sm lg:flex-[1.3] print:hidden">
          {session.data && <Shared userId={session.data.user.id} />}
          <TakeIt text={asText(list)} />
          <p className="px-2 text-muted text-sm leading-relaxed">{t('shopping.how')}</p>
        </aside>
      </div>
    </FridgeLayout>
  );
}

/** Who else sees the list, when it is a family's. */
function Shared({ userId }: { userId: string }) {
  const { t, i18n } = useTranslation();
  const family = useFamily(userId);
  const members = family.data?.members ?? [];

  if (members.length < 2) {
    return null;
  }

  return (
    <section aria-labelledby="shared-title" className={PANEL}>
      <h2 id="shared-title" className="font-bold text-lg">
        {t('shopping.sharedTitle')}
      </h2>
      <People people={members} me={userId} />
      <p className="text-muted text-sm leading-relaxed">
        {t('shopping.sharedWhat', {
          names: namesOf(
            members.filter(member => member.userId !== userId),
            i18n.language,
          ),
        })}
      </p>
    </section>
  );
}

/** To take the list to the shop: as text for a message, or on paper. */
function TakeIt({ text }: { text: string }) {
  const { t } = useTranslation();
  const [isCopied, setIsCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2_000);
    } catch {
      setIsCopied(false);
    }
  };

  return (
    <section aria-labelledby="take-title" className={PANEL}>
      <h2 id="take-title" className="font-bold text-lg">
        {t('shopping.takeTitle')}
      </h2>
      <div className="flex flex-wrap gap-2.5">
        <button type="button" onClick={copy} disabled={!text} className={SMALL_OTHER_BUTTON}>
          <Icon name={isCopied ? 'check' : 'copy'} className="size-4" />
          <span aria-live="polite">{t(isCopied ? 'shopping.copied' : 'shopping.copy')}</span>
        </button>
        <button type="button" onClick={() => window.print()} className={SMALL_OTHER_BUTTON}>
          <Icon name="print" className="size-4" />
          {t('shopping.print')}
        </button>
      </div>
      <p className="text-muted text-sm leading-relaxed">{t('shopping.samePhone')}</p>
    </section>
  );
}
