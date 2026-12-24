const PATHS = {
  search: "M11 4a7 7 0 1 0 0 14a7 7 0 0 0 0-14M16.2 16.2L21 21",
  phone: "M5 4h4l2 5l-2.6 1.7a12 12 0 0 0 5 5L15 13l5 2v4a1.6 1.6 0 0 1-1.8 1.6A16 16 0 0 1 3.4 5.8A1.6 1.6 0 0 1 5 4",
  chat: "M4 20l1.4-4A8 8 0 1 1 8.4 19L4 20M9 10.5h6M9 13.5h4",
  pin: "M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.500 11-6.500 11M12 7.6a2.4 2.4 0 1 0 0 4.8a2.4 2.4 0 0 0 0-4.8",
  clock: "M12 4a8 8 0 1 0 0 16a8 8 0 0 0 0-16M12 8v4.500l3 1.800",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  back: "M9 5l7 7l-7 7",
  home: "M4 11l8-7l8 7M6 9.500V20h12V9.500M10 20v-5h4v5",
  book: "M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM5 18a2 2 0 0 1 2-2h12M9 8h6",
  ask: "M4 20l1.4-4A8 8 0 1 1 8.4 19L4 20M10 9.6a2.200 2.200 0 1 1 2.900 2.100c-.6.2-.9.6-.9 1.300M12 15.400v.1",
  user: "M12 4a4 4 0 1 0 0 8a4 4 0 0 0 0-8M4.500 20.500c.8-4 4-5.500 7.500-5.500s6.700 1.500 7.500 5.500",
  paste: "M8 5H6v15h12V5h-2M9 3.500h6v3H9zM9 11h6M9 15h4",
  plumber: "M4 6h8a4 4 0 0 1 4 4v3M4 11h5a2 2 0 0 1 2 2M4 4v9M9 13h9v3H9zM13.500 19v2",
  electrician: "M13 3L5 14h6l-1 7l8-11h-6z",
  cars: "M4 16v-4l2-5.500h12l2 5.500v4zM4 12h16M7 16v2.500M17 16v2.500M7.500 14h.1M16.500 14h.1",
  lawyer: "M12 4v16M7 20h10M5 7h14M5 7l-2.500 6h5zM19 7l-2.500 6h5z",
  doctor: "M9.500 4h5v5.500H20v5h-5.500V20h-5v-5.500H4v-5h5.500z",
  carpenter: "M14 4l6 6l-3 3l-6-6zM12.500 8.500L4 17l3 3l8.500-8.500",
  ac: "M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.500 4.500L12 7l2.500-2.500M9.500 19.500L12 17l2.500 2.500",
  painter: "M5 4h13v5H5zM18 6.500h2.500V12H12v3M10.500 15h3v6h-3z",
  tool: "M14.500 6.500a4 4 0 0 1 5-1l-2.700 2.700l1.500 1.500L21 7a4 4 0 0 1-5.500 5L8 19.500a2.100 2.100 0 0 1-3-3L12.500 9a4 4 0 0 1 2-2.500",
} as const;

export function Icon({ name, size = 22, width = 2 }: { name: string; size?: number; width?: number }) {
  const d = name in PATHS ? PATHS[name as keyof typeof PATHS] : PATHS.tool;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export function Glass({ full = true, size = 21 }: { full?: boolean; size?: number }) {
  return (
    <svg width={size} height={size * 1.25} viewBox="0 0 24 30" aria-hidden="true">
      {full && <path d="M6 9.500L7.600 26h8.800L18 9.500z" fill="var(--tea)" />}
      <path d="M4.500 2.500L7 27.500h10l2.500-25z" fill="none" stroke="var(--ink)" strokeWidth="1.800" strokeLinejoin="round" strokeDasharray={full ? undefined : "2.500 2.500"} />
    </svg>
  );
}

export function GoogleMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#4285F4" d="M45.100 24.500c0-1.600-.1-3.100-.4-4.500H24v8.500h11.800c-.5 2.700-2.100 5.100-4.400 6.600v5.500h7.100c4.200-3.800 6.600-9.500 6.600-16.100z" />
      <path fill="#34A853" d="M24 46c5.900 0 10.900-2 14.500-5.300l-7.100-5.500c-2 1.300-4.500 2.100-7.400 2.100-5.700 0-10.500-3.800-12.300-9H4.300v5.700C7.900 41.100 15.400 46 24 46z" />
      <path fill="#FBBC05" d="M11.700 28.200c-.4-1.300-.7-2.700-.7-4.200s.3-2.900.7-4.200v-5.700H4.300C2.900 17.100 2 20.500 2 24s.9 6.900 2.300 9.900l7.400-5.700z" />
      <path fill="#EA4335" d="M24 10.800c3.200 0 6.100 1.100 8.400 3.300l6.300-6.300C34.900 4.200 29.900 2 24 2 15.400 2 7.900 6.900 4.300 14.100l7.400 5.700c1.800-5.200 6.600-9 12.300-9z" />
    </svg>
  );
}
