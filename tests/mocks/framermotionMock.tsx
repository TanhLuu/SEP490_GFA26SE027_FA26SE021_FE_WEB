/* eslint-disable @typescript-eslint/no-unused-vars, react-refresh/only-export-components -- test stand-in drops animation props on purpose */
/**
 * Lightweight framer-motion mock for jsdom/vitest tests.
 * Replaces animation primitives with transparent React wrappers so components
 * that import framer-motion work in the test environment without browser animation APIs.
 */
import React from 'react';

type MotionProps = Record<string, unknown> & {
  children?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  'aria-label'?: string;
  id?: string;
  role?: string;
  onClick?: React.MouseEventHandler;
  onKeyDown?: React.KeyboardEventHandler;
  tabIndex?: number;
  href?: string;
  type?: string;
  disabled?: boolean;
  onMouseEnter?: React.MouseEventHandler;
  onMouseLeave?: React.MouseEventHandler;
};

function makeMotionComponent(Tag: keyof React.JSX.IntrinsicElements) {
  const MotionComponent = ({
    children,
    className,
    style,
    'aria-label': ariaLabel,
    id,
    role,
    onClick,
    onKeyDown,
    tabIndex,
    href,
    type,
    disabled,
    onMouseEnter,
    onMouseLeave,
    // Consume all framer-motion-specific props silently:
    initial: _initial,
    animate: _animate,
    exit: _exit,
    variants: _variants,
    transition: _transition,
    whileHover: _whileHover,
    whileFocus: _whileFocus,
    whileTap: _whileTap,
    whileInView: _whileInView,
    viewport: _viewport,
    layout: _layout,
    layoutId: _layoutId,
    drag: _drag,
    dragConstraints: _dragConstraints,
    ...rest
  }: MotionProps) => {
    // Build only the valid HTML props
    const validProps: Record<string, unknown> = {};
    if (className !== undefined) validProps['className'] = className;
    if (style !== undefined) validProps['style'] = style;
    if (ariaLabel !== undefined) validProps['aria-label'] = ariaLabel;
    if (id !== undefined) validProps['id'] = id;
    if (role !== undefined) validProps['role'] = role;
    if (onClick !== undefined) validProps['onClick'] = onClick;
    if (onKeyDown !== undefined) validProps['onKeyDown'] = onKeyDown;
    if (tabIndex !== undefined) validProps['tabIndex'] = tabIndex;
    if (href !== undefined) validProps['href'] = href;
    if (type !== undefined) validProps['type'] = type;
    if (disabled !== undefined) validProps['disabled'] = disabled;
    if (onMouseEnter !== undefined) validProps['onMouseEnter'] = onMouseEnter;
    if (onMouseLeave !== undefined) validProps['onMouseLeave'] = onMouseLeave;

    // Pass remaining unknown props through (they may be valid HTML attrs)
    Object.assign(validProps, rest);

    return React.createElement(Tag, validProps as React.HTMLAttributes<HTMLElement>, children);
  };
  MotionComponent.displayName = `motion.${String(Tag)}`;
  return MotionComponent;
}

export const motion = {
  div: makeMotionComponent('div'),
  section: makeMotionComponent('section'),
  article: makeMotionComponent('article'),
  aside: makeMotionComponent('aside'),
  header: makeMotionComponent('header'),
  footer: makeMotionComponent('footer'),
  main: makeMotionComponent('main'),
  nav: makeMotionComponent('nav'),
  ul: makeMotionComponent('ul'),
  li: makeMotionComponent('li'),
  a: makeMotionComponent('a'),
  button: makeMotionComponent('button'),
  span: makeMotionComponent('span'),
  p: makeMotionComponent('p'),
  h1: makeMotionComponent('h1'),
  h2: makeMotionComponent('h2'),
  h3: makeMotionComponent('h3'),
  h4: makeMotionComponent('h4'),
  h5: makeMotionComponent('h5'),
  h6: makeMotionComponent('h6'),
  img: makeMotionComponent('img'),
  form: makeMotionComponent('form'),
  input: makeMotionComponent('input'),
  label: makeMotionComponent('label'),
  path: makeMotionComponent('path'),
  svg: makeMotionComponent('svg'),
  line: makeMotionComponent('line'),
  circle: makeMotionComponent('circle'),
};

export function AnimatePresence({ children }: { children?: React.ReactNode }) {
  return React.createElement(React.Fragment, null, children);
}

export const useAnimation = () => ({
  start: () => Promise.resolve(),
  stop: () => undefined,
  set: () => undefined,
  mount: () => undefined,
});

export const useMotionValue = (initial: unknown) => ({
  get: () => initial,
  set: () => undefined,
  onChange: () => () => undefined,
  subscribe: () => () => undefined,
  clearListeners: () => undefined,
  isAnimating: () => false,
  stop: () => undefined,
});

export const useTransform = (_value: unknown, _input: unknown, _output: unknown) => ({
  get: () => 0,
  set: () => undefined,
  onChange: () => () => undefined,
});

export const useScroll = () => ({
  scrollX: { get: () => 0 },
  scrollY: { get: () => 0 },
  scrollXProgress: { get: () => 0 },
  scrollYProgress: { get: () => 0 },
});

export const useSpring = (value: unknown) => value;
export const useInView = () => [null, false] as [null, boolean];
export const useCycle = (...items: unknown[]) => [items[0], () => undefined] as [unknown, () => void];

export function useReducedMotion() {
  return false;
}

export const easing = {
  easeIn: [0.4, 0, 1, 1],
  easeOut: [0, 0, 0.6, 1],
  easeInOut: [0.4, 0, 0.6, 1],
};
