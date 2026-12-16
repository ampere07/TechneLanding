import React, { useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import { motion, useMotionValueEvent, useScroll } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { PANEL_IDS } from '../constants';
import { SERVICES } from '../content/site';
import type { FabricFrame } from '../three/FabricStage';
import { FabricView } from './FabricView';

const FOCUSES = ['rack', ...SERVICES.map((service) => service.id)] as const;

/** How much scrolling each step takes, as a share of the screen height. */
const STEP_VH = 60;

/**
 * Where the model sits on the screen, as shares of the screen's width and height. The text is always in the upper
 * left. The racks and, on a narrow screen, every service's model take the part of the screen under the text. On a wide
 * screen each service's model sits to the right of its text.
 */
const SERVICE_WIDE: FabricFrame = { x: 0.4, y: 0, w: 0.56, h: 1 };
/** The width of five racks in the 3D model, in its own units. */
const FIVE_RACKS = 3.46;
/** The whole screen. */
const FULL: FabricFrame = { x: 0, y: 0, w: 1, h: 1 };

const useWideScreen = () =>
  useSyncExternalStore(
    (notify) => {
      const list = window.matchMedia('(min-width: 1024px)');
      list.addEventListener('change', notify);
      return () => list.removeEventListener('change', notify);
    },
    () => window.matchMedia('(min-width: 1024px)').matches,
  );

/**
 * The home page. One 3D scene stays pinned on screen while the visitor scrolls. It opens on a row of server racks
 * with the middle one opening its door, and each stretch of scrolling after that plays one service's animation on
 * the data hall: IP Transit, Metro-E, Content and so on.
 */
export const ScrollRack: React.FC = () => {
  const track = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const content = useRef<HTMLDivElement>(null);
  /** Where the text ends, as a share of the screen's height, and where the page's content column starts and how wide it is, as shares of its width. */
  const [place, setPlace] = useState({ below: 0.5, top: 0.6, left: 0.2, width: 0.6 });
  const wide = useWideScreen();
  const { scrollYProgress } = useScroll({ target: track, offset: ['start start', 'end end'] });
  useMotionValueEvent(scrollYProgress, 'change', (value) =>
    setStep(Math.min(FOCUSES.length - 1, Math.max(0, Math.floor(value * FOCUSES.length)))),
  );

  const service = step === 0 ? null : SERVICES[step - 1];
  /** IP Transit shows its map in the middle of the screen, and its text sits in the lower left. */
  const lower = service?.id === 'ip-transit';

  // The model starts just under the text, however tall the text is on this screen, and is as wide as the content column.
  useLayoutEffect(() => {
    const room = stage.current;
    const words = text.current;
    const column = content.current;
    if (!room || !words || !column) return;
    const measure = () => {
      const pad = parseFloat(getComputedStyle(column).paddingLeft) || 0;
      const round = (value: number) => Math.round(value * 1000) / 1000;
      const next = {
        below: Math.min(0.75, Math.max(0.3, round((words.offsetTop + words.offsetHeight + 16) / room.clientHeight))),
        top: Math.min(0.9, Math.max(0.3, round((words.offsetTop - 8) / room.clientHeight))),
        left: round((column.getBoundingClientRect().left - room.getBoundingClientRect().left + pad) / room.clientWidth),
        width: round((column.clientWidth - 2 * pad) / room.clientWidth),
      };
      setPlace((now) => (now.below === next.below && now.top === next.top && now.left === next.left && now.width === next.width ? now : next));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(words);
    watch.observe(room);
    return () => watch.disconnect();
  }, [step]);

  // Five racks fill the content column of a wide screen, with empty space either side. On a narrow one the racks are
  // bigger, so the row is cropped to the middle few.
  const underText = useMemo<FabricFrame>(
    () =>
      wide
        ? { x: place.left, y: place.below, w: place.width, h: 1 - place.below, across: FIVE_RACKS }
        : { x: 0, y: place.below, w: 1, h: 1 - place.below, across: 1.6 },
    [place, wide],
  );
  // On a narrow screen the map takes the part above its text.
  const aboveText = useMemo<FabricFrame>(() => ({ x: 0, y: 0, w: 1, h: place.top }), [place.top]);
  const frame = lower ? (wide ? FULL : aboveText) : service && wide ? SERVICE_WIDE : underText;

  return (
    <section ref={track} className="relative bg-paper-2" style={{ height: `calc(${FOCUSES.length * STEP_VH}svh + 100svh)` }}>
      <div ref={stage} className="sticky top-16 lg:top-[72px] h-[calc(100svh-4rem)] lg:h-[calc(100svh-72px)] overflow-hidden">
        {/* A service's model is cut off at the edge of its area, so it never runs under the text. */}
        <div
          className="absolute inset-0 transition-[clip-path] duration-700 ease-out"
          style={{ clipPath: service && !lower ? `inset(${frame.y * 100}% 0 0 ${frame.x * 100}%)` : 'inset(0)' }}
        >
          {/* The ten city names would run into each other on a narrow screen. */}
          <FabricView focus={FOCUSES[step]} frame={frame} labels={wide || !lower} className="h-full" />
        </div>

        <div ref={content} className={`wrap relative h-full pointer-events-none flex flex-col ${lower ? 'justify-end' : ''}`}>
          {/* The text block stays put between steps and glides to its new corner, and its words fade in. */}
          <motion.div
            ref={text}
            layout="position"
            transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
            className={`pointer-events-auto ${
              lower ? 'mb-4 lg:mb-10 -ml-4 pl-4 pr-5 py-4 rounded-[4px] bg-paper/85 backdrop-blur-sm' : 'pt-6 lg:pt-10'
            } ${service ? 'max-w-[26rem]' : 'max-w-[46rem]'}`}
          >
          <motion.div
            key={step}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          >
            {service ? (
              <>
                <h2 className="heading-2">{service.name}</h2>
                <p className="body-copy mt-3">{service.summary}</p>
                <p className="hidden sm:block text-[0.875rem] text-ink-2 mt-3">
                  <span className="font-semibold text-ink">Built for: </span>
                  {service.builtFor}
                </p>
                <Link to={service.path} className="text-link mt-4">
                  {service.name} details
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </>
            ) : (
              <>
                <h1 className="heading-1 lg:text-[clamp(2rem,3vw,2.75rem)]">
                  IP transit, <span className="whitespace-nowrap">Metro-E</span>, colocation and virtual interconnection for Philippine networks
                </h1>
                <p className="lede mt-3 lg:mt-4">
                  Techne is a carrier-neutral network provider and engineering firm. Scroll to see how each service runs on one fabric.
                </p>
                <div className="flex flex-wrap gap-3 mt-4 lg:mt-5">
                  <Link to={`/${PANEL_IDS.CONTACT}`} className="btn-primary">Contact us</Link>
                  <Link to={`/${PANEL_IDS.SERVICES}`} className="btn-secondary">View all services</Link>
                </div>
              </>
            )}
            <div aria-hidden="true" className="flex gap-1.5 mt-5">
              {FOCUSES.map((focus, index) => (
                <span key={focus} className={`h-1 w-6 rounded-full transition-colors duration-300 ${index === step ? 'bg-accent' : 'bg-rule-strong'}`} />
              ))}
            </div>
          </motion.div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};
