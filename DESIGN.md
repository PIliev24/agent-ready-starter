# Design

<!-- TODO: setup fills this file from the interview. Delete this line when done. -->

The tokens below are the only colours, sizes and radii components use. They live as CSS variables in `src/app/globals.css` and reach Tailwind through `@theme`, so `bg-primary` or `text-title` always means the token here. Change a value in both places together. Setup fills this file from the brand interview in `knowledge/brand.md`.

## Principles

Fill in two or three, each one sentence, each a real tradeoff. For example: "Dense over airy: users scan lists, so rows stay compact."

1.
2.
3.

## Colour

Each token has a light and a dark value. Text tokens meet WCAG AA (4.5:1) on the surface they sit on.

| Token                  | Tailwind class             | Light     | Dark      | Use                                    |
| ---------------------- | -------------------------- | --------- | --------- | -------------------------------------- |
| `--background`         | `bg-background`            | `#ffffff` | `#09090b` | Page                                   |
| `--foreground`         | `text-foreground`          | `#18181b` | `#fafafa` | Body text                              |
| `--card`               | `bg-card`                  | `#ffffff` | `#18181b` | Cards and raised surfaces              |
| `--primary`            | `bg-primary`               | `#18181b` | `#fafafa` | Main action                            |
| `--primary-foreground` | `text-primary-foreground`  | `#fafafa` | `#18181b` | Text on primary                        |
| `--secondary`          | `bg-secondary`             | `#f4f4f5` | `#27272a` | Secondary action                       |
| `--muted`              | `bg-muted`                 | `#f4f4f5` | `#27272a` | Hover, quiet fills                     |
| `--muted-foreground`   | `text-muted-foreground`    | `#52525b` | `#a1a1aa` | Secondary text                         |
| `--accent`             | `bg-accent`, `text-accent` | `#4f46e5` | `#818cf8` | Brand colour: links, focus, highlights |
| `--destructive`        | `bg-destructive`           | `#b91c1c` | `#f87171` | Delete, errors                         |
| `--border`             | `border-border`            | `#e4e4e7` | `#27272a` | Dividers, card edges                   |
| `--input`              | `border-input`             | `#d4d4d8` | `#3f3f46` | Field edges                            |
| `--ring`               | `ring-ring`                | `#4f46e5` | `#818cf8` | Focus ring                             |

## Type

One family (`--font-body`, system UI until you set one with `next/font/local`). Sizes come only from this scale.

| Token     | Class          | Size / line height | Weight | Use                    |
| --------- | -------------- | ------------------ | ------ | ---------------------- |
| `display` | `text-display` | 36 / 40            | 700    | One per page: the h1   |
| `title`   | `text-title`   | 18 / 24            | 600    | Section and card heads |
| `body`    | `text-body`    | 16 / 24            | 400    | Default text           |
| `body-s`  | `text-body-s`  | 14 / 20            | 400    | Secondary text         |
| `label`   | `text-label`   | 14 / 20            | 500    | Form labels            |
| `caption` | `text-caption` | 12 / 16            | 400    | Meta, timestamps       |

## Space and shape

| Token              | Class          | Value    | Use                                     |
| ------------------ | -------------- | -------- | --------------------------------------- |
| `--spacing-tap`    | `min-h-tap`    | 44px     | Smallest touch target                   |
| `--spacing-header` | `min-h-header` | 64px     | Site header                             |
| `--container-app`  | `max-w-app`    | 40rem    | Content column                          |
| `--radius`         | `rounded-lg`   | 0.625rem | Cards; `rounded-md` and `-sm` step down |
| `--shadow-card`    | `shadow-card`  | 1px soft | Cards in light mode only                |

## Voice

Copy lives in `messages/<locale>.json`. Follow the voice in `knowledge/brand.md` and the terms in `knowledge/glossary.md`.
