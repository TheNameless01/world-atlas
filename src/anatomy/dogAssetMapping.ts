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
  'brain_cerebrum': '#D8B7AA',
  'brain_cerebellum': '#D8B7AA',
  'brain_brainstem': '#D8B7AA',
  'heart': '#8E4535',
  'aorta': '#BE2A22',
  'venae-cavae': '#2F4785',
  'pulmonary-trunk': '#5574B8',
  'pulmonary-veins': '#D0586A',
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

export function resolveDogMeshInfo(meshName: string): ResolvedDogMeshInfo {
  if (meshName.startsWith('dog_skeletal_')) {
    const sub = meshName.slice('dog_skeletal_'.length);
    let structureId = 'dog-skel-spine';

    if (sub === 'skull' || sub === 'mandible' || sub === 'hyoid') {
      structureId = 'dog-skel-skull';
    } else if (
      sub === 'atlas' ||
      sub === 'axis' ||
      sub === 'vertebra-c7' ||
      sub.startsWith('vertebrae-cervical')
    ) {
      structureId = 'dog-skel-cervical';
    } else if (
      sub.startsWith('vertebrae-thoracic') ||
      sub === 'vertebra-l1' ||
      sub.startsWith('vertebrae-lumbar') ||
      sub === 'sacrum'
    ) {
      structureId = 'dog-skel-spine';
    } else if (
      sub.startsWith('ribs') ||
      sub === 'manubrium' ||
      sub.startsWith('sternum')
    ) {
      structureId = 'dog-skel-ribcage';
    } else if (sub.startsWith('scapula')) {
      structureId = 'dog-skel-scapula';
    } else if (
      sub.startsWith('humerus') ||
      sub.startsWith('radius') ||
      sub.startsWith('ulna')
    ) {
      structureId = 'dog-skel-forelimb';
    } else if (sub.startsWith('os-coxae') || sub === 'os-penis') {
      structureId = 'dog-skel-pelvis';
    } else if (
      sub.startsWith('femur') ||
      sub.startsWith('patella') ||
      sub.startsWith('tibia') ||
      sub.startsWith('fibula')
    ) {
      structureId = 'dog-skel-hindlimb';
    } else if (sub.startsWith('vertebrae-caudal')) {
      structureId = 'dog-skel-tail';
    } else if (
      sub.startsWith('carpus') ||
      sub.startsWith('metacarpus') ||
      sub.startsWith('phalanges-thoracic') ||
      sub.startsWith('tarsus') ||
      sub.startsWith('metatarsus') ||
      sub.startsWith('phalanges-pelvic')
    ) {
      structureId = 'dog-skel-paws';
    }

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
    let structureId = 'dog-musc-dorsal';

    if (sub.startsWith('temporalis') || sub.startsWith('masseter')) {
      structureId = 'dog-musc-head';
    } else if (
      sub.startsWith('brachiocephalicus') ||
      sub.startsWith('sternocephalicus') ||
      sub.startsWith('omotransversarius')
    ) {
      structureId = 'dog-musc-neck';
    } else if (
      sub.startsWith('trapezius') ||
      sub.startsWith('latissimus-dorsi') ||
      sub.startsWith('epaxial') ||
      sub.startsWith('serratus-ventralis')
    ) {
      structureId = 'dog-musc-dorsal';
    } else if (sub.startsWith('pectorales')) {
      structureId = 'dog-musc-pectoral';
    } else if (
      sub.startsWith('obliquus-externus-abdominis') ||
      sub.startsWith('rectus-abdominis') ||
      sub === 'diaphragm'
    ) {
      structureId = 'dog-musc-abdominal';
    } else if (
      sub.startsWith('deltoideus') ||
      sub.startsWith('supraspinatus') ||
      sub.startsWith('infraspinatus') ||
      sub.startsWith('triceps-brachii') ||
      sub.startsWith('biceps-brachii') ||
      sub.startsWith('brachialis') ||
      sub.startsWith('extensor-carpi-radialis') ||
      sub.startsWith('extensor-digitorum-communis') ||
      sub.startsWith('flexor-carpi-ulnaris')
    ) {
      structureId = 'dog-musc-forelimb';
    } else {
      structureId = 'dog-musc-hindlimb';
    }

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
    let structureId = 'dog-org-intestines';

    if (sub.startsWith('brain_')) {
      structureId = 'dog-org-brain';
    } else if (sub.startsWith('lungs_') || sub === 'trachea' || sub.startsWith('thyroid_')) {
      structureId = 'dog-org-lungs';
    } else if (
      sub === 'heart' ||
      sub === 'aorta' ||
      sub === 'venae-cavae' ||
      sub === 'pulmonary-trunk' ||
      sub === 'pulmonary-veins'
    ) {
      structureId = 'dog-org-heart';
    } else if (sub === 'liver') {
      structureId = 'dog-org-liver';
    } else if (sub === 'stomach' || sub === 'esophagus') {
      structureId = 'dog-org-stomach';
    } else if (
      sub === 'small-intestine' ||
      sub === 'large-intestine' ||
      sub === 'pancreas'
    ) {
      structureId = 'dog-org-intestines';
    } else if (sub === 'spleen') {
      structureId = 'dog-org-spleen';
    } else if (
      sub.startsWith('kidneys_') ||
      sub === 'urinary-bladder' ||
      sub === 'prostate'
    ) {
      structureId = 'dog-org-kidneys';
    }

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
