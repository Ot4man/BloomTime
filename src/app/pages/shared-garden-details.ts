import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { BloomtimeDataService, type GardenInvitation, type SharedGardenMember, type SharedGardenSummary } from '../core/bloomtime-data.service';
import { GardenStore } from '../core/garden.store';

@Component({
  selector: 'app-shared-garden-details-page',
  imports: [DatePipe, FormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="mx-auto max-w-5xl px-6 py-10 text-bloom-ink">
      <a routerLink="/shared-gardens" class="text-sm underline">← Shared gardens</a>
      @if (error()) {
        <p role="alert" class="mt-4 text-sm text-bloom-danger">{{ error() }}</p>
      }
      @if (notice()) {
        <p role="status" class="mt-4 text-sm text-bloom-forest">{{ notice() }}</p>
      }
      @if (loading()) {
        <p role="status" class="mt-6">Loading shared garden…</p>
      } @else if (garden(); as current) {
        <div class="mt-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p class="text-xs uppercase tracking-wide text-bloom-moss">{{ current.role ?? 'Not a member' }} · {{ current.visibility }}</p>
            <h1 class="font-display mt-1 text-4xl font-semibold">{{ current.name }}</h1>
            <p class="mt-2 text-sm text-bloom-ink-soft">{{ current.description }}</p>
          </div>
          @if (current.role) {
            <a [routerLink]="['/garden']" [queryParams]="{ shared: current.id }"
              class="storybook-btn-primary rounded-full px-5 py-2 text-sm">Open garden</a>
          }
        </div>

        @if (current.role === 'OWNER') {
          <form (ngSubmit)="saveSettings()" class="storybook-panel mt-8 rounded-2xl p-5">
            <h2 class="font-display text-xl font-semibold">Garden settings</h2>
            <label for="edit-garden-name" class="mt-4 block text-sm font-medium">Name</label>
            <input id="edit-garden-name" name="editName" [(ngModel)]="editName" maxlength="80" required
              class="mt-1 w-full rounded-lg border border-bloom-ink/20 bg-bloom-white-surface px-3 py-2" />
            <label for="edit-garden-description" class="mt-3 block text-sm font-medium">Description</label>
            <textarea id="edit-garden-description" name="editDescription" [(ngModel)]="editDescription" maxlength="300" required
              class="mt-1 w-full rounded-lg border border-bloom-ink/20 bg-bloom-white-surface px-3 py-2"></textarea>
            <label for="edit-garden-visibility" class="mt-3 block text-sm font-medium">Visibility</label>
            <select id="edit-garden-visibility" name="editVisibility" [(ngModel)]="editVisibility"
              class="mt-1 w-full rounded-lg border border-bloom-ink/20 bg-bloom-white-surface px-3 py-2">
              <option value="PUBLIC">Public</option>
              <option value="PRIVATE">Invitation only</option>
            </select>
            <button type="submit" [disabled]="busy()" class="storybook-btn-primary mt-4 rounded-full px-5 py-2 text-sm disabled:opacity-60">
              Save settings
            </button>
          </form>

          <div class="storybook-panel mt-8 rounded-2xl p-5">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <h2 class="font-display text-xl font-semibold">Invitation links</h2>
              <button type="button" (click)="createInvitation()" [disabled]="busy()"
                class="storybook-btn-primary rounded-full px-4 py-2 text-sm disabled:opacity-60">
                Create invitation code
              </button>
            </div>
            <ul class="mt-4 space-y-2">
              @for (invite of invitations(); track invite.code) {
                <li class="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-bloom-parchment p-3 text-sm">
                  <label class="min-w-[220px] flex-1">Invitation code
                    <input [value]="invitationLink(invite.code)" readonly (focus)="selectInput($event)"
                      class="mt-1 w-full rounded border border-bloom-ink/15 bg-bloom-white-surface px-2 py-1 font-mono-num text-xs" />
                  </label>
                  <span>Expires {{ invite.expiresAt | date:'mediumDate' }}</span>
                  @if (isActiveInvitation(invite)) {
                    <button type="button" (click)="copyInvitation(invite.code)" class="underline">Copy link</button>
                    <button type="button" (click)="revokeInvitation(invite.code)" class="underline">Revoke</button>
                  } @else {
                    <span>{{ invite.revokedAt ? 'Revoked' : invite.redeemedAt ? 'Redeemed' : 'Expired' }}</span>
                  }
                </li>
              } @empty {
                <li class="text-sm text-bloom-ink-soft">No invitation codes yet.</li>
              }
            </ul>
          </div>
        }

        <div class="storybook-panel mt-6 rounded-2xl p-5">
          <h2 class="font-display text-xl font-semibold">Members</h2>
          <ul class="mt-4 divide-y divide-bloom-ink/10">
            @for (member of members(); track member.userId) {
              <li class="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p class="font-medium">{{ member.displayName }}</p>
                  <p class="text-xs text-bloom-ink-soft">{{ member.role }} · joined {{ member.joinedAt | date:'mediumDate' }}</p>
                </div>
                @if (current.role === 'OWNER' && member.role !== 'OWNER') {
                  <div class="flex items-center gap-3">
                    <button type="button" (click)="changeRole(member, member.role === 'ADMIN' ? 'MEMBER' : 'ADMIN')" [disabled]="busy()"
                      class="text-sm underline">{{ member.role === 'ADMIN' ? 'Make member' : 'Make admin' }}</button>
                    <button type="button" (click)="removeMember(member)" [disabled]="busy()"
                      class="text-sm text-bloom-danger underline">Remove</button>
                  </div>
                } @else if (member.userId === auth.currentUser()?.id && member.role !== 'OWNER') {
                  <button type="button" (click)="removeMember(member)" [disabled]="busy()" class="text-sm underline">Leave garden</button>
                }
              </li>
            } @empty {
              <li class="py-3 text-sm text-bloom-ink-soft">No members found.</li>
            }
          </ul>
        </div>
      }
    </section>
  `,
})
export class SharedGardenDetailsPage {
  private readonly api = inject(BloomtimeDataService);
  private readonly route = inject(ActivatedRoute);
  protected readonly auth = inject(GardenStore);
  protected readonly garden = signal<SharedGardenSummary | null>(null);
  protected readonly members = signal<SharedGardenMember[]>([]);
  protected readonly invitations = signal<GardenInvitation[]>([]);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  private readonly gardenId = toSignal(
    this.route.paramMap.pipe(map((params) => Number(params.get('id')))),
    { initialValue: Number(this.route.snapshot.paramMap.get('id')) },
  );
  protected editName = '';
  protected editDescription = '';
  protected editVisibility: 'PUBLIC' | 'PRIVATE' = 'PUBLIC';

  constructor() {
    effect(() => {
      const id = this.gardenId();
      if (!this.auth.restoringSession() && this.auth.isAuthenticated()) {
        void this.refresh(id);
      } else if (!this.auth.restoringSession()) {
        this.garden.set(null);
        this.members.set([]);
        this.invitations.set([]);
        this.error.set('Sign in to view this shared garden.');
        this.loading.set(false);
      }
    });
  }

  private async refresh(gardenId = this.gardenId()): Promise<void> {
    const user = this.auth.currentUser();
    const isCurrent = () => user === this.auth.currentUser() && gardenId === this.gardenId();
    this.garden.set(null);
    this.members.set([]);
    this.invitations.set([]);
    if (!Number.isSafeInteger(gardenId) || gardenId <= 0) {
      this.error.set('Invalid shared garden.');
      this.loading.set(false);
      return;
    }
    this.error.set('');
    this.loading.set(true);
    try {
      const summaries = await this.api.discoverGardens();
      if (!isCurrent()) return;
      const current = summaries.find((item) => item.id === gardenId) ?? null;
      if (!current?.role) throw new Error('Shared garden not found or you are not a member.');
      const members = await this.api.getMembers(gardenId);
      if (!isCurrent()) return;
      const invitations = current.role === 'OWNER' ? await this.api.getInvitations(gardenId) : [];
      if (!isCurrent()) return;
      this.garden.set(current);
      this.editName = current.name;
      this.editDescription = current.description;
      this.editVisibility = current.visibility;
      this.members.set(members);
      this.invitations.set(invitations);
    } catch (error) {
      if (!isCurrent()) return;
      this.error.set(error instanceof Error ? error.message : 'Could not load shared garden details.');
    } finally {
      if (isCurrent()) this.loading.set(false);
    }
  }

  protected async createInvitation(): Promise<void> {
    await this.runAction(async () => {
      const invitation = await this.api.createInvitation(this.gardenId());
      this.invitations.update((list) => [invitation, ...list]);
      this.notice.set('Invitation code created. Share the link before it expires in seven days.');
    });
  }

  protected async saveSettings(): Promise<void> {
    await this.runAction(async () => {
      const updated = await this.api.updateGarden(this.gardenId(), {
        name: this.editName.trim(),
        description: this.editDescription.trim(),
        visibility: this.editVisibility,
      });
      this.garden.set(updated);
    });
  }

  protected selectInput(event: FocusEvent): void {
    const input = event.target;
    if (input instanceof HTMLInputElement) input.select();
  }

  protected invitationLink(code: string): string {
    const origin = typeof window === 'undefined' ? '' : window.location.origin;
    return origin ? `${origin}/shared-gardens?invite=${encodeURIComponent(code)}` : code;
  }

  protected isActiveInvitation(invitation: GardenInvitation): boolean {
    return !invitation.revokedAt &&
      !invitation.redeemedAt &&
      Date.parse(invitation.expiresAt) > Date.now();
  }

  protected async copyInvitation(code: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.invitationLink(code));
      this.notice.set('Invitation link copied.');
    } catch (error) {
      console.error('Could not copy the shared garden invitation link.', error);
      this.notice.set('Clipboard access is unavailable. Select and copy the displayed invitation link.');
    }
  }

  protected async revokeInvitation(code: string): Promise<void> {
    await this.runAction(async () => {
      await this.api.revokeInvitation(this.gardenId(), code);
      this.invitations.update((list) => list.map((entry) => entry.code === code ? { ...entry, revokedAt: new Date().toISOString() } : entry));
    });
  }

  protected async changeRole(member: SharedGardenMember, role: 'ADMIN' | 'MEMBER'): Promise<void> {
    await this.runAction(async () => {
      await this.api.changeMemberRole(this.gardenId(), member.userId, role);
      this.members.update((list) => list.map((entry) => entry.userId === member.userId ? { ...entry, role } : entry));
    });
  }

  protected async removeMember(member: SharedGardenMember): Promise<void> {
    await this.runAction(async () => {
      await this.api.removeMember(this.gardenId(), member.userId);
      this.members.update((list) => list.filter((entry) => entry.userId !== member.userId));
      if (member.userId === this.auth.currentUser()?.id) {
        this.garden.set(null);
      }
    });
  }

  private async runAction(action: () => Promise<void>): Promise<void> {
    this.error.set('');
    this.notice.set('');
    this.busy.set(true);
    try {
      await action();
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'The shared garden change failed.');
    } finally {
      this.busy.set(false);
    }
  }
}
