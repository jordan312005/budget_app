import {
  Car,
  Circle,
  Clapperboard,
  HeartPulse,
  Receipt,
  Repeat,
  ShoppingBag,
  ShoppingCart,
  Tag,
  Utensils,
  type LucideIcon,
} from 'lucide-react-native';

import { useTheme } from '@/hooks/use-theme';

// Map default category names to minimal outline icons. Custom categories fall
// back to a neutral tag. Render-only — the stored `icon` field is untouched.
const ICON_BY_NAME: Record<string, LucideIcon> = {
  food: Utensils,
  groceries: ShoppingCart,
  transport: Car,
  subscriptions: Repeat,
  entertainment: Clapperboard,
  shopping: ShoppingBag,
  health: HeartPulse,
  bills: Receipt,
  other: Circle,
};

export function CategoryIcon({
  name,
  size = 20,
  color,
}: {
  name?: string | null;
  size?: number;
  color?: string;
}) {
  const theme = useTheme();
  const Icon = (name && ICON_BY_NAME[name.trim().toLowerCase()]) || Tag;
  return <Icon size={size} color={color ?? theme.textSecondary} strokeWidth={1.75} />;
}
