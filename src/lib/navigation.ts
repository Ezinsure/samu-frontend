import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  Users,
  MapPinned,
  ClipboardCheck,
  Megaphone,
  GraduationCap,
  CalendarCheck,
  ListTodo,
  FileBarChart,
  Award,
  Map,
  LineChart,
  MessageSquare,
  Download,
  Shield,
  AlertTriangle,
  Settings,
  ScrollText,
  Palette,
  UserPlus,
  Handshake,
  ShoppingBag,
  MessageCircleHeart,
  MessageCircle,
  Layers,
  ClipboardList,
  Link2,
  HeadphonesIcon,
  SlidersHorizontal,
  Package,
  PackageCheck,
  ShieldCheck,
} from "lucide-react";
import type { AppRole } from "@/types";

export type { AppRole };

export interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
  /** Roles that can see this item. Empty = all authenticated (except AGENT stub). */
  roles?: AppRole[];
  /** When true, shown but not navigable (phase not ready). */
  locked?: boolean;
  /**
   * When set with `locked`, only these roles see the lock.
   * Omit to lock for every role that can see the item.
   */
  lockedForRoles?: AppRole[];
  lockedReason?: string;
}

export interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
  /** When true, the section header can toggle its items. */
  collapsible?: boolean;
  /** Initial collapsed state when `collapsible` is true. Defaults to expanded. */
  defaultCollapsed?: boolean;
}

const LAUNCH_LOCK = "Opening after COA launch — contact admin if needed";

function effectiveNavRole(role: AppRole): AppRole {
  return role === "OPERATIONS_MANAGER" || role === "MD_VIEWER" ? "ADMIN" : role;
}

/** Whether a nav item is locked for the given viewer role. */
export function isNavItemLocked(item: NavItem, role: AppRole): boolean {
  if (!item.locked) return false;
  if (!item.lockedForRoles?.length) return true;
  return item.lockedForRoles.includes(effectiveNavRole(role));
}

const HOME: NavItem[] = [
  {
    title: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
  },
];

const MY_WORK: NavItem[] = [
  {
    title: "Leads",
    href: "/leads",
    icon: UserPlus,
    roles: [
      "ADMIN",
      "OPERATIONS_MANAGER",
      "TERRITORY_COORDINATOR",
      "COMMUNITY_OPPORTUNITY_ASSOCIATE",
    ],
  },
  {
    title: "Activities",
    href: "/activities",
    icon: ClipboardList,
    roles: ["ADMIN", "TERRITORY_COORDINATOR"],
  },
  {
    title: "Performance",
    href: "/performance",
    icon: ClipboardList,
    roles: [
      "COMMUNITY_OPPORTUNITY_ASSOCIATE",
      "ADMIN",
      "OPERATIONS_MANAGER",
    ],
  },
  {
    title: "My stock",
    href: "/my-stock",
    icon: PackageCheck,
    roles: [
      "COMMUNITY_OPPORTUNITY_ASSOCIATE",
      "TERRITORY_COORDINATOR",
      "ADMIN",
    ],
  },
  {
    title: "Onboarding",
    href: "/onboarding",
    icon: Handshake,
    roles: ["ADMIN", "TERRITORY_COORDINATOR"],
  },
  {
    title: "Sales",
    href: "/sales",
    icon: ShoppingBag,
    roles: ["ADMIN", "TERRITORY_COORDINATOR"],
  },
  {
    title: "App feedback",
    href: "/app-feedback",
    icon: MessageCircle,
  },
  {
    title: "Feedback",
    href: "/feedback",
    icon: MessageCircleHeart,
    roles: ["ADMIN", "TERRITORY_COORDINATOR"],
  },
];

const SERVICES: NavItem[] = [
  {
    title: "Services",
    href: "/services",
    icon: Layers,
    roles: ["ADMIN", "TERRITORY_COORDINATOR"],
  },
];

const NETWORK: NavItem[] = [
  {
    title: "Agent network",
    href: "/agents",
    icon: Users,
    roles: ["ADMIN", "TERRITORY_COORDINATOR", "COMMUNITY_OPPORTUNITY_ASSOCIATE"],
  },
  {
    title: "Invite links",
    href: "/invite-links",
    icon: Link2,
    roles: ["ADMIN", "TERRITORY_COORDINATOR", "COMMUNITY_OPPORTUNITY_ASSOCIATE"],
  },
  {
    title: "Territories",
    href: "/territories",
    icon: MapPinned,
    roles: ["ADMIN"],
    locked: true,
    lockedReason: LAUNCH_LOCK,
  },
  {
    title: "Field visits",
    href: "/visits",
    icon: ClipboardCheck,
    roles: ["ADMIN", "TERRITORY_COORDINATOR"],
  },
  {
    title: "Location moves",
    href: "/location-moves",
    icon: MapPinned,
    roles: ["ADMIN", "OPERATIONS_MANAGER", "TERRITORY_COORDINATOR"],
  },
  {
    title: "Support log",
    href: "/support",
    icon: HeadphonesIcon,
    roles: ["ADMIN", "TERRITORY_COORDINATOR"],
  },
  {
    title: "Fraud review",
    href: "/fraud",
    icon: AlertTriangle,
    roles: ["ADMIN"],
    locked: true,
    lockedReason: LAUNCH_LOCK,
  },
];

const LEGACY_FIELD: NavItem[] = [
  {
    title: "Sensitization",
    href: "/sensitization",
    icon: Megaphone,
    roles: ["ADMIN", "TERRITORY_COORDINATOR"],
    locked: true,
    lockedReason: "Not available yet",
  },
  {
    title: "Training",
    href: "/training",
    icon: GraduationCap,
    roles: ["ADMIN", "TERRITORY_COORDINATOR"],
  },
  {
    title: "Meetings",
    href: "/meetings",
    icon: CalendarCheck,
    roles: ["ADMIN", "TERRITORY_COORDINATOR"],
    locked: true,
    lockedReason: "Not available yet",
  },
  {
    title: "Action items",
    href: "/action-items",
    icon: ListTodo,
    roles: ["ADMIN", "TERRITORY_COORDINATOR"],
    locked: true,
    lockedReason: "Not available yet",
  },
];

const INSIGHTS: NavItem[] = [
  {
    title: "Analytics",
    href: "/analytics",
    icon: LineChart,
    roles: ["ADMIN"],
    locked: true,
    lockedReason: LAUNCH_LOCK,
  },
  {
    title: "COA performance",
    href: "/coa-performance",
    icon: FileBarChart,
    roles: ["ADMIN"],
  },
  {
    title: "COA metrics",
    href: "/coa-metrics",
    icon: SlidersHorizontal,
    roles: ["ADMIN"],
  },
  {
    title: "Ezinsure applicants",
    href: "/partners/ezinsure",
    icon: ShieldCheck,
    roles: ["ADMIN"],
  },
  {
    title: "Visit coverage",
    href: "/visit-coverage",
    icon: ClipboardCheck,
    roles: ["ADMIN", "TERRITORY_COORDINATOR"],
  },
  {
    title: "Maps",
    href: "/maps",
    icon: Map,
    roles: ["ADMIN", "TERRITORY_COORDINATOR"],
  },
  {
    title: "Monthly reports",
    href: "/monthly-reports",
    icon: FileBarChart,
    roles: ["ADMIN", "TERRITORY_COORDINATOR"],
  },
  {
    title: "Scorecards",
    href: "/scorecards",
    icon: Award,
    roles: ["ADMIN", "TERRITORY_COORDINATOR"],
  },
];

const ADMIN: NavItem[] = [
  {
    title: "Evaluations",
    href: "/irembo/evaluations",
    icon: ClipboardList,
    roles: ["ADMIN", "OPERATIONS_MANAGER"],
  },
  {
    title: "Broadcasts",
    href: "/broadcasts",
    icon: Megaphone,
    roles: ["ADMIN", "OPERATIONS_MANAGER"],
  },
  {
    title: "Messaging",
    href: "/messaging",
    icon: MessageSquare,
    roles: ["ADMIN"],
    locked: true,
    lockedReason: LAUNCH_LOCK,
  },
  {
    title: "Reports & exports",
    href: "/reports",
    icon: Download,
    roles: ["ADMIN"],
    locked: true,
    lockedReason: "Export catalog unlocks with COA performance",
  },
  {
    title: "Users & access",
    href: "/users",
    icon: Shield,
    roles: ["ADMIN"],
  },
  {
    title: "Settings",
    href: "/settings",
    icon: Settings,
    roles: ["ADMIN"],
  },
  {
    title: "Audit logs",
    href: "/audit",
    icon: ScrollText,
    roles: ["ADMIN"],
    locked: true,
    lockedReason: LAUNCH_LOCK,
  },
  {
    title: "Design system",
    href: "/design-system",
    icon: Palette,
    roles: ["ADMIN"],
    locked: true,
    lockedReason: LAUNCH_LOCK,
  },
];

const INVENTORY: NavItem[] = [
  {
    title: "Stock",
    href: "/inventory",
    icon: Package,
    roles: ["ADMIN"],
  },
  {
    title: "Assignments",
    href: "/inventory/assignments",
    icon: PackageCheck,
    roles: ["ADMIN"],
  },
  {
    title: "Returns",
    href: "/inventory/returns",
    icon: PackageCheck,
    roles: ["ADMIN"],
  },
  {
    title: "Faulty queue",
    href: "/inventory/faulty",
    icon: AlertTriangle,
    roles: ["ADMIN"],
  },
  {
    title: "Reports",
    href: "/inventory/reports",
    icon: FileBarChart,
    roles: ["ADMIN"],
  },
];

export const NAV_GROUPS: NavGroup[] = [
  { id: "home", label: "Home", items: HOME },
  { id: "work", label: "My work", items: MY_WORK },
  { id: "services", label: "Services", items: SERVICES },
  { id: "network", label: "Network", items: NETWORK },
  { id: "field", label: "Field archive", items: LEGACY_FIELD },
  { id: "insights", label: "Insights", items: INSIGHTS },
  { id: "inventory", label: "Inventory", items: INVENTORY },
  { id: "admin", label: "Admin", items: ADMIN },
];

/** Flat list for access checks / legacy callers */
export const MAIN_NAV: NavItem[] = NAV_GROUPS.flatMap((group) => group.items);

/** Prefer the longest matching href so /inventory/reports doesn't also light up /inventory. */
export function isNavHrefActive(pathname: string, href: string): boolean {
  if (!(pathname === href || pathname.startsWith(`${href}/`))) return false;
  const longerMatch = MAIN_NAV.some(
    (other) =>
      other.href !== href &&
      other.href.length > href.length &&
      (other.href === pathname || pathname.startsWith(`${other.href}/`)) &&
      (other.href.startsWith(`${href}/`) || href === "/"),
  );
  return !longerMatch;
}

function filterItems(items: NavItem[], role: AppRole): NavItem[] {
  return items.filter((item) => !item.roles || item.roles.includes(role));
}

export function getNavGroupsForRole(role: AppRole): NavGroup[] {
  if (role === "AGENT") {
    return [
      {
        id: "agent",
        label: "Portal",
        items: [
          {
            title: "Agent portal",
            href: "/agent",
            icon: Users,
          },
          {
            title: "Evaluations",
            href: "/agent/evaluations",
            icon: Award,
          },
          {
            title: "My visits",
            href: "/agent/visits",
            icon: ClipboardCheck,
          },
          {
            title: "My attendance",
            href: "/agent/attendance",
            icon: CalendarCheck,
          },
          {
            title: "Work location",
            href: "/agent/location",
            icon: MapPinned,
          },
          {
            title: "App feedback",
            href: "/app-feedback",
            icon: MessageCircle,
          },
        ],
      },
    ];
  }

  if (role === "IREMBO_PARTNER") {
    return [
      {
        id: "irembo",
        label: "Irembo portal",
        items: [
          {
            title: "Overview",
            href: "/irembo",
            icon: LayoutDashboard,
          },
          {
            title: "Agents",
            href: "/agents",
            icon: Users,
          },
          {
            title: "Visits",
            href: "/visits",
            icon: ClipboardCheck,
          },
          {
            title: "Broadcasts",
            href: "/broadcasts",
            icon: Megaphone,
          },
          {
            title: "Evaluations",
            href: "/irembo/evaluations",
            icon: Award,
          },
          {
            title: "Training",
            href: "/training",
            icon: GraduationCap,
          },
          {
            title: "Movements",
            href: "/irembo/movements",
            icon: MapPinned,
          },
          {
            title: "Visit forms",
            href: "/irembo/visit-forms",
            icon: ClipboardList,
          },
          {
            title: "App feedback",
            href: "/app-feedback",
            icon: MessageCircle,
          },
        ],
      },
    ];
  }

  const effectiveRole = effectiveNavRole(role);

  const visibleGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: filterItems(group.items, effectiveRole),
  })).filter((group) => group.items.length > 0);

  // Admin (and Ops/MD via effectiveRole) and TCs: keep available pages in their
  // sections and move locked items into a dedicated Coming soon section.
  if (effectiveRole !== "ADMIN" && role !== "TERRITORY_COORDINATOR") {
    return visibleGroups;
  }

  const comingSoonItems: NavItem[] = [];
  const availableGroups = visibleGroups
    .map((group) => {
      const available: NavItem[] = [];
      for (const item of group.items) {
        if (isNavItemLocked(item, role)) {
          comingSoonItems.push(item);
        } else {
          available.push(item);
        }
      }
      return { ...group, items: available };
    })
    .filter((group) => group.items.length > 0);

  if (comingSoonItems.length === 0) {
    return availableGroups;
  }

  return [
    ...availableGroups,
    {
      id: "coming-soon",
      label: "Coming soon",
      collapsible: true,
      defaultCollapsed: true,
      items: comingSoonItems,
    },
  ];
}

export function getNavForRole(role: AppRole): NavItem[] {
  return getNavGroupsForRole(role).flatMap((group) => group.items);
}

export function findNavItem(pathname: string): NavItem | undefined {
  const matches = MAIN_NAV.filter(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
  );
  if (matches.length === 0) return undefined;
  return matches.sort((a, b) => b.href.length - a.href.length)[0];
}
