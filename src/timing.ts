/** Animation timing for each state's shape, shared by the controller (which waits out a close) and the view. */
export const SHAPE_TIMING = {
  open: { duration: 320, easing: "cubic-bezier(0.32, 0.72, 0, 1)" },
  peek: { duration: 220, easing: "cubic-bezier(0.32, 0.72, 0, 1)" },
  closed: { duration: 260, easing: "cubic-bezier(0.4, 0, 0.2, 1)" },
  hidden: { duration: 220, easing: "cubic-bezier(0.4, 0, 0.2, 1)" },
} as const;
