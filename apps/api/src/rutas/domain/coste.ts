// ============================================================================
// BLOQUE 1 · El resultado de calcular un coste
// ============================================================================
// Es el "dato" que devuelve cualquier estrategia. Sirve para HU16 (euros) y
// HU17 (calorías), por eso vive en domain/: no depende de Prisma ni de APIs.

export interface Coste {
  // El resultado del coste, tanto en euros como en kcal.
  // Para que sirva cuando se calcule el precio al ir en coche y
  // por otro lado el coste de las calorias que quemas yendo caminando o en bicicleta.
  // esto es lo que se le muestra al usuario
  valor: number;
  unidad: 'EUR' | 'kcal';

  // El tipo de formula utilizada. Lo especifica el usuario.
  tipo: 'COMBUSTIBLE' | 'ELECTRICIDAD' | 'CALORIAS';

  // Precios usados en el cálculo. Son opcionales porque cada estrategia
  // rellena solo el suyo: combustión → precioPorLitro, eléctrico → precioMWh.
  precioPorLitro?: number; // €/L
  precioMWh?: number; // €/MWh (la estrategia lo pasa a €/kWh dividiendo entre 1000)
}
