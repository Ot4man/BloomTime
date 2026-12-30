import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { BloomtimeApiError } from '../core/bloomtime-api.service';
import { AccountService, type Account, type Garden, type Overview } from '../core/account.service';
import { GardenStore } from '../core/garden.store';

type Row = Account | Garden;
type Status = Row['status'];

@Component({
  selector: 'app-admin',
  imports: [DatePipe, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="mx-auto max-w-7xl px-4 py-10 text-bloom-ink">
      <h1 class="font-display text-4xl">Admin Dashboard</h1>
      @if (denied()) {
        <p role="alert" class="my-4 text-bloom-danger-strong">Administrator access is required.
          <a routerLink="/profile" class="underline">Return to profile</a>
        </p>
      } @else {
      @if (overview(); as stats) {
        <dl class="my-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          @for (card of cards; track card.key) {
            <div class="storybook-panel rounded-2xl p-4">
              <dt>{{ card.label }}</dt><dd class="font-display text-3xl">{{ stats[card.key] }}</dd>
            </div>
          }
        </dl>
      }
      <div class="rounded-3xl bg-bloom-white-surface p-5 shadow-sm">
        <div class="flex flex-wrap gap-3">
          @for (tab of tabs; track tab) {
            <button class="rounded-full px-5 py-2 capitalize" [attr.aria-pressed]="kind() === tab"
              [disabled]="busy()" (click)="select(tab)">{{ tab }}</button>
          }
          <input class="ml-auto rounded-full border border-bloom-line-soft px-4 py-2" type="search"
            [attr.aria-label]="'Search '+kind()" [placeholder]="'Search '+kind()" [value]="search()"
            maxlength="160" [disabled]="busy()" (input)="filter($any($event.target).value)" />
        </div>
        @if (error()) {
          <p role="alert" class="my-4 text-bloom-danger-strong">{{ error() }} <button class="underline" (click)="refresh()">Retry</button></p>
        }
        @if (loading()) { <p role="status" class="py-6">Loading {{ kind() }}…</p> }
        @else if (rows().length) {
          <div class="overflow-x-auto">
            <table class="mt-4 w-full text-left text-sm">
              <thead><tr>
                @if (kind() === 'users') {
                  <th>Username</th><th>Display name</th><th>Email</th>
                } @else {
                  <th>Garden</th><th>Owner</th><th>Visibility</th><th>Planted</th>
                }
                <th>Created</th><th>Status</th><th>Actions</th>
              </tr></thead>
              <tbody>
                @for (row of rows(); track row.id) {
                  <tr>
                    @if (isAccount(row)) {
                      <td><img class="mr-2 inline size-9 rounded-full" [src]="'/assets/avatars/'+row.avatar+'.svg'" alt="" />{{ row.username }}</td>
                      <td>{{ row.displayName }}</td><td>{{ row.email }}</td>
                    } @else {
                      <td>{{ row.name }}</td><td>{{ row.owner || 'Community' }}</td><td>{{ row.visibility }}</td><td>{{ row.planted }}</td>
                    }
                    <td>{{ (row.createdAt | date:'mediumDate') || 'Unknown' }}</td>
                    <td>{{ row.status }}</td>
                    <td>
                      <button (click)="open(row, null, dialog)">Details</button>
                      @if (canManage(row)) {
                        @if (row.status === 'ACTIVE') {
                          <button (click)="open(row, isAccount(row) ? 'BLOCKED' : 'ARCHIVED', dialog)">
                            {{ isAccount(row) ? 'Block' : 'Archive' }}
                          </button>
                        } @else {
                          <button (click)="open(row, 'ACTIVE', dialog)">{{ isAccount(row) ? 'Unblock' : 'Restore' }}</button>
                        }
                        <button class="text-bloom-danger-strong" (click)="open(row, 'REMOVED', dialog)">Remove</button>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else if (!error()) { <p class="py-6">No matching {{ kind() }}.</p> }
        <div class="mt-5 flex items-center justify-end gap-4">
          <button [disabled]="page() === 0 || loading() || busy()" (click)="go(page()-1)">Previous</button>
          <span>Page {{ page()+1 }}</span>
          <button [disabled]="!more() || loading() || busy()" (click)="go(page()+1)">Next</button>
        </div>
      </div>
      <dialog #dialog aria-label="Management details" class="m-auto max-w-[90vw] rounded-3xl p-6 text-bloom-ink"
        (cancel)="busy() && $event.preventDefault()">
        @if (selected(); as row) {
          <h2 class="font-display text-2xl">{{ title() }}</h2>
          @if (action(); as status) {
            <p class="my-4">{{ confirmation(row, status) }}</p>
            @if (actionError()) { <p role="alert">{{ actionError() }}</p> }
            <button class="storybook-btn-primary mr-4 rounded-full px-4 py-2" [disabled]="busy()" (click)="confirm(row,status,dialog)">Confirm</button>
          } @else {
            <p class="my-3">ID {{ row.id }} · {{ row.status }}</p>
            @if (isAccount(row)) {
              <p>{{ row.displayName }} · {{ row.role }}</p><p>{{ row.email }}</p><p class="my-3">{{ row.biography }}</p>
            } @else {
              <p>{{ row.visibility }} · {{ row.planted }} planted</p><p class="my-3">{{ row.description }}</p>
            }
          }
          <button [disabled]="busy()" (click)="dialog.close()">{{ action() ? 'Cancel' : 'Close' }}</button>
        }
      </dialog>
      }
    </section>
  `,
  styles: `
    th,td {padding:.9rem .6rem;border-bottom:1px solid var(--bloom-table-line)}
    td button {margin-right:.7rem;text-decoration:underline}
    button:disabled {opacity:.45}
    [aria-pressed=true] {background:var(--bloom-profile-green)}
    dialog::backdrop {background:var(--bloom-backdrop)}
  `,
})
export class AdminPage {
  private readonly api = inject(AccountService);
  private readonly store = inject(GardenStore);
  private readonly router = inject(Router);
  protected readonly tabs = ['users', 'gardens'] as const;
  protected readonly cards = [
    { key: 'users', label: 'Registered users' }, { key: 'active', label: 'Active users' },
    { key: 'blocked', label: 'Blocked users' }, { key: 'gardens', label: 'Total gardens' },
    { key: 'personal', label: 'Personal gardens' }, { key: 'shared', label: 'Shared gardens' },
  ] as const;
  protected readonly overview = signal<Overview | null>(null);
  protected readonly kind = signal<'users' | 'gardens'>('users');
  protected readonly search = signal('');
  protected readonly page = signal(0);
  protected readonly rows = signal<Row[]>([]);
  protected readonly more = signal(false);
  protected readonly loading = signal(false);
  protected readonly busy = signal(false);
  protected readonly denied = signal(false);
  protected readonly error = signal('');
  protected readonly actionError = signal('');
  protected readonly selected = signal<Row | null>(null);
  protected readonly action = signal<Status | null>(null);
  protected readonly title = computed(() => {
    const row = this.selected();
    return row ? (this.isAccount(row) ? row.username : row.name) : '';
  });
  private generation = 0;
  private readonly adminId = computed(() => {
    const user = this.store.currentUser();
    return user?.role === 'ADMIN' && this.store.isAuthenticated() ? user.id : null;
  });

  constructor() {
    effect(() => {
      const id = this.adminId();
      this.clearDashboard();
      this.denied.set(false);
      if (id !== null) {
        untracked(() => void this.refresh());
      } else if (this.store.isAuthenticated()) {
        void this.router.navigateByUrl('/profile');
      } else {
        void this.router.navigate(['/auth'], { queryParams: { returnTo: '/admin' } });
      }
    });
  }

  protected isAccount(row: Row): row is Account { return 'username' in row; }

  protected canManage(row: Row): boolean {
    return this.adminId() !== null && !this.denied() && row.status !== 'REMOVED' &&
      (this.isAccount(row) ? row.role === 'USER' : row.owner !== null);
  }

  protected confirmation(row: Row, status: Status): string {
    if (status === 'REMOVED') return 'Remove this record? Access will end and the record will be retained.';
    if (status === 'BLOCKED') return 'Block this account and end its current sessions?';
    if (status === 'ARCHIVED') return 'Archive this garden and hide it from users?';
    return this.isAccount(row) ? 'Unblock this account?' : 'Restore this garden?';
  }

  private clearDashboard(): void {
    this.generation++;
    this.selected.set(null);
    this.action.set(null);
    this.rows.set([]);
    this.overview.set(null);
    this.more.set(false);
    this.loading.set(false);
    this.busy.set(false);
    this.error.set('');
    this.actionError.set('');
    this.search.set('');
    this.page.set(0);
  }

  private handleAccessError(error: unknown): boolean {
    if (!(error instanceof BloomtimeApiError) || ![401, 403].includes(error.status)) return false;
    this.clearDashboard();
    this.denied.set(true);
    if (error.status === 401) void this.router.navigate(['/auth'], { queryParams: { returnTo: '/admin' } });
    return true;
  }

  protected select(kind: 'users' | 'gardens') {
    this.kind.set(kind);
    this.filter('');
  }

  protected filter(value: string) {
    this.search.set(value);
    this.go(0);
  }

  protected go(page: number) {
    this.page.set(page);
    void this.refresh();
  }

  protected async refresh() {
    if (this.adminId() === null || this.denied()) return;
    const generation = ++this.generation;
    this.loading.set(true);
    this.error.set('');
    this.rows.set([]);
    this.more.set(false);
    try {
      const [stats, result] = await Promise.all([
        this.overview() ?? this.api.overview(), this.api.list(this.kind(), this.search(), this.page()),
      ]);
      if (generation !== this.generation) return;
      this.overview.set(stats);
      this.rows.set(result.items);
      this.more.set(result.more);
    } catch (err) {
      if (generation !== this.generation || this.handleAccessError(err)) return;
      this.error.set(err instanceof Error ? err.message : 'Unable to load dashboard.');
    } finally {
      if (generation === this.generation) this.loading.set(false);
    }
  }

  protected open(row: Row, action: Status | null, dialog: HTMLDialogElement) {
    if (action && !this.canManage(row)) return;
    this.selected.set(row);
    this.action.set(action);
    this.actionError.set('');
    dialog.showModal();
  }

  protected async confirm(row: Row, status: Status, dialog: HTMLDialogElement) {
    if (this.busy() || !this.canManage(row) || row !== this.selected() || status !== this.action()) return;
    const generation = this.generation;
    this.busy.set(true);
    this.actionError.set('');
    try {
      if (this.isAccount(row)) {
        if (status === 'ARCHIVED') return;
        await this.api.changeUser(row.id, status);
      } else {
        if (status === 'BLOCKED') return;
        await this.api.changeGarden(row.id, status);
      }
      if (generation !== this.generation) return;
      dialog.close();
      this.selected.set(null);
      this.overview.set(null);
      await this.refresh();
    } catch (err) {
      if (generation !== this.generation) return;
      if (err instanceof BloomtimeApiError && err.status === 403 && /CORS/i.test(err.message)) {
        this.actionError.set('The staging API rejected this browser origin. Check the staging CORS settings.');
        return;
      }
      if (this.handleAccessError(err)) return;
      this.actionError.set(err instanceof Error ? err.message : 'Unable to update status.');
    } finally {
      this.busy.set(false);
    }
  }
}
