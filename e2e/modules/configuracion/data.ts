import { NewCompany, Feature, Stage } from '@support';

/** SIEMPRE una empresa propia: aquí todo afecta a la empresa entera. */
export async function aCompany(stage: Stage, features: Partial<Record<Feature, boolean>> = {}) {
  const company: NewCompany = await stage.newCompany(features);
  const admin = await stage.signedIn(company.admin);
  return { company, admin, api: stage.apiOf(company.admin) };
}
