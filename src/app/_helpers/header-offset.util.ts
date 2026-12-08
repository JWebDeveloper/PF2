export interface HeaderOffsetResult {
  headerOffset: number;
  headerPlaceholderOffset: number;
}

/**
 * Computes the vertical offset occupied by any fixed main top menu bar (<app-header>)
 * so sticky secondary/dashboard menu bars sit directly below it without overlap.
 */
export function computeMainHeaderOffset(): HeaderOffsetResult {
  const appHeader = document.querySelector('app-header') as HTMLElement | null;
  if (!appHeader) {
    return { headerOffset: 0, headerPlaceholderOffset: 0 };
  }

  const candidates = Array.from(
    appHeader.querySelectorAll<HTMLElement>('#header, #header-wrap, header, .header-wrap')
  );
  let fixedBottom = 0;

  for (const el of candidates) {
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') {
      continue;
    }
    if (style.position === 'fixed') {
      const rect = el.getBoundingClientRect();
      if (rect.height > 0 && rect.bottom > 0 && rect.top < window.innerHeight) {
        fixedBottom = Math.max(fixedBottom, Math.ceil(rect.bottom));
      }
    }
  }

  if (fixedBottom <= 0) {
    return { headerOffset: 0, headerPlaceholderOffset: 0 };
  }

  const appHeaderRect = appHeader.getBoundingClientRect();
  const headerPlaceholderOffset =
    appHeaderRect.height < fixedBottom ? fixedBottom - Math.ceil(appHeaderRect.height) : 0;

  return {
    headerOffset: fixedBottom,
    headerPlaceholderOffset,
  };
}

/**
 * Observes DOM and size changes on <app-header> so callers can recalculate offsets
 * when the external header loads or resizes asynchronously.
 * Returns a cleanup callback to disconnect observers and clear timers.
 */
export function observeMainHeader(onChange: () => void): () => void {
  const appHeader = document.querySelector('app-header');
  if (!appHeader) {
    return () => {};
  }

  let mutationObserver: MutationObserver | undefined;
  let resizeObserver: ResizeObserver | undefined;

  if (typeof MutationObserver !== 'undefined') {
    mutationObserver = new MutationObserver(() => onChange());
    mutationObserver.observe(appHeader, { childList: true, subtree: true });
  }

  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => onChange());
    resizeObserver.observe(appHeader);
  }

  const timer = setTimeout(() => onChange(), 1600);

  return () => {
    mutationObserver?.disconnect();
    resizeObserver?.disconnect();
    clearTimeout(timer);
  };
}

