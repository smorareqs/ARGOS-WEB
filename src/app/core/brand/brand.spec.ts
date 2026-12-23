import { DestroyRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { SessionStore } from '../store/session.store';
import { ARGOS_PALETTE, BrandPalette, brandProblem, contrastWithWhite, fixBrandColor, normalizeHex } from './brand';
import { BrandService } from './brand.service';

const ENTRE_ARENAS: BrandPalette = { primary: '#12304E', accent: '#709AA4', action: '#12304E', background: '#F4F3F2' };

describe('colores de marca', () => {
  it('normaliza códigos y descarta lo incompleto', () => {
    expect(normalizeHex(' 12304e ')).toBe('#12304E');
    for (const bad of ['#123', 'azul', '#12304E;', '']) expect(normalizeHex(bad)).toBeNull();
  });

  it('mide el contraste igual que el backend', () => {
    expect(contrastWithWhite('#767676')).toBeCloseTo(4.54, 2);
    expect(contrastWithWhite('#000000')).toBeCloseTo(21, 5);
  });

  it('los colores de ARGOS y los de Entre Arenas son válidos', () => {
    for (const p of [ARGOS_PALETTE, ENTRE_ARENAS]) {
      for (const k of ['primary', 'accent', 'action', 'background'] as const) expect(brandProblem(k, p[k])).toBeNull();
    }
  });

  it('propone un tono cercano que sí se lee', () => {
    expect(brandProblem('action', '#709AA4')).not.toBeNull();
    expect(brandProblem('action', fixBrandColor('action', '#709AA4'))).toBeNull();
    expect(brandProblem('background', fixBrandColor('background', '#847975'))).toBeNull();
    expect(fixBrandColor('primary', '#12304E')).toBe('#12304E');
  });
});

describe('BrandService', () => {
  const root = document.documentElement;
  const tenant = signal<{ brand: BrandPalette | null } | null>(null);
  const color = () => root.style.getPropertyValue('--color-primary');
  let leave: () => void;

  beforeEach(() => {
    tenant.set(null);
    TestBed.configureTestingModule({ providers: [{ provide: SessionStore, useValue: { tenant } }] });
    TestBed.inject(BrandService).start({ onDestroy: (fn: () => void) => ((leave = fn), () => undefined) } as unknown as DestroyRef);
    TestBed.tick();
  });

  it('pinta la empresa activa y limpia al cambiar a una sin marca o al salir', () => {
    expect(root.hasAttribute('data-brand')).toBe(false);
    tenant.set({ brand: ENTRE_ARENAS });
    TestBed.tick();
    expect(root.hasAttribute('data-brand')).toBe(true);
    expect(color()).toBe('#12304E');
    expect(root.style.getPropertyValue('--primary-rgb')).toBe('18 48 78');
    tenant.set({ brand: null });
    TestBed.tick();
    expect(root.hasAttribute('data-brand')).toBe(false);
    expect(color()).toBe('');
    tenant.set({ brand: ENTRE_ARENAS });
    TestBed.tick();
    leave();
    expect(color()).toBe('');
  });

  it('la vista previa no se queda si no se guarda', () => {
    const brand = TestBed.inject(BrandService);
    tenant.set({ brand: ENTRE_ARENAS });
    brand.preview({ ...ENTRE_ARENAS, primary: '#402010' });
    TestBed.tick();
    expect(color()).toBe('#402010');
    brand.preview(undefined);
    TestBed.tick();
    expect(color()).toBe('#12304E');
  });
});
