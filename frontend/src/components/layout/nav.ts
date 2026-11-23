import {
  ChartLine,
  History,
  LayoutDashboard,
  MessageSquareText,
  SlidersHorizontal,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
}

/** "New assessment" is a persistent action (see NewAssessmentLink), not a tab. */
export const NAV_ITEMS: readonly NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/history', label: 'History', icon: History },
  { to: '/analytics', label: 'Analytics', icon: ChartLine },
  { to: '/assistant', label: 'Assistant', icon: MessageSquareText },
  { to: '/what-if', label: 'What-if', icon: SlidersHorizontal },
]
