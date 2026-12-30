export const TRAITS = ['shiny', 'haunted', 'edible', 'antique', 'noisy', 'fluffy'] as const;
export type Trait = (typeof TRAITS)[number];
