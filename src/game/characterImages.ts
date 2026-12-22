import type { CharacterId } from './types';
import rabbitImg from '../assets/images/char_rabbit.webp';
import mouseImg from '../assets/images/char_mouse.webp';
import catImg from '../assets/images/char_cat.webp';
import penguinImg from '../assets/images/char_penguin.webp';
import dogImg from '../assets/images/char_dog.webp';
import cowImg from '../assets/images/char_cow.webp';
import redPandaImg from '../assets/images/char_red_panda.webp';

export const CHARACTER_IMAGES: Record<CharacterId, string> = {
  rabbit: rabbitImg,
  mouse: mouseImg,
  cat: catImg,
  penguin: penguinImg,
  dog: dogImg,
  cow: cowImg,
  red_panda: redPandaImg,
};

let charactersPreloaded = false;

export function preloadCharacterImages(): void {
  if (charactersPreloaded || typeof Image === 'undefined') return;
  charactersPreloaded = true;
  for (const url of new Set(Object.values(CHARACTER_IMAGES))) {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
  }
}
