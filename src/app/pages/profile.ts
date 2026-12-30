import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, viewChild, ElementRef, untracked } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { AccountService, avatars, type Profile } from '../core/account.service';
import { GardenStore } from '../core/garden.store';
import { ThemeSelector } from '../components/theme-controls';

@Component({
  selector: 'app-profile',
  providers: [AccountService],
  imports: [DatePipe, RouterLink, ReactiveFormsModule, MatIconModule, ThemeSelector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="mx-auto max-w-4xl px-4 py-10 text-bloom-ink sm:py-16">
      @if (api.error()) {
        <p role="alert" class="mb-4 text-center text-bloom-danger-strong">{{ api.error() }}
          <button class="underline" (click)="api.loadProfile()">Retry</button>
        </p>
      } @else if (api.loading()) {
        <p role="status" class="mb-4 text-center">{{ api.profile() ? 'Refreshing profile…' : 'Loading profile…' }}</p>
      } @else if (api.notice()) {
        <p role="status" class="mb-4 text-center">{{ api.notice() }}</p>
      }
      @if (api.profile(); as p) {
        <article class="relative grid overflow-hidden rounded-[2rem] bg-bloom-white-surface shadow-lg shadow-bloom-shadow-earth/10 md:grid-cols-2">
          <div class="relative flex min-w-0 flex-col items-center px-7 py-12 text-center">
            <img src="/assets/avatars/daisy.svg" class="absolute -left-6 -top-6 w-32 -rotate-12" alt="" />
            <img src="/assets/avatars/mushroom.svg" class="absolute -bottom-6 -right-5 w-24 rotate-12" alt="" />
            <img [src]="'/assets/avatars/'+p.avatar+'.svg'" [alt]="p.avatar" class="z-10 size-36 rounded-full ring-4 ring-bloom-ring-soft" />
            <h1 class="font-display mt-6 break-all text-3xl font-semibold">&#64;{{ p.username }}</h1>
            <p class="mt-2 break-all text-lg">{{ p.displayName }}</p>
            <p class="mt-4 max-w-full whitespace-pre-wrap break-words text-bloom-muted-profile">{{ p.biography || 'Add a little about yourself in Edit Profile.' }}</p>
            <p class="mt-5 text-sm text-bloom-muted-date">Joined {{ p.createdAt | date:'longDate' }}</p>
            <dl class="mt-6 flex gap-8">
              <div><dt>Planted</dt><dd class="font-display text-2xl">{{ p.planted }}</dd></div>
              <div><dt>Focus time</dt><dd class="font-display text-2xl">{{ p.focusMinutes }} min</dd></div>
            </dl>
          </div>
          <nav aria-label="Profile" class="flex flex-col justify-center gap-4 border-bloom-line-pale p-7 md:border-l md:p-12">
            <a routerLink="/garden" class="action bg-bloom-profile-green"><mat-icon>yard</mat-icon>My Garden</a>
            <a routerLink="/collection" class="action bg-bloom-profile-rose"><mat-icon>local_florist</mat-icon>My Collection</a>
            <a routerLink="/stats" class="action bg-bloom-profile-blue"><mat-icon>bar_chart</mat-icon>Focus Statistics</a>
            <button class="action bg-bloom-profile-gold" [disabled]="api.loading()" (click)="edit(p)"><mat-icon>edit</mat-icon>Edit Profile</button>
            <button class="action bg-bloom-profile-purple" (click)="settings.showModal()"><mat-icon>settings</mat-icon>Settings</button>
          </nav>
        </article>
      }
      <dialog #editor aria-label="Edit Profile" class="modal" (cancel)="cancel($event)">
        <form [formGroup]="form" (ngSubmit)="save()" class="grid gap-3">
          <h2 class="font-display text-2xl">Edit Profile</h2>
          <label>Display name<input formControlName="displayName" maxlength="80" [readOnly]="api.saving()" /></label>
          @if (form.controls.displayName.touched && form.controls.displayName.invalid) {
            <small role="alert">Enter a display name of 2–80 characters.</small>
          }
          <label>Username<input formControlName="username" maxlength="32" autocomplete="username" [readOnly]="api.saving()" /></label>
          <small>Use 3–32 lowercase letters, digits or underscores.</small>
          @if (form.controls.username.touched && form.controls.username.invalid) {
            <small role="alert">Enter a valid username.</small>
          }
          <label>Biography <span class="float-right text-sm">{{ form.controls.biography.value.length }}/280</span>
            <textarea formControlName="biography" maxlength="280" rows="3" [readOnly]="api.saving()"></textarea>
          </label>
          <fieldset class="grid grid-cols-4 gap-3 sm:grid-cols-6" [disabled]="api.saving()">
            <legend class="mb-2">Choose an avatar</legend>
            @for (avatar of avatars; track avatar) {
              <button type="button" [attr.aria-label]="avatar" [attr.aria-pressed]="form.controls.avatar.value === avatar"
                class="rounded-full transition-transform hover:scale-105" (click)="form.controls.avatar.setValue(avatar)">
                <img [src]="'/assets/avatars/'+avatar+'.svg'" alt="" class="rounded-full" />
              </button>
            }
          </fieldset>
          @if (api.saveError()) { <p role="alert" class="text-bloom-danger-strong">{{ api.saveError() }}</p> }
          <div class="flex justify-end gap-4">
            <button type="button" [disabled]="api.saving()" (click)="editor.close()">Cancel</button>
            <button class="storybook-btn-primary rounded-full px-5 py-2" [disabled]="api.saving()">
              {{ api.saving() ? 'Saving…' : 'Save changes' }}
            </button>
          </div>
        </form>
      </dialog>
      <dialog #settings aria-label="Settings" class="modal">
        <h2 class="font-display text-2xl">Account settings</h2>
        <p class="my-4 break-all">{{ store.currentUser()?.email }}</p>
        <div class="mb-5"><app-theme-selector /></div>
        <div class="flex justify-between gap-6">
          <button (click)="settings.close()">Close</button>
          <button class="underline" (click)="signOut()">Sign out</button>
        </div>
      </dialog>
    </section>
  `,
  styles: `
    .action {display:flex;align-items:center;gap:1rem;border-radius:2rem;padding:1rem 1.5rem;font-weight:600}
    .action:hover {filter:brightness(.96)}
    .modal {margin:auto;padding:1.5rem;border-radius:1.5rem;width:min(92vw,30rem);max-height:90dvh;overflow:auto;color:var(--bloom-ink)}
    .modal::backdrop {background:var(--bloom-backdrop)}
    input,textarea {display:block;width:100%;padding:.5rem;border:1px solid var(--bloom-line-soft);border-radius:.65rem}
    [aria-pressed=true] {outline:3px solid var(--bloom-focus);outline-offset:2px}
    button:focus-visible {outline:3px solid var(--bloom-ink);outline-offset:4px}
    button:disabled {opacity:.65}
  `,
})
export class ProfilePage {
  protected readonly store = inject(GardenStore);
  private readonly accountId = computed(() => this.store.currentUser()?.id);
  protected readonly api = inject(AccountService);
  private readonly router = inject(Router);
  private readonly editorRef = viewChild.required<ElementRef<HTMLDialogElement>>('editor');
  private editor() { return this.editorRef().nativeElement; }
  protected readonly avatars = avatars;
  protected readonly form = inject(FormBuilder).nonNullable.group({
    displayName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(80)]],
    username: ['', [Validators.required, Validators.pattern('[a-z0-9_]{3,32}')]],
    biography: ['', Validators.maxLength(280)],
    avatar: ['rabbit' as Profile['avatar']],
  });

  constructor() {
    effect(() => {
      const id = this.accountId();
      this.api.resetProfile();
      const editor = this.editorRef()?.nativeElement;
      if (editor?.open) editor.close();
      this.form.reset();
      if (id) {
        untracked(() => void this.api.loadProfile());
      } else {
        void this.router.navigate(['/auth'], { queryParams: { returnTo: '/profile' } });
      }
    });
  }

  protected edit(p: Profile) {
    this.api.notice.set('');
    this.api.saveError.set('');
    this.form.reset({ displayName: p.displayName, username: p.username, biography: p.biography, avatar: p.avatar });
    this.editor().showModal();
  }

  protected cancel(event: Event) {
    if (this.api.saving()) event.preventDefault();
  }

  protected async save() {
    if (this.api.saving()) return;
    this.form.controls.displayName.setValue(this.form.controls.displayName.value.trim());
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    if (await this.api.save(this.form.getRawValue())) {
      this.editor().close();
      await this.api.loadProfile();
    }
  }

  protected async signOut() {
    try { await this.store.logout(); }
    finally { await this.router.navigateByUrl('/'); }
  }
}
