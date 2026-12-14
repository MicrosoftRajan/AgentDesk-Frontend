import { router, type Href } from "expo-router";

/* Website: ordinary browser history, exactly as before plan 68. Phones use navigate.ts. */

export function openTab(href: Href): void {
  router.push(href);
}

export function returnTo(href: Href): void {
  router.replace(href);
}

export function updateFilters(href: Href): void {
  router.replace(href);
}
