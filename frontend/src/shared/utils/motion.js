export const prefersReducedMotion = () =>
  Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)

/** Плавне гортання, а для тих, хто вимкнув рух у системі, — миттєве. */
export const scrollBehavior = () => (prefersReducedMotion() ? 'auto' : 'smooth')
