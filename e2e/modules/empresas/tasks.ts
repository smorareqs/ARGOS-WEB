import { Click, Ensure, Enter, Task, isVisible } from '@screenplay';
import { Button, Field, MenuItem } from '@support';
import { AddCompany, AddCompanyPanel, CompanyMenu } from './ui';

export const OpenTheCompanyForm = () =>
  Task.where('abre «Agregar empresa»', Click.on(CompanyMenu), Click.on(AddCompany), Ensure.that(AddCompanyPanel, isVisible()));

export const CreateTheCompany = (name: string) =>
  Task.where(
    `crea la empresa ${name}`,
    Enter.theValue(name).into(Field('Nombre de la empresa').inside(AddCompanyPanel)),
    Click.on(Button('Crear empresa').inside(AddCompanyPanel)),
  );

export const SwitchTo = (name: string) => Task.where(`se cambia a ${name}`, Click.on(CompanyMenu), Click.on(MenuItem(name)));
