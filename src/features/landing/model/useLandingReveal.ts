import { useReducedMotion } from 'framer-motion';

const EFFECTS = {
  up: { y: 40, filter: 'blur(5px)' },
  left: { x: -64 },
  right: { x: 64 },
  zoom: { scale: 0.82 },
  fade: {},
  curtain: { y: -20, scaleY: 0.85 },
  tilt: { y: 32, rotate: -2, scale: 0.94 },
};

const VISIBLE = {
  opacity: 1,
  x: 0,
  y: 0,
  scale: 1,
  scaleY: 1,
  rotate: 0,
  filter: 'blur(0px)',
};

export function useLandingReveal() {
  const reducedMotion = useReducedMotion();

  return (delay = 0, effect: keyof typeof EFFECTS = 'up') => ({
    initial: reducedMotion
      ? false
      : {
          ...VISIBLE,
          opacity: 0,
          ...EFFECTS[effect],
        },
    whileInView: VISIBLE,
    viewport: { once: false, amount: 0.15, margin: '0px 0px -40px 0px' },
    transition: {
      duration: reducedMotion ? 0 : 1.5,
      delay: reducedMotion ? 0 : delay,
      ease: [0.25, 0.1, 0.25, 1] as const,
    },
  });
}
