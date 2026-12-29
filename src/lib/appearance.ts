export const palettes = ["lime", "mint", "ocean", "cobalt", "violet", "rose", "amber", "graphite",
  "emerald", "navy", "lavender", "mocha", "obsidian", "ice"] as const;
export const finishes = ["glass", "aurora", "pro"] as const;

export type Appearance = {
  palette: typeof palettes[number];
  oled: boolean;
  reduced: boolean;
  finish: typeof finishes[number];
};

export const appearanceCookie = "barakah-appearance";

export function parseAppearance(value?: string): Appearance {
  const [palette, finish, black, motion] = value?.split(".") ?? [];
  return {
    oled: black === "oled",
    reduced: motion === "still",
    palette: palettes.find(p => p === palette) ?? "lime",
    finish: finishes.find(f => f === finish) ?? "glass",
  };
}
