import type { AnatomicalSystemId, TissueKind } from '../types/anatomy';

export interface ResolvedDogMeshInfo {
  structureId: string;
  system: AnatomicalSystemId;
  tissueKind: TissueKind;
  colorHex: string;
  vetAtlasPartId: string;
}

const SKELETAL_COLOR = '#F0E6D2';
const SKIN_COLOR = '#C29B78';
const CLAWS_COLOR = '#3A322C';
const EYES_COLOR = '#EDE6DC';

const VISCERAL_COLOR_MAP: Record<string, string> = {
  'brain_cerebrum': '#E0B9AF',
  'brain_cerebellum': '#D1A499',
  'brain_brainstem': '#C79B90',
  'heart': '#94322B',
  'aorta': '#C62B23',
  'venae-cavae': '#2E4D91',
  'pulmonary-trunk': '#4C6EB5',
  'pulmonary-veins': '#D05368',
  'lungs_L': '#E3A3A0',
  'lungs_R': '#E3A3A0',
  'trachea': '#E6D7C3',
  'esophagus': '#C9806F',
  'stomach': '#D58E7C',
  'liver': '#6B2A21',
  'pancreas': '#E5BE8A',
  'small-intestine': '#E2A28C',
  'large-intestine': '#CF9476',
  'spleen': '#6B2D46',
  'kidneys_L': '#7A3428',
  'kidneys_R': '#7A3428',
  'urinary-bladder': '#E8C6A4',
  'prostate': '#C68A7B',
  'thyroid_L': '#A3473B',
  'thyroid_R': '#A3473B',
};

const MUSCULAR_COLOR_BY_PREFIX: [string, string][] = [
  ['adductor', '#A44536'],
  ['biceps-brachii', '#B9533F'],
  ['biceps-femoris', '#A23D33'],
  ['brachialis', '#943229'],
  ['brachiocephalicus', '#A8402F'],
  ['deltoideus', '#A13A30'],
  ['diaphragm', '#AE4A3E'],
  ['epaxial', '#963630'],
  ['extensor-carpi-radialis', '#B04538'],
  ['extensor-digitorum-communis', '#9C392F'],
  ['extensor-digitorum-lateralis', '#AA4739'],
  ['extensor-digitorum-longus', '#B44C3E'],
  ['fibularis-longus', '#B0493B'],
  ['flexor-carpi-ulnaris', '#A84236'],
  ['flexor-digitorum-profundus-pelvic', '#A0402F'],
  ['flexor-digitorum-superficialis-pelvic', '#A5433A'],
  ['gastrocnemius', '#9D382E'],
  ['gemelli', '#AC4D3D'],
  ['gluteus-medius', '#A13B31'],
  ['gluteus-profundus', '#A94A3C'],
  ['gluteus-superficialis', '#B6503F'],
  ['gracilis', '#B95646'],
  ['iliopsoas', '#B0503F'],
  ['infraspinatus', '#973329'],
  ['latissimus-dorsi', '#B8584A'],
  ['masseter', '#B04A3A'],
  ['obliquus-externus-abdominis', '#B65649'],
  ['obturator-externus', '#9E4235'],
  ['obturator-internus', '#A54838'],
  ['omotransversarius', '#9A372E'],
  ['pectineus', '#B65A47'],
  ['pectorales', '#9E3A31'],
  ['popliteus', '#9B3F33'],
  ['quadratus-femoris', '#A24434'],
  ['quadriceps-femoris', '#A6402F'],
  ['rectus-abdominis', '#9F3B32'],
  ['sartorius', '#BA5A48'],
  ['semimembranosus', '#95342B'],
  ['semitendinosus', '#B24A3D'],
  ['serratus-ventralis', '#A9473C'],
  ['sternocephalicus', '#A2392F'],
  ['supraspinatus', '#B44A3C'],
  ['temporalis', '#A3402F'],
  ['tensor-fasciae-latae', '#B85A47'],
  ['tibialis-cranialis', '#B1493B'],
  ['trapezius', '#B24B3E'],
  ['triceps-brachii', '#A9443A'],
];

function stripSideAndSubpart(raw: string): string {
  return raw.replace(/_(L|R)$/, '').replace(/_/g, '-');
}

const MUSCLE_PREFIX_TO_STRUCTURE: [string, string][] = [
  ['flexor-digitorum-superficialis-pelvic', 'dog-musc-flexor-digitorum-superficialis-pelvic'],
  ['flexor-digitorum-profundus-pelvic', 'dog-musc-flexor-digitorum-profundus-pelvic'],
  ['extensor-digitorum-communis', 'dog-musc-extensor-digitorum-communis'],
  ['extensor-digitorum-lateralis', 'dog-musc-extensor-digitorum-lateralis'],
  ['extensor-digitorum-longus', 'dog-musc-extensor-digitorum-longus'],
  ['extensor-carpi-radialis', 'dog-musc-extensor-carpi-radialis'],
  ['flexor-carpi-ulnaris', 'dog-musc-flexor-carpi-ulnaris'],
  ['obliquus-externus-abdominis', 'dog-musc-obliquus-externus-abdominis'],
  ['tensor-fasciae-latae', 'dog-musc-tensor-fasciae-latae'],
  ['gluteus-superficialis', 'dog-musc-gluteus-superficialis'],
  ['quadriceps-femoris', 'dog-musc-quadriceps-femoris'],
  ['brachiocephalicus', 'dog-musc-brachiocephalicus'],
  ['sternocephalicus', 'dog-musc-sternocephalicus'],
  ['omotransversarius', 'dog-musc-omotransversarius'],
  ['serratus-ventralis', 'dog-musc-serratus-ventralis'],
  ['obturator-externus', 'dog-musc-obturator-externus'],
  ['obturator-internus', 'dog-musc-obturator-internus'],
  ['quadratus-femoris', 'dog-musc-quadratus-femoris'],
  ['tibialis-cranialis', 'dog-musc-tibialis-cranialis'],
  ['latissimus-dorsi', 'dog-musc-latissimus-dorsi'],
  ['rectus-abdominis', 'dog-musc-rectus-abdominis'],
  ['semimembranosus', 'dog-musc-semimembranosus'],
  ['semitendinosus', 'dog-musc-semitendinosus'],
  ['gluteus-profundus', 'dog-musc-gluteus-profundus'],
  ['fibularis-longus', 'dog-musc-fibularis-longus'],
  ['triceps-brachii', 'dog-musc-triceps-brachii'],
  ['biceps-brachii', 'dog-musc-biceps-brachii'],
  ['biceps-femoris', 'dog-musc-biceps-femoris'],
  ['gluteus-medius', 'dog-musc-gluteus-medius'],
  ['supraspinatus', 'dog-musc-supraspinatus'],
  ['infraspinatus', 'dog-musc-infraspinatus'],
  ['gastrocnemius', 'dog-musc-gastrocnemius'],
  ['pectorales', 'dog-musc-pectoral'],
  ['temporalis', 'dog-musc-temporalis'],
  ['deltoideus', 'dog-musc-deltoideus'],
  ['brachialis', 'dog-musc-brachialis'],
  ['trapezius', 'dog-musc-trapezius'],
  ['diaphragm', 'dog-musc-diaphragm'],
  ['iliopsoas', 'dog-musc-iliopsoas'],
  ['pectineus', 'dog-musc-pectineus'],
  ['popliteus', 'dog-musc-popliteus'],
  ['masseter', 'dog-musc-masseter'],
  ['adductor', 'dog-musc-adductor'],
  ['gracilis', 'dog-musc-gracilis'],
  ['sartorius', 'dog-musc-sartorius'],
  ['epaxial', 'dog-musc-epaxial'],
  ['gemelli', 'dog-musc-gemelli'],
];

/**
 * Resolves any GLB mesh name from public/models/dog/*.glb to its finest anatomical
 * leaf structure ID (102 Dog structures at Advanced level). AnatomyViewerEngine
 * rolls leaf IDs up to Beginner/Intermediate groups dynamically.
 */
export function resolveDogMeshInfo(meshName: string): ResolvedDogMeshInfo {
  if (meshName.startsWith('dog_skeletal_')) {
    const sub = meshName.slice('dog_skeletal_'.length);
    let structureId = 'dog-skel-vertebrae-thoracic';

    if (sub === 'skull') structureId = 'dog-skel-cranium';
    else if (sub === 'mandible') structureId = 'dog-skel-mandible';
    else if (sub === 'hyoid') structureId = 'dog-skel-hyoid';
    else if (sub === 'atlas') structureId = 'dog-skel-atlas';
    else if (sub === 'axis') structureId = 'dog-skel-axis';
    else if (sub.startsWith('vertebrae-cervical')) structureId = 'dog-skel-vertebrae-cervical';
    else if (sub === 'vertebra-c7') structureId = 'dog-skel-vertebra-c7';
    else if (sub.startsWith('vertebrae-thoracic')) structureId = 'dog-skel-vertebrae-thoracic';
    else if (sub === 'vertebra-l1') structureId = 'dog-skel-vertebra-l1';
    else if (sub.startsWith('vertebrae-lumbar')) structureId = 'dog-skel-vertebrae-lumbar';
    else if (sub === 'sacrum') structureId = 'dog-skel-sacrum';
    else if (sub.startsWith('vertebrae-caudal')) structureId = 'dog-skel-tail';
    else if (sub.startsWith('ribs')) structureId = 'dog-skel-ribs';
    else if (sub === 'manubrium') structureId = 'dog-skel-manubrium';
    else if (sub.startsWith('sternum')) structureId = 'dog-skel-sternum';
    else if (sub.startsWith('scapula')) structureId = 'dog-skel-scapula';
    else if (sub.startsWith('humerus')) structureId = 'dog-skel-humerus';
    else if (sub.startsWith('radius')) structureId = 'dog-skel-radius';
    else if (sub.startsWith('ulna')) structureId = 'dog-skel-ulna';
    else if (sub.startsWith('carpus')) structureId = 'dog-skel-carpus';
    else if (sub.startsWith('metacarpus')) structureId = 'dog-skel-metacarpus';
    else if (sub.startsWith('phalanges-thoracic')) structureId = 'dog-skel-phalanges-thoracic';
    else if (sub.startsWith('os-coxae')) structureId = 'dog-skel-os-coxae';
    else if (sub === 'os-penis') structureId = 'dog-skel-os-penis';
    else if (sub.startsWith('femur')) structureId = 'dog-skel-femur';
    else if (sub.startsWith('patella')) structureId = 'dog-skel-patella';
    else if (sub.startsWith('tibia')) structureId = 'dog-skel-tibia';
    else if (sub.startsWith('fibula')) structureId = 'dog-skel-fibula';
    else if (sub.startsWith('tarsus')) structureId = 'dog-skel-tarsus';
    else if (sub.startsWith('metatarsus')) structureId = 'dog-skel-metatarsus';
    else if (sub.startsWith('phalanges-pelvic')) structureId = 'dog-skel-phalanges-pelvic';

    return {
      structureId,
      system: 'skeleton',
      tissueKind: 'bone',
      colorHex: SKELETAL_COLOR,
      vetAtlasPartId: `dog.skeletal.${stripSideAndSubpart(sub)}`,
    };
  }

  if (meshName.startsWith('dog_muscular_')) {
    const sub = meshName.slice('dog_muscular_'.length);
    const colorEntry = MUSCULAR_COLOR_BY_PREFIX.find(([prefix]) => sub.startsWith(prefix));
    const colorHex = colorEntry ? colorEntry[1] : '#A3433A';
    const match = MUSCLE_PREFIX_TO_STRUCTURE.find(([prefix]) => sub.startsWith(prefix));
    const structureId = match ? match[1] : 'dog-musc-epaxial';

    return {
      structureId,
      system: 'muscles',
      tissueKind: 'muscle',
      colorHex,
      vetAtlasPartId: `dog.muscular.${stripSideAndSubpart(sub)}`,
    };
  }

  if (meshName.startsWith('dog_visceral_')) {
    const sub = meshName.slice('dog_visceral_'.length);
    const colorHex = VISCERAL_COLOR_MAP[sub] ?? '#C27D72';
    let structureId = 'dog-org-small-intestine';

    if (sub === 'brain_cerebrum') structureId = 'dog-org-brain-cerebrum';
    else if (sub === 'brain_cerebellum') structureId = 'dog-org-brain-cerebellum';
    else if (sub === 'brain_brainstem') structureId = 'dog-org-brain-brainstem';
    else if (sub.startsWith('lungs_')) structureId = 'dog-org-lungs';
    else if (sub === 'trachea') structureId = 'dog-org-trachea';
    else if (sub.startsWith('thyroid_')) structureId = 'dog-org-thyroid';
    else if (sub === 'heart') structureId = 'dog-org-heart';
    else if (sub === 'aorta') structureId = 'dog-org-aorta';
    else if (sub === 'venae-cavae') structureId = 'dog-org-venae-cavae';
    else if (sub === 'pulmonary-trunk') structureId = 'dog-org-pulmonary-trunk';
    else if (sub === 'pulmonary-veins') structureId = 'dog-org-pulmonary-veins';
    else if (sub === 'liver') structureId = 'dog-org-liver';
    else if (sub === 'esophagus') structureId = 'dog-org-esophagus';
    else if (sub === 'stomach') structureId = 'dog-org-stomach';
    else if (sub === 'pancreas') structureId = 'dog-org-pancreas';
    else if (sub === 'spleen') structureId = 'dog-org-spleen';
    else if (sub === 'small-intestine') structureId = 'dog-org-small-intestine';
    else if (sub === 'large-intestine') structureId = 'dog-org-large-intestine';
    else if (sub.startsWith('kidneys_')) structureId = 'dog-org-kidneys';
    else if (sub === 'urinary-bladder') structureId = 'dog-org-urinary-bladder';
    else if (sub === 'prostate') structureId = 'dog-org-prostate';

    return {
      structureId,
      system: 'organs',
      tissueKind: 'organ',
      colorHex,
      vetAtlasPartId: `dog.visceral.${stripSideAndSubpart(sub)}`,
    };
  }

  if (meshName.startsWith('dog_integumentary_')) {
    const sub = meshName.slice('dog_integumentary_'.length);
    if (sub.startsWith('eyes')) {
      return {
        structureId: 'dog-skin-eyes',
        system: 'skin',
        tissueKind: 'skin',
        colorHex: EYES_COLOR,
        vetAtlasPartId: 'dog.integumentary.eyes',
      };
    }
    if (sub.startsWith('claws')) {
      return {
        structureId: 'dog-skin-claws',
        system: 'skin',
        tissueKind: 'bone',
        colorHex: CLAWS_COLOR,
        vetAtlasPartId: 'dog.integumentary.claws',
      };
    }
    return {
      structureId: 'dog-skin-torso',
      system: 'skin',
      tissueKind: 'skin',
      colorHex: SKIN_COLOR,
      vetAtlasPartId: 'dog.integumentary.skin',
    };
  }

  return {
    structureId: 'dog-skin-torso',
    system: 'skin',
    tissueKind: 'skin',
    colorHex: SKIN_COLOR,
    vetAtlasPartId: meshName,
  };
}
