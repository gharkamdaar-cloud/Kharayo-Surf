import type { BiomeType } from './types';
import lakeImg from '../assets/images/loc_phewa_lake_1797583108942.jpg';
import cityImg from '../assets/images/main_city_skyline_1797591434455.jpg';
import chinaImg from '../assets/images/loc_china_palace_1797583110206.jpg';
import indiaImg from '../assets/images/loc_india_jaipur_taj_1797583130878.jpg';
import americaImg from '../assets/images/loc_america_route66_1797583131518.jpg';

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
