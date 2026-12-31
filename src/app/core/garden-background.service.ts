import { Injectable } from '@angular/core';
import { PERSONAL_GARDEN_IMAGE_PATH, YOUCODE_GARDEN_IMAGE_PATH } from './isometric-world';

export const PERSONAL_NIGHT_IMAGE_PATH = '/assets/gardens/personal-night.jpeg';
export const YOUCODE_NIGHT_IMAGE_PATH = '/assets/gardens/youcode-night.jpeg';

@Injectable({ providedIn: 'root' })
export class GardenBackgroundService {
  private readonly cached = new Map<string, Promise<boolean>>();

  dayPath(communityCampus: boolean): string {
    return communityCampus ? YOUCODE_GARDEN_IMAGE_PATH : PERSONAL_GARDEN_IMAGE_PATH;
  }

  async path(communityCampus: boolean, dark: boolean): Promise<string> {
    const day = this.dayPath(communityCampus);
    if (!dark) return day;
    const night = communityCampus ? YOUCODE_NIGHT_IMAGE_PATH : PERSONAL_NIGHT_IMAGE_PATH;
    let ready = this.cached.get(night);
    if (!ready) {
      const image = new Image();
      image.src = night;
      ready = image.decode().then(() => true, () => false);
      this.cached.set(night, ready);
    }
    return await ready ? night : day;
  }
}
