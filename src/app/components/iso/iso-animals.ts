import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { createRoaming, type AnimalPose } from '../../core/animal-roaming';
import { AnimalSprite } from './animal-sprite';
import type { PlacedAnimal } from '../../core/bloomtime-data.service';
import { gridToScreen, type IsoBasis, type IsoTile } from '../../core/isometric-world';

@Component({
  selector: 'app-iso-animals',
  imports: [AnimalSprite],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (sprite of sprites(); track sprite.animal.id) {
      <button type="button" class="absolute cursor-pointer border-0 bg-transparent p-0"
        [style.left.px]="sprite.point.x" [style.top.px]="sprite.point.y"
        [style.width.px]="width()" [style.zIndex]="sprite.depth"
        [style.transform]="sprite.anchor"
        [attr.aria-label]="(sprite.animal.customName || sprite.animal.name) + ' · ' + sprite.animal.ownerName"
        [attr.aria-pressed]="selectedId() === sprite.animal.id"
        (pointerdown)="$event.stopPropagation()" (pointerup)="$event.stopPropagation()"
        (click)="inspect.emit(sprite.animal)">
        <app-animal-sprite [species]="sprite.animal.itemId" [pose]="sprite.pose" />
      </button>
    }
  `,
  styles: `
    button[aria-pressed=true] app-animal-sprite { filter: drop-shadow(0 0 4px white); }
  `,
})
export class IsoAnimals {
  readonly animals = input.required<PlacedAnimal[]>();
  readonly tiles = input.required<IsoTile[]>();
  readonly cols = input.required<number>();
  readonly basis = input.required<IsoBasis>();
  readonly width = input.required<number>();
  readonly selectedId = input<number | null>(null);
  readonly inspect = output<PlacedAnimal>();
  private readonly poses = signal<AnimalPose[]>([]);

  protected readonly sprites = computed(() => this.animals().map((animal, index) => {
    const pose = this.poses()[index] ?? {
      row: animal.gridRow, col: animal.gridCol, state: 'idle', facing: 1,
    };
    return {
      animal, pose,
      point: gridToScreen(pose.row, pose.col, this.basis()),
      depth: Math.round((pose.row + pose.col) * 10) + 100,
      anchor: `translate(-${animal.anchorX * 100}%, -${animal.anchorY * 100}%)`,
    };
  }));

  constructor() {
    effect(onCleanup => {
      const animals = this.animals();
      this.poses.set([]);
      if (!animals.length || typeof window === 'undefined' || !window.requestAnimationFrame) return;
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)');
      const sample = createRoaming(animals, this.tiles(), this.cols());
      let frame = 0;
      let last = 0;
      const tick = (now: number) => {
        if (now - last >= 40) {
          this.poses.set(sample(Date.now()));
          last = now;
        }
        frame = window.requestAnimationFrame(tick);
      };
      const restart = () => {
        window.cancelAnimationFrame(frame);
        this.poses.set(reduced?.matches ? [] : sample(Date.now()));
        if (!reduced?.matches) frame = window.requestAnimationFrame(tick);
      };
      restart();
      reduced?.addEventListener('change', restart);
      onCleanup(() => {
        window.cancelAnimationFrame(frame);
        reduced?.removeEventListener('change', restart);
      });
    });
  }
}
