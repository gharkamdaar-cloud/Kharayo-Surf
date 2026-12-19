import type { CharacterId } from './types';
import rabbitImg from '../assets/images/char_rabbit_portrait.jpg';
import mouseImg from '../assets/images/char_mouse_1797700662726.jpg';
import catImg from '../assets/images/char_cat_1797700662702.jpg';
import penguinImg from '../assets/images/char_penguin_1797700663499.jpg';
import dogImg from '../assets/images/char_dog_1797700664263.jpg';
import cowImg from '../assets/images/char_cow_1797700663129.jpg';
import redPandaImg from '../assets/images/char_red_panda_1797700663452.jpg';

export const CHARACTER_IMAGES: Record<CharacterId, string> = {
  rabbit: rabbitImg,
  mouse: mouseImg,
  cat: catImg,
  penguin: penguinImg,
  dog: dogImg,
  cow: cowImg,
  red_panda: redPandaImg,
};
