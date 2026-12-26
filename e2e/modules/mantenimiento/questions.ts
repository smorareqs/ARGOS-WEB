import { CallTheApi, Question } from '@screenplay';
import { TicketRow } from './data';

export const TheTicket = (title: string) =>
  Question.about(`la incidencia «${title}» según la API`, async (actor) => {
    const { items } = await CallTheApi.as(actor).get<{ items: TicketRow[] }>('/tickets', { q: title, limit: 50 });
    return items.find((t) => t.title === title) ?? null;
  });

export interface AssetRow { id: string; name: string; status: string; is_active: boolean; brand: string | null; vendor_id: string | null }
export interface PlanRow { id: string; name: string; asset_id: string; frequency_days: number; is_active: boolean }
export interface VendorRow { id: string; name: string; is_active: boolean; phone: string | null }

const listed = <T extends { name: string }>(path: string, name: string) =>
  Question.about(`«${name}» en ${path} según la API`, async (actor) => {
    const { items } = await CallTheApi.as(actor).get<{ items: T[] }>(path);
    return items.find((x) => x.name === name) ?? null;
  });

export const TheAsset = (name: string) => listed<AssetRow>('/assets', name);
export const DocumentsOf = (assetId: string) =>
  Question.about('los documentos del activo según la API', async (actor) =>
    (await CallTheApi.as(actor).get<{ documents: { name: string }[] }>(`/assets/${assetId}`)).documents.length,
  );

export const ThePlan = (name: string) => listed<PlanRow>('/maintenance/plans', name);
export const TheVendor = (name: string) => listed<VendorRow>('/vendors', name);
