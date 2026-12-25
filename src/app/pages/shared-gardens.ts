import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { BloomtimeDataService, type SharedGardenSummary } from '../core/bloomtime-data.service';
import { GardenStore } from '../core/garden.store';

@Component({
  selector: 'app-shared-gardens-page',
  imports: [FormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="mx-auto max-w-5xl px-6 py-10 text-[#35452E]">
      <h1 class="font-display text-4xl font-semibold">Shared Gardens</h1>
      <p class="mt-2 text-sm text-[#5A6B4F]">Find a community garden or grow one with friends.</p>

      @if (!auth.isAuthenticated()) {
        <p class="mt-6 rounded-xl bg-[#F4E7CA] p-4 text-sm">
          Sign in to discover or create shared gardens.
          <a routerLink="/auth" [queryParams]="{ returnTo }" class="font-semibold underline">Sign in</a>
        </p>
      } @else {
        @if (error()) {
          <p role="alert" class="mt-5 text-sm text-[#7B2E43]">{{ error() }}</p>
        }
        <div class="mt-7 grid gap-6 lg:grid-cols-2">
          <form (ngSubmit)="createGarden()" class="storybook-panel rounded-2xl p-5">
            <h2 class="font-display text-xl font-semibold">Create a garden</h2>
            <label class="mt-4 block text-sm font-medium" for="shared-name">Garden name</label>
            <input id="shared-name" name="name" [(ngModel)]="name" maxlength="80" required
              class="mt-1 w-full rounded-lg border border-[#35452E]/20 bg-white px-3 py-2" />
            <label class="mt-3 block text-sm font-medium" for="shared-description">Description</label>
            <textarea id="shared-description" name="description" [(ngModel)]="description" maxlength="300" required
              class="mt-1 w-full rounded-lg border border-[#35452E]/20 bg-white px-3 py-2"></textarea>
            <label class="mt-3 block text-sm font-medium" for="shared-visibility">Visibility</label>
            <select id="shared-visibility" name="visibility" [(ngModel)]="visibility"
              class="mt-1 w-full rounded-lg border border-[#35452E]/20 bg-white px-3 py-2">
              <option value="PUBLIC">Public</option>
              <option value="PRIVATE">Invitation only</option>
            </select>
            <button type="submit" [disabled]="busy()" class="storybook-btn-primary mt-4 rounded-full px-5 py-2 text-sm disabled:opacity-60">
              Create shared garden
            </button>
          </form>

          <form (ngSubmit)="redeemInvitation()" class="storybook-panel rounded-2xl p-5">
            <h2 class="font-display text-xl font-semibold">Join with an invitation</h2>
            <label class="mt-4 block text-sm font-medium" for="invitation-code">Invitation code</label>
            <input id="invitation-code" name="invitationCode" [(ngModel)]="invitationCode" required
              class="mt-1 w-full rounded-lg border border-[#35452E]/20 bg-white px-3 py-2" />
            <button type="submit" [disabled]="busy()" class="storybook-btn-primary mt-4 rounded-full px-5 py-2 text-sm disabled:opacity-60">
              Redeem invitation
            </button>
          </form>
        </div>

        <div class="mt-10 flex items-center justify-between gap-4">
          <h2 class="font-display text-2xl font-semibold">Discover gardens</h2>
          <button type="button" (click)="refresh()" class="text-sm underline">Refresh</button>
        </div>
        @if (loading()) {
          <p role="status" class="mt-4">Loading gardens…</p>
        } @else if (gardens().length === 0) {
          <p class="mt-4 text-sm text-[#5A6B4F]">No public or joined gardens are available yet.</p>
        } @else {
          <ul class="mt-4 grid gap-4 sm:grid-cols-2">
            @for (garden of gardens(); track garden.id) {
              <li class="storybook-panel rounded-2xl p-5">
                <div class="flex items-start justify-between gap-4">
                  <div>
                    <h3 class="font-display text-xl font-semibold">{{ garden.name }}</h3>
                    <p class="mt-1 text-sm text-[#5A6B4F]">{{ garden.description }}</p>
                    <p class="mt-2 text-xs">{{ garden.visibility === 'PUBLIC' ? 'Public' : 'Invitation only' }}</p>
                  </div>
                  @if (garden.role) {
                    <a [routerLink]="['/shared-gardens', garden.id]" class="text-sm font-semibold underline">Manage</a>
                  }
                </div>
                @if (garden.role) {
                  <a [routerLink]="['/garden']" [queryParams]="{ shared: garden.id }"
                    class="mt-4 inline-block text-sm underline">Open garden</a>
                } @else {
                  <button type="button" (click)="join(garden)" [disabled]="busy() || garden.visibility !== 'PUBLIC'"
                    class="storybook-btn-primary mt-4 rounded-full px-5 py-2 text-sm disabled:opacity-50">
                    Join garden
                  </button>
                }
              </li>
            }
          </ul>
        }
      }
    </section>
  `,
})
export class SharedGardensPage {
  private readonly api = inject(BloomtimeDataService);
  private readonly route = inject(ActivatedRoute);
  protected readonly auth = inject(GardenStore);
  protected readonly gardens = signal<SharedGardenSummary[]>([]);
  protected readonly loading = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly returnTo: string;
  protected name = '';
  protected description = '';
  protected visibility: 'PUBLIC' | 'PRIVATE' = 'PUBLIC';
  protected invitationCode = '';

  constructor() {
    const invite = this.route.snapshot.queryParamMap.get('invite');
    this.invitationCode = invite ?? '';
    this.returnTo = invite
      ? `/shared-gardens?invite=${encodeURIComponent(invite)}`
      : '/shared-gardens';
    effect(() => {
      if (!this.auth.restoringSession() && this.auth.isAuthenticated()) {
        void this.refresh();
      } else if (!this.auth.restoringSession()) {
        this.gardens.set([]);
      }
    });
  }

  protected async refresh(): Promise<void> {
    this.error.set('');
    this.loading.set(true);
    try {
      this.gardens.set(await this.api.discoverGardens());
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Could not load shared gardens.');
    } finally {
      this.loading.set(false);
    }
  }

  protected async createGarden(): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      const created = await this.api.createGarden({
        name: this.name.trim(),
        description: this.description.trim(),
        visibility: this.visibility,
      });
      this.name = '';
      this.description = '';
      this.gardens.update((list) => [created, ...list.filter((garden) => garden.id !== created.id)]);
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Could not create the shared garden.');
    } finally {
      this.busy.set(false);
    }
  }

  protected async join(garden: SharedGardenSummary): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      const joined = await this.api.joinGarden(garden.id);
      this.gardens.update((list) => list.map((item) => item.id === joined.id ? joined : item));
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Could not join this garden.');
    } finally {
      this.busy.set(false);
    }
  }

  protected async redeemInvitation(): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      let code = this.invitationCode.trim();
      if (code.startsWith('http://') || code.startsWith('https://')) {
        try {
          code = new URL(code).searchParams.get('invite') ?? '';
        } catch {
          code = '';
        }
      }
      if (!/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(code)) {
        throw new Error('Enter a valid garden invitation link or code.');
      }
      const joined = await this.api.redeemInvitation(code);
      this.invitationCode = '';
      this.gardens.update((list) => [joined, ...list.filter((garden) => garden.id !== joined.id)]);
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Could not redeem the invitation.');
    } finally {
      this.busy.set(false);
    }
  }
}
