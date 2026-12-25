import type { CharacterPreset, CharacterSettings, DeviceType, HairStyle } from '../types';

export const PRESETS: { id: CharacterPreset; name: string; settings: Omit<CharacterSettings, 'device'> }[] = [
  {
    id: 'grandpa', name: 'คุณตานักผจญภัย',
    settings: { preset: 'grandpa', gender: 'male', hairStyle: 'bald', hairColor: '#E3E3E3', shirtColor: '#2F855A', pantsColor: '#A66B3F', skinTone: '#F1C6A0', glasses: true, mustache: true, backpack: false, cape: true },
  },
  {
    id: 'grandma', name: 'คุณยายนักผจญภัย',
    settings: { preset: 'grandma', gender: 'female', hairStyle: 'bun', hairColor: '#ECECEC', shirtColor: '#FFF5DF', pantsColor: '#2F855A', skinTone: '#EFC09A', glasses: true, mustache: false, backpack: false, cape: false },
  },
  {
    id: 'middleMan', name: 'ชายวัยกลางคน',
    settings: { preset: 'middleMan', gender: 'male', hairStyle: 'short', hairColor: '#4A4040', shirtColor: '#6FB6DB', pantsColor: '#3D4A66', skinTone: '#D9A77E', glasses: false, mustache: false, backpack: false, cape: false },
  },
  {
    id: 'middleWoman', name: 'หญิงวัยกลางคน',
    settings: { preset: 'middleWoman', gender: 'female', hairStyle: 'long', hairColor: '#3B2A25', shirtColor: '#FFC857', pantsColor: '#A66B3F', skinTone: '#E8B48C', glasses: false, mustache: false, backpack: false, cape: true },
  },
  {
    id: 'traveler', name: 'นักเดินทางวัยทำงาน',
    settings: { preset: 'traveler', gender: 'male', hairStyle: 'hat', hairColor: '#2B2320', shirtColor: '#48A673', pantsColor: '#7D6A4F', skinTone: '#E0AC85', glasses: false, mustache: false, backpack: true, cape: true },
  },
  {
    id: 'workingWoman', name: 'หญิงวัยทำงาน',
    settings: { preset: 'workingWoman', gender: 'female', hairStyle: 'ponytail', hairColor: '#2E211C', shirtColor: '#A7E8C3', pantsColor: '#3D4A66', skinTone: '#F0C4A0', glasses: false, mustache: false, backpack: true, cape: false },
  },
];

export const DEVICES: { id: DeviceType; name: string; en: string }[] = [
  { id: 'independent', name: 'เดินได้เอง', en: 'Independent Walking' },
  { id: 'cane', name: 'ไม้เท้า', en: 'Single Cane' },
  { id: 'quadCane', name: 'ไม้เท้าสี่ขา', en: 'Quad Cane' },
  { id: 'walker', name: 'โครงช่วยเดิน', en: 'Walker' },
  { id: 'wheelchair', name: 'รถเข็น', en: 'Wheelchair' },
];

export const HAIR_STYLES: { id: HairStyle; name: string }[] = [
  { id: 'bald', name: 'ผมบาง' },
  { id: 'short', name: 'ผมสั้น' },
  { id: 'bun', name: 'มวยผม' },
  { id: 'long', name: 'ผมยาว' },
  { id: 'ponytail', name: 'หางม้า' },
  { id: 'hat', name: 'หมวกนักผจญภัย' },
  { id: 'conehat', name: 'หมวกงอบ' },
  { id: 'none', name: 'ศีรษะโล้น' },
];

export const SHIRT_COLORS = ['#2F855A', '#48A673', '#A7E8C3', '#FFF5DF', '#FFC857', '#6FB6DB', '#E8A0BF', '#A66B3F'];
export const PANTS_COLORS = ['#A66B3F', '#7D6A4F', '#3D4A66', '#2F855A', '#555B6E', '#C9B79C'];
export const HAIR_COLORS = ['#ECECEC', '#B9B9B9', '#4A4040', '#2B2320', '#6B4430'];
export const SKIN_TONES = ['#F6D3B3', '#F1C6A0', '#E8B48C', '#D9A77E', '#B98260'];

export function defaultCharacter(): CharacterSettings {
  return { ...PRESETS[0].settings, device: 'independent' };
}

export function presetName(id: CharacterPreset) {
  return PRESETS.find((p) => p.id === id)?.name ?? '';
}

export function deviceName(id: DeviceType) {
  return DEVICES.find((d) => d.id === id)?.name ?? '';
}
