// All icons are inline SVG paths drawn on a 24px grid. Add a new one by adding a line.
const PATHS = {
  home: 'M3 11l9-7 9 7M5 10v10h5v-6h4v6h5V10',
  users: 'M16 20v-1a4 4 0 00-4-4H7a4 4 0 00-4 4v1M9.5 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7M21 20v-1a4 4 0 00-3-3.8M15.5 4.3a3.5 3.5 0 010 6.4',
  building: 'M4 21V5a2 2 0 012-2h7a2 2 0 012 2v16M15 9h3a2 2 0 012 2v10M2 21h20M8 7h3M8 11h3M8 15h3',
  target: 'M12 21a9 9 0 100-18 9 9 0 000 18M12 16a4 4 0 100-8 4 4 0 000 8M12 12h.01',
  book: 'M4 5a2 2 0 012-2h13v15H6a2 2 0 00-2 2zM4 20a1 1 0 001 1h14v-3M8 7h7',
  route: 'M6 19a2 2 0 100-4 2 2 0 000 4M18 9a2 2 0 100-4 2 2 0 000 4M8 17h7a3 3 0 000-6H9a3 3 0 010-6h7',
  clipboard: 'M9 4h6v3H9zM9 5H6v16h12V5h-3M9 13l2 2 4-4',
  check: 'M5 12.5l4.5 4.5L19 7',
  shield: 'M12 3l8 3v6c0 4.5-3.4 7.8-8 9-4.6-1.2-8-4.5-8-9V6zM8.5 12l2.5 2.5 4.5-4.5',
  calendar: 'M4 6h16v15H4zM4 10h16M8 3v5M16 3v5',
  pulse: 'M3 12h4l3-8 4 16 3-8h4',
  chart: 'M4 4v16h16M8 16v-4M12 16V8M16 16v-6',
  history: 'M4 12a8 8 0 102.5-5.8L4 8.5M4 4v4.5h4.5M12 8v4l3 2',
  bell: 'M6 16V11a6 6 0 1112 0v5l2 2H4zM10 21h4',
  lock: 'M6 11h12v10H6zM8 11V8a4 4 0 018 0v3',
  logout: 'M10 4H5v16h5M15 8l4 4-4 4M19 12H9',
  menu: 'M4 7h16M4 12h16M4 17h16',
  close: 'M6 6l12 12M18 6L6 18',
  plus: 'M12 5v14M5 12h14',
  search: 'M11 18a7 7 0 100-14 7 7 0 000 14M20 20l-4-4',
  chevron: 'M9 6l6 6-6 6',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  file: 'M7 3h7l5 5v13H7zM14 3v5h5',
  alert: 'M12 4l9 16H3zM12 10v4M12 17h.01',
  inbox: 'M4 13l3-8h10l3 8v6H4zM4 13h5l1 3h4l1-3h5',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8M4 21a8 8 0 0116 0',
};

export default function Icon({ name, size = 18, className = '' }) {
  return (
    <svg className={`icon ${className}`} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
