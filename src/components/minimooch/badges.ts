/** ── Badge catalog (client mirror of BADGE_DEFS in lib/minimooch/server) ──
 *  The 17 badges follow the owner's Badge System Plan, grouped in 5 families
 *  so the profile can present them like a collection.                        */

export type BadgeGroup =
  | "Core"
  | "Eco & Impact"
  | "Community & Trust"
  | "Special"
  | "Seasonal & Fun";

export type BadgeInfo = {
  key: string;
  name: string;
  desc: string;
  emoji: string;
  group: BadgeGroup;
  /** key into the profile's lucide icon map */
  icon: string;
};

export const BADGE_GROUPS: BadgeGroup[] = [
  "Core",
  "Eco & Impact",
  "Community & Trust",
  "Special",
  "Seasonal & Fun",
];

export const BADGES: BadgeInfo[] = [
  // Core (engagement)
  { key: "first-moochie", name: "First Moochie", desc: "Exchange your very first item", emoji: "🌱", group: "Core", icon: "sprout" },
  { key: "super-swapper", name: "Super Swapper", desc: "10+ successful swaps", emoji: "🌀", group: "Core", icon: "swirl" },
  { key: "mega-moocher", name: "Mega Moocher", desc: "50+ successful swaps", emoji: "🐮", group: "Core", icon: "crown" },
  // Eco & Impact
  { key: "eco-hero", name: "Eco Hero", desc: "20+ eco-friendly swaps", emoji: "🌍", group: "Eco & Impact", icon: "earth" },
  { key: "zero-waste", name: "Zero Waste Champ", desc: "5+ swaps that saved kids items", emoji: "♻️", group: "Eco & Impact", icon: "recycle" },
  { key: "reuse-rockstar", name: "Reuse Rockstar", desc: "30+ items exchanged", emoji: "🌟", group: "Eco & Impact", icon: "star" },
  // Community & Trust
  { key: "community-star", name: "Community Star", desc: "5+ parents gifted you Moochies", emoji: "✨", group: "Community & Trust", icon: "sparkles" },
  { key: "trusted-moocher", name: "Trusted Moocher", desc: "3+ completed swaps", emoji: "🛡️", group: "Community & Trust", icon: "shield" },
  { key: "helper", name: "Helper", desc: "Donate an item for 0 Moochies", emoji: "💙", group: "Community & Trust", icon: "heart" },
  { key: "friendly-swapper", name: "Friendly Swapper", desc: "5+ swaps, always dispute-free", emoji: "🤝", group: "Community & Trust", icon: "users" },
  // Special activity
  { key: "early-bird", name: "Early Bird", desc: "List an item in your first week", emoji: "🐤", group: "Special", icon: "bird" },
  { key: "category-collector", name: "Category Collector", desc: "List items in 3+ categories", emoji: "📚", group: "Special", icon: "books" },
  { key: "top-lister", name: "Top Lister", desc: "Create 20+ listings", emoji: "📦", group: "Special", icon: "package" },
  { key: "speedy-swapper", name: "Speedy Swapper", desc: "Send 10+ messages to parents", emoji: "⚡", group: "Special", icon: "zap" },
  // Seasonal & Fun
  { key: "holiday-helper", name: "Holiday Helper", desc: "List or claim a gift in December", emoji: "🎁", group: "Seasonal & Fun", icon: "gift" },
  { key: "back-to-school", name: "Back-to-School Hero", desc: "List school supplies in Aug/Sep", emoji: "🎒", group: "Seasonal & Fun", icon: "grad" },
  { key: "spring-cleaner", name: "Spring Cleaner", desc: "List 3+ items in spring (Mar–May)", emoji: "🌸", group: "Seasonal & Fun", icon: "flower" },
];

export function badgeByKey(key: string): BadgeInfo | undefined {
  return BADGES.find((b) => b.key === key);
}
