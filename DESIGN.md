# NEW LOOK SPA design system

Dark, editorial and calm, built around the brand's lotus. This document is the spec; the code it describes lives in `app/globals.css` (tokens), `lib/motion.ts` (motion), and `components/` (behaviour).

## 1. Principles

1. **One bold moment.** The hero lotus unfolds petal by petal over a slowly breathing magenta glow, and that's the only motion nobody asked for. Everything else stays still until the customer acts.
2. **Motion answers actions.** The drawer opens, the badge settles, slots re-flow when the day changes, steps slide in the direction of travel. Each animation shows *what changed*.
3. **Lotus physics.** Entrances are unhurried and land softly (`cubic-bezier(0.22, 1, 0.36, 1)`), with no bounce and no mechanical snap. Exits are quick and quiet.
4. **Content first, JS second.** The page-load sequence is CSS, so text and the lotus render before hydration. `prefers-reduced-motion` collapses every animation to its final state.
5. **Words do one job each.** Sentence case, plain verbs ("Add 10:00 to your bag", "Sign and send"), errors that say what to do next.

## 2. Color tokens (`@theme` in `app/globals.css`)

| Token | Hex | Use |
|---|---|---|
| `obsidian` | `#0E0D0F` | Page background |
| `charcoal` | `#18161A` | Raised surfaces (cards, drawers, sheets) |
| `charcoal-2` | `#221F25` | Inputs, hover on surfaces, skeletons |
| `magenta` | `#FF1E8A` | Every interactive accent: primary buttons, active pills, focus ring |
| `magenta-deep` | `#E0007A` | Gradient end, pressed state |
| `rose` | `#FF85C0` | Soft highlights: availability dots, product lines, completed steps |
| `pearl` | `#F7F5F7` | Primary text |
| `ash` | `#A8A2A8` | Secondary text, unavailable states |
| `glass` | `rgba(255,255,255,0.08)` | Hairline borders |
| `glass-strong` | `rgba(255,255,255,0.14)` | Hover borders, meter tracks |

Contrast: pearl on obsidian is about 18:1 and ash on obsidian about 7.9:1. Magenta is never the only signal: status always pairs a dot with words ("Only 3 left", "Class full").

## 3. Type

- **Display:** *Bodoni Moda* (400/500/600), a sharp high-contrast editorial serif that echoes the "NEW LOOK SPA" lettering. Headings, treatment names, prices and totals.
- **Interface:** *Jost* (300 to 600), a geometric sans for labels, time slots, forms and body text.
- **Scale:** 12 / 14 / 16 / 18 / 21 / 24 / 36 / 48 / 60 / 72 (`text-micro`, `text-small`, base, `text-lede`, `text-display-s/m/l/xl`).
- Body text is 16/1.6 sans with lines under 80 characters. Serif reading text (the consent form) gets more leading (1.75).
- The wordmark is the only uppercase in the system (it's the logo). Labels stay in sentence case.

## 4. Shape

- **Petal corner** (`.petal`, `.petal-sm`): two opposite corners rounded like a lotus petal, two kept sharp. Used for cards, sheets, primary buttons and form fields. It's the system's signature instead of one radius everywhere.
- **Pills** (`rounded-full`): time slots, day chips, filters, toggles: anything you pick from a set.
- **Glass surface** (`.glass`): charcoal with a hairline edge and a faint top highlight.

## 5. Motion tokens (`lib/motion.ts`)

| Token | Value | Use |
|---|---|---|
| `ease.petal` | `cubic-bezier(0.22, 1, 0.36, 1)` | Entrances, drawers, state changes |
| `ease.settle` | `cubic-bezier(0.32, 0.72, 0, 1)` | Sheets settling into place |
| `ease.exit` | `cubic-bezier(0.4, 0, 1, 1)` | Exits |
| `duration.quick` | 0.18 s | Press and hover feedback |
| `duration.base` | 0.42 s | Slot and step transitions |
| `duration.slow` | 0.7 s | Drawers, hero text settle |
| `duration.bloom` | 1.6 s | Lotus petals unfolding (once) |
| `transition.badge` | spring, stiffness 520, damping 26 | Bag count badge: lands softly, no cartoon bounce |
| `staggerParent` / `riseChild` | 35 ms stagger, 8 px rise | Time slots, bag lines |
| `stepVariants` | ±36 px slide by direction | Checkout and consent steps |

The hero glow breathes over 9 s (`.animate-breathe`). The petals unfold centre-out with 0.15 to 0.8 s stagger (`.petal-path.is-blooming`).

## 6. Layout

```
Mobile (< 768 px)                         Desktop (>= 768 px)
+-----------------------------+           +------------------------------------------------+
| lotus  NEW LOOK SPA  Sign in|           | lotus NEW LOOK SPA  Services Shop Academy  Name|
+-----------------------------+           +------------------------------------------------+
|        glow + lotus bloom   |           | Headline (serif)          |   glow + lotus    |
| Headline                    |           | Lede                      |   (or CMS photo   |
| Lede                        |           | [Book a treatment] [Shop] |    in petal frame)|
| [Book a treatment] [Shop]   |           +------------------------------------------------+
+-----------------------------+           | Treatments: discipline pills + menu rows       |
| Treatments (menu rows)      |           | Shop: 4-column product grid                    |
| Shop (horizontal rail)      |           | Academy: cohort rows with seat meters          |
| Academy (cohort rows)       |           |                          [ bag pill: 2  14 000 ]|
|   [ bag pill: 2   14 000 ]  |           +------------------------------------------------+
| Services Shop Academy Book  |  <- bottom tab bar; the bag pill floats above it
+-----------------------------+
```

Content is left-aligned; only confirmations (booked, signed) are centred.

## 7. Components and behaviour

| Component | File | Behaviour |
|---|---|---|
| Lotus mark | `components/LotusMark.tsx` | SVG with 5 outer and 4 inner petals plus a water line; `bloom` unfolds it once with CSS. |
| Hero | `components/Hero.tsx` | CMS headline (the type size steps down for long admin copy), glow, bloom, and a CSS settle-in of the text. |
| Navigation | `components/Nav.tsx` | Desktop: a magenta underline slides between sections (`layoutId`). Mobile: a bottom tab bar with a glowing indicator and a safe-area inset. |
| Treatment menu | `components/ServiceMenu.tsx` | Discipline pills (sliding active pill), rows with serif name, duration, deposit info and price. The first render is static; tab switches cross-fade. |
| Booking sheet | `components/BookingSheet.tsx` | Add-on chips, a 14-day strip (sliding active pill), and a 30-minute slot grid. Open times are pills, taken times are struck through. Grid changes animate with a staggered rise. The selected slot glows magenta, and a duration bar shows time with you plus the striped sterile reset. |
| Bag pill + drawer | `components/Cart.tsx` | Pill: count badge springs on change and shows the amount due today. Drawer: slides up on mobile and in from the right on desktop. Escape or backdrop closes it, scroll is locked, focus returns, and lines stagger in. |
| Product card | `components/ProductCard.tsx` | Slow 4% image scale on hover or focus, a neon add button that morphs to ✓, and stock status in words. |
| Cohort row | `components/CohortList.tsx` | Seat meter (`role=meter`), status, an expanding panel with kit choice and payment plan (deposit or full). |
| Checkout | `app/checkout/page.tsx` | Numbered steps (it is a sequence): details, health check (only when needed), review and pay. Steps slide by direction. |
| Consent form | `app/bookings/[id]/waiver/page.tsx` | Read, health questions (yes/no pills), then sign (pointer-event signature pad plus typed name). An ID upload appears when the treatment's age rule needs it. |
| Status dot | `components/ui.tsx` | Rose for open, glowing magenta for low, ash for closed. Always paired with text. |

## 8. Accessibility floor

- Visible magenta focus ring on every interactive element, plus a skip link.
- Dialogs: `role="dialog"`, `aria-modal`, Escape closes, focus moves in and returns.
- Pills and toggles expose `aria-pressed`, `aria-selected` or `aria-checked`. The slot grid has `aria-busy` while loading.
- Reduced motion: all keyframes and transitions collapse (base layer in `globals.css`).
- Touch targets are at least 44 px (`h-11`), with safe-area insets for the tab bar, bag pill and drawers.
