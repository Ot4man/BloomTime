import { ChangeDetectionStrategy, Component } from '@angular/core';
import { IsoGardenWorld } from '../components/iso/iso-garden-world';

@Component({
  selector: 'app-garden-page',
  imports: [IsoGardenWorld],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-iso-garden-world />`,
})
export class GardenPage {}
