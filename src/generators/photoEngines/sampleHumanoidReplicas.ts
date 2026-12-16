/**
 * Verified Phase B Humanoid Skeleton Replicas of Complex Custom Characters
 * (`sampleHumanoidReplicas.ts`)
 *
 * Demonstrates our Bone-Attached `HumanoidVectorBlueprint` architecture on two
 * richly detailed characters (Royal Mint Sage with golden scepter, tilak, sweeping
 * mustache, kurta, cape & curled mojari slippers; Cozy Puffer-Vest Grandpa with
 * round glasses, giant ginger mustache, quilted violet vest, star pin & coral Crocs).
 */

import type { HumanoidVectorBlueprint } from './pathCHumanoidCompiler';

export const ROYAL_SAGE_BLUEPRINT: HumanoidVectorBlueprint = {
  name: 'Royal Mint Sage',
  role: 'Wise Royal Advisor',
  designNotes: 'Bald glossy head with traditional forehead tilak and gold hoop earring, emerald eyes, giant sweeping curved handlebar mustache, mint-green kurta with gold diagonal trim, emerald waist sash, twin hanging scarves, flowing spring-physics emerald cape, dhoti pants, curled mojari slippers, and golden-tipped royal scepter in right hand.',
  personality: 'warm_friendly',
  eyeStyle: 'cartoon_sclera',
  strokeWidth: 2.3,
  inkHex: '#3B2516',
  skinHex: '#E59B6B',
  eyeIrisHex: '#18A878',
  cheekHex: '#E87B64',
  sleeveHex: '#84DBA8',
  sleeveCuffHex: '#E7C264',
  pantsHex: '#2AA362',
  baldHead: true,
  headRx: 25,
  headRy: 31,
  torsoHalfW: 22,
  waistHalfW: 21,
  customHeadContour: [
    [0, -61], [19, -54], [25, -34], [23, -10], [13, 1], [0, 3], [-13, 1], [-23, -10], [-25, -34], [-19, -54],
  ],
  headBackParts: [],
  headFrontParts: [
    // Traditional golden-cream forehead U-tilak + central dot!
    {
      name: 'TilakU',
      fillHex: '#F7E7C4',
      strokeHex: '#9A6B2F',
      strokeWidth: 1.4,
      points: [[-5.5, -52], [-4.5, -42], [0, -40], [4.5, -42], [5.5, -52]],
      smoothness: 0.25,
      closed: false,
    },
    {
      name: 'TilakInner',
      fillHex: '#F3D27A',
      strokeHex: '#9A6B2F',
      strokeWidth: 1.3,
      points: [[0, -50], [1.6, -45.5], [0, -43.5], [-1.6, -45.5]],
      smoothness: 0.25,
      closed: true,
    },
    // Gold hoop earring dangling from left/viewer-right ear!
    {
      name: 'GoldEarring',
      fillHex: '#F2C14E',
      strokeHex: '#7A5114',
      strokeWidth: 1.6,
      points: [[26, -18], [30, -14], [29, -8.5], [25, -8.5], [24, -14]],
      smoothness: 0.28,
      closed: true,
    },
  ],
  faceParts: [
    // Bold arched dark-brown eyebrows
    {
      name: 'BrowL',
      fillHex: '#3A2116',
      strokeWidth: 0,
      points: [[-18, -37], [-11, -41.5], [-4, -39], [-5, -36.2], [-11, -38.2], [-17, -34.8]],
      smoothness: 0.22,
    },
    {
      name: 'BrowR',
      fillHex: '#3A2116',
      strokeWidth: 0,
      points: [[4, -39], [11, -41.5], [18, -37], [17, -34.8], [11, -38.2], [5, -36.2]],
      smoothness: 0.22,
    },
    // Prominent rounded sculpted nose right above the mustache!
    {
      name: 'SculptedNose',
      fillHex: '#DE8D5B',
      strokeHex: '#6E3C22',
      strokeWidth: 1.8,
      points: [[-3.5, -30], [3.5, -30], [6.2, -21.5], [0, -19.2], [-6.2, -21.5]],
      smoothness: 0.26,
    },
  ],
  mustacheParts: [
    // Iconic GIANT sweeping dark-brown curved handlebar mustache!
    {
      name: 'MustacheLeftWing',
      fillHex: '#3E2215',
      strokeHex: '#23110A',
      strokeWidth: 2.0,
      points: [[2, -20.5], [-10, -22.5], [-26, -18.5], [-43, -17.5], [-57, -28], [-46, -14.5], [-28, -11.8], [-11, -14.8], [1, -15.5]],
      smoothness: 0.24,
    },
    {
      name: 'MustacheRightWing',
      fillHex: '#3E2215',
      strokeHex: '#23110A',
      strokeWidth: 2.0,
      points: [[-2, -20.5], [10, -22.5], [26, -18.5], [43, -14.2], [59, -24], [46, -10.5], [27, -11.5], [11, -14.8], [-1, -15.5]],
      smoothness: 0.24,
    },
  ],
  torsoBackParts: [
    // Flowing emerald cape billowing dramatically behind the torso (driven by spring physics!)
    {
      name: 'FlowingCape',
      fillHex: '#239B5E',
      strokeHex: '#195E3B',
      strokeWidth: 2.2,
      points: [[10, -38], [28, -22], [52, -4], [64, 14], [46, 20], [22, 14], [6, 6]],
      smoothness: 0.26,
    },
    {
      name: 'CapeGoldHem',
      fillHex: '#EBC86A',
      strokeHex: '#8C621B',
      strokeWidth: 1.5,
      points: [[50, -2], [64, 14], [46, 20], [42, 15], [56, 11]],
      smoothness: 0.24,
    },
  ],
  torsoFrontParts: [
    // Mint-green royal Angarkha Kurta tunic base
    {
      name: 'KurtaBase',
      fillHex: '#86DFAD',
      strokeHex: '#1D6B44',
      strokeWidth: 2.4,
      points: [[-15, -40], [0, -35], [15, -40], [24, -26], [23, 2], [26, 20], [0, 24], [-26, 20], [-23, 2], [-24, -26]],
      smoothness: 0.20,
    },
    // Diagonal golden royal trim across chest + lower hem
    {
      name: 'KurtaGoldWrap',
      fillHex: '#F0CA67',
      strokeHex: '#8A5E18',
      strokeWidth: 1.6,
      points: [[-15, -39], [-11, -39], [6, -18], [6, 22], [1, 22], [1, -16]],
      smoothness: 0.10,
    },
    {
      name: 'KurtaHemGold',
      fillHex: '#F0CA67',
      strokeHex: '#8A5E18',
      strokeWidth: 1.5,
      points: [[-25, 16], [0, 20], [25, 16], [26, 20.5], [0, 24.5], [-26, 20.5]],
      smoothness: 0.16,
    },
    // Emerald folded waist sash belt
    {
      name: 'WaistSash',
      fillHex: '#259A5D',
      strokeHex: '#175B38',
      strokeWidth: 2.0,
      points: [[-23.5, -5], [0, -2.5], [23.5, -5], [23.5, 4.5], [0, 7], [-23.5, 4.5]],
      smoothness: 0.18,
    },
    // Twin emerald & gold-trimmed draped shoulder scarves!
    {
      name: 'ScarfLeft',
      fillHex: '#28A664',
      strokeHex: '#175B38',
      strokeWidth: 1.9,
      points: [[-20, -38], [-14, -36], [-21, -8], [-34, 14], [-40, 10], [-28, -12]],
      smoothness: 0.22,
    },
    {
      name: 'ScarfRight',
      fillHex: '#28A664',
      strokeHex: '#175B38',
      strokeWidth: 1.9,
      points: [[14, -36], [21, -38], [22, -6], [26, 16], [17, 17], [13, -8]],
      smoothness: 0.22,
    },
    {
      name: 'ScarfGoldTipL',
      fillHex: '#F2C95D',
      strokeHex: '#8A5E18',
      strokeWidth: 1.4,
      points: [[-31, 9], [-38, 13], [-35, 18], [-28, 13]],
      smoothness: 0.16,
    },
    {
      name: 'ScarfTasselL1', fillHex: '#F2C95D', strokeHex: '#8A5E18', strokeWidth: 1.2,
      points: [[-37, 17], [-39, 22], [-35, 22]], smoothness: 0.18,
    },
    {
      name: 'ScarfTasselL2', fillHex: '#F2C95D', strokeHex: '#8A5E18', strokeWidth: 1.2,
      points: [[-32, 16], [-33, 21], [-29, 21]], smoothness: 0.18,
    },
    {
      name: 'ScarfGoldTipR',
      fillHex: '#F2C95D',
      strokeHex: '#8A5E18',
      strokeWidth: 1.4,
      points: [[17, 13], [26, 13], [26, 19], [17, 19]],
      smoothness: 0.16,
    },
    {
      name: 'ScarfTasselR1', fillHex: '#F2C95D', strokeHex: '#8A5E18', strokeWidth: 1.2,
      points: [[18, 19], [17, 24], [21, 24]], smoothness: 0.18,
    },
    {
      name: 'ScarfTasselR2', fillHex: '#F2C95D', strokeHex: '#8A5E18', strokeWidth: 1.2,
      points: [[23, 19], [23, 24], [27, 24]], smoothness: 0.18,
    },
  ],
  pelvisParts: [
    // Layered pleated emerald dhoti center drape + subtle fold lines!
    {
      name: 'DhotiDrape',
      fillHex: '#35B872',
      strokeHex: '#175B38',
      strokeWidth: 2.0,
      points: [[-22, 8], [22, 8], [20, 22], [7, 25], [0, 19], [-7, 25], [-20, 22]],
      smoothness: 0.22,
    },
    {
      name: 'DhotiPleatL', fillHex: '#175B38', strokeHex: '#175B38', strokeWidth: 1.4, closed: false,
      points: [[-10, 10], [-7, 17], [-2, 19]], smoothness: 0.22,
    },
    {
      name: 'DhotiPleatR', fillHex: '#175B38', strokeHex: '#175B38', strokeWidth: 1.4, closed: false,
      points: [[10, 10], [7, 17], [2, 19]], smoothness: 0.22,
    },
  ],
  rightHandProp: [
    // Royal wooden scepter/wand pointing OUTWARD with golden finial tip, gold collar & tassel!
    {
      name: 'ScepterShaft',
      fillHex: '#7A4C2C',
      strokeHex: '#3D2210',
      strokeWidth: 1.8,
      points: [[-2.4, -18], [2.4, -18], [3.0, 28], [-3.0, 28]],
      smoothness: 0.08,
    },
    {
      name: 'ScepterGoldBand',
      fillHex: '#F5C954',
      strokeHex: '#8A5D12',
      strokeWidth: 1.4,
      points: [[-4.2, 22], [4.2, 22], [4.2, 26], [-4.2, 26]],
      smoothness: 0.12,
    },
    {
      name: 'ScepterGoldTip',
      fillHex: '#F5C954',
      strokeHex: '#8A5D12',
      strokeWidth: 1.8,
      points: [[0, 44], [6.8, 36], [5.2, 26], [-5.2, 26], [-6.8, 36]],
      smoothness: 0.24,
    },
    {
      name: 'ScepterTassel',
      fillHex: '#EBC258',
      strokeHex: '#8A5D12',
      strokeWidth: 1.5,
      points: [[2.5, 10], [11, 2], [13, -7], [6, -8], [4, 2]],
      smoothness: 0.22,
    },
  ],
  leftHandProp: [],
  shoeParts: [
    // Curled-tip emerald royal Mojari slippers with gold trim!
    {
      name: 'MojariShoe',
      fillHex: '#2AA362',
      strokeHex: '#634118',
      strokeWidth: 2.0,
      points: [[-8, 0], [6, 1], [15, 3], [21, -2.5], [18, 8.5], [0, 11], [-9, 8.5]],
      smoothness: 0.24,
    },
    {
      name: 'MojariGoldTrim',
      fillHex: '#F2C95D',
      strokeHex: '#7D5414',
      strokeWidth: 1.3,
      points: [[-8.5, 7.5], [0, 9.8], [17.5, 7.2], [17, 10], [0, 11.8], [-8.8, 9.5]],
      smoothness: 0.20,
    },
  ],
};

export const COZY_GRANDPA_BLUEPRINT: HumanoidVectorBlueprint = {
  name: 'Cozy Puffer-Vest Grandpa',
  role: 'Friendly Storybook Grandpa',
  designNotes: 'Warm bald glossy dome head with bushy ginger eyebrows, round dark-frame glasses, rosy bulbous nose, huge curled ginger handlebar mustache, cream cable-knit sweater with gold star pin, quilted violet puffer vest with front zipper, dark slate cuffed trousers, rainbow socks, and coral-orange Crocs clogs with mint heel straps.',
  personality: 'warm_friendly',
  eyeStyle: 'cartoon_sclera',
  strokeWidth: 2.4,
  inkHex: '#432B24',
  skinHex: '#F3B492',
  eyeIrisHex: '#4A2C22',
  cheekHex: '#EE7B74',
  sleeveHex: '#F6EEDB',
  sleeveCuffHex: '#E8DAC0',
  pantsHex: '#46425E',
  sockHex: '#F59E7A',
  baldHead: true,
  headRx: 29,
  headRy: 28,
  torsoHalfW: 23,
  waistHalfW: 22,
  headBackParts: [],
  headFrontParts: [
    // Subtle friendly forehead wrinkle lines
    {
      name: 'ForeheadLine',
      fillHex: '#C98365',
      strokeHex: '#BA765B',
      strokeWidth: 1.4,
      points: [[-9, -46], [0, -47.5], [9, -46]],
      smoothness: 0.28,
      closed: false,
    },
  ],
  faceParts: [
    // Thick bushy ginger eyebrows
    {
      name: 'BushyBrowL',
      fillHex: '#AD5A2A',
      strokeHex: '#5C2C14',
      strokeWidth: 1.6,
      points: [[-20, -37], [-11.5, -41.5], [-5.5, -38.5], [-6.5, -34.5], [-13, -36.5], [-19.5, -33.8]],
      smoothness: 0.24,
    },
    {
      name: 'BushyBrowR',
      fillHex: '#AD5A2A',
      strokeHex: '#5C2C14',
      strokeWidth: 1.6,
      points: [[5.5, -38.5], [11.5, -41.5], [20, -37], [19.5, -33.8], [13, -36.5], [6.5, -34.5]],
      smoothness: 0.24,
    },
    // Iconic round dark-frame spectacles (stroke-only closed rings, zero opaque fill!)
    {
      name: 'GlassesBridge',
      fillHex: '#3B3046',
      strokeHex: '#3B3046',
      strokeWidth: 2.2,
      points: [[-3.5, -27.5], [0, -28.8], [3.5, -27.5]],
      smoothness: 0.22,
      closed: false,
    },
    {
      name: 'LensL',
      fillHex: '#3B3046',
      strokeHex: '#3B3046',
      strokeWidth: 2.3,
      points: [[-12, -35.8], [-3.8, -27.5], [-12, -19.2], [-20.2, -27.5]],
      smoothness: 0.28,
      closed: true,
      noFill: true,
    },
    {
      name: 'LensR',
      fillHex: '#3B3046',
      strokeHex: '#3B3046',
      strokeWidth: 2.3,
      points: [[12, -35.8], [20.2, -27.5], [12, -19.2], [3.8, -27.5]],
      smoothness: 0.28,
      closed: true,
      noFill: true,
    },
    {
      name: 'TempleL', fillHex: '#3B3046', strokeHex: '#3B3046', strokeWidth: 2.0,
      points: [[-20.2, -27.5], [-28.5, -26.5]], closed: false,
    },
    {
      name: 'TempleR', fillHex: '#3B3046', strokeHex: '#3B3046', strokeWidth: 2.0,
      points: [[20.2, -27.5], [28.5, -26.5]], closed: false,
    },
    // Cute round rosy nose sitting right between glasses & mustache!
    {
      name: 'RosyNose',
      fillHex: '#EA8470',
      strokeHex: '#7A3E32',
      strokeWidth: 1.8,
      points: [[0, -26.5], [7.5, -22.5], [5.8, -17.5], [0, -16.5], [-5.8, -17.5], [-7.5, -22.5]],
      smoothness: 0.28,
    },
  ],
  mustacheParts: [
    // GIANT fluffy curled ginger handlebar mustache!
    {
      name: 'GingerStacheL',
      fillHex: '#C26733',
      strokeHex: '#5A2B14',
      strokeWidth: 2.1,
      points: [[1, -18.5], [-10, -21], [-24, -18.5], [-38, -16.5], [-46, -24.5], [-42, -12], [-28, -7.2], [-10, -9.8], [1, -12.5]],
      smoothness: 0.25,
    },
    {
      name: 'GingerStacheR',
      fillHex: '#C26733',
      strokeHex: '#5A2B14',
      strokeWidth: 2.1,
      points: [[-1, -18.5], [10, -21], [24, -18.5], [38, -16.5], [46, -24.5], [42, -12], [28, -7.2], [10, -9.8], [-1, -12.5]],
      smoothness: 0.25,
    },
  ],
  torsoBackParts: [],
  torsoFrontParts: [
    // Cozy cream cable-knit sweater underneath + ribbed collar
    {
      name: 'CreamSweater',
      fillHex: '#F7EFE0',
      strokeHex: '#5E493A',
      strokeWidth: 2.3,
      points: [[-15, -42], [0, -39], [15, -42], [23, -24], [22, 12], [0, 16], [-22, 12], [-23, -24]],
      smoothness: 0.18,
    },
    {
      name: 'SweaterNeckRib',
      fillHex: '#ECE0CA',
      strokeHex: '#5E493A',
      strokeWidth: 1.6,
      points: [[-9.5, -42], [0, -36.5], [9.5, -42], [8, -36], [0, -32.5], [-8, -36]],
      smoothness: 0.22,
    },
    // Little golden star pin on chest!
    {
      name: 'StarPin',
      fillHex: '#F5CB5C',
      strokeHex: '#7A541C',
      strokeWidth: 1.4,
      points: [[4, -27], [6, -23], [9.5, -22.5], [7, -19.5], [7.8, -16], [4, -18], [0.5, -16], [1.2, -19.5], [-1.5, -22.5], [2, -23]],
      smoothness: 0.08,
    },
    // Quilted Violet Puffer Vest (Left & Right Puffy Panels + Silver Zipper Pull!)
    {
      name: 'VestPanelL',
      fillHex: '#8064DF',
      strokeHex: '#3B2C6E',
      strokeWidth: 2.3,
      points: [[-20, -41], [-9, -39], [-6, -12], [-7.5, 13], [-24, 11], [-26, -15]],
      smoothness: 0.20,
    },
    {
      name: 'VestPanelR',
      fillHex: '#8064DF',
      strokeHex: '#3B2C6E',
      strokeWidth: 2.3,
      points: [[9, -39], [20, -41], [26, -15], [24, 11], [7.5, 13], [6, -12]],
      smoothness: 0.20,
    },
    {
      name: 'ZipperPull',
      fillHex: '#CBD5E1',
      strokeHex: '#3B2C6E',
      strokeWidth: 1.3,
      points: [[-6.5, 11], [-4.5, 11], [-4.5, 16], [-6.5, 16]],
      smoothness: 0.14,
    },
    // Puffer quilt stitch seams
    {
      name: 'QuiltL1', fillHex: '#3B2C6E', strokeHex: '#3B2C6E', strokeWidth: 1.7, closed: false,
      points: [[-24.5, -24], [-16, -22.5], [-7.5, -23.5]], smoothness: 0.22,
    },
    {
      name: 'QuiltL2', fillHex: '#3B2C6E', strokeHex: '#3B2C6E', strokeWidth: 1.7, closed: false,
      points: [[-25, -7], [-16, -5.5], [-7, -6.5]], smoothness: 0.22,
    },
    {
      name: 'QuiltR1', fillHex: '#3B2C6E', strokeHex: '#3B2C6E', strokeWidth: 1.7, closed: false,
      points: [[7.5, -23.5], [16, -22.5], [24.5, -24]], smoothness: 0.22,
    },
    {
      name: 'QuiltR2', fillHex: '#3B2C6E', strokeHex: '#3B2C6E', strokeWidth: 1.7, closed: false,
      points: [[7, -6.5], [16, -5.5], [25, -7]], smoothness: 0.22,
    },
  ],
  pelvisParts: [],
  rightHandProp: [],
  leftHandProp: [],
  shoeParts: [
    // Rainbow sock stripe peeking above coral Crocs + Iconic Coral Crocs Clogs with Mint Heel Strap & Ventilation Dots!
    {
      name: 'RainbowSockTop',
      fillHex: '#F9D65C',
      strokeHex: '#5C2C20',
      strokeWidth: 1.5,
      points: [[-5.8, -5.2], [5.8, -5.2], [5.8, -1.2], [-5.8, -1.2]],
      smoothness: 0.12,
    },
    {
      name: 'RainbowSockStripe',
      fillHex: '#76D7C4',
      strokeHex: '#2C694D',
      strokeWidth: 1.2,
      points: [[-5.8, -2.5], [5.8, -2.5], [5.8, 0.5], [-5.8, 0.5]],
      smoothness: 0.10,
    },
    {
      name: 'CrocsUpper',
      fillHex: '#EF795B',
      strokeHex: '#5C2C20',
      strokeWidth: 2.2,
      points: [[-9, 1], [6, 0.5], [16, 4], [17, 10.5], [0, 11.5], [-10, 9.5]],
      smoothness: 0.24,
    },
    {
      name: 'CrocsVent1', fillHex: '#8E3E2E', strokeWidth: 0,
      points: [[6, 3.2], [8.2, 3.2], [8.2, 5.2], [6, 5.2]], smoothness: 0.30,
    },
    {
      name: 'CrocsVent2', fillHex: '#8E3E2E', strokeWidth: 0,
      points: [[10.5, 4.6], [12.5, 4.6], [12.5, 6.4], [10.5, 6.4]], smoothness: 0.30,
    },
    {
      name: 'CrocsMintStrap',
      fillHex: '#84DCB4',
      strokeHex: '#2C694D',
      strokeWidth: 1.7,
      points: [[-9.5, 2], [-3, -1.5], [1, 3], [-2, 6], [-9.5, 5.5]],
      smoothness: 0.22,
    },
    {
      name: 'CrocsSole',
      fillHex: '#FAF3E8',
      strokeHex: '#5C2C20',
      strokeWidth: 1.7,
      points: [[-9.8, 8.8], [0, 10.5], [17, 9.2], [16.5, 12.2], [0, 13.0], [-9.6, 11.4]],
      smoothness: 0.18,
    },
  ],
};
