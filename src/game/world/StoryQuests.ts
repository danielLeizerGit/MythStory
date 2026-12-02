import { CharacterSave } from '../types';

export interface ChronicleChapterDef {
  id: string;
  chapterNum: number;
  title: string;
  eventKey: string;
  stageNum: number;
  mapId: string;
  objective: string;
  hint: string;
  storyExcerpt: string;
  rewardSummary?: string;
}

/**
 * World-Event Plot Chronicle I: THE GREAT DELUGE (Biblical Flood — 15 Linked Stages)
 * Purely driven by world events unfolding across the Water World — NO "kill X / collect Y" quests!
 */
export const DELUGE_CHRONICLE: ChronicleChapterDef[] = [
  {
    id: 'ch1_noah_call',
    chapterNum: 1,
    title: 'Omen of the Gathering Waters',
    eventKey: 'ev_noah_call',
    stageNum: 1,
    mapId: 'flood_stage_1',
    objective: 'Enter Deluge I: Valley of Gopher Wood and speak with Noah as the first storm clouds darken the sky.',
    hint: 'Use the Great Deluge portal in Sanctum of Helios / your Homeland (or World Map [M]), then press [F] by Noah.',
    storyExcerpt: 'Dark storm clouds gather over the cedar valley where Noah builds the Great Ark before the fountains of the deep break open.',
    rewardSummary: '+35 EXP • +40c',
  },
  {
    id: 'ch2_valley_bell',
    chapterNum: 2,
    title: 'The Valley Warning Bell',
    eventKey: 'ev_valley_bell',
    stageNum: 2,
    mapId: 'flood_stage_2',
    objective: 'Advance to Deluge II: The Gathering Road and sound the Ancient Valley Bell [F] to warn the valley before the rains fall.',
    hint: 'Travel through the eastern portal into Deluge II and press [F] beside the hanging bronze Valley Bell.',
    storyExcerpt: 'Pairs of creatures hurry down the terraced road toward the Ark as distant thunder rumbles across the horizon.',
    rewardSummary: '+55 EXP • +55c',
  },
  {
    id: 'ch3_ark_hatch',
    chapterNum: 3,
    title: 'Sealing the Great Ark',
    eventKey: 'ev_ark_hatch',
    stageNum: 3,
    mapId: 'flood_stage_3',
    objective: 'Climb the scaffolding of Deluge III: The Ark’s Timber Ramp and seal the Pitch-Caulked Ark Hatch [F] as torrential rain begins!',
    hint: 'Climb the rope ladders up the Ark ramp in Deluge III and interact [F] with the glowing Ark Hatch.',
    storyExcerpt: 'The heavens open and heavy sheets of rain hammer the cedar hull — sealing the lower hatch keeps the Ark watertight as the flood surges.',
    rewardSummary: '+75 EXP • +75c',
  },
  {
    id: 'ch4_ark_deck',
    chapterNum: 4,
    title: 'Adrift on the Rising Flood',
    eventKey: 'ev_ark_deck',
    stageNum: 7,
    mapId: 'flood_stage_7',
    objective: 'Brave the flooded outskirts (Deluge IV–VI) and reach Deluge VII: Deck of the Great Ark to speak with Noah at sea!',
    hint: 'Cross the rising floodwaters through Stages IV, V & VI to reach the safe Ark Deck in Stage VII and talk [F] to Noah.',
    storyExcerpt: 'For forty days and forty nights the waters rise above hill and valley until only the drifting timbers and the Great Ark remain.',
    rewardSummary: '+130 EXP • +1s',
  },
  {
    id: 'ch5_storm_beacon',
    chapterNum: 5,
    title: 'Light in the Submerged Grotto',
    eventKey: 'ev_storm_beacon',
    stageNum: 9,
    mapId: 'flood_stage_9',
    objective: 'Dive into the Underground Underwater Caverns (Deluge VIII–IX) and ignite the Submerged Sea-Beacon [F] in Deluge IX!',
    hint: 'Swim freely with [↑/Space] & [↓] through the underwater caverns to the high brazier in Deluge IX and press [F].',
    storyExcerpt: 'Beneath the waves lie sunken underground aqueducts and glowing coral grottos — only the sea-beacon can light the trench to the Great Leviathan.',
    rewardSummary: '+180 EXP • +1s 50c',
  },
  {
    id: 'ch6_dove_release',
    chapterNum: 6,
    title: 'Flight of the White Dove',
    eventKey: 'ev_dove_release',
    stageNum: 13,
    mapId: 'flood_stage_13',
    objective: 'Brave the Great Leviathan Whale’s Lair (Deluge X–XII), resurface into Deluge XIII, and release the White Dove [F]!',
    hint: 'Swim past the colossal Leviathan Whale in Deluge XII to resurface in Deluge XIII and press [F] at the Dove Shrine.',
    storyExcerpt: 'Having braved the primordial Leviathan beneath the deep, a clearing wind breaks the storm and the White Dove flies out searching for dry land.',
    rewardSummary: '+250 EXP • +2s',
  },
  {
    id: 'ch7_covenant_rainbow',
    chapterNum: 7,
    title: 'The Rainbow Covenant on Mount Ararat',
    eventKey: 'ev_covenant_rainbow',
    stageNum: 15,
    mapId: 'flood_stage_15',
    objective: 'Ascend the Olive Leaf Crags (Deluge XIV) to Deluge XV: Summit of Mount Ararat and witness the Covenant Altar [F] beneath the Rainbow!',
    hint: 'Climb to the sunlit peak of Deluge XV and activate the Covenant Altar [F] beside Noah to claim the Deluge Relic & Grimoire!',
    storyExcerpt: 'The Great Ark comes to rest on Mount Ararat, a fresh olive leaf blooms, and a radiant rainbow spans the heavens as an eternal promise.',
    rewardSummary: '📘 Grimoire: Deluge Tide • 🌈 Covenant Rainbow Mantle • +450 EXP • +3s',
  },
];

export function getActiveDelugeChapter(char: CharacterSave): ChronicleChapterDef | null {
  const done = char.storyEventsCompleted ?? [];
  for (const ch of DELUGE_CHRONICLE) {
    if (!done.includes(ch.eventKey)) return ch;
  }
  return null;
}

export function getCompletedDelugeCount(char: CharacterSave): number {
  const done = char.storyEventsCompleted ?? [];
  return DELUGE_CHRONICLE.filter((ch) => done.includes(ch.eventKey)).length;
}
