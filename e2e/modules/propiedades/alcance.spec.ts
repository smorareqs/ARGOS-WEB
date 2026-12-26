import { ApiFailure, CallTheApi, Ensure, Question, containsText, hasCount, isGone, isVisible } from '@screenplay';
import { Button, Heading, Row, Tab, test, unique } from '@support';
import { aCode, aCompany, createProperty, userId } from './data';
import { Visit } from './tasks';
import { OtherPropertySelect, PageBody } from './ui';

/** Estado HTTP al pedir algo por la API con la sesión de la persona. */
const StatusOf = (path: string) =>
  Question.about(`la respuesta de GET ${path}`, (actor) =>
    CallTheApi.as(actor)
      .get(path)
      .then(() => 200, (e: unknown) => (e as ApiFailure).status),
  );

test.describe('Propiedades: cada quien ve lo suyo', () => {
  for (const { role, label, relation } of [
    { role: 'cleaner', label: 'limpieza', relation: 'assignments' },
    { role: 'owner', label: 'propietario', relation: 'owners' },
  ]) {
    test(`${label} solo ve sus propiedades y no puede cambiarlas`, async ({ stage }) => {
      const { company, api } = await aCompany(stage);
      const account = await stage.newMember(company, role);
      const mine = aCode('MIA');
      const theirs = aCode('AJENA');
      const myProperty = await createProperty(api, { code: mine, name: unique('Mía') });
      const otherProperty = await createProperty(api, { code: theirs, name: unique('Ajena') });
      await api.put(`/properties/${myProperty.id}/${relation}`, { user_ids: [await userId(api, company.id, account.email)] });
      const person = await stage.signedIn(account);

      await person.attemptsTo(
        Visit.properties('?vista=tabla'),
        Ensure.that(Row(mine), isVisible()),
        Ensure.that(Row(theirs), hasCount(0)),
        Ensure.that(Button('Nueva propiedad'), hasCount(0)),
        Ensure.that(Button('Nuevo edificio'), hasCount(0)),
        Visit.property(mine),
        Ensure.that(Heading(myProperty.name).first(), isVisible()),
        Ensure.that(Button('Editar'), hasCount(0)),
        Ensure.that(Button('Más acciones'), hasCount(0)),
        Ensure.that(Button('Subir foto'), hasCount(0)),
        Ensure.that(Tab('Historial'), isGone()),
        Ensure.that(OtherPropertySelect, hasCount(0)),
        Visit.property(theirs),
        Ensure.that(PageBody, containsText('No encontramos esa propiedad')),
        // El alcance lo impone el servidor, no solo la pantalla.
        Ensure.eventually(StatusOf(`/properties/${otherProperty.id}`), (it) => it.toBe(404)),
      );
    });
  }
});
