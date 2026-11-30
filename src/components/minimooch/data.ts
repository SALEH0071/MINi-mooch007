import type { ComponentType, SVGProps } from "react";
import {
  TeddyIcon,
  OnesieIcon,
  BottleIcon,
  StrollerIcon,
  BibIcon,
  RattleIcon,
  BallIcon,
  StackerIcon,
} from "./icons";

export type SampleItem = {
  name: string;
  moochies: number;
  condition: "New" | "Gently used" | "Worn";
  location: string;
  ownerName: string;
  ownerEmail: string;
};

export type Tile = {
  id: string;
  name: string;
  category: string;
  range: string;
  keywords: string[];
  bg: "pink" | "blue";
  icon: ComponentType<SVGProps<SVGSVGElement> & { className?: string }>;
  items: SampleItem[];
};

/** Sample owners are seeded community accounts — claims transfer real Moochies.
 *  MiniMooch launches in the United States — all demo parents live in US cities. */
const OWNERS = {
  amina: { ownerName: "Jessica R.", ownerEmail: "jessica@minimooch.dev" },
  youssef: { ownerName: "Daniel B.", ownerEmail: "daniel@minimooch.dev" },
  fatima: { ownerName: "Emily K.", ownerEmail: "emily@minimooch.dev" },
  omar: { ownerName: "Michael T.", ownerEmail: "michael@minimooch.dev" },
  khadija: { ownerName: "Sarah L.", ownerEmail: "sarah@minimooch.dev" },
  mehdi: { ownerName: "Ashley W.", ownerEmail: "ashley@minimooch.dev" },
};

/** The 8 tiles of the mock-up home page (order & tile colors match the design) */
export const TILES: Tile[] = [
  {
    id: "teddy",
    name: "Teddy Bears",
    category: "Toys",
    range: "1\u20133 Moochies",
    keywords: ["toys", "teddy", "bear", "plush", "soft", "doll"],
    bg: "pink",
    icon: TeddyIcon,
    items: [
      {
        name: "Classic Plush Teddy (40 cm)",
        moochies: 2,
        condition: "Gently used",
        location: "Austin, TX",
        ...OWNERS.amina,
      },
      {
        name: "Soft Musical Sleep Bear",
        moochies: 3,
        condition: "Gently used",
        location: "Denver, CO",
        ...OWNERS.youssef,
      },
    ],
  },
  {
    id: "onesie",
    name: "Onesies",
    category: "Clothes",
    range: "1\u20133 Moochies",
    keywords: ["clothes", "clothing", "onesie", "body", "baby", "romper"],
    bg: "pink",
    icon: OnesieIcon,
    items: [
      {
        name: "Cotton Onesies Pack of 3 (0\u20136 m)",
        moochies: 2,
        condition: "Gently used",
        location: "Seattle, WA",
        ...OWNERS.fatima,
      },
      {
        name: "Winter Fleece Onesie (12 m)",
        moochies: 3,
        condition: "New",
        location: "Miami, FL",
        ...OWNERS.omar,
      },
    ],
  },
  {
    id: "bottle",
    name: "Bottles",
    category: "Baby Essentials",
    range: "3\u20138 Moochies",
    keywords: ["baby essentials", "feeding", "bottle", "milk", "warmer"],
    bg: "blue",
    icon: BottleIcon,
    items: [
      {
        name: "Anti-colic Bottle Set (4 pcs)",
        moochies: 4,
        condition: "Gently used",
        location: "Denver, CO",
        ...OWNERS.youssef,
      },
      {
        name: "Bottle Warmer + Sterilizer",
        moochies: 7,
        condition: "Gently used",
        location: "Portland, OR",
        ...OWNERS.khadija,
      },
    ],
  },
  {
    id: "stroller",
    name: "Strollers",
    category: "Gear",
    range: "15\u201325 Moochies",
    keywords: ["gear", "stroller", "pram", "pushchair", "car seat"],
    bg: "pink",
    icon: StrollerIcon,
    items: [
      {
        name: "Lightweight City Stroller",
        moochies: 15,
        condition: "Gently used",
        location: "Seattle, WA",
        ...OWNERS.fatima,
      },
      {
        name: "Travel System + Car Seat",
        moochies: 22,
        condition: "Gently used",
        location: "Denver, CO",
        ...OWNERS.youssef,
      },
    ],
  },
  {
    id: "bib",
    name: "Bibs",
    category: "Baby Essentials",
    range: "1\u20132 Moochies",
    keywords: ["baby essentials", "bib", "feeding", "silicone"],
    bg: "pink",
    icon: BibIcon,
    items: [
      {
        name: "Silicone Bibs Pack of 3",
        moochies: 2,
        condition: "Gently used",
        location: "Austin, TX",
        ...OWNERS.amina,
      },
    ],
  },
  {
    id: "rattle",
    name: "Rattles",
    category: "Toys",
    range: "1\u20133 Moochies",
    keywords: ["toys", "rattle", "wooden", "baby toy", "sensory"],
    bg: "blue",
    icon: RattleIcon,
    items: [
      {
        name: "Wooden Rattle Set (2 pcs)",
        moochies: 2,
        condition: "Gently used",
        location: "Miami, FL",
        ...OWNERS.omar,
      },
    ],
  },
  {
    id: "ball",
    name: "Play Balls",
    category: "Sports & Activities",
    range: "3\u20136 Moochies",
    keywords: ["toys", "outdoor", "ball", "play", "sport"],
    bg: "pink",
    icon: BallIcon,
    items: [
      {
        name: "Soft Sensory Ball (28 cm)",
        moochies: 3,
        condition: "Gently used",
        location: "San Diego, CA",
        ...OWNERS.mehdi,
      },
      {
        name: "Ball Pit + 50 Balls",
        moochies: 6,
        condition: "Worn",
        location: "Portland, OR",
        ...OWNERS.khadija,
      },
    ],
  },
  {
    id: "stacker",
    name: "Stacking Toys",
    category: "Toys",
    range: "2\u20135 Moochies",
    keywords: ["toys", "educational", "stacker", "stacking", "rings", "montessori"],
    bg: "pink",
    icon: StackerIcon,
    items: [
      {
        name: "Classic Rainbow Stacker",
        moochies: 3,
        condition: "Gently used",
        location: "Austin, TX",
        ...OWNERS.amina,
      },
      {
        name: "Wooden Stacking Tower",
        moochies: 5,
        condition: "New",
        location: "Denver, CO",
        ...OWNERS.youssef,
      },
    ],
  },
];

/** Moochie packs shown ONLY inside the user's wallet (never on the home page) */
export const WALLET_PACKS = [
  { id: "pack20", coins: 20, price: 5, tag: "Starter" },
  { id: "pack50", coins: 50, price: 10, tag: "Most popular" },
  { id: "pack120", coins: 120, price: 20, tag: "Best value" },
];

export type BadgeInfo = { name: string; desc: string; icon: string };

/** Badge names follow the Badge System Plan (icons are flat & on-theme) */
export const BADGES: BadgeInfo[] = [
  { name: "Super Swapper", desc: "10+ successful swaps", icon: "swirl" },
  { name: "Eco Hero", desc: "20+ eco-friendly swaps", icon: "earth" },
  { name: "Community Star", desc: "Keep a 4.5+ rating", icon: "sparkles" },
  { name: "Trusted Moocher", desc: "3+ received swaps & gifts", icon: "shield" },
  { name: "Helper", desc: "Donate an item for 0 Moochies", icon: "heart" },
  { name: "Top Lister", desc: "20+ listings created", icon: "package" },
  { name: "Early Bird", desc: "List your first item", icon: "bird" },
  { name: "Category Collector", desc: "List in 3+ categories", icon: "books" },
];

export const FAQ_ITEMS = [
  {
    q: "What is MiniMooch?",
    a: "MiniMooch is a swap & share community where parents trade baby and kids items using our special points called Moochies. Instead of throwing things away, you give them a new life in someone else's hands \u2014 and earn Moochies to grab something you need in return.",
  },
  {
    q: "What are Moochies?",
    a: "Moochies are our swap coins \u2014 think of them as community credits. Add an item to earn Moochies, receive them from other parents, or top up your wallet. Then use Moochies to claim items from others. No cash between members, ever.",
  },
  {
    q: "How do I get my first Moochies?",
    a: "Create your free account and 20 welcome Moochies land in your wallet instantly. From there, every item you list earns you more, friends can send you Moochies, and you can always top up from your wallet.",
  },
  {
    q: "Can I send Moochies to another parent?",
    a: "Yes! From your profile you can send Moochies to any member of the community \u2014 with a little note or a themed gift card. Perfect for thank-yous, birthday gifts or splitting a swap.",
  },
  {
    q: "Is everything really free?",
    a: "Swapping is 100% free \u2014 no cash, no awkward haggling. Just Moochies. You still handle pick-up, delivery or shipping with the other parent. Optional Moochie packs live inside your wallet when you simply need more coins.",
  },
  {
    q: "What is the main rule of MiniMooch?",
    a: "Simple: be fair, be kind, be moochy. This is not a classifieds site \u2014 it is a community. Check items in person before confirming, communicate clearly, and treat people the way you want to be treated.",
  },
];

export const HOW_IT_WORKS = [
  {
    step: "1",
    title: "Open your account",
    desc: "Sign up with your email or Google in one minute \u2014 and 20 welcome Moochies are added to your wallet right away.",
  },
  {
    step: "2",
    title: "List or claim",
    desc: "Post what your kids outgrew to earn Moochies, or claim what your child needs \u2014 the item is reserved for you instantly.",
  },
  {
    step: "3",
    title: "Confirm & swap",
    desc: "Meet up, hand over, confirm. Moochies move between wallets safely \u2014 and you can always send some to a friend.",
  },
];

export const DASHBOARD_ITEMS = [
  { name: "Wooden Train Set", moochies: 4 },
  { name: "Winter Jacket (3\u20134 y)", moochies: 3 },
  { name: "Storybooks Bundle", moochies: 2 },
];

export const TAGLINE = "Swap, Save & Share \u2014 give your kids the best without overspending.";
export const TAGLINE_SUB =
  "Give what you've outgrown, get what you need \u2014 Moochies make it easy.";

/** Hero copy — the community's core message, word for word */
export const HERO_TITLE = "MiniMooch is a swap & share community";
export const HERO_DESC =
  "Parents trade baby and kids items using our special points called Moochies. Instead of throwing things away, you give them a new life in someone else's hands \u2014 and earn Moochies to grab something you need in return.";

/** Hero eyebrow slogan — sustainability first (MiniMooch · USA) */
export const HERO_SLOGAN = "Build a sustainable future for your kids \u2014 today!";

/** \u201cWhy MiniMooch?\u201d section — sustainability, savings & the three pillars */
export const WHY_MINIMOOCH = {
  title: "Why MiniMooch?",
  paragraph:
    "Every year American families spend hundreds of dollars on baby gear their kids outgrow in months \u2014 and most of it ends up in a closet or a landfill. MiniMooch fixes that. When you swap instead of shop, you save real money, keep perfectly good items in circulation, and give another family a helping hand. One stroller re-loved is one less in a landfill \u2014 and one happier wallet in your pocket.",
  pillars: [
    {
      icon: "leaf" as const,
      title: "Eco-friendly",
      desc: "Every swap keeps good items out of landfills and teaches our kids to care for the planet.",
    },
    {
      icon: "pin" as const,
      title: "Local community",
      desc: "Meet parents in your city, message each other, and hand over items nearby \u2014 no shipping stress.",
    },
    {
      icon: "piggy" as const,
      title: "Free to use",
      desc: "Joining is free and swapping costs nothing but Moochies \u2014 no cash between members, ever.",
    },
  ],
};

/** Floating photo cards used inside the hero collage */
export const HERO_PHOTOS = [
  { src: "/items/teddy.jpg", alt: "Plush teddy bear", rotate: "-6deg" },
  { src: "/items/stroller.jpg", alt: "Baby stroller", rotate: "4deg" },
  { src: "/items/stacker.jpg", alt: "Wooden stacker toy", rotate: "-2deg" },
  { src: "/items/bottles.jpg", alt: "Baby bottles", rotate: "7deg" },
];

/** Gift card themes for the Send Moochies flow */
export const GIFT_THEMES = [
  { id: "thanks", label: "Thank you", line: "A little thank-you from our family to yours" },
  { id: "welcome", label: "Welcome baby", line: "Congrats on the new arrival \u2014 enjoy!" },
  { id: "birthday", label: "Happy birthday", line: "For your little one's big day" },
  { id: "justlike", label: "Just because", line: "Sharing is caring \u2014 be moochy" },
];
