import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { PANEL_IDS } from '../constants';
import { BLOG_POSTS } from '../content/blog';

/** The end of the month that starts on an article's `announced` day, as a time in milliseconds. */
const monthAfter = (day: string) => {
  const end = new Date(day);
  end.setUTCMonth(end.getUTCMonth() + 1);
  return end.getTime();
};

/** The article to point to: one announced within the last month. Worked out once, when the page loads. */
const FRESH = BLOG_POSTS.find((post) => post.announced && Date.now() < monthAfter(post.announced));

/** A banner at the top of the home page, above the first section, that points to the newest Engagement article for a month. */
export const NewEngagementNotice: React.FC = () => {
  if (!FRESH) return null;

  return (
    <section aria-label="New engagement" className="bg-paper border-b border-rule">
      <div className="wrap py-4">
        <Link to={`/${PANEL_IDS.BLOG}/${FRESH.slug}`} className="group flex items-center gap-3 sm:gap-5">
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
      </div>
    </section>
  );
};
