/** For the few moments that wait for an animation. The rest is in the stylesheet. */
export const prefersStill = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
