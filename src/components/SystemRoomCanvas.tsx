import React, { useEffect, useRef } from 'react';
import { SYSTEM_SCREENS } from '../content/system';
import { ControlRoom, type FocusRect } from '../three/ControlRoom';

interface SystemRoomCanvasProps {
  selected: string | null;
  onSelect: (id: string | null) => void;
  onFocus: (rect: FocusRect | null) => void;
  onReady: () => void;
  onArrived: () => void;
  panelHeight: () => number;
  onFailed: () => void;
}

/** Loaded on demand so three.js never delays the first paint of the page. */
const SystemRoomCanvas: React.FC<SystemRoomCanvasProps> = ({ selected, onSelect, onFocus, onReady, onArrived, panelHeight, onFailed }) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const roomRef = useRef<ControlRoom | null>(null);
  const initial = useRef({ selected, onSelect, onFocus, onReady, onArrived, panelHeight, onFailed });

  useEffect(() => {
    let cancelled = false;
    const { selected: start, onSelect: select, onFocus: focus, onReady: ready, onArrived: arrived, panelHeight: panel, onFailed: failed } = initial.current;
    // The screens are painted once, so the two fonts they use have to be loaded first.
    Promise.all([document.fonts.load('16px "IBM Plex Sans"'), document.fonts.load('13px "IBM Plex Mono"')])
      .catch(() => undefined)
      .then(() => {
        if (cancelled || !hostRef.current) return;
        try {
          roomRef.current = new ControlRoom(hostRef.current, { screens: SYSTEM_SCREENS, onSelect: select, onFocus: focus, onReady: ready, onArrived: arrived, panelHeight: panel });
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
