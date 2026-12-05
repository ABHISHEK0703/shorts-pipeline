// Ready-made costumes for the toon cast. Use: {...COSTUMES.doctor, hair: '#3a2a22'} and tweak colours per episode.
// Every costume works standing AND sitting (skirts/dresses draw a lap when seated, coats end at the lap).
import type {Outfit} from './lib/toon';

const SKIN = '#fcf8f3';
const base = (o: Partial<Outfit>): Outfit => ({skin: SKIN, jacket: '#5d86c9', pants: '#3b3f52', boots: '#2b2026', hat: 'hair', hair: '#3a2a22', ...o});

export const COSTUMES = {
  // everyday
  dad: base({jacket: '#d98a3a', pants: '#3b3f52', boots: '#3a2a22', moustache: '#4a3328', build: 'stout', hair: '#4a3328'}),
  mom: base({jacket: '#e57aa0', skirt: '#5a4f7a', pants: '#5a4f7a', boots: '#5a3b2a', hair: '#5a3b2a', hairStyle: 'bun'}),
  teen_boy: base({jacket: '#33303f', pants: '#4f6fa8', boots: '#e9e4da', hair: '#1f1a24', build: 'kid'}),
  schoolgirl: base({jacket: '#ffffff', collar: '#ffffff', tie: '#d9483b', skirt: '#2f4a8a', pants: '#f4d9c8', boots: '#2b2026', hair: '#8a4b2e', hairStyle: 'pigtails', build: 'kid'}),
  schoolboy: base({jacket: '#ffffff', collar: '#ffffff', tie: '#d9483b', pants: '#2f4a8a', hair: '#2b2026', build: 'kid'}),
  grandma: base({jacket: '#9a6ac0', dress: '#9a6ac0', pants: '#9a6ac0', hair: '#d8d4dc', hairStyle: 'bun', glasses: '#2b2026', boots: '#5a3b2a'}),
  grandpa: base({jacket: '#a89a7a', pants: '#5a5446', hair: '#d8d4dc', hairStyle: 'bald', moustache: '#d8d4dc', glasses: '#2b2026', build: 'stout'}),
  woman_long_hair: base({jacket: '#4f9a86', pants: '#2f2a4a', hair: '#2b2026', hairStyle: 'long'}),
  // work
  doctor: base({jacket: '#7fb5e0', collar: '#ffffff', tie: '#2f4a8a', coat: '#f7f7f2', pants: '#3b3f52', glasses: '#2b2026'}),
  nurse: base({jacket: '#6fc2b0', pants: '#6fc2b0', boots: '#ffffff', hair: '#3a2a22', hairStyle: 'ponytail'}),
  scientist: base({jacket: '#c9d7e8', coat: '#f7f7f2', pants: '#3b3440', hair: '#e9e4da', hairStyle: 'curly', glasses: '#2b2026'}),
  therapist: base({jacket: '#7a5ac9', pants: '#3b3440', hair: '#3a2a22', hairStyle: 'bun', glasses: '#2b2026'}),
  office_man: base({jacket: '#3b4a6a', collar: '#ffffff', tie: '#c2314a', pants: '#3b4a6a', boots: '#1f1a24'}),
  office_woman: base({jacket: '#3b4a6a', collar: '#ffffff', skirt: '#3b4a6a', pants: '#f4d9c8', boots: '#1f1a24', hair: '#5a3b2a', hairStyle: 'bob'}),
  ceo: base({jacket: '#1f2230', collar: '#ffffff', tie: '#e8b93a', pants: '#1f2230', boots: '#1f1a24', hair: '#9a9aa6', build: 'stout'}),
  teacher: base({jacket: '#a86b3f', collar: '#ffffff', pants: '#4a4f5a', glasses: '#2b2026', beard: '#5a4636', hair: '#5a4636'}),
  chef: base({jacket: '#fbfbf7', buttons: '#2b2026', pants: '#2b2026', hat: 'chef', moustache: '#2b2026'}),
  builder: base({jacket: '#f08a2a', pants: '#3f5a8a', boots: '#7a4a2a', hat: 'hardhat', cap: '#f2c230'}),
  farmer: base({jacket: '#5d86c9', pants: '#6a5a3a', boots: '#4a3328', hat: 'cap', cap: '#c8a24a', beard: '#6a4a33'}),
  // uniforms
  police: base({jacket: '#2c3550', collar: '#2c3550', tie: '#1d1b22', pants: '#2c3550', boots: '#16171b', hat: 'peaked', cap: '#2c3550', buttons: '#e8c45a'}),
  pilot: base({jacket: '#1f2a44', collar: '#ffffff', tie: '#1d1b22', pants: '#1f2a44', boots: '#16171b', hat: 'peaked', cap: '#1f2a44', buttons: '#e8c45a'}),
  rail_worker: base({jacket: '#2f8f7f', collar: '#ffffff', tie: '#d9483b', pants: '#4a3a30', boots: '#3a2a22', hat: 'cap', cap: '#3f5f9a', hair: '#5a3b2a'}),
  train_driver: base({jacket: '#3a4a6a', pants: '#3a4a6a', hat: 'cap', cap: '#3a4a6a', moustache: '#4a3328', build: 'stout'}),
  soldier_ww2: base({jacket: '#6f7346', pants: '#6f7346', boots: '#3a2a22', hat: 'hardhat', cap: '#5d6140', belt: '#4a3a2a'}),
  officer_ww2: base({jacket: '#6a6a4a', collar: '#e8e2cc', tie: '#4a4a32', pants: '#5a5a3e', boots: '#2b2026', hat: 'peaked', cap: '#5a5a3e', moustache: '#4a3328', buttons: '#e8c45a'}),
  king: base({jacket: '#a8283a', coat: '#7a1a2a', pants: '#e8d6a8', boots: '#5a2a1a', beard: '#8a6a4a', build: 'stout', buttons: '#e8c45a'}),
  artist: base({jacket: '#e57a5a', pants: '#3b3440', hat: 'beret', cap: '#2b2026', moustache: '#2b2026'}),
} satisfies Record<string, Outfit>;

export type CostumeName = keyof typeof COSTUMES;
