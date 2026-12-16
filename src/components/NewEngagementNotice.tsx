import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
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

/** A small card centred under the header on the home page that points to the newest Engagement article, for a week. */
export const NewEngagementNotice: React.FC = () => {
  const key = `techne:notice:${FRESH?.slug}`;
  const [hidden, setHidden] = useState(() => wasDismissed(key));
  if (!FRESH) return null;

  const dismiss = () => {
    setHidden(true);
    try {
      localStorage.setItem(key, '1');
    } catch {
      // shortcut: private mode cannot remember it, so the card comes back on the next visit
    }
  };

  return (
    <AnimatePresence>
      {!hidden && (
        <motion.aside
          aria-label="New engagement"
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, transition: { duration: 0.2 } }}
          transition={{ duration: 0.5, delay: 2.5, ease: [0.16, 1, 0.3, 1] }}
          // The top clears the header: 64px on a phone, and the 36px utility bar plus the 72px header on a wider screen.
          className="fixed z-40 inset-x-0 mx-auto top-[5.5rem] md:top-[7.75rem] w-[calc(100%-2rem)] sm:w-[22rem] bg-paper border border-rule rounded-[4px] shadow-[0_8px_24px_-12px_rgb(11_37_54_/_0.35)]"
        >
          <Link to={`/${PANEL_IDS.BLOG}/${FRESH.slug}`} onClick={dismiss} className="group flex items-center gap-3 p-3 pr-12">
            <img src={FRESH.image} alt="" className="h-12 w-12 shrink-0 rounded-[4px] object-cover" draggable="false" />
            <span className="min-w-0">
              <span className="block text-[0.8125rem] text-ink-3">New engagement</span>
              <span className="block text-[0.9375rem] font-semibold leading-snug text-ink group-hover:text-accent transition-colors duration-150">
                {FRESH.title}
              </span>
            </span>
          </Link>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Dismiss"
            className="absolute top-1 right-1 grid h-8 w-8 place-items-center rounded-[4px] text-ink-3 hover:text-ink transition-colors duration-150 cursor-pointer"
          >
            <X size={16} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </motion.aside>
      )}
    </AnimatePresence>
  );
};
