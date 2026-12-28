import { freeze } from './snapshot';

describe('freeze (copia de la pantalla para una sugerencia)', () => {
  const xml = () => new XMLSerializer().serializeToString(freeze().svg);

  beforeEach(() => {
    document.documentElement.setAttribute('data-brand', '');
    document.documentElement.style.setProperty('--color-primary', '#123456');
    document.body.innerHTML = '';
  });
  afterEach(() => {
    document.documentElement.removeAttribute('data-brand');
    document.documentElement.removeAttribute('style');
    document.body.innerHTML = '';
  });

  it('lleva lo escrito y lo marcado, con la marca de la empresa', () => {
    document.body.innerHTML = '<input id="a"><textarea id="b"></textarea><input type="checkbox" id="c"><select><option>uno</option><option id="d">dos</option></select>';
    (document.getElementById('a') as HTMLInputElement).value = 'Casa <Azul> & "sol"';
    (document.getElementById('b') as HTMLTextAreaElement).value = 'nota';
    (document.getElementById('c') as HTMLInputElement).checked = true;
    (document.getElementById('d') as HTMLOptionElement).selected = true;
    const { svg } = freeze();
    expect(svg.getAttribute('data-brand')).toBe('');
    expect(svg.getAttribute('style')).toContain('--color-primary: #123456');
    expect(svg.querySelector('#a')?.getAttribute('value')).toBe('Casa <Azul> & "sol"');
    expect(svg.querySelector('#b')?.textContent).toBe('nota');
    expect(svg.querySelector('#c')?.hasAttribute('checked')).toBe(true);
    expect(svg.querySelector('#d')?.hasAttribute('selected')).toBe(true);
    // Y la página de verdad no cambió.
    expect(document.getElementById('a')?.hasAttribute('value')).toBe(false);
  });

  it('no lleva contraseñas, ni datos privados, ni el propio botón de sugerencias', () => {
    document.body.innerHTML = `
      <input type="password" id="p">
      <pre data-private>Caja 4821</pre>
      <app-input data-private><input id="doc"></app-input>
      <div data-feedback>Sugerencias</div>
      <!-- nota -- interna --><script>var x = 1</script>`;
    (document.getElementById('p') as HTMLInputElement).value = 'hunter2';
    (document.getElementById('doc') as HTMLInputElement).value = '2548 90123 0101';
    const out = xml();
    expect(out).not.toMatch(/hunter2|4821|2548|0101|Sugerencias|interna|var x/);
    expect(out).toContain('•••• ••••');
    expect(new DOMParser().parseFromString(out, 'image/svg+xml').querySelector('parsererror')).toBeNull();
    expect(document.body.textContent).toContain('Caja 4821');
  });

  it('no vuelve a bajar las fotos: las deja en blanco hasta revelar', () => {
    document.body.innerHTML = '<img src="https://s3/foto.jpg?firma=1" srcset="a 1x, b 2x" loading="lazy">';
    const out = xml();
    expect(out).not.toContain('https://s3');
    expect(out).toContain('data:image/gif');
  });
});
