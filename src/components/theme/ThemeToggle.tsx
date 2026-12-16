"use client";

import { Moon, Sun } from "lucide-react";
import { themeCookieName, type SiteTheme } from "@/lib/theme";
import styles from "./ThemeToggle.module.css";

type ThemeToggleProps = {
  activeTheme: SiteTheme;
  className?: string;
};

export function ThemeToggle({ activeTheme, className }: ThemeToggleProps) {
  function toggleTheme() {
    const current: SiteTheme =
      document.documentElement.getAttribute("data-theme") === "dark"
        ? "dark"
        : activeTheme === "dark"
          ? "dark"
          : "light";
    const nextTheme: SiteTheme = current === "dark" ? "light" : "dark";
    document.cookie = `${themeCookieName}=${nextTheme}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.setAttribute("data-theme", nextTheme);
  }

  return (
    <button
      type="button"
      className={className ? `${styles.toggle} ${className}` : styles.toggle}
      onClick={toggleTheme}
      aria-label="Toggle color theme"
      title="Toggle color theme"
    >
      <span className={styles.sunIcon} aria-hidden="true">
        <Sun size={17} />
      </span>
      <span className={styles.moonIcon} aria-hidden="true">
        <Moon size={17} />
      </span>
    </button>
  );
}
