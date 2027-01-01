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
    return await this.preload(night) ? night : day;
  }

  async preloadDay(communityCampus: boolean): Promise<void> {
    if (!await this.preload(this.dayPath(communityCampus))) {
      throw new Error('The garden background could not load. Please try again.');
    }
  }

  private preload(path: string): Promise<boolean> {
    let ready = this.cached.get(path);
    if (!ready) {
      const image = new Image();
      image.src = path;
      ready = image.decode().then(() => true, () => {
        this.cached.delete(path);
        return false;
      });
      this.cached.set(path, ready);
    }
    return ready;
  }
}
