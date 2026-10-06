# BizConnect Web Frontend — Design System

| Attribute | Value |
|-----------|-------|
| **Design intent** | FROZEN BASELINE |
| **Runtime token implementation** | NOT YET CREATED |

> This document is the canonical owner of: Web visual language, design tokens,
> color palette, typography, spacing, border radius, component visual
> principles, responsive breakpoints, and accessibility targets.
>
> For interface behavior and interaction rules, see [UI-UX-GUIDELINES.md](UI-UX-GUIDELINES.md).
> For UI framework policy, see [FRONTEND-CODING-CONVENTIONS.md](FRONTEND-CODING-CONVENTIONS.md).

---

## 1. Visual Direction

BizConnect serves enterprise associations and businesses in a professional B2B
context. The visual language must convey:

| Quality | Description |
|---------|-------------|
| Professional | Suitable for enterprise and business management |
| Modern | Clean and contemporary without being trendy |
| Trustworthy | Inspires confidence in data and financial operations |
| Business-oriented | Supports data-dense, task-focused desktop workflows |
| Calm | Minimal distraction; strong content readability |

**Avoid:**
- Gaming-inspired or neon visual language
- Excessive gradients
- Glassmorphism by default
- Decorative animation applied broadly
- Oversized shadows on standard cards
- Excessive pill-shaped UI for structural elements

### One Visual Identity

There is **one BizConnect visual identity**. Role changes navigation and
content — role does NOT create a different brand theme or color scheme.

---

## 2. Token Architecture

Design tokens follow a three-tier hierarchy:

```
Primitive token   →   Semantic token   →   Component
```

**Example:**

```
blue-600   →   color.action.primary   →   PrimaryButton background
slate-900  →   color.text.primary     →   Body text color
```

Business components must NOT reference primitive tokens directly. Components
use semantic tokens.

**Planned token implementation location (NOT YET CREATED):**

```
src/styles/
├── tokens.css      ← CSS custom properties derived from design tokens
├── global.css      ← Global reset and base styles
└── (theme files as needed)
```

TailwindCSS (planned) may later consume these tokens. However, Tailwind
configuration and runtime CSS files are NOT yet created.

---

## 3. Color Palette

### Primary — Business Blue

| Token | Hex | Usage |
|-------|-----|-------|
| `blue-50` | `#EFF6FF` | Subtle tints, table hover backgrounds |
| `blue-100` | `#DBEAFE` | Badge backgrounds, info containers |
| `blue-200` | `#BFDBFE` | Active borders |
| `blue-300` | `#93C5FD` | Light accents |
| `blue-400` | `#60A5FA` | Focus rings |
| `blue-500` | `#3B82F6` | Secondary interactive highlights |
| `blue-600` | `#2563EB` | **Primary default** action color |
| `blue-700` | `#1D4ED8` | **Primary hover** action color |
| `blue-800` | `#1E40AF` | Pressed / active state |
| `blue-900` | `#1E3A8A` | Deep primary accents |

- **Primary default:** `#2563EB` (blue-600)
- **Primary hover:** `#1D4ED8` (blue-700)

### Neutral — Slate

| Token | Hex | Usage |
|-------|-----|-------|
| `slate-50` | `#F8FAFC` | Page background |
| `slate-100` | `#F1F5F9` | Card hover, input background |
| `slate-200` | `#E2E8F0` | Default borders, dividers |
| `slate-300` | `#CBD5E1` | Disabled borders |
| `slate-400` | `#94A3B8` | Placeholder text, disabled icons |
| `slate-500` | `#64748B` | Muted text, secondary icons |
| `slate-600` | `#475569` | Secondary text |
| `slate-700` | `#334155` | Strong secondary text |
| `slate-800` | `#1E293B` | Dark surface, headings |
| `slate-900` | `#0F172A` | Primary text |

### Semantic Colors

| Role | Hex | Usage |
|------|-----|-------|
| Success | `#16A34A` | Completed status, approval confirmations |
| Warning | `#D97706` | Pending reviews, cautionary alerts |
| Error | `#DC2626` | Form validation failures, rejected status, destructive actions |
| Info | `#0284C7` | Informational callouts, neutral state changes |

### Base Surface Tokens

| Semantic Token | Value |
|----------------|-------|
| Page background | `#F8FAFC` (slate-50) |
| Surface | `#FFFFFF` |
| Primary text | `#0F172A` (slate-900) |
| Secondary text | `#475569` (slate-600) |
| Muted text | `#64748B` (slate-500) |
| Border | `#E2E8F0` (slate-200) |

### Inverse Surface Tokens

Dark brand surfaces (landing hero, auth brand panel, closing call to action). Used sparingly to
give marketing and sign-in screens a premium contrast; application screens stay light.

| Semantic Token | Value |
|----------------|-------|
| Inverse background | `#0F172A` (slate-900) |
| Inverse raised surface | `#1E293B` (slate-800) |
| Inverse border | `#334155` (slate-700) |
| Inverse text | `#FFFFFF` |
| Inverse muted text | `#CBD5E1` (slate-300) |

### Color as Status

Color must **never** be the only signal conveying status or meaning.
Always pair color with a text label, icon, or other non-color indicator
to support accessibility.

---

## 4. Dark Mode

Dark mode is **not currently in scope**. Do not create a dark color palette now.

The token architecture (primitive → semantic → component) ensures that future
dark mode support can be introduced without modifying component implementations.

---

## 5. Typography

### Font Family

- **Primary:** Inter
- **Fallback:** `system-ui`, `-apple-system`, `BlinkMacSystemFont`, `"Segoe UI"`, `sans-serif`

Inter must support **Vietnamese characters** (full diacritic coverage).

### Type Scale

| Style | Size (px) | Line Height (px) | Weight |
|-------|-----------|------------------|--------|
| Hero (landing only) | 52 | 60 | 700 (tracking -0.025em) |
| Display | 32 | 40 | 700 |
| H1 | 28 | 36 | 700 |
| H2 | 24 | 32 | 600 |
| H3 | 20 | 28 | 600 |
| Title | 18 | 26 | 600 |
| Body Large | 16 | 24 | 400 |
| Body | 14 | 22 | 400 |
| Body Medium | 14 | 22 | 500 |
| Caption | 12 | 18 | 400 |
| Button | 14 | 20 | 600 |

Avoid arbitrary typography values per screen. Always reference a scale entry.

---

## 6. Spacing

BizConnect uses a **4px base grid**.

### Canonical Spacing Scale

| Token | Value (px) |
|-------|-----------|
| `space-0` | 0 |
| `space-1` | 4 |
| `space-2` | 8 |
| `space-3` | 12 |
| `space-4` | 16 |
| `space-5` | 20 |
| `space-6` | 24 |
| `space-8` | 32 |
| `space-10` | 40 |
| `space-12` | 48 |
| `space-16` | 64 |

---

## 7. Border Radius

| Token | Value | Usage |
|-------|-------|-------|
| `radius-sm` | 6px | Inputs, dropdown items, small tags |
| `radius-md` | 8px | Standard buttons, small cards |
| `radius-lg` | 12px | Standard cards, modal dialogs |
| `radius-xl` | 16px | Large containers, drawers |
| `radius-pill` | 9999px | Status badges, avatar chips only |

---

## 8. Visual Depth

- Prefer subtle borders (`border: 1px solid {color.border}`).
- Restrained, shallow shadows for cards: `box-shadow: 0 1px 3px 0 rgba(0,0,0,0.05)`.
- Stronger elevation reserved for floating overlays (modals, dropdown menus).

---

## 9. Responsive Breakpoints (Web)

| Token | Min-width (px) | Target Viewport |
|-------|---------------|-----------------|
| `sm` | 640 | Large phones / small tablets |
| `md` | 768 | Tablets / small laptops |
| `lg` | 1024 | Standard laptops / desktops |
| `xl` | 1280 | Large desktop displays |
| `2xl` | 1536 | Extra-large desktop displays |

### Page Content Padding

| Viewport | Padding |
|----------|---------|
| Desktop (`lg`+) | 24–32px |
| Tablet (`md`) | 20–24px |
| Small screen (`sm` and below) | 16px |

Breakpoints control layout only. They do NOT represent authorization boundaries.

---

## 10. Accessibility (WCAG AA)

| Requirement | Target |
|-------------|--------|
| Normal text contrast ratio | ≥ 4.5:1 |
| Large text contrast ratio | ≥ 3:1 |
| Keyboard focus | Visible, distinct focus ring (`ring-2 ring-blue-500`) |
| Semantic HTML | Use semantic tags (`<header>`, `<nav>`, `<main>`, `<table>`, `<button>`) |
| Form labels | Every input has an explicitly linked `<label>` |
| Validation errors | Linked via `aria-describedby` |
| Reduced motion | Honor `prefers-reduced-motion` |

---

## 11. Component Family (Scope)

The Web design system encompasses the following component families:

- **Form / Input:** Button, Input, Select, Textarea, Checkbox, Radio, Switch, DatePicker, SearchInput
- **Data / Layout:** Card, DataTable, Pagination, Tabs, Breadcrumb, PageHeader
- **Feedback:** Badge, StatusBadge, Toast, Modal, Drawer, Tooltip, Skeleton, EmptyState, ErrorState

### Button Variants

| Variant | Purpose |
|---------|---------|
| `primary` | Main call-to-action (`blue-600`) |
| `secondary` | Secondary action (`slate-100` / `slate-700`) |
| `outline` | Bordered alternative (`border-slate-300`) |
| `ghost` | Low-emphasis inline action |
| `danger` | Destructive action (`red-600`) |

---

## 12. UI Framework Policy

> **A UI component library (MUI, Ant Design, Chakra, shadcn/ui, Bootstrap, etc.)
> must NOT be added without an explicit, deliberate architecture decision.**

TailwindCSS is the planned utility CSS framework, but no heavy pre-built component
library should be casually adopted without team evaluation and explicit approval.
