export interface ToneClasses {
  aside: string;
  divider: string;
  section: string;
  item: string;
  itemActive: string;
  icon: string;
  iconActive: string;
  groupActive: string;
  toggle: string;
  subRail: string;
  subItem: string;
  subItemActive: string;
  footerLink: string;
  avatar: string;
  name: string;
  caption: string;
  signOut: string;
}

export const LIGHT: ToneClasses = {
  aside: 'border-r border-border bg-surface',
  divider: 'border-border',
  section: 'text-fg-muted',
  item: 'font-medium text-fg-secondary hover:bg-subtle hover:text-fg',
  itemActive: 'bg-primary-subtle font-semibold text-primary',
  icon: 'text-fg-muted',
  iconActive: 'text-primary',
  groupActive: 'font-semibold text-fg',
  toggle: 'text-fg-muted hover:text-fg',
  subRail: 'border-border',
  subItem: 'text-fg-secondary hover:bg-subtle hover:text-fg',
  subItemActive: 'bg-primary-subtle font-semibold text-primary',
  footerLink: 'text-fg-secondary hover:bg-subtle hover:text-fg',
  avatar: 'bg-primary-subtle text-primary',
  name: 'text-fg',
  caption: 'text-primary',
  signOut: 'text-fg-secondary hover:text-fg',
};

// White text on the association color: tenantColorStyle darkens that color to keep 4.5:1.
export const BRAND: ToneClasses = {
  aside: 'bg-[color-mix(in_srgb,var(--bc-color-action-primary)_78%,#050b18)] text-white',
  divider: 'border-white/10',
  section: 'text-white/55',
  item: 'font-medium text-white/80 hover:bg-white/10 hover:text-white',
  itemActive: 'bg-white font-semibold text-primary shadow-sm',
  icon: 'text-white/60',
  iconActive: 'text-primary',
  groupActive: 'font-semibold text-white',
  toggle: 'text-white/60 hover:text-white',
  subRail: 'border-white/15',
  subItem: 'text-white/70 hover:bg-white/10 hover:text-white',
  subItemActive: 'bg-white font-semibold text-primary',
  footerLink: 'text-white/80 hover:bg-white/10 hover:text-white',
  avatar: 'bg-white/15 text-white',
  name: 'text-white',
  caption: 'text-white/65',
  signOut: 'text-white/75 hover:bg-white/10 hover:text-white',
};

// Both administration workspaces use one rail palette, independent of page accent colors.
export const ADMIN: ToneClasses = {
  ...BRAND,
  aside:
    'bg-[image:var(--bc-color-sidebar-background)] text-(--bc-color-sidebar-foreground) border-0 shadow-none [--bc-color-action-primary:var(--bc-color-sidebar-brand)] [--bc-color-danger:var(--bc-red-600)] [&_.font-serif]:font-sans',
  divider: 'border-white/8',
  footerLink: 'text-(--bc-color-sidebar-foreground) hover:bg-white/6 hover:text-white',
  itemActive: 'bg-white/6 text-white shadow-none',
  avatar: 'bg-white/15 text-(--bc-color-sidebar-foreground)',
  name: 'text-white',
  caption: 'text-(--bc-color-sidebar-foreground)',
  icon: 'text-current',
  toggle: 'text-(--bc-color-sidebar-foreground) hover:bg-white/6 hover:text-white',
};

export const ADMIN_FOCUS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--bc-color-sidebar-focus) focus-visible:ring-0 forced-colors:focus-visible:outline-[Highlight]';

export const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus';
