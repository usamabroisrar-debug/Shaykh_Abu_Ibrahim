export const VAULT_TIMINGS = {
  intro: {
    shardStagger: 0.06,
    shardDuration: 0.65,
    contentStagger: 0.08,
    contentDuration: 0.55,
    ease: "power3.out",
  },
  digit: {
    dropDuration: 0.34,
    rippleDuration: 0.42,
    beamDuration: 0.28,
    dropEase: "back.out(1.7)",
  },
  verify: {
    orbitConvergeDuration: 0.55,
    heartbeatDuration: 0.45,
    heartbeatRepeat: 1,
  },
  // Success sequence total ~ 4.0s (including verify converge + compress + shield + doors)
  success: {
    compressDuration: 0.35,
    shockwaveDuration: 0.65,
    particleBurstDuration: 0.7,
    shieldRevealDuration: 0.55,
    checkDrawDuration: 0.55,
    doorsOpenDuration: 0.95,
    postGrantHoldMs: 550,
  },
  error: {
    coralFlashDuration: 0.25,
    shatterDuration: 0.65,
    slotRecoveryDuration: 0.48,
    recoveryEase: "elastic.out(1, 0.55)",
  },
  demo: {
    autoTypeDelayMs: 165,
  },
} as const;
