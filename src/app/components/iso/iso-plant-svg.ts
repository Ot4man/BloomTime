import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { PlantId } from '../../core/isometric-world';

/**
 * Hand-painted storybook watercolor & sepia ink-line isometric botanical assets.
 * Every item shares consistent lighting (warm upper-left sun), #3A3228 ink outlines,
 * organic soft ground shadow, and root anchor at (40, 88) inside a 80x96 viewBox.
 * Zero emojis used anywhere.
 */
@Component({
  selector: 'app-iso-plant-svg',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      viewBox="0 0 80 96"
      [class]="sizeClass() + (sway() ? ' animate-campus-sway' : '')"
      class="overflow-visible select-none"
      aria-hidden="true"
    >
      <!-- Soft painted watercolor ground shadow anchored at roots -->
      <ellipse cx="40" cy="87" rx="16" ry="5.5" fill="rgba(53,69,46,0.22)" />

      @switch (plantId()) {
        <!-- ===== FLOWERS (1x1) ===== -->
        @case ('daisy') {
          <g stroke="#3E352A" stroke-width="1.15" stroke-linejoin="round" stroke-linecap="round">
            <path d="M40 87 C39 74 37 64 38 51" fill="none" stroke="#4D6E3D" stroke-width="2.6" />
            <path d="M39 76 C28 73 22 77 25 83 C31 85 37 81 39 76 Z" fill="#A4C765" />
            <path d="M39 72 C48 67 56 71 53 77 C48 80 42 77 39 72 Z" fill="#718F43" />
            <!-- Watercolor daisy petals -->
            <g transform="translate(38 48)">
              <ellipse cx="0" cy="-11" rx="4.2" ry="9" fill="#FFFDF5" />
              <ellipse cx="0" cy="11" rx="4.2" ry="9" fill="#FBF5E6" />
              <ellipse cx="-11" cy="0" rx="9" ry="4.2" fill="#FFFDF5" />
              <ellipse cx="11" cy="0" rx="9" ry="4.2" fill="#FBF5E6" />
              <ellipse cx="-8" cy="-8" rx="4.1" ry="8.5" transform="rotate(-45 -8 -8)" fill="#FFFDF5" />
              <ellipse cx="8" cy="-8" rx="4.1" ry="8.5" transform="rotate(45 8 -8)" fill="#FFF8E8" />
              <ellipse cx="-8" cy="8" rx="4.1" ry="8.5" transform="rotate(45 -8 8)" fill="#F9F1DC" />
              <ellipse cx="8" cy="8" rx="4.1" ry="8.5" transform="rotate(-45 8 8)" fill="#F9F1DC" />
              <circle cx="0" cy="0" r="6" fill="#EBB434" />
              <circle cx="-1.5" cy="-1.5" r="2.2" fill="#F8D772" stroke="none" />
            </g>
            <!-- Companion mini bud -->
            <path d="M40 86 C45 77 50 71 53 62" fill="none" stroke="#4D6E3D" stroke-width="1.8" />
            <circle cx="53" cy="60" r="5" fill="#FFFDF5" />
            <circle cx="53" cy="60" r="2.4" fill="#EBB434" />
          </g>
        }

        @case ('tulip') {
          <g stroke="#3E352A" stroke-width="1.15" stroke-linejoin="round" stroke-linecap="round">
            <path d="M40 87 C40 73 39 61 40 49" fill="none" stroke="#4E6F3C" stroke-width="2.8" />
            <path d="M40 84 C27 76 23 64 26 54 C33 61 38 71 40 84 Z" fill="#A4C765" />
            <path d="M40 83 C52 75 56 64 53 55 C46 62 42 71 40 83 Z" fill="#718F43" />
            <path d="M29 44 C29 55 34 61 40 61 C46 61 51 55 51 44 L45 34 L40 42 L35 34 Z" fill="#F3B8CB" />
            <path d="M35 34 C32 42 32 53 40 61 C36 53 38 42 40 33 Z" fill="#E48EA9" opacity="0.72" />
            <path d="M40 33 C44 41 44 52 40 61 C47 54 48 43 45 34 Z" fill="#FCE0EA" opacity="0.7" />
          </g>
        }

        @case ('lavender') {
          <g stroke="#3E352A" stroke-width="1" stroke-linejoin="round" stroke-linecap="round">
            <path d="M35 87 C32 72 28 57 25 41" fill="none" stroke="#5F7E4E" stroke-width="2" />
            <path d="M40 87 C40 70 40 53 40 32" fill="none" stroke="#4D6C3E" stroke-width="2.2" />
            <path d="M45 87 C48 73 51 59 54 43" fill="none" stroke="#5F7E4E" stroke-width="2" />
            <path d="M36 85 C28 79 25 73 27 68 C31 72 34 78 36 85 Z" fill="#A8BFA0" />
            <path d="M44 85 C52 79 55 73 53 68 C49 72 46 78 44 85 Z" fill="#718F43" />
            <!-- Watercolor lavender florets -->
            <ellipse cx="40" cy="31" rx="3.8" ry="5" fill="#C8B6DF" />
            <ellipse cx="36.5" cy="38" rx="3.4" ry="4.4" fill="#AE94CE" />
            <ellipse cx="43.5" cy="38" rx="3.4" ry="4.4" fill="#D8C9EC" />
            <ellipse cx="36" cy="46" rx="3.6" ry="4.6" fill="#9A7DBE" />
            <ellipse cx="44" cy="46" rx="3.6" ry="4.6" fill="#C8B6DF" />
            <ellipse cx="25" cy="40" rx="3.5" ry="4.5" fill="#C8B6DF" />
            <ellipse cx="27" cy="47" rx="3.2" ry="4.2" fill="#9A7DBE" />
            <ellipse cx="54" cy="42" rx="3.5" ry="4.5" fill="#D8C9EC" />
            <ellipse cx="52" cy="49" rx="3.2" ry="4.2" fill="#AE94CE" />
          </g>
        }

        @case ('rose') {
          <g stroke="#3E352A" stroke-width="1.15" stroke-linejoin="round" stroke-linecap="round">
            <path d="M40 87 C40 73 39 60 40 48" fill="none" stroke="#45653B" stroke-width="2.7" />
            <path d="M39 74 C29 69 22 72 25 79 C31 82 37 78 39 74 Z" fill="#718F43" />
            <path d="M41 68 C51 62 58 66 55 72 C49 76 43 72 41 68 Z" fill="#A4C765" />
            <circle cx="40" cy="44" r="14.5" fill="#E69AB3" />
            <path d="M29 44 C30 34 38 30 46 33 C51 35 53 42 49 48 C45 55 34 55 29 48 Z" fill="#F3B8CB" />
            <path d="M33 44 C34 37 41 35 45 39 C48 43 44 49 38 48 C34 47 33 44 35 41 C37 39 41 39 42 42" fill="#C96F8F" />
          </g>
        }

        @case ('sunflower') {
          <g stroke="#3E352A" stroke-width="1.15" stroke-linejoin="round" stroke-linecap="round">
            <path d="M40 87 C40 71 40 56 40 41" fill="none" stroke="#4C6B3A" stroke-width="3.2" />
            <path d="M40 73 C26 67 19 72 23 80 C30 83 37 78 40 73 Z" fill="#718F43" />
            <path d="M40 66 C53 60 60 65 56 73 C49 76 43 71 40 66 Z" fill="#A4C765" />
            <g transform="translate(40 38)">
              <ellipse cx="0" cy="-16" rx="4.2" ry="9" fill="#F4C749" />
              <ellipse cx="0" cy="16" rx="4.2" ry="9" fill="#E6A82E" />
              <ellipse cx="-16" cy="0" rx="9" ry="4.2" fill="#F4C749" />
              <ellipse cx="16" cy="0" rx="9" ry="4.2" fill="#E6A82E" />
              <ellipse cx="-11" cy="-11" rx="4" ry="8.8" transform="rotate(-45 -11 -11)" fill="#F9DA72" />
              <ellipse cx="11" cy="-11" rx="4" ry="8.8" transform="rotate(45 11 -11)" fill="#F4C749" />
              <ellipse cx="-11" cy="11" rx="4" ry="8.8" transform="rotate(45 -11 11)" fill="#E6A82E" />
              <ellipse cx="11" cy="11" rx="4" ry="8.8" transform="rotate(-45 11 11)" fill="#DE9D24" />
              <circle cx="0" cy="0" r="10.2" fill="#6F4C30" />
              <circle cx="-2.2" cy="-2.2" r="4" fill="#927052" stroke="none" opacity="0.55" />
            </g>
          </g>
        }

        @case ('orchid') {
          <g stroke="#3E352A" stroke-width="1.1" stroke-linejoin="round" stroke-linecap="round">
            <path d="M40 87 C36 70 36 53 45 36" fill="none" stroke="#4D6E3D" stroke-width="2.4" />
            <path d="M40 85 C27 80 23 73 27 68 C33 71 38 78 40 85 Z" fill="#718F43" />
            <path d="M41 85 C53 80 57 73 53 68 C47 71 43 78 41 85 Z" fill="#A4C765" />
            <g transform="translate(45 36)">
              <ellipse cx="-8" cy="0" rx="8" ry="5.5" fill="#DFC7F2" />
              <ellipse cx="8" cy="0" rx="8" ry="5.5" fill="#C8B6DF" />
              <ellipse cx="0" cy="-8" rx="5.5" ry="7.5" fill="#EBDCF8" />
              <path d="M-4 3 C0 10 4 10 4 3 C2 1 -2 1 -4 3 Z" fill="#B676B9" />
              <circle cx="0" cy="1" r="2" fill="#F2CE6B" stroke="none" />
            </g>
          </g>
        }

        @case ('lily') {
          <g stroke="#3E352A" stroke-width="1.1" stroke-linejoin="round" stroke-linecap="round">
            <path d="M40 87 C40 71 39 58 40 46" fill="none" stroke="#4E6F3C" stroke-width="2.5" />
            <path d="M39 76 C26 70 22 61 27 56 C33 61 37 69 39 76 Z" fill="#A4C765" />
            <path d="M41 74 C53 68 57 59 52 54 C46 59 43 67 41 74 Z" fill="#718F43" />
            <g transform="translate(40 42)">
              <path d="M0 10 C-9 5 -15 -3 -12 -11 C-5 -9 0 -2 0 10 Z" fill="#FFF9F2" />
              <path d="M0 10 C9 5 15 -3 12 -11 C5 -9 0 -2 0 10 Z" fill="#FCEFF3" />
              <path d="M0 9 C-6 -2 -6 -13 0 -17 C6 -13 6 -2 0 9 Z" fill="#FFFDF9" />
              <path d="M0 4 L-4 -6 M0 4 L0 -9 M0 4 L4 -6" stroke="#927052" stroke-width="1" />
              <circle cx="-4" cy="-6" r="1.4" fill="#EBB434" stroke="none" />
              <circle cx="0" cy="-9" r="1.4" fill="#EBB434" stroke="none" />
              <circle cx="4" cy="-6" r="1.4" fill="#EBB434" stroke="none" />
            </g>
          </g>
        }

        @case ('hydrangea') {
          <g stroke="#3E352A" stroke-width="1.1" stroke-linejoin="round" stroke-linecap="round">
            <path d="M40 87 L40 60" stroke="#4D6E3D" stroke-width="2.8" />
            <path d="M40 76 C25 71 20 77 25 84 C32 86 38 82 40 76 Z" fill="#718F43" />
            <path d="M40 75 C55 70 60 76 55 83 C48 85 42 81 40 75 Z" fill="#A4C765" />
            <circle cx="40" cy="48" r="16" fill="#C8B6DF" />
            <circle cx="31" cy="45" r="7" fill="#DCE4F7" />
            <circle cx="48" cy="44" r="7.5" fill="#B8CBEB" />
            <circle cx="40" cy="39" r="7" fill="#E7DEFA" />
            <circle cx="35" cy="54" r="6.5" fill="#F3B8CB" />
            <circle cx="46" cy="54" r="6" fill="#C8B6DF" />
            <circle cx="40" cy="47" r="2" fill="#FFF5DF" stroke="none" />
          </g>
        }

        @case ('poppy') {
          <g stroke="#3E352A" stroke-width="1.15" stroke-linejoin="round" stroke-linecap="round">
            <path d="M40 87 C38 72 41 60 39 46" fill="none" stroke="#537241" stroke-width="2.3" />
            <path d="M39 76 C28 74 24 78 27 83 C32 84 37 81 39 76 Z" fill="#718F43" />
            <g transform="translate(39 43)">
              <ellipse cx="-8" cy="0" rx="10" ry="8.5" fill="#E57A66" />
              <ellipse cx="8" cy="0" rx="10" ry="8.5" fill="#DC6855" />
              <ellipse cx="0" cy="-6" rx="9" ry="7.5" fill="#EE9280" />
              <circle cx="0" cy="2" r="4.5" fill="#35452E" />
              <circle cx="-1" cy="1" r="1.4" fill="#927052" stroke="none" />
            </g>
          </g>
        }

        @case ('lotus') {
          <g stroke="#3E352A" stroke-width="1.1" stroke-linejoin="round" stroke-linecap="round">
            <ellipse cx="40" cy="80" rx="18" ry="6.5" fill="#718F43" />
            <path d="M40 78 C24 74 18 62 24 54 C31 58 37 67 40 78 Z" fill="#F3B8CB" />
            <path d="M40 78 C56 74 62 62 56 54 C49 58 43 67 40 78 Z" fill="#E89CB5" />
            <path d="M40 76 C31 66 31 50 40 42 C49 50 49 66 40 76 Z" fill="#FDE6EE" />
            <ellipse cx="40" cy="70" rx="5.5" ry="3.2" fill="#EBB434" />
          </g>
        }

        <!-- ===== TREES (2x2 footprint) ===== -->
        @case ('cherry') {
          <g stroke="#3E352A" stroke-width="1.2" stroke-linejoin="round" stroke-linecap="round">
            <ellipse cx="40" cy="87" rx="25" ry="7.5" fill="rgba(53,69,46,0.22)" stroke="none" />
            <path d="M35 86 C36 74 36 62 32 51 L47 51 C44 62 44 74 45 86 Z" fill="#8C6747" />
            <path d="M37 86 C38 74 38 64 36 53" stroke="#A67E5C" stroke-width="1.6" fill="none" />
            <circle cx="40" cy="34" r="21" fill="#F3B8CB" />
            <circle cx="24" cy="40" r="15" fill="#EA9DB6" />
            <circle cx="56" cy="40" r="15" fill="#EA9DB6" />
            <circle cx="31" cy="24" r="12" fill="#FAD7E3" stroke="none" />
            <circle cx="49" cy="25" r="11" fill="#F7CBD9" stroke="none" />
            <circle cx="36" cy="34" r="2.2" fill="#FFF5DF" stroke="none" />
            <circle cx="47" cy="36" r="2" fill="#FFF5DF" stroke="none" />
            <circle cx="25" cy="38" r="1.8" fill="#FFF5DF" stroke="none" />
          </g>
        }

        @case ('oak') {
          <g stroke="#3E352A" stroke-width="1.2" stroke-linejoin="round" stroke-linecap="round">
            <ellipse cx="40" cy="87" rx="25" ry="7.5" fill="rgba(53,69,46,0.22)" stroke="none" />
            <path d="M34 86 C35 73 35 61 32 50 L48 50 C45 61 45 73 46 86 Z" fill="#7D5E43" />
            <circle cx="40" cy="34" r="21" fill="#718F43" />
            <circle cx="23" cy="42" r="14" fill="#5D7B36" />
            <circle cx="57" cy="42" r="14" fill="#5D7B36" />
            <circle cx="33" cy="23" r="13" fill="#A4C765" stroke="none" />
            <circle cx="49" cy="26" r="10" fill="#8FB352" stroke="none" />
          </g>
        }

        @case ('olive') {
          <g stroke="#3E352A" stroke-width="1.15" stroke-linejoin="round" stroke-linecap="round">
            <ellipse cx="40" cy="87" rx="22" ry="6.5" fill="rgba(53,69,46,0.2)" stroke="none" />
            <path d="M36 86 C38 72 34 62 39 50 L45 50 C43 62 45 72 44 86 Z" fill="#8F7D63" />
            <ellipse cx="40" cy="36" rx="24" ry="17" fill="#A8BFA0" />
            <ellipse cx="26" cy="41" rx="13" ry="10" fill="#8FA885" stroke="none" />
            <ellipse cx="52" cy="32" rx="12" ry="9" fill="#C4D6BC" stroke="none" />
          </g>
        }

        @case ('lemon') {
          <g stroke="#3E352A" stroke-width="1.2" stroke-linejoin="round" stroke-linecap="round">
            <ellipse cx="40" cy="87" rx="23" ry="7" fill="rgba(53,69,46,0.2)" stroke="none" />
            <path d="M35 86 L37 52 L43 52 L45 86 Z" fill="#8C6747" />
            <circle cx="40" cy="36" r="21" fill="#718F43" />
            <circle cx="32" cy="26" r="12" fill="#A4C765" stroke="none" />
            <circle cx="29" cy="37" r="3.6" fill="#F2CA46" />
            <circle cx="49" cy="32" r="3.6" fill="#F2CA46" />
            <circle cx="44" cy="47" r="3.6" fill="#F2CA46" />
            <circle cx="36" cy="28" r="2.8" fill="#F8DE75" />
          </g>
        }

        @case ('apple') {
          <g stroke="#3E352A" stroke-width="1.2" stroke-linejoin="round" stroke-linecap="round">
            <ellipse cx="40" cy="87" rx="23" ry="7" fill="rgba(53,69,46,0.2)" stroke="none" />
            <path d="M35 86 L37 52 L43 52 L45 86 Z" fill="#7D5A3D" />
            <circle cx="40" cy="36" r="21" fill="#6F9042" />
            <circle cx="33" cy="26" r="12" fill="#A4C765" stroke="none" />
            <circle cx="30" cy="38" r="3.6" fill="#D4655C" />
            <circle cx="48" cy="34" r="3.6" fill="#D4655C" />
            <circle cx="42" cy="48" r="3.4" fill="#D4655C" />
            <circle cx="36" cy="28" r="2.8" fill="#E38179" />
          </g>
        }

        @case ('japanese_maple') {
          <g stroke="#3E352A" stroke-width="1.2" stroke-linejoin="round" stroke-linecap="round">
            <ellipse cx="40" cy="87" rx="24" ry="7" fill="rgba(53,69,46,0.22)" stroke="none" />
            <path d="M36 86 C37 71 39 60 35 49 L44 49 C43 60 44 71 45 86 Z" fill="#6E523D" />
            <ellipse cx="40" cy="36" rx="24" ry="16" fill="#D46A56" />
            <ellipse cx="26" cy="40" rx="14" ry="10" fill="#B95443" stroke="none" />
            <ellipse cx="48" cy="28" rx="14" ry="9" fill="#E88B76" stroke="none" />
          </g>
        }

        @case ('willow') {
          <g stroke="#3E352A" stroke-width="1.15" stroke-linejoin="round" stroke-linecap="round">
            <ellipse cx="40" cy="87" rx="26" ry="7.5" fill="rgba(53,69,46,0.2)" stroke="none" />
            <path d="M36 86 C37 70 36 56 38 45 L44 45 C43 56 44 70 45 86 Z" fill="#8A7254" />
            <path d="M16 48 C16 24 27 16 40 16 C53 16 64 24 64 48 L58 67 L52 54 L46 69 L40 56 L34 69 L28 54 L22 67 Z" fill="#9BB87A" />
            <path d="M22 44 C22 28 31 20 40 20 C48 20 56 26 57 42" fill="#BDD29A" stroke="none" opacity="0.7" />
          </g>
        }

        <!-- ===== DECORATIONS ===== -->
        @case ('bench') {
          <g stroke="#3E352A" stroke-width="1.2" stroke-linejoin="round">
            <path d="M16 66 L58 48 L63 51 L21 69 Z" fill="#B88E62" />
            <path d="M16 54 L58 36 L60 44 L18 62 Z" fill="#927052" />
            <path d="M20 68 L20 82 M58 51 L58 67 M28 70 L28 84" stroke="#4D4238" stroke-width="2.6" />
          </g>
        }

        @case ('lantern') {
          <g stroke="#3E352A" stroke-width="1.15" stroke-linejoin="round">
            <rect x="37" y="42" width="6" height="44" rx="1.5" fill="#5D5146" />
            <ellipse cx="40" cy="86" rx="7" ry="2.5" fill="#493F36" />
            <polygon points="31,26 49,26 46,42 34,42" fill="#FBE5A2" />
            <polygon points="28,26 52,26 40,17" fill="#5D5146" />
            <circle cx="40" cy="34" r="9" fill="#F9D97A" opacity="0.35" stroke="none" />
          </g>
        }

        @case ('fountain') {
          <g stroke="#3E352A" stroke-width="1.15" stroke-linejoin="round">
            <ellipse cx="40" cy="72" rx="28" ry="13" fill="#DDD3C2" />
            <ellipse cx="40" cy="70" rx="22" ry="9" fill="#9EC8D3" />
            <path d="M35 68 L37 46 L43 46 L45 68 Z" fill="#CEC3B0" />
            <ellipse cx="40" cy="46" rx="11" ry="4.5" fill="#E6DDCC" />
            <path d="M40 31 C36 39 32 45 32 46 M40 31 C44 39 48 45 48 46" stroke="#EFF8FA" stroke-width="2" fill="none" />
          </g>
        }

        @case ('pond') {
          <g stroke="#3E352A" stroke-width="1.15">
            <ellipse cx="40" cy="73" rx="31" ry="14" fill="#927052" />
            <ellipse cx="40" cy="73" rx="27" ry="11.5" fill="#89BAC8" />
            <ellipse cx="32" cy="72" rx="7" ry="3.2" fill="#718F43" />
            <ellipse cx="49" cy="76" rx="5.5" ry="2.6" fill="#A4C765" />
            <circle cx="33" cy="70" r="2.6" fill="#F3B8CB" />
          </g>
        }

        @case ('stone_path') {
          <g stroke="#3E352A" stroke-width="1.1">
            <ellipse cx="29" cy="76" rx="10" ry="4.8" fill="#DCD1BF" />
            <ellipse cx="49" cy="72" rx="9" ry="4.4" fill="#E6DDD0" />
            <ellipse cx="40" cy="83" rx="8.5" ry="4" fill="#D1C4B1" />
          </g>
        }

        @case ('fence') {
          <g stroke="#3E352A" stroke-width="1.2" stroke-linejoin="round">
            <rect x="14" y="54" width="52" height="5" rx="1" fill="#C49E74" />
            <rect x="14" y="68" width="52" height="5" rx="1" fill="#B58D62" />
            <path d="M18 46 L23 41 L28 46 L28 84 L18 84 Z" fill="#D1B089" />
            <path d="M35 46 L40 41 L45 46 L45 84 L35 84 Z" fill="#C49E74" />
            <path d="M52 46 L57 41 L62 46 L62 84 L52 84 Z" fill="#D1B089" />
          </g>
        }

        @case ('mushroom') {
          <g stroke="#3E352A" stroke-width="1.15" stroke-linejoin="round">
            <path d="M27 83 L29 66 L37 66 L39 83 Z" fill="#FFF5DF" />
            <path d="M17 67 C18 52 48 52 49 67 Z" fill="#D66D5E" />
            <circle cx="27" cy="60" r="2.2" fill="#FFF5DF" stroke="none" />
            <circle cx="38" cy="58" r="2.6" fill="#FFF5DF" stroke="none" />
            <path d="M44 85 L45 74 L51 74 L52 85 Z" fill="#FFF5DF" />
            <path d="M38 75 C39 65 57 65 58 75 Z" fill="#E38A78" />
            <circle cx="48" cy="70" r="1.8" fill="#FFF5DF" stroke="none" />
          </g>
        }

        @case ('flower_pot') {
          <g stroke="#3E352A" stroke-width="1.15" stroke-linejoin="round">
            <polygon points="27,64 53,64 49,85 31,85" fill="#C9835D" />
            <rect x="25" y="59" width="30" height="6" rx="2" fill="#D6946E" />
            <path d="M40 59 L40 42" stroke="#4D6E3D" stroke-width="2.2" />
            <circle cx="40" cy="40" r="7" fill="#F3B8CB" />
            <circle cx="31" cy="46" r="5" fill="#FFFDF5" />
            <circle cx="49" cy="46" r="5" fill="#C8B6DF" />
            <circle cx="40" cy="40" r="2.2" fill="#EBB434" stroke="none" />
          </g>
        }

        @case ('butterfly') {
          <g class="animate-wing" stroke="#3E352A" stroke-width="1">
            <ellipse cx="32" cy="45" rx="10" ry="12" transform="rotate(-24 32 45)" fill="#F3B8CB" />
            <ellipse cx="48" cy="45" rx="10" ry="12" transform="rotate(24 48 45)" fill="#C8B6DF" />
            <ellipse cx="33" cy="59" rx="7" ry="8" transform="rotate(18 33 59)" fill="#F7D2DE" />
            <ellipse cx="47" cy="59" rx="7" ry="8" transform="rotate(-18 47 59)" fill="#DDD0EE" />
            <ellipse cx="40" cy="52" rx="2.2" ry="11" fill="#35452E" />
          </g>
        }
      }
    </svg>
  `,
})
export class IsoPlantSvg {
  readonly plantId = input.required<PlantId>();
  readonly sizeClass = input<string>('w-full h-full');
  readonly sway = input<boolean>(false);
}
