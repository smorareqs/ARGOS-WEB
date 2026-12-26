import { Account, Stage, token, unique } from '@support';

export async function aProperty(stage: Stage, admin: Account) {
  const code = `BI-${token().slice(-6)}`.toUpperCase();
  const name = unique('Casa');
  const { id } = await stage.apiOf(admin).post<{ id: string }>('/properties', { code, name, type: 'house' });
  return { id, code, name };
}
