import React, { useEffect, useImperativeHandle, useRef } from 'react';
import { SYSTEM_SCREENS } from '../content/system';
import { ControlRoom, type FocusRect } from '../three/ControlRoom';

interface SystemRoomCanvasProps {
  selected: string | null;
  onSelect: (id: string | null) => void;
  onFocus: (rect: FocusRect | null) => void;
  onReady: () => void;
  onArrived: () => void;
  onSlide: (index: number) => void;
  panelHeight: () => number;
  topInset: () => number;
  onFailed: () => void;
  /** Gives the page a way to step through the chosen screen's screenshots. */
  ref: React.Ref<{ step: (by: number) => void }>;
}

/** Loaded on demand so three.js never delays the first paint of the page. */
const SystemRoomCanvas: React.FC<SystemRoomCanvasProps> = ({ selected, onSelect, onFocus, onReady, onArrived, onSlide, panelHeight, topInset, onFailed, ref }) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const roomRef = useRef<ControlRoom | null>(null);
  const initial = useRef({ selected, onSelect, onFocus, onReady, onArrived, onSlide, panelHeight, topInset, onFailed });
  useImperativeHandle(ref, () => ({ step: (by) => roomRef.current?.step(by) }), []);

  useEffect(() => {
    let cancelled = false;
    const { selected: start, onSelect: select, onFocus: focus, onReady: ready, onArrived: arrived, onSlide: slide, panelHeight: panel, topInset: inset, onFailed: failed } = initial.current;
    // The screens and the clocks are painted once, so the fonts they use have to be loaded first. The heading's
    // face too: the room is framed below the heading, and it has to be measured in its own face.
    Promise.all([
      document.fonts.load('16px "IBM Plex Sans"'),
      document.fonts.load('13px "IBM Plex Mono"'),
      document.fonts.load('500 22px "IBM Plex Mono"'),
      document.fonts.load('600 50px "IBM Plex Mono"'),
      document.fonts.load('800 16px Montserrat'),
    ])
      .catch(() => undefined)
      .then(() => {
        if (cancelled || !hostRef.current) return;
        try {
          roomRef.current = new ControlRoom(hostRef.current, { screens: SYSTEM_SCREENS, onSelect: select, onFocus: focus, onReady: ready, onArrived: arrived, onSlide: slide, panelHeight: panel, topInset: inset });
          roomRef.current.select(start);
        } catch {
          // No WebGL on this device. The page still lists every screen as a button.
          failed();
        }
      });
    return () => {
      cancelled = true;
      roomRef.current?.dispose();
      roomRef.current = null;
    };
  }, []);

  useEffect(() => {
    roomRef.current?.select(selected);
  }, [selected]);

  return <div ref={hostRef} className="absolute inset-0" />;
};

export default SystemRoomCanvas;
