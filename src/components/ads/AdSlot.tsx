import styles from "./AdSlot.module.css";

export type AdPlacement = "in-article" | "after-article" | "sidebar";

type AdSlotProps = {
  placement: AdPlacement;
  slotId?: string;
  className?: string;
};

function resolveConfiguredSlot(placement: AdPlacement, explicitSlotId?: string) {
  if (explicitSlotId?.trim()) {
    return explicitSlotId.trim();
  }

  if (placement === "in-article") {
    return process.env.NEXT_PUBLIC_ADSENSE_SLOT_IN_ARTICLE?.trim() || "";
  }

  if (placement === "after-article") {
    return process.env.NEXT_PUBLIC_ADSENSE_SLOT_AFTER_ARTICLE?.trim() || "";
  }

  return process.env.NEXT_PUBLIC_ADSENSE_SLOT_SIDEBAR?.trim() || "";
}

export function AdSlot({ placement, slotId, className }: AdSlotProps) {
  const clientId = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID?.trim() || "";
  const resolvedSlotId = resolveConfiguredSlot(placement, slotId);

  // Never render fake ads or reserve empty space when AdSense is unconfigured.
  if (!clientId || !resolvedSlotId) {
    return null;
  }

  const slotClass =
    placement === "sidebar"
      ? styles.sidebarSlot
      : placement === "after-article"
        ? styles.afterArticleSlot
        : styles.inArticleSlot;

  return (
    <aside
      aria-label="Advertisement"
      className={`${styles.adContainer} ${slotClass}${className ? ` ${className}` : ""}`}
      data-ad-placement={placement}
    >
      <span className={styles.adLabel}>Sponsored</span>
      <ins
        className="adsbygoogle"
        style={{ display: "block" }}
        data-ad-client={clientId}
        data-ad-slot={resolvedSlotId}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </aside>
  );
}
