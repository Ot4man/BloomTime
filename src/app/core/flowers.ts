export type FlowerSlug = 'rose' | 'sunflower' | 'tulip' | 'daisy' | 'lavender';

export interface Flower {
  id: number;
  slug: FlowerSlug;
  name: string;
  latinName: string;
  description: string;
  pairing: string;
  petalColor: string;
  petalDeep: string;
  centerColor: string;
  leafColor: string;
  surfaceTint: string;
}

export const BLOOM_FLOWERS: Flower[] = [
  {
    id: 1,
    slug: 'rose',
    name: 'Rose',
    latinName: 'Rosa damascena',
    description: 'Layered blush petals that reward steady, gentle attention and patient deep work.',
    pairing: 'Writing & long study blocks',
    petalColor: '#F4C6D7',
    petalDeep: '#DC85A4',
    centerColor: '#F2C14E',
    leafColor: '#7E9C77',
    surfaceTint: '#FDF2F6',
  },
  {
    id: 2,
    slug: 'sunflower',
    name: 'Sunflower',
    latinName: 'Helianthus annuus',
    description: 'A warm golden bloom that tracks your momentum through bright, focused sprints.',
    pairing: 'Problem solving & coding',
    petalColor: '#F2C14E',
    petalDeep: '#D99B26',
    centerColor: '#6B4828',
    leafColor: '#759668',
    surfaceTint: '#FEF8E8',
  },
  {
    id: 3,
    slug: 'tulip',
    name: 'Tulip',
    latinName: 'Tulipa gesneriana',
    description: 'Graceful spring petals suited for crisp morning planning and quiet reading.',
    pairing: 'Reading & research notes',
    petalColor: '#F2B8C6',
    petalDeep: '#C96F8A',
    centerColor: '#F8E1A6',
    leafColor: '#7A9975',
    surfaceTint: '#FCF1F4',
  },
  {
    id: 4,
    slug: 'daisy',
    name: 'Daisy',
    latinName: 'Bellis perennis',
    description: 'Fresh ivory meadow blossoms made for quick starts and light creative flow.',
    pairing: 'Quick tasks & warm-ups',
    petalColor: '#FFFFFF',
    petalDeep: '#E3DCD0',
    centerColor: '#F0BC42',
    leafColor: '#82A17B',
    surfaceTint: '#F8F7F2',
  },
  {
    id: 5,
    slug: 'lavender',
    name: 'Lavender',
    latinName: 'Lavandula angustifolia',
    description: 'Fragrant violet spires grown during calm evening reviews and mindful reflection.',
    pairing: 'Reviewing & journaling',
    petalColor: '#D8C9E8',
    petalDeep: '#9E82C4',
    centerColor: '#7B60A3',
    leafColor: '#7E9680',
    surfaceTint: '#F5F0FA',
  },
];
