export const cardDesigns = [
  "Signature Olive", "Royal Purple", "Light Green", "Midnight Blue", "Pearl Silver",
  "Graphite", "Glacier Blue", "Rose Gold", "Amethyst",
] as const;

export const cardNetworks = ["Visa", "Mastercard", "American Express", "Discover", "UnionPay", "Other", "None"] as const;
export type CardDesign = typeof cardDesigns[number];
export type CardNetwork = typeof cardNetworks[number];

export interface CardAppearance {
  cardDesign?: string | null;
  cardNetwork?: string | null;
  cardNetworkName?: string | null;
}

export const finishes: Record<CardDesign, { base: string; shine: string; ink: string }> = {
  "Signature Olive": { base: "#222b14", shine: "#59623d", ink: "#fff8da" },
  "Royal Purple": { base: "#321842", shine: "#744589", ink: "#fff2da" },
  "Light Green": { base: "#c8d4a4", shine: "#edf1d3", ink: "#263319" },
  "Midnight Blue": { base: "#101e36", shine: "#394d70", ink: "#edf3ff" },
  "Pearl Silver": { base: "#c2c8d0", shine: "#f3f4f7", ink: "#28313d" },
  "Graphite": { base: "#282a30", shine: "#575c64", ink: "#f6f5ef" },
  "Glacier Blue": { base: "#90bdd2", shine: "#d7f2fa", ink: "#18364a" },
  "Rose Gold": { base: "#ce9e92", shine: "#f8ddcf", ink: "#46291f" },
  "Amethyst": { base: "#433352", shine: "#77608b", ink: "#fff2f9" },
};

export function designOf(value?: string | null): CardDesign {
  return cardDesigns.find(design => design === value) ?? "Signature Olive";
}

export function networkOf(value?: string | null): CardNetwork {
  return cardNetworks.find(network => network === value) ?? "None";
}
