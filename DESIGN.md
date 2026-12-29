# MiniMemo Zen v2 Design System

Dark-only design spec for MiniMemo across web and mobile, anchored to the calm slate-indigo palette, small-soft radii, and strict copy silence.

## 1. Mode and Design Dials

MiniMemo runs in dark mode only with no theme toggle. Base canvas is `#14141b` across all app surfaces. Slate-Mist light mode tokens exist solely for print output, PDF exports, or explicit light requests.

| Surface | Density | Variance | Motion | Quietness | Chrome |
| --- | --- | --- | --- | --- | --- |
| Showcase and Landing | 1 / 10 | 8 / 10 | 3 / 10 | 10 / 10 | Minimal wordmark and direct sign-in action |
| App Workspace | 3 / 10 | 6 / 10 | 2 / 10 | 10 / 10 | Single 48px header over 620px borderless column |

## 2. Zen v2 Layout and Cuts

The app strips away nested cards, heavy pills, and loud badges so notes and tasks stay calm and readable.

- Single `48px` header with brand mark, primary view switch, and user menu trigger.
- Borderless `620px` centered canvas column on `#14141b`.
- Collapsed 24h rows by default, expanding only when requested or active.
- Single `1px` vertical rail line using `--rail-line` at `rgba(255, 255, 255, 0.06)`.
- Calm `Earlier` section replacing amber overdue tags.
- Unified composer with inline `Make task` toggle instead of separate mode chrome.
- Tucked controls inside the user menu: `Filter`, `24h`, `PIN Settings`, and `Export`.
- Zero `|` pipe characters, decorative status dots, emojis, em dashes, en dashes, or prose parentheses anywhere in UI copy or labels.
- Copy silence rule: if the heading, icon, or control states the intent, drop the supporting line.

## 3. Color System and 60 / 30 / 10 Split

Use one absolute dark canvas `#14141b`. Never use pitch black `#000000` for pages or bright `#ffffff` for light exports. Keep Steel Blue `#506384` and `#93add4` at or under 10 percent of visible area.

| Share | Role | Dark Default | Light Slate-Mist |
| --- | --- | --- | --- |
| 60% | Base canvas | `#14141b` | `#e9ebf0` |
| 30% | Surfaces and calm ink | `#1c1c26`, `#242430`, `#2c2c3a`, `#e8e8e2` | `#f2f3f6`, `#dfe2e9`, `#d5d9e2`, `#1c1f2b` |
| 10% | Focal accent | `#506384`, `#93add4` | `#445878`, `#3b4f70` |

### Verified Tokens

| Token | Dark Default | Light Slate-Mist | Role |
| --- | --- | --- | --- |
| `--bg` | `#14141b` | `#e9ebf0` | Absolute page canvas |
| `--bg-well` | `#101016` | `#dfe2e9` | Recessed code blocks and media wells |
| `--card` | `#1c1c26` | `#f2f3f6` | Secondary module and overlay surface |
| `--surface` | `#242430` | `#dfe2e9` | Hover fills and secondary controls |
| `--active` | `#2c2c3a` | `#d5d9e2` | Pressed rows and active selection |
| `--border` | `rgba(255, 255, 255, 0.08)` | `rgba(28, 31, 43, 0.12)` | Outer structural hairline |
| `--border-subtle` | `rgba(255, 255, 255, 0.05)` | `rgba(28, 31, 43, 0.07)` | Horizontal row divider |
| `--rail-line` | `rgba(255, 255, 255, 0.06)` | `rgba(28, 31, 43, 0.09)` | Vertical 1px timeline rail |
| `--fg` | `#e8e8e2` | `#1c1f2b` | Primary text ink |
| `--fg-muted` | `#a2a5b2` | `#4b5266` | Secondary text ink |
| `--fg-subtle` | `#9095a6` | `#575f73` | Metadata and completed copy |
| `--fg-ghost` | `rgba(144, 149, 166, 0.44)` | `rgba(87, 95, 115, 0.44)` | Quiet hints and collapsed marks |
| `--pigment` | `#506384` | `#445878` | Solid 10 percent focal slab |
| `--pigment-fg` | `#f2f4f8` | `#f2f3f6` | Text on pigment slab |
| `--signal` | `#93add4` | `#3b4f70` | Links, rings, and compact highlights |
| `--signal-fg` | `#0f1016` | `#f2f3f6` | Text on signal fill |
| `--signal-soft` | `rgba(147, 173, 212, 0.14)` | `rgba(68, 88, 120, 0.12)` | Quiet selection tint |
| `--signal-line` | `rgba(147, 173, 212, 0.36)` | `rgba(68, 88, 120, 0.32)` | Subtle active edge |
| `--stone` | `#e8e8e2` | `#1c1f2b` | Primary solid action fill |
| `--stone-fg` | `#14141b` | `#f2f3f6` | Ink on primary action fill |
| `--ring` | `#93add4` | `#3b4f70` | 2px keyboard focus outline |
| `--ok` | `#86bf96` | `#2f6b45` | Completed checkbox fill and positive delta |
| `--warn` | `#ddb978` | `#855e18` | Warnings only, never routine row tags |
| `--err` | `#e28d82` | `#a84136` | Destructive actions and hard failures |

## 4. Typography

- UI and prose: `IBM Plex Sans` weights 400, 500, and 600, fallback `system-ui, -apple-system, sans-serif`.
- Mono, timestamps, ratios, and code: `IBM Plex Mono` weights 400 and 500, fallback `ui-monospace, Menlo, monospace`, with `font-variant-numeric: tabular-nums slashed-zero`.
- Base root size is `16px`. Minimum outer UI copy floor is `11px`.
- Body notes sit at `14px` with `1.55` line height. Meta labels sit at `11px` to `12px` in `IBM Plex Sans`. Section headings sit at `15px` to `18px` with `-0.02em` tracking.

## 5. Radii, Borders, Shadows, and Scrollbars

Keep corners small and softly rounded across all screens. Never mix sharp boxes, puffy `24px` cards, and oversized pills.

| Element | Radius |
| --- | --- |
| Micro indicators and bar cells | `2px` |
| Buttons, inputs, tags, and code wells | `6px` |
| Cards, panels, and focal slabs | `8px` |
| Dialogs, sheets, popovers, and menus | `10px` |
| Circular avatars and icon dots | `9999px` |

- One-border-layer cap: never nest bordered elements inside bordered cards or overlays. Use `--bg-well` tonal fill, spacing, or `--border-subtle` horizontal rules inside containers.
- Static panels use zero box shadow.
- Floating overlays use `0 18px 36px -18px rgba(0, 0, 0, 0.72)`.
- Overlay scrim uses `rgba(16, 16, 22, 0.82)` with zero backdrop blur.
- Focus ring uses `2px solid var(--ring)` with `2px` offset on `:focus-visible`.
- Scrollbars use `6px` width and height with `rgba(232, 232, 226, 0.16)` thumb over a transparent track.

## 6. Motion

- Default transition: `120ms cubic-bezier(0.2, 0, 0, 1)`.
- Button press: `100ms` scale `0.98`.
- Toast feedback: `140ms`.
- Photo hover: `180ms`.
- Respect `prefers-reduced-motion: reduce` by removing animations and shortening transitions.

## 7. Component Rules

- Buttons: `6px` radius, solid `--stone` primary with `--stone-fg` ink, ghost and outline buttons using `--surface` hover.
- Badges: `6px` radius, `11px` medium text, reserved for real actionable states.
- Cards: `#1c1c26` fill, single `1px` `--border`, `8px` radius, zero shadow.
- Dialogs and sheets: `#1c1c26` fill, single `1px` `--border`, `10px` radius, overlay shadow, `rgba(16, 16, 22, 0.82)` scrim.
- Markdown: borderless `--bg-well` inline code and fenced blocks, `--signal` links, task checkboxes with `#0f1016` check on `--ok` fill and `rgba(255, 255, 255, 0.24)` unchecked inset ring.
- Loading state: three quiet shimmer lines respecting reduced motion.
- Touch targets: at least `44px` on mobile `390px` viewports, zero horizontal overflow at `390px` and `1280px`.

## 8. Token Reference

```css
:root,
.dark {
  color-scheme: dark;
  --bg: #14141b;
  --bg-well: #101016;
  --card: #1c1c26;
  --surface: #242430;
  --active: #2c2c3a;
  --border: rgba(255, 255, 255, 0.08);
  --border-subtle: rgba(255, 255, 255, 0.05);
  --rail-line: rgba(255, 255, 255, 0.06);
  --fg: #e8e8e2;
  --fg-muted: #a2a5b2;
  --fg-subtle: #9095a6;
  --fg-ghost: rgba(144, 149, 166, 0.44);
  --pigment: #506384;
  --pigment-fg: #f2f4f8;
  --signal: #93add4;
  --signal-fg: #0f1016;
  --signal-soft: rgba(147, 173, 212, 0.14);
  --signal-line: rgba(147, 173, 212, 0.36);
  --stone: #e8e8e2;
  --stone-fg: #14141b;
  --ring: #93add4;
  --ok: #86bf96;
  --warn: #ddb978;
  --err: #e28d82;
  --radius-micro: 2px;
  --radius-control: 6px;
  --radius-card: 8px;
  --radius-overlay: 10px;
  --radius-circle: 9999px;
  --shadow-overlay: 0 18px 36px -18px rgba(0, 0, 0, 0.72);
  --ease: cubic-bezier(0.2, 0, 0, 1);
  --scrollbar-thumb: rgba(232, 232, 226, 0.16);
  --scrollbar-track: transparent;
}
```
