import {
  Utensils,
  ShoppingCart,
  Car,
  Home,
  Zap,
  Wifi,
  Smartphone,
  HeartPulse,
  GraduationCap,
  Film,
  Music,
  Coffee,
  ShoppingBag,
  Plane,
  Gift,
  Dumbbell,
  PawPrint,
  Baby,
  Briefcase,
  Laptop,
  TrendingUp,
  Coins,
  Award,
  Wallet,
  Landmark,
  CreditCard,
  PiggyBank,
  Shield,
  Wrench,
  BookOpen,
  Bus,
  Fuel,
  Scissors,
  Sparkles,
  Umbrella,
  Tv,
  Gamepad2,
  Bike,
  Stethoscope,
  Pill,
  Receipt,
  Repeat,
  Tag,
  Banknote,
  Building2,
  DollarSign,
  HandCoins,
  Target,
  type LucideIcon,
} from 'lucide-react';

export const ICON_MAP: Record<string, LucideIcon> = {
  utensils: Utensils,
  'shopping-cart': ShoppingCart,
  car: Car,
  home: Home,
  zap: Zap,
  wifi: Wifi,
  smartphone: Smartphone,
  'heart-pulse': HeartPulse,
  'graduation-cap': GraduationCap,
  film: Film,
  music: Music,
  coffee: Coffee,
  'shopping-bag': ShoppingBag,
  plane: Plane,
  gift: Gift,
  dumbbell: Dumbbell,
  'paw-print': PawPrint,
  baby: Baby,
  briefcase: Briefcase,
  laptop: Laptop,
  'trending-up': TrendingUp,
  coins: Coins,
  award: Award,
  wallet: Wallet,
  landmark: Landmark,
  'credit-card': CreditCard,
  'piggy-bank': PiggyBank,
  shield: Shield,
  wrench: Wrench,
  'book-open': BookOpen,
  bus: Bus,
  fuel: Fuel,
  scissors: Scissors,
  sparkles: Sparkles,
  umbrella: Umbrella,
  tv: Tv,
  'gamepad-2': Gamepad2,
  bike: Bike,
  stethoscope: Stethoscope,
  pill: Pill,
  receipt: Receipt,
  repeat: Repeat,
  tag: Tag,
  banknote: Banknote,
  'building-2': Building2,
  'dollar-sign': DollarSign,
  'hand-coins': HandCoins,
  target: Target,
};

export const ICON_NAMES = Object.keys(ICON_MAP);

export function getIconComponent(name: string): LucideIcon {
  return ICON_MAP[name] ?? Tag;
}

export const CATEGORY_COLORS = [
  '#0F766E', // Pine Teal
  '#0284C7', // Cerulean
  '#2563EB', // Cobalt
  '#4F46E5', // Indigo
  '#7C3AED', // Violet
  '#C026D3', // Fuchsia
  '#BE123C', // Rose
  '#DC2626', // Crimson
  '#EA580C', // Burnt Orange
  '#D97706', // Amber
  '#65A30D', // Moss
  '#059669', // Emerald
  '#475569', // Slate
  '#334155', // Charcoal
];
