/**
 * ESSI Icon Paths
 *
 * SVG path data for all icons in the ESSI design system.
 * Each icon uses a 24x24 viewBox with stroke-based rendering.
 * Source: ESSI Mobile design spec (primitives.jsx)
 */

export const ICON_PATHS: Record<string, string> = {
  // ── Navigation ──
  home: 'M3 11l9-8 9 8M5 9v11a1 1 0 001 1h4v-7h4v7h4a1 1 0 001-1V9',
  wallet: 'M3 7a2 2 0 012-2h14a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2V7zM17 12h2',
  inbox: 'M3 12l3-7h12l3 7M3 12v6a1 1 0 001 1h16a1 1 0 001-1v-6M3 12h5l1 3h6l1-3h5',
  bell: 'M18 16v-5a6 6 0 10-12 0v5l-2 2h16l-2-2zM10 21a2 2 0 004 0',
  user: 'M4 20a8 8 0 0116 0M12 12a4 4 0 100-8 4 4 0 000 8z',
  gear: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.6 1.6 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.6 1.6 0 00-1.8-.3 1.6 1.6 0 00-1 1.5V21a2 2 0 01-4 0v-.1a1.6 1.6 0 00-1-1.5 1.6 1.6 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.6 1.6 0 00.3-1.8 1.6 1.6 0 00-1.5-1H3a2 2 0 010-4h.1a1.6 1.6 0 001.5-1 1.6 1.6 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.6 1.6 0 001.8.3h0a1.6 1.6 0 001-1.5V3a2 2 0 014 0v.1a1.6 1.6 0 001 1.5h0a1.6 1.6 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.6 1.6 0 00-.3 1.8h0a1.6 1.6 0 001.5 1H21a2 2 0 010 4h-.1a1.6 1.6 0 00-1.5 1z',

  // ── Actions ──
  qr: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM20 14h1v1h-1zM17 20h1v1h-1zM20 17h1v4h-4v-1',
  plus: 'M12 5v14M5 12h14',
  search: 'M11 19a8 8 0 100-16 8 8 0 000 16zM21 21l-4.3-4.3',
  check: 'M5 13l4 4L19 7',
  x: 'M6 6l12 12M18 6L6 18',

  // ── Chevrons / Arrows ──
  chev: 'M9 6l6 6-6 6',
  chevL: 'M15 6l-6 6 6 6',
  chevD: 'M6 9l6 6 6-6',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  arrowU: 'M12 19V5M6 11l6-6 6 6',

  // ── Security ──
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z',
  lock: 'M6 11h12v9H6zM8 11V8a4 4 0 018 0v3',
  key: 'M14 7a4 4 0 11-3.5 6L4 19l2 2 2-2 2 2 2-2-1-1 3-3a4 4 0 014-6z',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7zM12 15a3 3 0 100-6 3 3 0 000 6z',

  // ── Documents ──
  doc: 'M7 3h8l4 4v14a1 1 0 01-1 1H7a1 1 0 01-1-1V4a1 1 0 011-1z M15 3v4h4',
  paper: 'M8 3h9l4 4v13a1 1 0 01-1 1H8a1 1 0 01-1-1V4a1 1 0 011-1zM4 7v13a2 2 0 002 2h10',
  sign: 'M3 21l4-1 12-12a2.8 2.8 0 10-4-4L3 16v5zM14 6l4 4',

  // ── Finance ──
  money: 'M3 7h18v10H3zM12 10a2 2 0 100 4 2 2 0 000-4zM6 7v10M18 7v10',
  card: 'M3 6h18v12H3zM3 10h18',

  // ── Communication ──
  call: 'M4 4h4l2 5-3 2a11 11 0 006 6l2-3 5 2v4a1 1 0 01-1 1A17 17 0 013 5a1 1 0 011-1z',
  cam: 'M4 8h3l2-3h6l2 3h3a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1V9a1 1 0 011-1zM12 17a4 4 0 100-8 4 4 0 000 8z',
  mic: 'M12 3a3 3 0 00-3 3v6a3 3 0 006 0V6a3 3 0 00-3-3zM5 11a7 7 0 0014 0M12 18v3',
  screen: 'M3 4h18v12H3zM8 20h8M12 16v4',

  // ── Calendar / Time ──
  cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  clock: 'M12 7v5l3 2M21 12a9 9 0 11-18 0 9 9 0 0118 0z',

  // ── Social ──
  users: 'M2 20a6 6 0 0112 0M14 20a6 6 0 018-5.6M9 11a4 4 0 100-8 4 4 0 000 8zM17 11a4 4 0 100-8',
  share: 'M7 12a3 3 0 106 0 3 3 0 10-6 0zM15 7a3 3 0 10-3-3M15 17a3 3 0 103 3M9.5 10.5L14 7.5M9.5 13.5l4.5 3',

  // ── Badges / Status ──
  badge: 'M12 2l3 4 5 1-2 4 2 4-5 1-3 4-3-4-5-1 2-4-2-4 5-1z',
  dot: 'M12 12m-3 0a3 3 0 106 0 3 3 0 10-6 0',
  info: 'M12 9v4M12 16.5h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
  warn: 'M12 3l10 18H2zM12 10v5M12 17.5h.01',
  spark: 'M12 3v4M12 17v4M4.2 4.2l2.8 2.8M17 17l2.8 2.8M3 12h4M17 12h4M4.2 19.8L7 17M17 7l2.8-2.8',

  // ── Workflow ──
  flow: 'M5 4h6v6H5zM13 14h6v6h-6zM8 10v4M8 14h5',
  more: 'M5 12h.01M12 12h.01M19 12h.01',

  // ── Scan ──
  scanL: 'M4 7V5a1 1 0 011-1h2M17 4h2a1 1 0 011 1v2M20 17v2a1 1 0 01-1 1h-2M7 20H5a1 1 0 01-1-1v-2',

  // ── Vault / Storage ──
  vault: 'M4 5h16v14H4zM4 10h16M9 14l-2 2M15 14l2 2',
  upload: 'M4 17v3a1 1 0 001 1h14a1 1 0 001-1v-3M12 3v13M6 9l6-6 6 6',

  // ── PoE / Location ──
  pin: 'M12 22s7-7.5 7-13a7 7 0 10-14 0c0 5.5 7 13 7 13zM12 11a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
  target: 'M12 3v3M12 18v3M3 12h3M18 12h3M21 12a9 9 0 11-18 0 9 9 0 0118 0zM15 12a3 3 0 11-6 0 3 3 0 016 0z',
  compass: 'M21 12a9 9 0 11-18 0 9 9 0 0118 0zM15 9l-2 5-5 2 2-5 5-2z',
  globe: 'M21 12a9 9 0 11-18 0 9 9 0 0118 0zM3 12h18M12 3a14 14 0 010 18 14 14 0 010-18z',
  ping: 'M5 12a7 7 0 0114 0M8 12a4 4 0 018 0M12 12h.01',
  stamp: 'M6 18h12M8 14h8l1-4a3 3 0 00-3-3h-4a3 3 0 00-3 3l1 4zM12 7V4',

  // ── Media ──
  photo: 'M4 6h4l2-2h4l2 2h4a1 1 0 011 1v11a1 1 0 01-1 1H4a1 1 0 01-1-1V7a1 1 0 011-1zM12 16a4 4 0 100-8 4 4 0 000 8z',
  motion: 'M3 12h3l2-6 4 12 2-8 2 4h5',
  wifi: 'M5 12a10 10 0 0114 0M8 15a6 6 0 018 0M11 18a2 2 0 012 0',

  // ── PIN / Biometric ──
  delete: 'M20 5H9l-7 7 7 7h11a2 2 0 002-2V7a2 2 0 00-2-2zM12 9l6 6M18 9l-6 6',
  fingerprint:
    'M12 10a2 2 0 00-2 2c0 1.02-.1 2.51-.26 4M14 13.12c0 2.38 0 6.38-1 8.88M17.29 21.02c.12-.6.43-2.3.5-3.02M2 12a10 10 0 0118-6M2 16h.01M21.8 16c.2-2 .131-5.354 0-6M5 19.5C5.5 18 6 15 6 12a6 6 0 01.34-2M8.65 22c.21-.66.45-1.32.57-2M9 6.8a6 6 0 019 5.2v2',
} as const

export type IconName = keyof typeof ICON_PATHS
