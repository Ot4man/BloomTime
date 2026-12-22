import { ChangeDetectionStrategy, Component } from '@angular/core';
import {
  CAMPUS_ASPECT_HEIGHT,
  CAMPUS_ASPECT_WIDTH,
  CAMPUS_IMAGE_PATH,
} from '../../core/campus-garden';

@Component({
  selector: 'app-campus-background',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <img
      [src]="imagePath"
      [attr.width]="width"
      [attr.height]="height"
      alt="Isometric illustration of the YouCode Youssoufia campus with astronaut mural, glass tower, and surrounding green lawns"
      referrerpolicy="no-referrer"
      draggable="false"
      class="pointer-events-none block h-full w-full select-none object-contain"
    />
  `,
})
export class CampusBackground {
  protected readonly imagePath = CAMPUS_IMAGE_PATH;
  protected readonly width = CAMPUS_ASPECT_WIDTH;
  protected readonly height = CAMPUS_ASPECT_HEIGHT;
}
