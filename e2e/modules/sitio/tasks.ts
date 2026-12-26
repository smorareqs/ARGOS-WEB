import { Click, Enter, Task } from '@screenplay';
import { Field, Option } from '@support';
import { DemoPanel, RequestDemo, SendDemo } from './ui';

export const OpenTheDemoForm = () => Task.where('abre el formulario de demo', Click.on(RequestDemo));

export const RequestADemo = (data: { name: string; company: string; email: string; size: string }) =>
  Task.where(
    'pide una demo',
    Enter.theValue(data.name).into(Field('Tu nombre').inside(DemoPanel)),
    Enter.theValue(data.company).into(Field('Empresa').inside(DemoPanel)),
    Enter.theValue(data.email).into(Field('Correo de trabajo').inside(DemoPanel)),
    Click.on(Option(data.size).inside(DemoPanel)),
    Click.on(SendDemo),
  );
