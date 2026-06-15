export const JMAN_COLORS = {
  midnightBlue: "#19105B",
  trypanBlue: "#3411A3",
  lightBlue: "#26D4F0",
  rose: "#FF6196",
  emerald: "#18978E",
  turquoise: "#71EAE1",
  amethyst: "#C36BDB"
}

/**
 * Returns a CSS gradient class string starting with Trypan Blue.
 */
export function getGradient(type: string = "primary"): string {
  switch (type.toLowerCase()) {
    case "primary":
      return "from-[#3411A3] to-[#19105B]"
    case "solution":
      return "from-[#3411A3] to-[#26D4F0]"
    case "rose":
    case "accent":
      return "from-[#3411A3] to-[#FF6196]"
    case "emerald":
      return "from-[#3411A3] to-[#18978E]"
    case "turquoise":
      return "from-[#3411A3] to-[#71EAE1]"
    case "amethyst":
      return "from-[#3411A3] to-[#C36BDB]"
    default:
      return "from-[#3411A3] to-[#19105B]"
  }
}

/**
 * Returns the hex code of a brand solution color.
 */
export function getSolutionColor(solutionType: string): string {
  switch (solutionType.toLowerCase()) {
    case "lightblue":
    case "light-blue":
      return JMAN_COLORS.lightBlue
    case "rose":
      return JMAN_COLORS.rose
    case "emerald":
      return JMAN_COLORS.emerald
    case "turquoise":
      return JMAN_COLORS.turquoise
    case "amethyst":
      return JMAN_COLORS.amethyst
    default:
      return JMAN_COLORS.trypanBlue
  }
}

/**
 * Returns the hex code of a CoE associated color.
 */
export function getCoEColor(coe: string): string {
  switch (coe.toLowerCase()) {
    case "data":
    case "engineering":
      return JMAN_COLORS.emerald
    case "analytics":
      return JMAN_COLORS.lightBlue
    case "cloud":
      return JMAN_COLORS.turquoise
    case "ai":
    case "ml":
      return JMAN_COLORS.amethyst
    default:
      return JMAN_COLORS.trypanBlue
  }
}
