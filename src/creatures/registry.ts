import type { CreatureMetadata } from '../types/anatomy';

export const CREATURES: CreatureMetadata[] = [
  {
    id: 'dog',
    scientificName: 'Canis lupus familiaris',
    category: 'mammals',
    availability: 'available',
    plateImage: '/src/assets/images/dog_anatomy_plate_1797608773605.jpg',
    availableSystems: ['skeleton', 'muscles', 'organs', 'skin'],
    supportedLevels: ['beginner', 'intermediate', 'advanced'],
    assetIds: [
      'dog-vetatlas-skeletal-glb',
      'dog-vetatlas-muscular-glb',
      'dog-vetatlas-visceral-glb',
      'dog-vetatlas-integumentary-glb',
    ],
    systemGlbUrls: {
      skeleton: '/models/dog/skeletal.glb',
      muscles: '/models/dog/muscular.glb',
      organs: '/models/dog/visceral.glb',
      skin: '/models/dog/integumentary.glb',
    },
    facing: '-z',
    defaultCameraTarget: [0, 0.30, -0.02],
    defaultCameraDistance: 1.72,
  },
  {
    id: 'salmon',
    scientificName: 'Salmo salar',
    category: 'fish',
    availability: 'available',
    plateImage: '/src/assets/images/salmon_anatomy_plate_1797608772675.jpg',
    availableSystems: ['skeleton', 'muscles', 'organs', 'skin'],
    supportedLevels: ['beginner', 'intermediate', 'advanced'],
    assetIds: ['salmon-procedural-multilayer'],
    defaultCameraTarget: [0, 0.52, 0],
    defaultCameraDistance: 3.15,
  },
  {
    id: 'human',
    scientificName: 'Homo sapiens',
    category: 'humans',
    availability: 'awaiting-assets',
    availableSystems: [],
    supportedLevels: ['beginner', 'intermediate', 'advanced'],
    assetIds: ['human-z-anatomy-glb-slot'],
    glbUrl: '/models/humans/human-anatomy.glb',
    defaultCameraTarget: [0, 0.9, 0],
    defaultCameraDistance: 3.0,
  },
  {
    id: 'frog',
    scientificName: 'Rana temporaria',
    category: 'amphibians',
    availability: 'awaiting-assets',
    availableSystems: [],
    supportedLevels: ['beginner', 'intermediate', 'advanced'],
    assetIds: ['frog-amphibian-glb-slot'],
    glbUrl: '/models/amphibians/frog-anatomy.glb',
    defaultCameraTarget: [0, 0.45, 0],
    defaultCameraDistance: 2.4,
  },
];

export function getCreatureById(id: string): CreatureMetadata | undefined {
  return CREATURES.find((c) => c.id === id);
}
