import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { AnimalPose } from '../../core/animal-roaming';

const coats: Record<string, string> = {
  duck: '#ffda61', rabbit: '#fff6e5', cat: '#ffa532', dog: '#ddb17b', fox: '#f57942', deer: '#bd8756',
};

@Component({
  selector: 'app-animal-sprite',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <svg viewBox="0 0 120 120" class="block w-full" aria-hidden="true">
      <ellipse cx="60" cy="108" rx="39" ry="7" fill="#3b432b" opacity=".2"/>
      <g stroke="#181410" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"
        [attr.transform]="pose()?.facing === -1 ? 'translate(120 0) scale(-1 1)' : null" [attr.fill]="coat()">
        <g [attr.transform]="bodyTransform()">
          @switch (species()) {
            @case ('cat') {
              <path d="M38 95 Q8 108 9 74 Q10 63 18 69 C23 73 13 89 35 82Z"/>
              <path d="M11 79l8 -1 M15 91l8 -5" fill="none"/>
            }
            @case ('fox') {
              <path d="M40 98 Q2 108 6 54 Q12 63 22 66 Q36 71 40 98Z"/>
              <path d="M6 54Q12 63 22 66L19 77L9 76Q5 67 6 54Z" fill="#fff7ea"/>
            }
            @case ('rabbit') { <circle cx="30" cy="84" r="11" fill="#f7c4ca"/> }
            @case ('dog') { <path d="M40 89 Q12 89 15 67 Q17 60 23 64 Q28 80 39 77Z"/> }
            @case ('duck') { <path d="M42 76L17 68Q18 85 34 91Z"/> }
            @case ('deer') { <path d="M41 85Q19 87 21 67Q32 66 41 85Z" fill="#fff3d8"/> }
          }
          <ellipse cx="55" cy="80" rx="29" ry="24"/>
          @if (species() === 'duck') {
            <path d="M52 78Q42 69 31 85Q47 98 57 82"/>
          } @else {
            <ellipse cx="61" cy="86" rx="16" ry="15" fill="#fff0cf" stroke="none"/>
            <path d="M51 79q-4 14 5 12q5 -1 4 -10 M67 81q-1 13 6 10q5 -1 4 -12" fill="none" stroke-width="3"/>
          }
          @if (species() === 'deer') {
            <path d="M35 76h1M40 82h1M34 88h1" stroke="#fff3d8" stroke-width="5"/>
          }
          @switch (species()) {
            @case ('rabbit') {
              <path d="M46 41C19 12 41 -13 54 25L59 38M75 38C88 -8 112 1 93 34L85 43" fill="#f7c4ca"/>
            }
            @case ('deer') {
              <path d="M53 34L45 15M49 25L37 22M79 32L86 13M82 24L95 18" fill="none" stroke="#6d452f" stroke-width="5"/>
              <path d="M48 40Q25 42 21 24Q44 19 51 34M85 35Q95 21 111 25Q107 43 90 44"/>
            }
            @case ('cat') {
              <path d="M39 48L34 16Q34 10 57 27M79 28Q104 10 102 19L96 49"/>
            }
            @case ('fox') {
              <path d="M38 48L31 10L58 28M77 26L101 9L97 49"/>
              <path d="M39 23l11 10 -9 4ZM94 23l-9 10 8 4Z" fill="#55352d" stroke="none"/>
            }
            @case ('duck') { <path d="M61 30Q42 13 52 14Q61 14 66 21Q73 8 78 15L73 29"/> }
          }
          <ellipse cx="66" cy="49" rx="33" ry="29"/>
          @if (species() === 'dog') {
            <path d="M45 26Q27 18 24 44Q21 60 32 59Q42 57 45 26ZM88 27Q105 20 110 46Q112 61 100 57Q92 56 88 27Z" fill="#935c3a"/>
          }
          @if (species() === 'cat') {
            <path d="M55 23Q58 41 63 21M70 21Q72 39 78 23" fill="#a95724"/>
          }
          @if (species() === 'fox' || species() === 'deer' || species() === 'dog') {
            <ellipse cx="70" cy="64" rx="19" ry="12" fill="#fff3d8" stroke="none"/>
          }
          <g fill="#181410" stroke="none">
            @if (pose()?.state === 'sleeping') {
              <path d="M49 51q5 5 10 0M80 51q5 5 10 0" stroke="#181410" fill="none"/>
            } @else {
              <ellipse cx="54" cy="48" rx="3.6" ry="5.7"/>
              <ellipse cx="84" cy="48" rx="3.6" ry="5.7"/>
            }
          </g>
          @if (species() === 'duck') {
            <path d="M59 57Q68 51 81 56Q100 53 95 63Q84 75 66 66Q55 63 59 57Z" fill="#ff963e"/>
          } @else {
            <path d="M65 58l5 4 5 -4M70 62v5" fill="none" stroke-width="3"/>
            @if (species() === 'cat' || species() === 'rabbit') {
              <path d="M53 60l-17 -4M54 65l-13 4M87 60l16 -4M87 65l12 5" stroke-width="3"/>
            }
          }
        </g>
        <g [attr.fill]="feetColor()">
          <ellipse cx="37" cy="100" rx="11" ry="8" [attr.transform]="footTransform(0)"/>
          <ellipse cx="76" cy="100" rx="11" ry="8" [attr.transform]="footTransform(1)"/>
        </g>
      </g>
    </svg>
  `,
})
export class AnimalSprite {
  readonly species = input.required<string>();
  readonly pose = input<AnimalPose>();
  protected readonly coat = computed(() => coats[this.species()] ?? '#e5bc88');
  protected readonly feetColor = computed(() => {
    switch (this.species()) {
      case 'duck': return '#ff963e';
      case 'rabbit': return '#f7c4ca';
      case 'deer': return '#805135';
      default: return this.coat();
    }
  });

  protected bodyTransform(): string {
    const pose = this.pose();
    if (pose?.state === 'sleeping') return 'translate(0 17) scale(1 .82)';
    if (pose?.state === 'sitting') return 'translate(0 6) scale(1 .94)';
    const lift = Math.sin(Math.PI * (pose?.stride ?? 0));
    return `translate(0 ${-lift * 3})`;
  }

  protected footTransform(side: number): string {
    const stride = this.pose()?.stride;
    if (stride === undefined) return side === 0 ? 'rotate(-22 37 100)' : 'rotate(22 76 100)';
    const phase = stride % 1;
    const swinging = Math.floor(stride) % 2 === side;
    const x = (swinging ? 1 : -1) * (phase * 2 - 1) * 9;
    const lift = swinging ? 11 * Math.sin(Math.PI * phase) : 0;
    return `translate(${x} ${-lift})`;
  }
}
