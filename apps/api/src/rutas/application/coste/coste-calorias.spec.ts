import { describe, expect, it } from 'vitest';
import { CosteCalorias } from './coste-calorias.js';


// calorías = MET × peso (kg) × duración (h), con peso de referencia 70 kg
describe('CosteCalorias (estrategia MET)', () => {
  const estrategia = new CosteCalorias();

  // MET de a peu tret de la web al igual que el de en bicicleta
  // https://pacompendium.com/wp-content/uploads/2024/01/2024-adult-compendium_1_2024.pdf
  it('a pie, 60 min: 4 MET x 70 kg x 1 h = 280 kcal', async () => {
    const coste = await estrategia.calcular({ modo: 'A_PIE', distanciaKm: 5, duracionMinutos: 60 });

    expect(coste).toMatchObject({ tipo: 'CALORIAS', unidad: 'kcal' });
    expect(coste.valor).toBeCloseTo(280, 2);
  });

  it('en bicicleta, 60 min: 6,8 MET x 70 kg x 1 h = 476 kcal', async () => {
    const coste = await estrategia.calcular({ modo: 'BICICLETA', distanciaKm: 15, duracionMinutos: 60 });

    expect(coste).toMatchObject({ tipo: 'CALORIAS', unidad: 'kcal' });
    expect(coste.valor).toBeCloseTo(476, 2);
  });

  it('a pie, 30 min: la mitad de calorías que en 60 min', async () => {
    const coste = await estrategia.calcular({ modo: 'A_PIE', distanciaKm: 2.5, duracionMinutos: 30 });

    expect(coste.valor).toBeCloseTo(140, 2);
  });

  it('en bicicleta gasta más que a pie en la misma duración', async () => {
    const aPie = await estrategia.calcular({ modo: 'A_PIE', distanciaKm: 5, duracionMinutos: 45 });
    const bici = await estrategia.calcular({ modo: 'BICICLETA', distanciaKm: 5, duracionMinutos: 45 });

    expect(bici.valor).toBeGreaterThan(aPie.valor);
  });
});
