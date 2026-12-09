import type { ComponentType } from "react";
import { UrlShortenerVisualizer } from "@/components/internals/url-shortener-visualizer";

/**
 * Interactive pieces an article can embed with a fenced block:
 *
 *   ```interactive
 *   url-shortener
 *   ```
 */
export const interactives: Record<string, ComponentType> = {
  "url-shortener": UrlShortenerVisualizer,
};
