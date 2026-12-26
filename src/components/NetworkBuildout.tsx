import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, animate, motion, useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react';
import { HOME_PATH } from '../constants';
import { ClosingCTA } from './ClosingCTA';
import { Reveal } from './Reveal';
import { ProcessSteps, SectionTitle } from './ServiceLayout';

const EASE = [0.16, 1, 0.3, 1] as const;

/**
 * Each project is a card with a cover photo and a short caption. Clicking it shows every photo with the full write-up in its place.
 */
interface Project {
  title: string;
  /** Photos in the order the gallery shows them. Portrait. */
  photos: string[];
  /** Label shown on the photo at the same position, such as 'Before' or 'After'. */
  tags?: string[];
  /** Which photo is the cover on the card. Defaults to the first. */
  cover?: number;
  /** One paragraph, or a list of paragraphs. The card shows the first. */
  summary: string | string[];
  link?: string;
}
const BEFORE_AFTER = ['Before', 'After'];
const PROJECTS: Project[] = [
  {
    title: "Laguna — Building the Network Foundation",
    photos: ['/network-buildout/laguna-before.jpg', '/network-buildout/laguna-after.jpg'],
    tags: BEFORE_AFTER,
    cover: 1,
    summary:
      "A complete core, distribution, and monitoring system deployment designed to give the ISP better visibility, stronger network control, and a scalable foundation for continued growth.",
    link: 'https://www.facebook.com/share/p/1MqTipwuMd/',
  },
  {
    title: "Surigao — Strengthening Network Resilience",
    photos: [1, 2, 3, 4, 5].map((n) => `/network-buildout/surigao-${n}.jpg`),
    summary:
      "Modernizing the ISP network in Surigao with improved core and distribution infrastructure, supported by centralized monitoring for better reliability and day-to-day operations.",
    link: 'https://www.facebook.com/share/p/1CQxGmaFUC/',
  },
  {
    title: "Rizal — Engineering for Scale",
    photos: [
      '/network-buildout/rizal-before-1.jpg',
      '/network-buildout/rizal-after-1.jpg',
      '/network-buildout/rizal-before-2.jpg',
      '/network-buildout/rizal-after-2.jpg',
    ],
    tags: [...BEFORE_AFTER, ...BEFORE_AFTER],
    cover: 1,
    summary:
      "A network infrastructure upgrade in Rizal focused on improving routing, distribution, operational visibility, and overall readiness for increasing subscriber and traffic demand.",
    link: 'https://www.facebook.com/share/p/1CuNUEEJv1/',
  },
  {
    title: "Zamboanga, Basilan & Sulu — Multi-Site Core & Distribution Deployment",
    photos: [1, 2, 3, 4, 5, 6].map((n) => `/network-buildout/zamboanga-${n}.jpg`),
    summary:
      [
        "Building separate core and distribution networks across Zamboanga, Basilan, and Sulu to strengthen regional connectivity and extend reliable Internet access to underserved communities in Mindanao.",
        "In Basilan, the network was designed to distribute connectivity toward Isabela and Maluso using approximately 50 kilometers of wireless radio backhaul. From Basilan, a further 120-kilometer radio link was established toward Sulu, creating a long-distance inter-island connection supporting the expansion of Internet services across the region.",
        "The deployment focused on building resilient core infrastructure, improving inter-site connectivity, and helping bring better Internet access to Muslim communities across Basilan and Sulu.",
        "Connecting islands, strengthening networks, and extending Internet access to communities that need it most.",
      ],
    link: 'https://www.facebook.com/share/p/19enECDbgv/',
  },
  {
    title: "Leyte — Extending the Network to the Data Center",
    photos: [1, 2, 3, 4].map((n) => `/network-buildout/vitro-makati-2-${n}.jpg`),
    summary:
      "Establishing a VITRO Makati 2 data center presence for a Leyte-based ISP, creating a stronger gateway for upstream connectivity, peering, capacity expansion, and future network growth.",
    link: 'https://www.facebook.com/share/p/1eQvr8uvki/',
  },
  {
    title: "Bohol — Preparing for the Next Stage of Growth",
    photos: Array.from({ length: 10 }, (_, i) => `/network-buildout/bohol-${i + 1}.jpg`),
    summary:
      "Building a more scalable ISP infrastructure in Bohol, with improvements focused on network reliability, visibility, capacity management, and long-term expansion.",
    link: 'https://www.facebook.com/share/p/1X3jPwFEwW/',
  },
  {
    title: "Leyte — Core Network Modernization",
    photos: Array.from({ length: 6 }, (_, i) => `/network-buildout/leyte-${i + 1}.jpg`),
    summary:
      "Strengthening an ISP network in Leyte through core and distribution improvements designed to enhance performance, simplify operations, and provide a more reliable foundation for subscriber growth.",
    link: 'https://www.facebook.com/share/p/1DCofhk6Wq/',
  },
  {
    title: "MN2 Equinix Carmona — Core & BGP Peering Deployment",
    photos: [1, 2, 3].map((n) => `/network-buildout/mn2-carmona-${n}.jpg`),
    summary:
      "Deployment and implementation of a core network and supporting systems at Equinix MN2 in Carmona, including BGP peering integration to strengthen upstream connectivity, routing control, and network resiliency. The project focused on building a scalable data center presence with improved route diversity, operational visibility, and readiness for future capacity growth.",
  },
  {
    title: "Cavite — Core Network Deployment",
    photos: [1, 2, 3].map((n) => `/network-buildout/cavite-${n}.jpg`),
    summary: [
      "Deployment and implementation of a core network infrastructure for an ISP in Cavite, designed to improve routing efficiency, network stability, scalability, and overall service reliability.",
      "The project established a stronger foundation for future capacity growth and continued network expansion.",
    ],
  },
  {
    title: "ARIA 500 Gbps DWDM Deployment — VITRO Makati 2",
    photos: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `/network-buildout/aria-dwdm-${n}.jpg`),
    summary: [
      "Deployment of a 500 Gbps DWDM transport network powered by ARIA at VITRO Makati 2, engineered with diverse fiber routes to deliver higher capacity, stronger path redundancy, and improved network resiliency.",
      "By utilizing ARIA DWDM technology, Techne is building a scalable optical transport foundation designed to support growing bandwidth demands while minimizing the impact of single-route fiber failures.",
      "ARIA DWDM — enabling high-capacity, resilient, and scalable transport for Techne’s network.",
    ],
  },
];

const FACTS = [
  { label: 'Scope', value: 'Survey to handover' },
  { label: 'Delivery', value: 'Single accountable team' },
  { label: 'Documentation', value: 'As-built records supplied' },
  { label: 'Coverage', value: 'Philippines' },
];

const STEPS = [
  { title: 'Survey', desc: 'Site assessment of power, space, fibre routes and existing equipment.' },
  { title: 'Design', desc: 'Topology, capacity plan and bill of materials prepared by our engineers.' },
  { title: 'Build', desc: 'Racks, cabling, optics and routers installed, labelled and documented.' },
  { title: 'Commission', desc: 'Links tested, accepted by the customer and handed over for monitoring.' },
];

/**
 * Rack drawn in the page header, built the way a real buildout goes: the rack frame stands, each unit is slid in
 * from the side one after another, fibre is patched to every unit from a trunk, and then the port lights come on.
 */
type UnitKind = 'router' | 'switch' | 'olt';
const UNITS: { kind: UnitKind; label: string }[] = [
  { kind: 'router', label: 'RADI-1' },
  { kind: 'router', label: 'MGMT-1' },
  { kind: 'switch', label: 'CSW-1' },
  { kind: 'router', label: 'CRT-1' },
  { kind: 'router', label: 'AGR-1' },
  { kind: 'router', label: 'AC-1' },
  { kind: 'router', label: 'AC-2' },
  { kind: 'switch', label: 'DSW-1' },
  { kind: 'olt', label: 'OLT-1' },
  { kind: 'olt', label: 'OLT-2' },
];

const TEAL = 'var(--color-teal-bright)';
const MONO = 'var(--font-data)';
const FIBRE = '#f2c230';

const RACK = { x: 130, w: 200, top: 22, bottom: 372 };
const UNIT = { x: 140, w: 180, h: 26, first: 40, step: 32 };
const TRUNK_X = 96;

/** Port detail drawn on the face of each kind of unit. */
const Ports: React.FC<{ kind: UnitKind; y: number }> = ({ kind, y }) => {
  if (kind === 'router') {
    return (
      <>
        {Array.from({ length: 12 }, (_, k) => (
          <rect key={k} x={UNIT.x + 30 + k * 9 + Math.floor(k / 4) * 5} y={y + 9} width={7} height={7} rx={1} fill="#fff" fillOpacity={0.35} />
        ))}
        <rect x={UNIT.x + 8} y={y + 7} width={12} height={12} rx={1.5} fill={TEAL} fillOpacity={0.55} />
      </>
    );
  }
  if (kind === 'switch') {
    return (
      <>
        {Array.from({ length: 8 }, (_, k) => (
          <rect key={k} x={UNIT.x + 14 + k * 15} y={y + 8} width={11} height={10} rx={1} fill={TEAL} fillOpacity={0.5} />
        ))}
      </>
    );
  }
  return (
    <>
      {Array.from({ length: 8 }, (_, k) => (
        <rect key={k} x={UNIT.x + 14 + k * 11} y={y + 8} width={8} height={10} rx={1} fill="#4aa3ff" fillOpacity={0.75} />
      ))}
      <rect x={UNIT.x + 108} y={y + 8} width={36} height={10} rx={1} fill="#fff" fillOpacity={0.2} />
    </>
  );
};

/** How long one deployment runs before the rack is cleared and built again. */
const CYCLE = 11;

/** Progress bar and stage name, counting up as the rack is built. */
const Progress: React.FC = () => {
  const [pct, setPct] = useState(0);
  useEffect(() => {
    const run = animate(0, 100, { duration: 3.7, delay: 0.35, ease: 'linear', onUpdate: (v) => setPct(Math.round(v)) });
    return () => run.stop();
  }, []);
  const stage = pct >= 100 ? 'Rack commissioned' : pct >= 70 ? 'Bringing links up' : pct >= 40 ? 'Patching fibre' : 'Racking units';
  return (
    <g>
      <rect x={RACK.x} y={382} width={RACK.w} height={3} rx={1.5} fill="#fff" fillOpacity={0.15} />
      <rect x={RACK.x} y={382} width={(RACK.w * pct) / 100} height={3} rx={1.5} fill={TEAL} />
      <circle cx={RACK.x + 3} cy={398} r={3.5} fill={pct >= 100 ? '#3ddc84' : '#f5a623'} />
      <text x={RACK.x + 12} y={402} fontSize={11} fontFamily={MONO} fill="#fff" fillOpacity={0.8}>
        {stage}
        {pct < 100 ? '...' : ''}
      </text>
      <text x={RACK.x + RACK.w} y={402} textAnchor="end" fontSize={11} fontFamily={MONO} fill={TEAL}>
        {pct}%
      </text>
    </g>
  );
};

/**
 * The build always plays. For people who ask their system for less motion it plays once, as fades only, and then stays
 * still: no sliding, no looping and no blinking lights.
 */
const HeroNetwork: React.FC = () => {
  const calm = !!useReducedMotion();
  // The deployment runs again and again: after a pause the rack fades out and is built from the start.
  const [cycle, setCycle] = useState(0);
  useEffect(() => {
    if (calm) return;
    const timer = setTimeout(() => setCycle((c) => c + 1), CYCLE * 1000);
    return () => clearTimeout(timer);
  }, [calm, cycle]);

  const ready = 0.35 + UNITS.length * 0.22;
  const yOf = (i: number) => UNIT.first + i * UNIT.step;

  return (
    <svg viewBox="0 0 460 412" className="w-full h-auto max-w-[460px] mx-auto" role="img" aria-label="A network rack being built: units are installed, fibre is patched to each one, and the port lights come on">
      <motion.g
        key={cycle}
        initial={{ opacity: 1 }}
        animate={calm ? { opacity: 1 } : { opacity: [1, 1, 0] }}
        transition={{ duration: CYCLE, times: [0, 0.93, 1], ease: 'linear' }}
      >
        {/* Rack frame */}
        <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6 }}>
          <rect x={RACK.x} y={RACK.top} width={RACK.w} height={RACK.bottom - RACK.top} rx={4} fill="#fff" fillOpacity={0.03} stroke="#fff" strokeOpacity={0.35} strokeWidth={2} />
          {[RACK.x + 5, RACK.x + RACK.w - 5].map((x) =>
            Array.from({ length: 22 }, (_, k) => <circle key={`${x}-${k}`} cx={x} cy={RACK.top + 12 + k * 15.5} r={1.4} fill="#fff" fillOpacity={0.25} />),
          )}
        </motion.g>

        {/* Fibre trunk, then a branch into each unit */}
        <motion.path
          d={`M${TRUNK_X} ${UNIT.first - 18} V${RACK.bottom - 10}`}
          stroke={FIBRE} strokeWidth={5} strokeLinecap="round" strokeOpacity={0.9} fill="none"
          initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
          transition={{ duration: 1.2, delay: ready - 0.4, ease: EASE }}
        />
        {UNITS.map((_, i) => {
          const y = yOf(i) + UNIT.h / 2;
          return (
            <g key={i}>
              <motion.path
                d={`M${TRUNK_X} ${y} C${TRUNK_X + 16} ${y} ${UNIT.x - 14} ${y} ${UNIT.x + 14} ${y}`}
                stroke={FIBRE} strokeWidth={2} strokeLinecap="round" fill="none"
                initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
                transition={{ duration: 0.5, delay: ready + i * 0.07, ease: EASE }}
              />
              <motion.circle
                cx={UNIT.x + 14} cy={y} r={2.5} fill={FIBRE}
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: ready + 0.4 + i * 0.07 }}
              />
            </g>
          );
        })}

        {/* A pulse travels down the trunk once it is live */}
        {!calm && (
          <motion.circle
            cx={TRUNK_X} r={3.5} fill="#fff"
            initial={{ cy: UNIT.first - 18, opacity: 0 }}
            animate={{ cy: [UNIT.first - 18, RACK.bottom - 10], opacity: [0, 1, 1, 0] }}
            transition={{ duration: 2.4, delay: ready + 1.2, repeat: Infinity, repeatDelay: 0.8, ease: 'easeInOut' }}
          />
        )}

        {/* Units slide in from the side, one after another */}
        {UNITS.map((u, i) => {
          const y = yOf(i);
          const start = 0.35 + i * 0.22;
          const online = ready + 0.5 + i * 0.07;
          return (
            <motion.g
              key={i}
              initial={{ x: calm ? 0 : 90, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ duration: 0.7, delay: start, ease: EASE }}
            >
              <rect x={UNIT.x} y={y} width={UNIT.w} height={UNIT.h} rx={2.5} fill="#fff" fillOpacity={0.09} stroke="#fff" strokeOpacity={0.4} strokeWidth={1.25} />
              {/* A bright outline marks the unit as it seats in the rack */}
              <motion.rect
                x={UNIT.x} y={y} width={UNIT.w} height={UNIT.h} rx={2.5} fill="none" stroke={TEAL} strokeWidth={2}
                initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0] }}
                transition={{ duration: 0.9, delay: start + 0.55, ease: 'easeOut' }}
              />
              <Ports kind={u.kind} y={y} />
              {/* Status light: amber and flickering while the unit is provisioned, then green once it is online */}
              {!calm && (
                <motion.circle
                  cx={UNIT.x + UNIT.w - 24} cy={y + UNIT.h / 2} r={2.6} fill="#f5a623"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: [0, 1, 0.2, 1, 0.2, 1, 0.2, 1, 0] }}
                  transition={{ delay: start + 0.5, duration: online - start - 0.5, ease: 'linear' }}
                />
              )}
              <motion.circle
                cx={UNIT.x + UNIT.w - 24} cy={y + UNIT.h / 2} r={2.6} fill="#3ddc84"
                initial={{ opacity: 0 }}
                animate={calm ? { opacity: 1 } : { opacity: [0, 1, 0.35, 1] }}
                transition={calm ? { delay: online, duration: 0.4 } : { delay: online, duration: 1.6 + (i % 4) * 0.45, repeat: Infinity, repeatType: 'mirror', ease: 'easeInOut' }}
              />
              <motion.circle
                cx={UNIT.x + UNIT.w - 13} cy={y + UNIT.h / 2} r={2.6} fill="#4aa3ff"
                initial={{ opacity: 0 }}
                animate={calm ? { opacity: 1 } : { opacity: [0, 1, 0.35, 1] }}
                transition={calm ? { delay: online + 0.2, duration: 0.4 } : { delay: online + 0.2, duration: 1.2 + ((i + 1) % 4) * 0.45, repeat: Infinity, repeatType: 'mirror', ease: 'easeInOut' }}
              />
              <text x={RACK.x + RACK.w + 12} y={y + UNIT.h / 2 + 3.5} fontSize={10} fontFamily={MONO} fill="#fff" fillOpacity={0.6}>
                {u.label}
              </text>
            </motion.g>
          );
        })}

        <Progress />
      </motion.g>
    </svg>
  );
};

/** The paragraphs of a project's write-up. */
const paragraphsOf = (project: Project) => (Array.isArray(project.summary) ? project.summary : [project.summary]);

const FacebookLink: React.FC<{ project: Project }> = ({ project }) =>
  project.link ? (
    <a
      href={project.link}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`View the ${project.title} post on Facebook (opens in a new tab)`}
      className="inline-flex items-center gap-2 mt-5 text-[0.9375rem] font-medium text-white bg-navy hover:bg-accent rounded-[3px] px-4 py-2.5 transition-colors duration-150"
    >
      View on Facebook
      <ExternalLink size={15} aria-hidden="true" />
    </a>
  ) : null;

/** One project: cover photo on the left, a short caption on the right. The whole card opens the project. */
const ProjectCard: React.FC<{ project: Project; index: number; onOpen: () => void }> = ({ project, index, onOpen }) => (
  <article className="group relative grid grid-cols-1 sm:grid-cols-[14rem_minmax(0,1fr)] lg:grid-cols-[18rem_minmax(0,1fr)] bg-paper border border-rule rounded-[4px] overflow-hidden transition-colors duration-150 hover:border-rule-strong has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--color-focus)]">
    <div className="relative aspect-[16/10] sm:aspect-auto sm:min-h-[10rem] bg-navy-2">
      <img src={project.photos[project.cover ?? 0]} alt="" loading="lazy" draggable={false} className="absolute inset-0 w-full h-full object-cover" />
      <span className="absolute bottom-3 left-3 bg-navy/85 text-white font-data text-[0.75rem] px-2.5 py-1 rounded-[3px]">{project.photos.length} photos</span>
    </div>
    <div className="flex flex-col justify-center min-w-0 p-5 sm:p-6">
      <p className="font-data text-[0.875rem] text-ink-3">{String(index + 1).padStart(2, '0')}</p>
      <h3 className="heading-3 mt-1">
        {/* The button's ::after covers the card, so a click anywhere opens the project and the heading stays a heading. */}
        <button
          id={`project-${index}`}
          type="button"
          onClick={onOpen}
          className="text-left cursor-pointer focus-visible:outline-none after:content-[''] after:absolute after:inset-0"
        >
          {project.title}
        </button>
      </h3>
      <p className="body-copy mt-2 line-clamp-3">{paragraphsOf(project)[0]}</p>
      <span aria-hidden="true" className="inline-flex items-center gap-1 mt-4 text-[0.9375rem] font-medium text-accent group-hover:text-accent-hover transition-colors duration-150">
        View gallery
        <ChevronRight size={16} />
      </span>
    </div>
  </article>
);

/** The cards. When it comes back from a project, the page returns to where the card was and the card gets focus. */
const ProjectList: React.FC<{ onOpen: (index: number) => void; onShown: () => void; plain: boolean }> = ({ onOpen, onShown, plain }) => {
  useEffect(onShown, [onShown]);
  return (
    <div className="space-y-6">
      {PROJECTS.map((project, index) => (
        <Reveal key={project.title} distance={10} disabled={plain}>
          <ProjectCard project={project} index={index} onOpen={() => onOpen(index)} />
        </Reveal>
      ))}
    </div>
  );
};

/**
 * One project, shown in place of the list: its photos on the left and the full write-up on the right. The back button
 * (or Esc) returns to the list. The arrow keys step through the photos.
 */
const ProjectDetail: React.FC<{ index: number; onBack: () => void }> = ({ index, onBack }) => {
  const project = PROJECTS[index];
  const { photos, tags } = project;
  const count = photos.length;
  const [current, setCurrent] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const backButton = useRef<HTMLButtonElement>(null);
  const step = (d: number) => setCurrent((c) => (c + d + count) % count);

  useEffect(() => {
    root.current?.scrollIntoView({ block: 'start' });
    backButton.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onBack();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onBack]);

  // Keep the chosen thumbnail in view. Only the strip scrolls, never the page.
  useEffect(() => {
    const box = strip.current;
    const thumb = box?.children[current] as HTMLElement | undefined;
    if (box && thumb) box.scrollLeft = thumb.offsetLeft - box.clientWidth / 2 + thumb.clientWidth / 2;
  }, [current]);

  return (
    <div
      ref={root}
      className="scroll-mt-6"
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') step(-1);
        if (e.key === 'ArrowRight') step(1);
      }}
    >
      <div className="flex items-center justify-between mb-4">
        <button
          ref={backButton}
          type="button"
          aria-label="Back to all projects"
          onClick={onBack}
          className="inline-flex items-center gap-1 -ml-1 pl-1 pr-3 h-10 rounded-[3px] text-[0.9375rem] font-medium text-accent hover:text-accent-hover cursor-pointer transition-colors duration-150"
        >
          <ChevronLeft size={18} aria-hidden="true" />
          All projects
        </button>
        <p className="font-data text-[0.875rem] text-ink-3">Project {String(index + 1).padStart(2, '0')} of {PROJECTS.length}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] bg-paper border border-rule rounded-[4px] overflow-hidden">
        <div>
          <div className="relative h-[min(34rem,70dvh)] bg-navy-2">
            <motion.img
              key={photos[current]}
              src={photos[current]}
              alt={`${project.title}, photo ${current + 1} of ${count}`}
              draggable={false}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.25, ease: EASE }}
              className="absolute inset-0 w-full h-full object-contain"
            />
            {tags?.[current] && <span className="absolute top-3 left-3 bg-navy/85 text-white text-[0.75rem] font-medium px-2.5 py-1 rounded-[3px]">{tags[current]}</span>}
            <span className="absolute bottom-3 left-3 bg-paper/90 text-ink font-data text-[0.75rem] px-2.5 py-1 rounded-[3px]" aria-live="polite">
              {String(current + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
            </span>
            {(['prev', 'next'] as const).map((side) => (
              <button
                key={side}
                type="button"
                aria-label={side === 'prev' ? 'Previous photo' : 'Next photo'}
                onClick={() => step(side === 'prev' ? -1 : 1)}
                className={`absolute top-1/2 -translate-y-1/2 ${side === 'prev' ? 'left-3' : 'right-3'} w-10 h-10 rounded-[3px] bg-white text-navy border border-rule flex items-center justify-center cursor-pointer transition-colors duration-150 hover:text-accent`}
              >
                {side === 'prev' ? <ChevronLeft size={20} aria-hidden="true" /> : <ChevronRight size={20} aria-hidden="true" />}
              </button>
            ))}
          </div>
          <div ref={strip} className="relative flex gap-2 p-3 overflow-x-auto border-t border-rule">
            {photos.map((src, i) => (
              <button
                key={src}
                type="button"
                aria-label={`Show photo ${i + 1}`}
                aria-current={i === current}
                onClick={() => setCurrent(i)}
                className={`shrink-0 w-16 aspect-[4/3] rounded-[3px] border-2 overflow-hidden cursor-pointer transition-[border-color,opacity] duration-150 ${i === current ? 'border-accent' : 'border-transparent opacity-60 hover:opacity-100'}`}
              >
                <img src={src} alt="" loading="lazy" draggable={false} className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        </div>

        <div className="p-6 lg:p-8 border-t lg:border-t-0 lg:border-l border-rule">
          <h3 className="heading-3">{project.title}</h3>
          <div className="space-y-4 mt-4">
            {paragraphsOf(project).map((paragraph, n, all) => (
              <p key={n} className={n === all.length - 1 && all.length > 1 ? 'body-copy font-medium !text-ink' : 'body-copy'}>
                {paragraph}
              </p>
            ))}
          </div>
          <FacebookLink project={project} />
        </div>
      </div>
    </div>
  );
};

/** The list of projects. Choosing one replaces the list with that project, and its back button brings the list back. */
const Deployments: React.FC = () => {
  const [open, setOpen] = useState<number | null>(null);
  // Set once a project has been opened, so the cards do not fade in a second time when the list comes back.
  const [visited, setVisited] = useState(false);
  const from = useRef<{ index: number; y: number } | null>(null);
  const back = useCallback(() => setOpen(null), []);
  // Runs each time the list appears. After a project it puts the page back where the card was.
  const restore = useCallback(() => {
    const was = from.current;
    if (!was) return;
    from.current = null;
    window.scrollTo({ top: was.y, behavior: 'instant' });
    document.getElementById(`project-${was.index}`)?.focus({ preventScroll: true });
  }, []);
  const fade = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.15, ease: EASE } };
  return (
    <AnimatePresence mode="wait" initial={false}>
      {open === null ? (
        <motion.div key="list" {...fade}>
          <ProjectList
            onShown={restore}
            plain={visited}
            onOpen={(index) => {
              from.current = { index, y: window.scrollY };
              setVisited(true);
              setOpen(index);
            }}
          />
        </motion.div>
      ) : (
        <motion.div key="detail" {...fade}>
          <ProjectDetail index={open} onBack={back} />
        </motion.div>
      )}
    </AnimatePresence>
  );
};

/** Completed network builds. Each project is a card that opens that project in place, with a back button to the list. */
export const NetworkBuildout: React.FC = () => (
  <>
    <section className="bg-navy text-white overflow-hidden relative">
      <div
        className="absolute inset-0 pointer-events-none"
        aria-hidden="true"
        style={{
          backgroundImage: 'linear-gradient(rgb(255 255 255 / 0.04) 1px, transparent 1px), linear-gradient(90deg, rgb(255 255 255 / 0.04) 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />
      <div className="wrap relative grid grid-cols-1 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] gap-8 items-center py-12 lg:py-16">
        <div>
          <nav aria-label="Breadcrumb" className="text-[0.8125rem] text-white/70 mb-6 flex items-center gap-1.5">
            <Link to={HOME_PATH} className="hover:text-white transition-colors duration-150">Home</Link>
            <span aria-hidden="true">/</span>
            <span className="text-white">Network Builds</span>
          </nav>
          <Reveal distance={12}>
            <p className="eyebrow !text-teal-bright mb-2">Project portfolio</p>
            <h1 className="heading-1 !text-white">Network builds, delivered to specification</h1>
            <p className="text-[1.0625rem] leading-relaxed text-white/85 mt-5 max-w-xl">
              A selection of completed network deployments for ISPs and enterprises, from site survey through to commissioning and handover.
            </p>
          </Reveal>
        </div>
        <HeroNetwork />
      </div>
    </section>

    <section aria-label="Key facts" className="bg-paper border-b border-rule">
      <dl className="wrap grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-5 py-7">
        {FACTS.map((item) => (
          <div key={item.label}>
            <dt className="text-[0.8125rem] text-ink-3">{item.label}</dt>
            <dd className="font-data text-[1rem] font-medium text-ink mt-0.5">{item.value}</dd>
          </div>
        ))}
      </dl>
    </section>

    <section className="section bg-paper">
      <div className="wrap">
        <SectionTitle eyebrow="Case studies" title="Completed deployments" intro="Each project is documented from survey to handover." />
        <Deployments />
      </div>
    </section>

    <section className="section bg-paper-2 border-t border-rule">
      <div className="wrap">
        <SectionTitle eyebrow="How we build" title="Delivery methodology" intro="Every buildout follows the same four stages, with sign-off at each." />
        <ProcessSteps steps={STEPS} animate />
      </div>
    </section>

    <ClosingCTA reveal />
  </>
);
