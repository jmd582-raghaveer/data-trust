# JMAN Brand Guidelines (Feb 2025)

This document contains JMAN brand guidelines and standard implementation schemas.

## Brand Colors

### Primary Colors
* **Midnight Blue**: `#19105B` (`var(--jman-midnight-blue)`)
* **Trypan Blue**: `#3411A3` (`var(--jman-trypan-blue)`)

### Solution Colors
* **Light Blue**: `#26D4F0` (`var(--jman-light-blue)`)
* **Rose**: `#FF6196` (`var(--jman-rose)`)
* **Emerald**: `#18978E` (`var(--jman-emerald)`)
* **Turquoise**: `#71EAE1` (`var(--jman-turquoise)`)
* **Amethyst**: `#C36BDB` (`var(--jman-amethyst)`)

---

## Tailwind Classes

Always map and consume theme variables using:
* `bg-jman-midnight`
* `bg-jman-trypan`
* `bg-jman-lightblue`
* `bg-jman-rose`
* `bg-jman-rose-500`
* `bg-jman-emerald`
* `bg-jman-turquoise`
* `bg-jman-amethyst`

Gradients must always start with **Trypan Blue**.

---

## Formatting Standards
* **Dates**: Display dates in the UI in `yyyy-mm-dd` format via `new Date(value).toISOString().split("T")[0]`. Never use `toLocaleDateString()`.
