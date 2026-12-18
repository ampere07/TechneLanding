import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { PANEL_IDS } from '../constants';
import { PANEL, SYSTEM_SCREENS } from '../content/system';
import type { FocusRect } from '../three/ControlRoom';

const SystemRoomCanvas = lazy(() => import('./SystemRoomCanvas'));

/** Beside the screen on a wide stage, below it on a narrow one (the breakpoint is the one the camera uses). */
const panelPlace = ({ top, right, bottom }: FocusRect) =>
  ({ '--panel-left': `${right + PANEL.gap}px`, '--panel-top': `${Math.max(16, top)}px`, '--below-top': `${bottom + 16}px` }) as React.CSSProperties;

/** The operations room, full width. Choosing a screen, in the room or from the hidden list, zooms to it and explains it. */
export const SystemRoom: React.FC = () => {
  const [selected, setSelected] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  /** True once the walk in has finished, which is when the label appears. */
  const [arrived, setArrived] = useState(false);
  const panelRef = useRef<HTMLElement>(null);
  /** Where the chosen screen sits on the stage. The explanation stands right beside it, or below it on a narrow stage. */
  const [focus, setFocus] = useState<FocusRect | null>(null);
  const screen = SYSTEM_SCREENS.find((item) => item.id === selected);
  const more = screen?.more ?? { label: 'System integration', page: 'SYSTEM_INTEGRATION' as const };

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

  return (
    <>
      <div className={`relative ${failed ? '' : 'bg-[#2a2d30]'}`}>
        {!failed && (
          <div className="relative">
            <div
              className={`relative overflow-hidden bg-[#2a2d30] h-[calc(100svh-4rem)] md:h-[calc(100svh-6.25rem)] lg:h-[calc(100svh-6.75rem)] min-h-[360px] transition-opacity duration-500 ${ready ? 'opacity-100' : 'opacity-0'}`}
              role="img"
              aria-label="A network operations room with a wall of six screens above a curved desk with five monitors and a tablet"
            >
              <Suspense fallback={null}>
                <SystemRoomCanvas
                  selected={selected}
                  onSelect={setSelected}
                  onFocus={setFocus}
                  onReady={() => setReady(true)}
                  onArrived={() => setArrived(true)}
                  panelHeight={() => panelRef.current?.offsetHeight ?? 0}
                  onFailed={() => setFailed(true)}
                />
              </Suspense>
            </div>
            {/* Outside the image above, so the heading stays a heading. */}
            <div
              className={`pointer-events-none absolute inset-x-0 top-6 md:top-8 z-10 mx-auto w-fit max-w-[min(28rem,calc(100%-3rem))] text-center text-white [text-shadow:0_0_2px_rgb(0_0_0/0.55),0_1px_14px_rgb(0_0_0/0.6)] transition-opacity duration-500 ${arrived && !screen ? 'opacity-100' : 'opacity-0'}`}
            >
              <h1 className="font-['Montserrat',sans-serif] text-[3.25rem] md:text-[5.5rem] font-extrabold uppercase leading-none">System</h1>
              <p className="mt-4 text-[1.0625rem] md:text-[1.25rem] leading-snug text-white/90">Click a monitor to view its explanation</p>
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
            <h1 className="heading-1 mb-4">System</h1>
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
                  : `absolute z-20 inset-x-4 md:inset-x-8 mx-auto max-w-[36rem] top-[var(--below-top,0px)] max-h-[calc(100%_-_var(--below-top,0px)_-_1rem)] overflow-y-auto transition-opacity duration-300 lg:inset-x-auto lg:mx-0 lg:left-[var(--panel-left,0px)] lg:top-[var(--panel-top,0px)] lg:w-[22rem] lg:max-h-[calc(100%_-_var(--panel-top,0px)_-_1rem)] ${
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
              <p className="mt-5 pt-4 border-t border-rule text-[0.8125rem] text-ink-3">An illustration of the tool, not live data</p>
            </aside>
          )}
        </div>
      </div>
    </>
  );
};
