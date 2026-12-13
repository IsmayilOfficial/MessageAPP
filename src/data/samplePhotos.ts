import coffeeDeskPhoto from '../assets/images/photo_coffee_desk_1797187169077.jpg';
import eveningParkPhoto from '../assets/images/photo_evening_park_1797187168196.jpg';
import sunsetCoastPhoto from '../assets/images/photo_sunset_coast_1797187170284.jpg';
import tartuRiverPhoto from '../assets/images/photo_tartu_river_1797187169039.jpg';
import { PhotoAttachment } from '../types/messages';

export interface SamplePhoto extends PhotoAttachment {
  id: string;
  label: string;
}

export const samplePhotos: SamplePhoto[] = [
  {
    id: 'tartu-river',
    label: 'Tartu riverside',
    url: tartuRiverPhoto,
    alt: 'Cobblestone riverside walkway in Tartu at golden hour',
  },
  {
    id: 'coffee-desk',
    label: 'Morning coffee',
    url: coffeeDeskPhoto,
    alt: 'Latte cup next to a notebook on a sunlit wooden table',
  },
  {
    id: 'sunset-coast',
    label: 'Coastal sunset',
    url: sunsetCoastPhoto,
    alt: 'Calm wooden pier overlooking the water at sunset',
  },
  {
    id: 'evening-park',
    label: 'Evening park',
    url: eveningParkPhoto,
    alt: 'Leafy park path lit by warm streetlamps at dusk',
  },
];
