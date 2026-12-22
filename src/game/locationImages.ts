import type { BiomeType } from './types';
import lakeImg from '../assets/images/loc_phewa_lake.webp';
import cityImg from '../assets/images/loc_main_city.webp';
import chinaImg from '../assets/images/loc_china_palace.webp';
import indiaImg from '../assets/images/loc_india_jaipur.webp';
import americaImg from '../assets/images/loc_america_route66.webp';

export const LOCATION_IMAGES: Record<BiomeType, string> = {
  lake: lakeImg,
  city: cityImg,
  pokhara: lakeImg,
  everest: lakeImg,
  mustang: lakeImg,
  chitwan: lakeImg,
  lumbini: lakeImg,
  kathmandu: cityImg,
  china: chinaImg,
  india: indiaImg,
  america: americaImg,
};

let locationsPreloaded = false;

export function preloadLocationImages(): void {
  if (locationsPreloaded || typeof Image === 'undefined') return;
  locationsPreloaded = true;
  for (const url of new Set(Object.values(LOCATION_IMAGES))) {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
  }
}
