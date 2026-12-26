export const VAULT_TIMINGS = {
  entrance: {
    ambientDuration: 0.45,
    panelDuration: 0.55,
    headerStagger: 0.05,
    headerDuration: 0.35,
    slotStagger: 0.03,
    slotDuration: 0.32,
    ease: "power3.out",
  },
  digit: {
    enterDuration: 0.2,
    highlightDuration: 0.28,
    ease: "power2.out",
  },
  verify: {
    breathingDuration: 0.85,
    demoSimulatedMs: 750,
  },
  success: {
    ambientMintDuration: 0.48,
    panelRevealDuration: 0.36,
    shieldDrawDuration: 0.34,
    checkDrawDuration: 0.3,
    postGrantHoldMs: 500,
  },
  error: {
    shakeDuration: 0.34,
    bannerDuration: 0.2,
  },
  demo: {
    autoTypeDelayMs: 130,
  },
} as const;
