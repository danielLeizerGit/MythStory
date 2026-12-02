export type TutorialEvent =
  | 'moved'
  | 'jumped'
  | 'climbed'
  | 'talked_npc'
  | 'killed_monster'
  | 'loot_or_potion'
  | 'opened_map';

export interface TutorialStepDef {
  index: number;
  title: string;
  instruction: string;
  keys: string[];
  hint: string;
}

export const TUTORIAL_STEPS: TutorialStepDef[] = [
  {
    index: 0,
    title: 'Explore Your Homeland',
    instruction: 'Move left or right to stroll through your ancient homeland city.',
    keys: ['← →', 'A / D'],
    hint: 'Walk a short distance to continue',
  },
  {
    index: 1,
    title: 'Jump & Climb Ropes',
    instruction: 'Leap onto ledges and climb the rope ladder up to the terrace.',
    keys: ['Space / Alt', '↑ / W'],
    hint: 'Press Space/Alt to jump, then ↑ on a ladder',
  },
  {
    index: 2,
    title: 'Meet Your Homeland Elder',
    instruction: 'Approach your town Mentor in the plaza and talk to them for a starter gift.',
    keys: ['F', 'Click NPC'],
    hint: 'Press F near the Mentor or click directly on them',
  },
  {
    index: 3,
    title: 'First Battle in the Courtyard',
    instruction: 'Walk east to the Training Courtyard and defeat 2 monsters using Strike or your Faith Skill!',
    keys: ['Ctrl / X', '1'],
    hint: 'Strike with Ctrl/X or cast your Faith Skill with 1',
  },
  {
    index: 4,
    title: 'Loot [Z] & Equipment [I]',
    instruction: 'Coins auto-collect! Press Z to pick up dropped items, then open your Bag [I] to equip gear or use potions [Q].',
    keys: ['Z', 'I', 'Q'],
    hint: 'Press Z near a dropped item, open Bag [I], or drink a potion [Q]',
  },
  {
    index: 5,
    title: 'World Map & Sky Cycles',
    instruction: 'Open the Illustrated World Map! Notice the Sundial Clock & Weather above — they change monsters & skill power.',
    keys: ['M'],
    hint: 'Press M (or click World Map) to graduate!',
  },
];

export const TUTORIAL_COMPLETE_STEP = TUTORIAL_STEPS.length;
