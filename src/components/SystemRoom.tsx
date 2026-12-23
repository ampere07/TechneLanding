import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { PANEL_IDS } from '../constants';
import { COMMAND_CENTER, PANEL, SYSTEM_SCREENS } from '../content/system';
import type { FocusRect } from '../three/ControlRoom';
import { Reveal } from './Reveal';

const SystemRoomCanvas = lazy(() => import('./SystemRoomCanvas'));

/** The room's own green, the one on the first clock over the video wall (`SIGNAL` in `ControlRoom.ts`). */
const GREEN = 'text-[#46d39a]';
const DOT = 'size-2 shrink-0 rounded-full bg-[#46d39a]';
/** A short window cannot hold the room and a paragraph, so the paragraph and the tags go (a phone, which has the list too, sooner). */
const SHORT = '[@media(max-height:640px)]:hidden max-md:[@media(max-height:700px)]:hidden';

/**
 * Beside the screen on a wide stage, below it on a narrow one (the breakpoint is the one the camera uses). Beside, it
 * is level with the screen's top, or higher if it is long and would run off the bottom of the stage.
 */
const panelPlace = ({ top, right, bottom, fit }: FocusRect) =>
  ({ '--panel-left': `${right + PANEL.gap}px`, '--panel-top': `${Math.max(16, Math.min(top, fit))}px`, '--below-top': `${bottom + 16}px` }) as React.CSSProperties;

/** The operations room, full width. Choosing a screen, in the room or from the hidden list, zooms to it and explains it. */
export const SystemRoom: React.FC = () => {
  const [selected, setSelected] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  /** True once the walk in has finished, which is when the label appears. */
  const [arrived, setArrived] = useState(false);
  /** Which screenshot the chosen monitor shows, and the room's way to step it. */
  const [slide, setSlide] = useState(0);
  const roomRef = useRef<{ step: (by: number) => void }>(null);
  const panelRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  /** Where the chosen screen sits on the stage. The explanation stands right beside it, or below it on a narrow stage. */
  const [focus, setFocus] = useState<FocusRect | null>(null);
  const screen = SYSTEM_SCREENS.find((item) => item.id === selected);
  const more = screen?.more ?? { label: 'System integration', page: 'SYSTEM_INTEGRATION' as const };
  // With no room on the page there is no monitor to step, so the screenshots are not mentioned either.
  const shots = failed ? 0 : (screen?.images?.length ?? 0);

  // The lists at the sides of the room start where the room does, just under the heading, whatever size that is.
  useEffect(() => {
    const heading = headingRef.current;
    const stage = stageRef.current;
    if (!heading || !stage) return;
    const place = () => stage.style.setProperty('--heading-bottom', `${heading.offsetTop + heading.offsetHeight}px`);
    place();
    const observer = new ResizeObserver(place);
    observer.observe(heading);
    return () => observer.disconnect();
  }, [failed]);

  useEffect(() => {
    if (!selected) return;
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setSelected(null);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [selected]);

  const buttons = SYSTEM_SCREENS.map((item) => (
    <li key={item.id}>
      <button
        type="button"
        aria-pressed={item.id === selected}
        onClick={() => setSelected(item.id === selected ? null : item.id)}
        className={`rounded-[3px] border px-3 py-2 text-[0.875rem] font-medium cursor-pointer transition-colors duration-150 pointer-events-auto ${
          item.id === selected ? 'border-accent bg-accent text-accent-ink' : 'border-rule-strong bg-paper text-ink hover:border-ink'
        }`}
      >
        {item.name}
      </button>
    </li>
  ));

  /** Choosing a system from a list. On a tablet the list is under the room, so the page goes back up to where the room zooms. */
  const choose = (id: string) => {
    setSelected(id);
    window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  /** A row of a list is a button that zooms to its screen. The padding is the button's, so the whole row can be pressed. */
  const rowButton =
    '-mx-2 w-[calc(100%+1rem)] cursor-pointer rounded-[3px] px-2 text-left transition-colors duration-150 hover:bg-white/10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#46d39a]';

  /** Some of the systems, for one of the two lists at the sides of the room: two lines each, numbered from `from`. */
  const sideRows = (from: number, to: number) =>
    COMMAND_CENTER.watch.slice(from, to).map(({ name, note, screen: id }, i) => (
      <li key={name} className="group border-t border-white/10 first:border-t-0">
        <button type="button" onClick={() => choose(id)} className={`${rowButton} grid grid-cols-[2rem_1fr] items-baseline py-2.5 group-first:pt-0`}>
          <span className={`font-data text-[0.8125rem] ${GREEN}`}>{String(from + i + 1).padStart(2, '0')}</span>
          <span className="font-data text-[0.8125rem] uppercase tracking-[0.08em] xl:text-[0.9375rem] xl:tracking-[0.12em]">{name}</span>
          {/* The room has a fixed height under the heading, so a short window drops what each system does and the closing line. */}
          <span className="col-start-2 text-[0.8125rem] text-white/60 xl:text-[0.875rem] [@media(max-height:760px)]:hidden">{note}</span>
        </button>
      </li>
    ));
  const pager = '-my-1.5 p-1.5 text-ink-2 hover:text-ink transition-colors duration-150 cursor-pointer';
  const sideCard = 'pointer-events-auto w-[clamp(11rem,19vw,22rem)] rounded-[4px] border border-white/10 bg-[#0c0f11]/85 p-4';

  return (
    // On a phone the room, the heading and the list are one screen: the list stands over the bottom of the room, and
    // the room is framed between the heading and the list. From 768px up the list is a band under the room, and from
    // 1024px up it is split in two, at the left and right of the room, so the page is one screen there too.
    <div className={failed ? '' : 'relative h-[calc(100svh-4rem)] min-h-[36.5rem] md:h-auto md:min-h-0'}>
      <div className={`relative ${failed ? '' : 'h-full bg-[#2a2d30] md:h-auto'}`}>
        {!failed && (
          <div ref={stageRef} className="relative h-full md:h-auto">
            <div
              className={`relative overflow-hidden bg-[#2a2d30] h-full md:h-[calc(100svh-6.25rem)] lg:h-[calc(100svh-6.75rem)] md:min-h-[360px] transition-opacity duration-500 ${ready ? 'opacity-100' : 'opacity-0'}`}
              role="img"
              aria-label="A network operations room with a wall of four TVs above a curved desk with five monitors and a tablet"
            >
              <Suspense fallback={null}>
                <SystemRoomCanvas
                  selected={selected}
                  onSelect={setSelected}
                  onFocus={setFocus}
                  onReady={() => setReady(true)}
                  onArrived={() => setArrived(true)}
                  onSlide={setSlide}
                  ref={roomRef}
                  panelHeight={() => panelRef.current?.offsetHeight ?? 0}
                  topInset={() => (headingRef.current ? headingRef.current.offsetTop + headingRef.current.offsetHeight : 0)}
                  onFailed={() => setFailed(true)}
                />
              </Suspense>
            </div>
            {/* Outside the image above, so the heading stays a heading. */}
            {/* The dark wash under the text keeps it readable where a ceiling light is behind it. It fades out with the text. */}
            <div
              className={`pointer-events-none absolute inset-x-0 top-0 z-10 pt-5 md:pt-8 pb-8 md:pb-10 bg-[linear-gradient(to_bottom,rgb(12_15_17/0.72),rgb(12_15_17/0.5)_70%,transparent)] transition-opacity duration-500 ${arrived && !screen ? 'opacity-100' : 'opacity-0'}`}
            >
              <div
                ref={headingRef}
                className="mx-auto w-full max-w-[56rem] px-5 text-center text-white [text-shadow:0_0_2px_rgb(0_0_0/0.55),0_1px_14px_rgb(0_0_0/0.6)]"
              >
                <p className={`font-data text-[0.6875rem] md:text-[0.875rem] font-medium uppercase tracking-[0.14em] md:tracking-[0.2em] text-balance ${GREEN}`}>
                  <span aria-hidden="true" className={`mr-2.5 md:mr-3 inline-block align-middle ${DOT}`} />
                  {COMMAND_CENTER.eyebrow}
                </p>
                <h1 className="mt-2.5 md:mt-3 font-['Montserrat',sans-serif] text-[2.5rem] sm:text-[4.5rem] lg:text-[5rem] font-extrabold uppercase leading-[0.95] text-balance">{COMMAND_CENTER.title}</h1>
                <p className={`mx-auto mt-2.5 md:mt-4 max-w-[40rem] text-[0.9375rem] md:text-[1.25rem] leading-snug text-white/90 text-balance ${SHORT}`}>{COMMAND_CENTER.intro}</p>
                {/* The tags repeat what the room shows, so a phone, with no space to spare, drops them. */}
                <p className={`mt-4 max-md:hidden font-data text-[0.875rem] uppercase tracking-[0.16em] text-white/80 text-balance ${SHORT}`}>{COMMAND_CENTER.tags.join(' · ')}</p>
              </div>
            </div>
            {/* From 1024px the systems on watch stand at the left and right of the room, level with the video wall. Hidden, they cannot be pressed. */}
            <div
              className={`pointer-events-none absolute inset-x-0 top-[calc(var(--heading-bottom,16rem)+1rem)] z-10 hidden items-start justify-between px-5 text-white transition-[opacity,visibility] duration-500 lg:flex xl:px-10 ${
                arrived && !screen ? 'opacity-100' : 'invisible opacity-0'
              }`}
            >
              <section aria-labelledby="systems-on-watch-wide" className={sideCard}>
                <h2 id="systems-on-watch-wide" className={`mb-3 flex items-center gap-3 font-data text-[0.75rem] font-medium uppercase tracking-[0.22em] xl:text-[0.8125rem] xl:tracking-[0.3em] ${GREEN}`}>
                  <span aria-hidden="true" className={DOT} />
                  {COMMAND_CENTER.watchTitle}
                </h2>
                <ul className="border-t border-white/10 pt-3">{sideRows(0, 4)}</ul>
              </section>
              <div className={sideCard}>
                <ul aria-label={`${COMMAND_CENTER.watchTitle}, continued`}>{sideRows(4, 9)}</ul>
                <p className="mt-3 border-t border-white/10 pt-3 text-[0.8125rem] text-white/50 [@media(max-height:820px)]:hidden">{COMMAND_CENTER.closing}</p>
              </div>
            </div>
            {/* The same screens as buttons, for the keyboard. They stay out of sight until one is focused. */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 p-4">
              <ul aria-label="Screens in the room" className="flex flex-wrap gap-2 sr-only focus-within:not-sr-only focus-within:rounded-[4px] focus-within:bg-[#1c1f22] focus-within:p-3">
                {buttons}
              </ul>
            </div>
          </div>
        )}

        {failed && (
          <div className="wrap py-10">
            <h1 className="heading-1 mb-4">{COMMAND_CENTER.title}</h1>
            <p className="body-copy mb-4">The 3D room needs WebGL, which this device does not offer. Choose a screen to read about it.</p>
            <ul aria-label="Screens in the room" className="flex flex-wrap gap-2">{buttons}</ul>
          </div>
        )}

        <div aria-live="polite">
          {screen && (
            <aside
              ref={panelRef}
              // Once the camera is there it stands right of the screen on a wide stage, and below it on a narrow one.
              style={focus ? panelPlace(focus) : undefined}
              className={`border border-rule bg-paper p-5 md:p-6 rounded-[4px] ${
                failed
                  ? 'wrap mb-10'
                  : `absolute z-20 inset-x-4 md:inset-x-8 mx-auto max-w-[36rem] top-[var(--below-top,0px)] max-h-[calc(100%_-_var(--below-top,0px)_-_1rem)] overflow-y-auto transition-opacity duration-300 lg:inset-x-auto lg:mx-0 lg:left-[var(--panel-left,0px)] lg:top-[var(--panel-top,0px)] lg:w-[25rem] lg:max-h-[calc(100%_-_var(--panel-top,0px)_-_1rem)] ${
                      focus ? 'opacity-100' : 'pointer-events-none opacity-0'
                    }`
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <p className="eyebrow">{screen.tools}</p>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  aria-label="Back to the whole room"
                  className="-m-1.5 p-1.5 text-ink-2 hover:text-ink transition-colors duration-150 cursor-pointer"
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>
              <h2 className="heading-3 !text-[1.375rem] mt-1">{screen.name}</h2>
              <p className="body-copy mt-3">{screen.summary}</p>
              <ul className="body-copy mt-4 list-disc space-y-2 pl-5 marker:text-accent">
                {screen.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
              <Link to={`/${PANEL_IDS[more.page]}`} className="text-link mt-5">
                {more.label}
              </Link>
              <div className="mt-5 flex items-center justify-between gap-4 border-t border-rule pt-4 text-[0.8125rem] text-ink-3">
                <p>{shots ? 'Screenshots with sample data' : 'An illustration of the tool, not live data'}</p>
                {shots > 1 && (
                  <div className="flex shrink-0 items-center gap-1 font-data tabular-nums text-ink-2">
                    <button type="button" onClick={() => roomRef.current?.step(-1)} aria-label="Previous screenshot" className={pager}>
                      <ChevronLeft size={18} aria-hidden="true" />
                    </button>
                    <span>
                      {slide + 1} / {shots}
                    </span>
                    <button type="button" onClick={() => roomRef.current?.step(1)} aria-label="Next screenshot" className={pager}>
                      <ChevronRight size={18} aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            </aside>
          )}
        </div>
      </div>

      {/* Under the room, or over its floor on a phone. Its top fades up over the floor, so the room runs into it. */}
      {!failed && (
        <section
          aria-labelledby="systems-on-watch"
          // It comes in with the heading, once the walk has ended, and on a phone it goes with it while a screen is chosen.
          className={`pointer-events-none absolute inset-x-0 bottom-0 z-[5] bg-[linear-gradient(to_bottom,transparent,#0c0f11_2.5rem)] pt-10 text-white transition-[opacity,visibility] duration-500 md:relative md:z-auto md:-mt-24 lg:hidden md:bg-[linear-gradient(to_bottom,transparent,#0c0f11_6rem)] md:pt-24 ${
            !arrived ? 'invisible opacity-0' : screen ? 'max-md:invisible max-md:opacity-0' : ''
          }`}
        >
          <Reveal className="pointer-events-auto wrap pt-1 pb-4 md:pt-8 md:pb-20">
            <h2 id="systems-on-watch" className={`flex items-center justify-center gap-3 font-data text-[0.75rem] md:text-[0.875rem] font-medium uppercase tracking-[0.3em] ${GREEN}`}>
              <span aria-hidden="true" className={DOT} />
              {COMMAND_CENTER.watchTitle}
            </h2>
            <ul className="mx-auto mt-3 grid max-w-[64rem] grid-cols-2 gap-x-6 md:mt-8 md:gap-x-12">
              {COMMAND_CENTER.watch.map(({ name, note, screen: id }, i) => (
                <li key={name} className={`border-t border-white/10 ${i >= COMMAND_CENTER.watch.length - 2 ? 'border-b' : ''}`}>
                  {/* Two lines on a phone (name over what it does), one line from 768px. */}
                  <button type="button" onClick={() => choose(id)} className={`${rowButton} grid grid-cols-[1.5rem_1fr] items-baseline py-2 md:flex md:gap-4 md:py-4`}>
                    <span className={`font-data text-[0.6875rem] md:w-6 md:shrink-0 md:text-[0.75rem] ${GREEN}`}>{String(i + 1).padStart(2, '0')}</span>
                    <span className="font-data text-[0.75rem] uppercase tracking-[0.08em] md:text-[0.9375rem] md:tracking-[0.12em]">{name}</span>
                    <span className="col-start-2 text-[0.75rem] text-white/60 md:ml-auto md:text-right md:text-[0.9375rem]">{note}</span>
                  </button>
                </li>
              ))}
            </ul>
            {/* A phone shorter than 820px needs the room to have this line's space. */}
            <p className="mt-3 text-center text-[0.75rem] text-white/50 max-md:[@media(max-height:820px)]:hidden md:mt-10 md:text-[0.875rem]">{COMMAND_CENTER.closing}</p>
          </Reveal>
        </section>
      )}
    </div>
  );
};
