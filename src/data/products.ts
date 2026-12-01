import type { MotifKey, Product } from '../types';

/** The single source of truth for pricing in the entire project. */
export const UNIT_PRICE_MYR = 14.0;

/**
 * The seven SURYA products. Descriptions are sensory and modest: traditional
 * use is described as such and never presented as proven medical benefit.
 */
export const PRODUCTS: readonly Product[] = [
  {
    slug: 'kasturi-raudah',
    name: 'Kasturi Raudah',
    scentFamily: 'Soft floral musk',
    description:
      'A soft, garden-inspired musk with gentle rose-petal sweetness and a warm, comforting dry-down. Named after "raudah" — garden, paradise — this alcohol-free fragrance oil feels calm, elegant and easy to wear: a quiet everyday scent with a spiritual heritage.',
    motif: 'rosette',
  },
  {
    slug: 'kasturi-gaharu',
    name: 'Kasturi Gaharu',
    scentFamily: 'Woody resinous musk',
    description:
      'Where fragrant musk meets deep agarwood (gaharu). Resinous, woody and quietly smoky, this blend is traditionally enjoyed as "terapi wangian" — a scent for settling the mind and grounding the spirit. Rich without ever being loud.',
    motif: 'wood-arcs',
  },
  {
    slug: 'kasturi-putih',
    name: 'Kasturi Putih',
    scentFamily: 'Clean white musk',
    description:
      'White musk in its cleanest form: soft, powdery and lightly vanilla-sweet, like fresh linen warmed by the sun. A gentle skin scent that layers well and suits prayer, work or bedtime.',
    motif: 'circle-dot',
  },
  {
    slug: 'kasturi-hitam',
    name: 'Kasturi Hitam',
    scentFamily: 'Deep dark musk',
    description:
      'The deeper side of musk. Dark, resinous and warm, with amber-like richness and a long, close-to-skin trail. Bold but composed — for those who prefer their fragrance to speak softly and last.',
    motif: 'crescent-square',
  },
  {
    slug: 'kasturi-kijang',
    name: 'Kasturi Kijang',
    scentFamily: 'Classic deer musk',
    description:
      'The classic deer-musk fragrance oil: warm, rich and distinctly animalic-sweet, with legendary staying power. Revered in Malay and Islamic fragrance tradition as "wangian sunnah", it is the signature scent of the SURYA collection.',
    motif: 'antlers',
  },
  {
    slug: 'aroma-terapi-bidara',
    name: 'Aroma Terapi Bidara',
    scentFamily: 'Fresh herbal',
    description:
      'A light, clean aromatherapy oil inspired by bidara (Ziziphus mauritiana / sidr) leaves — fresh herbal greenery with a faint nutty softness. Traditionally part of calming rituals and spiritual cleansing; a gentle, restorative scent for home and self.',
    motif: 'leaf',
  },
  {
    slug: 'aroma-stick-bidara',
    name: 'Aroma Stick Bidara (Inhaler)',
    scentFamily: 'Portable herbal inhaler',
    description:
      'A pocket-size aromatherapy inhaler stick carrying the same soft bidara note. Twist, inhale, pause — a simple breathing ritual for the desk, travel or between tasks. Compact, discreet and made for everyday calm.',
    motif: 'capsule-leaf',
  },
];

/** Look up a product by slug. Returns `undefined` for unknown slugs. */
export function getProductBySlug(slug: string): Product | undefined {
  return PRODUCTS.find((product) => product.slug === slug);
}

/** Type guard used when narrowing mark motifs. */
export function isMotifKey(value: string): value is MotifKey {
  return PRODUCTS.some((product) => product.motif === value);
}
