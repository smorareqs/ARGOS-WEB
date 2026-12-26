import { TestBed } from '@angular/core/testing';
import { AuthApi } from '../auth/auth-api.service';
import { MeResponse, RefreshResponse, SessionResponse } from '../auth/auth.models';
import { TokenStorage } from '../auth/token-storage';
import { SessionStore } from './session.store';

const ME = { user: { full_name: 'Ana Morales', is_platform_admin: false }, tenant: null, role: null } as unknown as MeResponse;
const SESSION = { status: 'authenticated', access_token: 'a1', refresh_token: 'r1' } as Extract<SessionResponse, { status: 'authenticated' }>;

describe('SessionStore: cerrar sesión', () => {
  let answer: (r: RefreshResponse) => void;
  const revoked: string[] = [];
  let store: SessionStore;

  beforeEach(async () => {
    revoked.length = 0;
    TokenStorage.clearRefresh();
    const api: Partial<AuthApi> = {
      me: async () => ME,
      refresh: () => new Promise<RefreshResponse>((resolve) => (answer = resolve)),
      logout: async (t) => void revoked.push(t),
    };
    TestBed.configureTestingModule({ providers: [{ provide: AuthApi, useValue: api }] });
    store = TestBed.inject(SessionStore);
    await store.establish(SESSION, true);
  });

  afterEach(() => TokenStorage.clearRefresh());

  it('una renovación en vuelo no vuelve a abrir la sesión, y su token se revoca', async () => {
    const renewing = store.refreshAccess();
    await store.signOut();
    answer({ access_token: 'a2', refresh_token: 'r2' } as RefreshResponse);

    expect(await renewing).toBeNull();
    expect(TokenStorage.readRefresh()).toBeNull();
    expect(store.token()).toBeNull();
    expect(store.isAuthenticated()).toBe(false);
    expect(revoked).toEqual(['r1', 'r2']);
  });

  it('distingue la que cerró la persona de la que venció, hasta que vuelve a entrar', async () => {
    expect(store.signedOut()).toBe(false);
    await store.signOut();
    expect(store.signedOut()).toBe(true);
    await store.establish(SESSION, true);
    expect(store.signedOut()).toBe(false);
  });
});
