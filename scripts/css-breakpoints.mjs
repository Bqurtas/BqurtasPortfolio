/* No window between two breakpoints. The stylesheets divide windows in whole pixels:
   (max-width: 820px) for one side, (min-width: 821px) for the other. A window is not always
   whole: with browser zoom at 110 % one of 902 px on the screen is 820.5 px to the page, and got
   neither set of rules. The built stylesheets therefore start the upper side just above the
   lower one, (min-width: 820.02px); every whole-pixel window keeps the rules it had. */
export function closeBreakpoints(css) {
  return css.replace(/\(min-(width|height):\s*(\d+)px\)/g, (whole, side, size) => (
    Number(size) > 1 ? `(min-${side}:${Number(size) - 1}.02px)` : whole
  ));
}
