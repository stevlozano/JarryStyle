import {
  Bell, CalendarDays, ScanFace, ChartNoAxesColumn, FolderTree, House, KeyRound, Scissors, Settings, ShieldCheck, SlidersHorizontal, Tag, User, Users, Wallet,
} from "lucide-react";

export const navIcons = {
  home: House,
  calendar: CalendarDays,
  chart: ChartNoAxesColumn,
  folders: FolderTree,
  bell: Bell,
  settings: Settings,
  tag: Tag,
  user: User,
  users: Users,
  wallet: Wallet,
  scissors: Scissors,
  sliders: SlidersHorizontal,
  shield: ShieldCheck,
  key: KeyRound,
  face: ScanFace,
} as const;

export type NavIcon = keyof typeof navIcons;
export type NavItem = { href: string; label: string; icon: NavIcon; mobile?: boolean; badge?: number };
export type NavSection = { title: string; items: NavItem[] };
