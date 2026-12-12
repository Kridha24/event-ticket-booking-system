/** Domain-aware category metadata for multi-vertical StagePass experiences. */

const DEFAULT_META = {
  badge: "🎟️ Event",
  tierHeading: "Select Ticket Tier",
  unitLabel: "Tickets",
  unitSingular: "ticket",
};

const CATEGORY_META = {
  cinema: {
    badge: "🎬 Cinema",
    tierHeading: "Select Screen Tier",
    unitLabel: "Seats",
    unitSingular: "seat",
  },
  dining: {
    badge: "🍽️ Restaurant",
    tierHeading: "Select Table / Tier",
    unitLabel: "Tables / Covers",
    unitSingular: "cover",
  },
  cafes: {
    badge: "☕ Cafe",
    tierHeading: "Select Table / Tier",
    unitLabel: "Spots",
    unitSingular: "spot",
  },
  concert: {
    badge: "🎵 Concert",
    tierHeading: "Select Ticket Tier",
    unitLabel: "Tickets",
    unitSingular: "ticket",
  },
  sports: {
    badge: "🏏 Sports",
    tierHeading: "Select Ticket Tier",
    unitLabel: "Tickets",
    unitSingular: "ticket",
  },
  comedy: {
    badge: "🎤 Comedy",
    tierHeading: "Select Ticket Tier",
    unitLabel: "Tickets",
    unitSingular: "ticket",
  },
  theatre: {
    badge: "🎭 Theatre",
    tierHeading: "Select Ticket Tier",
    unitLabel: "Tickets",
    unitSingular: "ticket",
  },
  tech: {
    badge: "💻 Tech",
    tierHeading: "Select Pass Tier",
    unitLabel: "Passes",
    unitSingular: "pass",
  },
  conference: {
    badge: "🎙️ Summit",
    tierHeading: "Select Pass Tier",
    unitLabel: "Passes",
    unitSingular: "pass",
  },
};

export function getCategoryMeta(category = "") {
  return CATEGORY_META[category.trim().toLowerCase()] ?? {
    ...DEFAULT_META,
    badge: category ? `🎟️ ${category}` : DEFAULT_META.badge,
  };
}

export const QUICK_EXPLORE_CATEGORIES = [
  { id: "Cinema", label: "Cinema Hall", icon: "🎬", hint: "IMAX & 4DX" },
  { id: "Dining", label: "Dining", icon: "🍽️", hint: "Chef's Tables" },
  { id: "Cafes", label: "Cafes", icon: "☕", hint: "Acoustic & Brew" },
  { id: "Concert", label: "Concerts", icon: "🎵", hint: "Arena Tours" },
  { id: "Sports", label: "Live Sports", icon: "🏏", hint: "Stadiums" },
  { id: "Comedy", label: "Comedy", icon: "🎤", hint: "Standup Clubs" },
  { id: "Theatre", label: "Theatre", icon: "🎭", hint: "Musicals" },
];
