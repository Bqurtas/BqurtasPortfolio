/* Container units under CSS zoom. A fitted card is drawn at --bq-paper-fit with CSS zoom, and
   what stands on it is sized from its own box in container units (cqw, cqh, cqi ...). Chrome
   and Firefox multiply such a length by the zoom once. Safari takes the container's size with
   the zoom already in it and multiplies again, so on an upright iPad (1.48) or a large monitor
   (1.6) the first card's sheet and pencil grew over the owner's name, and on a phone held
   sideways (.82) everything was a fifth smaller than drawn.

   The built stylesheets therefore carry each of these lengths as calc(60cqw*var(--bq-cq,1)).
   main.js measures the browser once: only where the zoom is counted twice does --bq-cq become
   1 / the card's zoom (css/scenes/_base.css). The hand-written stylesheets keep the plain units.

   transform and translate are left alone: there Safari does not apply the zoom to a container
   unit, so the size that already holds it is right. */
const DECLARATION = /([{;])((?:--)?[\w-]+):([^;{}]*?\dcq(?:w|h|i|b|min|max)\b[^;{}]*)/g;
const LENGTH = /(-?(?:\d+\.?\d*|\.\d+)cq(?:w|h|i|b|min|max))\b/g;
const TRANSFORMS = /^(?:-webkit-)?(?:transform|translate)$/;

export function correctContainerUnits(css) {
  return css.replace(DECLARATION, (whole, before, property, value) => (
    TRANSFORMS.test(property) ? whole
      : `${before}${property}:${value.replace(LENGTH, (length, _same, at) => (
        // the minifier writes "0 -.5cqi" as "0-.5cqi": calc() needs its space back
        `${/[\w%)]/.test(value[at - 1] || '') ? ' ' : ''}calc(${length}*var(--bq-cq,1))`))}`
  ));
}
