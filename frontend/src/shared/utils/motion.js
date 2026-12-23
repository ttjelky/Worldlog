/** Плавне гортання, а для тих, хто вимкнув рух у системі, — миттєве. */
export const scrollBehavior = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
