import { Choose, Click, Enter, Open, Task, Upload } from '@screenplay';
import { Button, Field, Tab, aPhoto } from '@support';
import { BookingDrawer, Choice, Combo, FileInput, NewBookingDrawer } from './ui';

export const Visit = {
  reservations: (query = '') => Open.url(`/reservas${query}`),
  booking: (id: string) => Open.url(`/reservas?ver=${id}`),
};

export interface Draft { property: string; from: string; to: string; name: string; email?: string; document?: string; deposit?: number; mail?: boolean }

export const FillBooking = (d: Draft) =>
  Task.where(
    `llena una reserva para ${d.name}`,
    Choose.option(d.property).from(Combo('Propiedad').inside(NewBookingDrawer)),
    Enter.theValue(d.from).into(Field('Entrada').inside(NewBookingDrawer)),
    Enter.theValue(d.to).into(Field('Salida').inside(NewBookingDrawer)),
    Click.on(Choice('Nuevo').inside(NewBookingDrawer)),
    Enter.theValue(d.name).into(Field('Nombre').inside(NewBookingDrawer)),
    ...(d.email ? [Enter.theValue(d.email).into(Field('Correo').inside(NewBookingDrawer))] : []),
    ...(d.document ? [Enter.theValue(d.document).into(Field('Documento').inside(NewBookingDrawer))] : []),
    ...(d.deposit === undefined ? [] : [Enter.theValue(d.deposit).into(Field('Depósito (Q)').inside(NewBookingDrawer))]),
  );

export const Submit = Click.on(Button('Crear reserva').inside(NewBookingDrawer));

export const RegisterGuest = (data: { email: string; dpi: string }) =>
  Task.where(
    'registra los datos y las fotos del huésped',
    Click.on(Button('Registrar').inside(BookingDrawer)),
    Enter.theValue(data.email).into(Field('Correo').inside(BookingDrawer)),
    Enter.theValue(data.dpi).into(Field('Número').inside(BookingDrawer)),
    Upload.file(aPhoto('frente.png')).to(FileInput(/Foto del frente/).inside(BookingDrawer)),
    Upload.file(aPhoto('reverso.png')).to(FileInput(/Foto del reverso/).inside(BookingDrawer)),
    Click.on(Button('Guardar registro').inside(BookingDrawer)),
  );

export const GoTo = (tab: 'Huéspedes' | 'Depósito' | 'Inspecciones' | 'Historial') => Click.on(Tab(tab).inside(BookingDrawer));
