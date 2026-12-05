/**
 * A Svelte action for Start here's suggestion (SPEC §5, "Start here"): when `suggested`, scroll
 * the element to the middle of the screen once laid out, and again once fonts and sizes settle (a
 * phone's viewer can cut a scroll short).
 */
const SETTLED_MILLISECONDS = 250;

export function scrollToSuggestion(element: Element, suggested: boolean): { destroy: () => void } {
  if (!suggested) {
    return {
      destroy: (): void => undefined,
    };
  }
  const scroll = (): void => {
    element.scrollIntoView({ block: "center" });
  };
  const timers = [setTimeout(scroll, 0), setTimeout(scroll, SETTLED_MILLISECONDS)];
  return {
    destroy: (): void => {
      timers.forEach(clearTimeout);
    },
  };
}
