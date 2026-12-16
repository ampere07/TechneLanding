import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, X } from 'lucide-react';
import { PANEL_IDS } from '../constants';
import { BLOG_POSTS } from '../content/blog';

const WEEK = 7 * 24 * 60 * 60 * 1000;
/** The article to point to: one that went up in the last week. Worked out once, when the page loads. */
const FRESH = BLOG_POSTS.find((post) => post.announced && Date.now() < Date.parse(post.announced) + WEEK);

const wasDismissed = (key: string) => {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
};

/** A banner at the top of the home page, above the first section, that points to the newest Engagement article for a week. */
export const NewEngagementNotice: React.FC = () => {
  const key = `techne:notice:${FRESH?.slug}`;
  const [hidden, setHidden] = useState(() => wasDismissed(key));
  if (!FRESH || hidden) return null;

  const dismiss = () => {
    setHidden(true);
    try {
      localStorage.setItem(key, '1');
    } catch {
      // shortcut: private mode cannot remember it, so the banner comes back on the next visit
    }
  };

  return (
    <section aria-label="New engagement" className="bg-paper border-b border-rule">
      <div className="wrap flex items-center gap-4 py-4">
        <Link to={`/${PANEL_IDS.BLOG}/${FRESH.slug}`} className="group flex flex-1 min-w-0 items-center gap-3 sm:gap-5">
          <img src={FRESH.image} alt="" className="h-14 w-20 sm:h-16 sm:w-28 shrink-0 rounded-[4px] object-cover" draggable="false" />
          <span className="min-w-0 flex-1">
            <span className="block text-[0.8125rem] text-ink-3">New engagement</span>
            <span className="block text-[0.9375rem] sm:text-[1.0625rem] font-semibold leading-snug text-ink group-hover:text-accent transition-colors duration-150">
              {FRESH.title}
            </span>
            <span className="mt-0.5 text-[0.8125rem] sm:text-[0.9375rem] leading-snug text-ink-2 line-clamp-2">{FRESH.summary}</span>
          </span>
          <span className="text-link hidden md:inline-flex shrink-0">
            Read the article
            <ArrowRight size={15} aria-hidden="true" />
          </span>
        </Link>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss"
          className="grid h-8 w-8 shrink-0 place-items-center rounded-[4px] text-ink-3 hover:text-ink transition-colors duration-150 cursor-pointer"
        >
          <X size={16} strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
};
