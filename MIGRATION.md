# MIGRATION — Maarkbh code → Figma kit

Figma file: Maarkbh-Design-kit (xnAGUczfYyjAOlPPLVRf0a)
Source of truth: `app/globals.css` + `components/ui/*.tsx`
Token reference: `docs/figma-token-parity.md`

## Rules for every session

1. Read this file first. Continue from the first `todo` / `in progress` row.
2. Batch = 3–5 components, then update this file, take a screenshot, stop.
3. Adapt the existing kit component in place (keep names, properties, instances). Don't rebuild.
4. Bind everything to variables: colors → `Maarkbh/*`, spacing → kit `spacing-*` (code `--space-*` mirrors the same names/values), heights → `control-height-*`, stroke → `border-width-sm`, radius → `radius-*`, text → `mk-*/<weight>`, shadows → `Shadows/*`. No hard-coded values.
5. Naming: `Component/Property=Value`, same as the kit's existing sets.
6. After each batch: check Light + Dark, and RTL=true for anything with Arabic text.
7. Variants in code that have no kit equivalent get added to the kit set (as was done for Button `gradient`), not as a separate Maarkbh component.
8. Plugin can't load `MadaniArabic-Medium`: set `font/medium/family` to Regular to edit Medium text, then set it back.

## Phase 1 — Foundations

| Item | Status | Notes |
|---|---|---|
| Colors (59, Light/Dark) | done | 103/103 parity |
| Spacing | done | code `--space-*` renamed to mirror kit `spacing-*` (none, xxs 2, xs 4, sm 6, md 8, lg 12 … 11xl 160). Figma `space-*` duplicates still in the file: re-bind remaining uses to `spacing-*`, then delete |
| Radius (8) | done | Badge is bound to `radius-full` |
| Shadows (11) | done | |
| Typography (13 + fonts collection) | done | `mk-mono` and `*-responsive` not in Figma |
| Gradients | done | |
| Legacy kit cleanup (`spacing-*`, `radius-xxs/4xl`, `shadow-2xl/3xl`) | todo | still used by kit components; clean up last |

## Phase 2 — Primitives

| Component | Code variants / props | Status | Notes |
|---|---|---|---|
| Button | variant ×10, size xs–lg | in progress | done: colors, text, kit variants, RTL. Geometry token binding (control-height, spacing, border-width-sm, Link → spacing-none) is ~75% done on `Buttons/Button` (≈220 variants left, resumable by skipping already-bound ones; ≤40 variants per call or the connection drops). todo: all of `Buttons/Button destructive` (440), `mint`, `outline-gradient` |
| IconButton | variant: surface, ghost, active, outline, tonal; size sm–lg | todo | |
| Badge | 14 variants (info, success, warning, danger, violet, neutral, solid, inverse + outline-*); size sm–lg | in progress | done: info/success/warning/danger/violet/neutral, Pill color + outline, all geometry bound (180 variants). todo: `solid`, `inverse`, `Badge group`, `_Badge close X` |
| Chip | variant: outline, tonal, filled; size sm–lg | todo | |
| Avatar | size sm–lg | todo | |
| Input | variant: default, search, muted | todo | states + RTL |
| Select | variant: default, muted, search, outline; size sm–lg | todo | dropdown panel too |
| Checkbox / CheckboxRow | | todo | |
| Radio | | todo | |
| Toggle | variant: switch, button; size sm–md | todo | |
| Tooltip | | todo | |

## Phase 3 — Composites

| Component | Code variants / props | Status | Notes |
|---|---|---|---|
| Card | surface variant ×5 (filled, outline, tonal, outline-tonal, gradient); color ×7; tone surface/dark; icon variant ×5 | todo | build from Phase 2 instances |
| Tabs | variant ×4; tone auto/light/dark; size xs–lg | todo | |
| AlertBanner | kind ×4; variant: outline, tonal, filled | todo | |
| Toast | kind ×4; variant ×3 | todo | |
| Modal | variant: fullscreen, centered; size sm–6xl, full, contract | todo | |
| Drawer | | todo | |
| Table | | todo | RTL critical |
| Pagination | | todo | RTL critical |
| Stepper / StepCards | tone light/dark | todo | RTL critical |
| Accordion / CollapsibleCard | variant: card, divided | todo | |
| ActionMenu | tone default/danger | todo | |
| EmptyState | tone ×7 | todo | |
| KpiCard | kind ×6; size md/sm | todo | |
| InfoCell / SuccessCard / Timeline | | todo | |
| DatePicker family (Date, DateRange, DateTime, DateTimeRange, DateRangeWithTime, Hijri, YearGrid) | | todo | biggest block; do last in this phase |

## Phase 4 — Data viz (decide scope first)

AreaChart, BarStrip, PieChart, RadarChart, MiniTrend, Spark — probably documented as specs, not rebuilt in Figma. Decide before starting.

## Phase 5 — Pages and templates

`components/admin`, `components/b2c`, `components/employee`, `components/shared` — only after Phase 3.

## Log

- 2026-10-28: checklist created from `components/ui`. Next: finish Button leftovers, then IconButton, Badge, Chip.
- 2026-10-28: Badge done (Pill color/outline). Spacing renamed to the kit scale. Button geometry bound ≈75% (`Buttons/Button`); `destructive` not started. Rule: nothing left as a plain value; when no kit token exists add one in both Figma and `globals.css`.
