import type { Equipment, Fermentable, GrainGroup, Hop, Recipe, Style, Water, Yeast } from './types'

const G = (id: string, name: string, group: GrainGroup, y: number, ebc: number, dp: number, ferm: number, density: number, price: number, moisture = 0.04): Fermentable =>
  ({ id, name, group, yield: y, moisture, ebc, dp, ferm, density, price })
export const FERMENTABLES: Fermentable[] = [
  G('pilsen', 'Pilsen', 'base', .81, 3.5, 110, 1.01, .56, 1.6), G('pale', 'Pale Ale', 'base', .81, 6, 75, 1, .56, 1.7), G('maris', 'Maris Otter', 'base', .815, 6, 70, .99, .56, 2.3),
  G('viena', 'Viena', 'base', .8, 8, 65, .98, .56, 1.9), G('munich', 'Múnich', 'base', .79, 16, 50, .96, .56, 1.9), G('trigo', 'Trigo malteado', 'base', .84, 4, 95, 1, .68, 1.9),
  G('centeno', 'Centeno malteado', 'base', .82, 7, 85, .97, .66, 2.2), G('ahumada', 'Ahumada de haya', 'base', .8, 6, 90, .99, .56, 2.4),
  G('carapils', 'Carapils', 'caramelo', .74, 4, 0, .72, .56, 2.3), G('cara30', 'Caramelo 30', 'caramelo', .75, 30, 0, .78, .55, 2.3), G('cara60', 'Caramelo 60', 'caramelo', .74, 60, 0, .74, .55, 2.3),
  G('cara120', 'Caramelo 120', 'caramelo', .73, 120, 0, .68, .55, 2.4), G('cara300', 'Caramelo 300', 'caramelo', .72, 300, 0, .6, .54, 2.6), G('specialb', 'Special B', 'caramelo', .7, 290, 0, .6, .54, 2.8),
  G('melan', 'Melanoidina', 'caramelo', .78, 70, 10, .85, .55, 2.5), G('biscuit', 'Biscuit', 'tostada', .77, 50, 5, .85, .54, 2.5), G('chocolate', 'Chocolate', 'tostada', .72, 900, 0, .6, .5, 2.8),
  G('negra', 'Negra', 'tostada', .7, 1300, 0, .55, .48, 2.8), G('cebadatost', 'Cebada tostada', 'tostada', .7, 1150, 0, .55, .5, 2.6), G('carafa', 'Carafa III sin cáscara', 'tostada', .7, 1400, 0, .55, .5, 3.2),
  G('avena', 'Copos de avena', 'copos', .75, 3, 0, .9, .38, 2.4, .1), G('trigoc', 'Copos de trigo', 'copos', .77, 3, 0, .95, .38, 2.4, .1), G('maiz', 'Copos de maíz', 'copos', .85, 2, 0, 1.02, .4, 2.2, .1),
  G('arroz', 'Copos de arroz', 'copos', .84, 1, 0, 1.03, .4, 2.6, .1), G('cascarilla', 'Cascarilla de arroz', 'cascarilla', 0, 0, 0, 0, .12, 3, .1),
  G('azucar', 'Azúcar blanco', 'azucar', 1, 1, 0, 1, .85, 1.3, 0), G('candi', 'Candi oscuro', 'azucar', .8, 350, 0, .85, 1, 7, 0), G('miel', 'Miel', 'azucar', .8, 5, 0, .95, 1.4, 9, 0), G('lactosa', 'Lactosa', 'azucar', 1, 1, 0, 0, .7, 8, 0),
  G('dme', 'Extracto seco claro', 'extracto', .97, 9, 0, .97, .5, 9, .03), G('lme', 'Extracto líquido claro', 'extracto', .8, 9, 0, .96, 1.4, 6, 0)
]
const H = (id: string, name: string, alpha: number, oil: number, a: number[], price: number): Hop =>
  ({ id, name, alpha, oil, aroma: { citrico: a[0], tropical: a[1], floral: a[2], herbal: a[3], resina: a[4] }, price })
export const HOPS: Hop[] = [
  H('saaz', 'Saaz', 3.5, .6, [1, 0, 5, 8, 1], 45), H('hallertau', 'Hallertau Mittelfrüh', 4, .9, [2, 0, 7, 6, 1], 48), H('tettnang', 'Tettnang', 4.3, .8, [1, 0, 6, 7, 1], 48), H('perle', 'Perle', 7.5, 1, [1, 0, 4, 7, 3], 40),
  H('magnum', 'Magnum', 13, 2.2, [1, 0, 2, 3, 4], 38), H('nugget', 'Nugget', 13, 2, [1, 0, 3, 6, 6], 38), H('ekg', 'East Kent Goldings', 5.3, .8, [2, 0, 7, 6, 1], 50), H('fuggle', 'Fuggle', 4.5, .9, [1, 0, 4, 8, 2], 46),
  H('cascade', 'Cascade', 6.5, 1.4, [8, 3, 6, 2, 4], 42), H('centennial', 'Centennial', 10, 2, [8, 3, 6, 2, 6], 48), H('chinook', 'Chinook', 13, 2, [6, 1, 1, 5, 9], 44), H('columbus', 'Columbus', 15.5, 3, [5, 1, 1, 5, 9], 42),
  H('simcoe', 'Simcoe', 13, 2.3, [6, 6, 2, 3, 9], 58), H('amarillo', 'Amarillo', 9, 1.8, [9, 5, 6, 1, 2], 58), H('citra', 'Citra', 12.5, 2.6, [9, 9, 2, 1, 2], 62), H('mosaic', 'Mosaic', 12.3, 2, [6, 9, 3, 3, 5], 62),
  H('galaxy', 'Galaxy', 14, 3.5, [7, 10, 2, 1, 2], 68), H('nelson', 'Nelson Sauvin', 12, 1.1, [5, 9, 3, 1, 3], 72), H('sorachi', 'Sorachi Ace', 13, 2.5, [9, 1, 2, 7, 1], 60), H('idaho7', 'Idaho 7', 13, 1.6, [7, 8, 2, 3, 7], 58)
]
const Y = (id: string, name: string, kind: 'ale' | 'lager', attenuation: number, tMin: number, tMax: number, floc: number, tolerance: number, esters: number, phenols: number, unit: 'g' | 'sobre' = 'g', cells = 15, price = .35): Yeast =>
  ({ id, name, kind, attenuation, tMin, tMax, floc, tolerance, esters, phenols, unit, cells, price })
export const YEASTS: Yeast[] = [
  Y('us05', 'SafAle US-05', 'ale', .79, 16, 24, .5, 11, .22, 0), Y('s04', 'SafAle S-04', 'ale', .75, 15, 22, .9, 10, .5, 0), Y('w3470', 'SafLager W-34/70', 'lager', .81, 9, 16, .8, 10.5, .1, 0, 'g', 15, .5),
  Y('s189', 'SafLager S-189', 'lager', .81, 9, 16, .75, 11, .15, 0, 'g', 15, .5), Y('k97', 'SafAle K-97', 'ale', .8, 14, 22, .4, 11, .3, .05), Y('wb06', 'SafAle WB-06', 'ale', .87, 18, 26, .15, 11, .6, .6),
  Y('t58', 'SafAle T-58', 'ale', .72, 18, 26, .4, 11, .7, .6), Y('be256', 'SafAle BE-256', 'ale', .84, 17, 26, .8, 12, .7, .15), Y('be134', 'SafAle BE-134', 'ale', .9, 18, 28, .2, 12, .65, .6),
  Y('nottingham', 'LalBrew Nottingham', 'ale', .8, 12, 22, .85, 13, .2, 0), Y('verdant', 'LalBrew Verdant IPA', 'ale', .76, 18, 23, .5, 10, .65, 0), Y('kveik', 'LalBrew Voss Kveik', 'ale', .79, 25, 40, .85, 12, .5, 0),
  Y('munichc', 'LalBrew Munich Classic', 'ale', .78, 17, 25, .2, 11, .85, .7), Y('liqcal', 'Ale americana líquida', 'ale', .77, 17, 22, .6, 11, .2, 0, 'sobre', 200, 9), Y('liqabb', 'Abadía belga líquida', 'ale', .78, 18, 27, .5, 13, .8, .5, 'sobre', 200, 9)
]
const W = (id: string, name: string, ca: number, mg: number, na: number, cl: number, so4: number, hco3: number): Water => ({ id, name, ca, mg, na, cl, so4, hco3 })
export const WATERS: Water[] = [
  W('blanda', 'Muy blanda', 10, 2, 5, 8, 8, 25), W('madrid', 'Madrid, aproximada', 12, 3, 8, 10, 12, 40), W('media', 'Dureza media', 60, 10, 20, 30, 45, 150), W('levante', 'Mediterránea dura', 110, 35, 60, 100, 160, 260),
  W('osmosis', 'Ósmosis', 0, 0, 1, 0, 0, 2), W('pilsen', 'Perfil Pilsen', 7, 2, 2, 5, 5, 15), W('burton', 'Perfil Burton', 275, 40, 25, 35, 610, 270), W('dublin', 'Perfil Dublín', 118, 4, 12, 19, 55, 319)
]
export const EQUIPMENT: Equipment[] = [
  { id: 'casero20', name: 'Casero, 20 L', hopperL: 7, rollerLength: 12.7, rollerDiameter: 3.8, rpm: 180, mashTunL: 35, mashTunDiameter: 35, deadSpace: 1, kettleL: 38, evaporation: 3.2, kettleLoss: 1.5, kettlePower: 2.8, fermenterL: 30, tempControl: true, altitude: 650, efficiency: .93 },
  { id: 'avanzado50', name: 'Avanzado, 50 L', hopperL: 15, rollerLength: 15, rollerDiameter: 5, rpm: 220, mashTunL: 80, mashTunDiameter: 45, deadSpace: 2, kettleL: 85, evaporation: 5.5, kettleLoss: 3, kettlePower: 5.5, fermenterL: 70, tempControl: true, altitude: 650, efficiency: .93 },
  { id: 'piloto200', name: 'Piloto, 200 L', hopperL: 60, rollerLength: 25, rollerDiameter: 10, rpm: 250, mashTunL: 300, mashTunDiameter: 75, deadSpace: 6, kettleL: 330, evaporation: 15, kettleLoss: 9, kettlePower: 18, fermenterL: 260, tempControl: true, altitude: 650, efficiency: .94 },
  { id: 'micro1000', name: 'Microcervecería, 1.000 L', hopperL: 250, rollerLength: 40, rollerDiameter: 15, rpm: 300, mashTunL: 1500, mashTunDiameter: 140, deadSpace: 25, kettleL: 1600, evaporation: 65, kettleLoss: 40, kettlePower: 90, fermenterL: 1300, tempControl: true, altitude: 650, efficiency: .95 }
]
const S = (id: string, name: string, og: [number, number], fg: [number, number], abv: [number, number], ibu: [number, number], srm: [number, number]): Style => ({ id, name, og, fg, abv, ibu, ebc: [Math.round(srm[0] * 1.97), Math.round(srm[1] * 1.97)] })
export const STYLES: Style[] = [
  S('apa', 'American Pale Ale', [1.045, 1.06], [1.01, 1.015], [4.5, 6.2], [30, 50], [5, 10]), S('ipa', 'American IPA', [1.056, 1.07], [1.008, 1.014], [5.5, 7.5], [40, 70], [6, 14]), S('neipa', 'Hazy IPA', [1.06, 1.085], [1.01, 1.015], [6, 9], [25, 60], [3, 7]),
  S('dipa', 'Doble IPA', [1.065, 1.085], [1.008, 1.018], [7.5, 10], [60, 100], [6, 14]), S('pils', 'German Pils', [1.044, 1.05], [1.008, 1.013], [4.4, 5.2], [22, 40], [2, 4]), S('czech', 'Czech Premium Pale Lager', [1.044, 1.06], [1.013, 1.017], [4.2, 5.8], [30, 45], [3.5, 6]),
  S('helles', 'Munich Helles', [1.044, 1.048], [1.006, 1.012], [4.7, 5.4], [16, 22], [3, 5]), S('dunkel', 'Munich Dunkel', [1.048, 1.056], [1.01, 1.016], [4.5, 5.6], [18, 28], [17, 28]), S('weizen', 'Weissbier', [1.044, 1.053], [1.008, 1.014], [4.3, 5.6], [8, 15], [2, 6]),
  S('wit', 'Witbier', [1.044, 1.052], [1.008, 1.012], [4.5, 5.5], [8, 20], [2, 4]), S('saison', 'Saison', [1.048, 1.065], [1.002, 1.008], [5, 7], [20, 35], [5, 14]), S('tripel', 'Belgian Tripel', [1.075, 1.085], [1.008, 1.014], [7.5, 9.5], [20, 40], [4.5, 7]),
  S('dubbel', 'Belgian Dubbel', [1.062, 1.075], [1.008, 1.018], [6, 7.6], [15, 25], [10, 17]), S('bitter', 'Best Bitter', [1.04, 1.048], [1.008, 1.012], [3.8, 4.6], [25, 40], [8, 16]), S('porter', 'American Porter', [1.05, 1.07], [1.012, 1.018], [4.8, 6.5], [25, 50], [22, 40]),
  S('stout', 'Irish Stout', [1.036, 1.044], [1.007, 1.011], [3.8, 5], [25, 45], [25, 40]), S('ris', 'Imperial Stout', [1.075, 1.115], [1.018, 1.03], [8, 12], [50, 90], [30, 40]), S('kolsch', 'Kölsch', [1.044, 1.05], [1.007, 1.011], [4.4, 5.2], [18, 30], [3.5, 5])
]

const g = (id: string) => FERMENTABLES.find(x => x.id === id)!, h = (id: string) => HOPS.find(x => x.id === id)!, y = (id: string) => YEASTS.find(x => x.id === id)!
const base = (): Omit<Recipe, 'name' | 'styleId' | 'grains' | 'hops' | 'yeast'> => ({
  batchL: 20, mill: { gap: 1.1 }, mash: { ratio: 3, sparge: 'lotes', grainTemp: 18, steps: [{ temp: 66, min: 60 }] },
  water: WATERS[1], salts: { gypsum: 3, cacl: 3, lactic: 1 }, boil: { min: 60, wpTemp: 80, wpMin: 15 },
  ferm: { ambient: 20, steps: [{ temp: 19, days: 10 }], condTemp: 4, condDays: 4 }, pack: { method: 'botella', vols: 2.4, sugar: 'sacarosa', tempC: 5, weeks: 3 }, equipment: EQUIPMENT[0]
})
const hop = (id: string, grams: number, use: Recipe['hops'][number]['use'], min = 0): Recipe['hops'][number] => ({ item: h(id), g: grams, use, min, form: 'pellet' })
export const RECIPES: Recipe[] = [
  { ...base(), name: 'Pale Ale del barrio', styleId: 'apa', grains: [{ item: g('pale'), kg: 4.2 }, { item: g('munich'), kg: .4 }, { item: g('cara30'), kg: .25 }], hops: [hop('magnum', 12, 'hervido', 60), hop('cascade', 20, 'hervido', 10), hop('citra', 30, 'whirlpool'), hop('citra', 40, 'dry-hop')], yeast: { item: y('us05'), amount: 11.5, viability: 95 } },
  { ...base(), name: 'Pilsner de invierno', styleId: 'pils', grains: [{ item: g('pilsen'), kg: 3.75 }, { item: g('carapils'), kg: .15 }], hops: [hop('perle', 28, 'hervido', 60), hop('hallertau', 25, 'hervido', 15), hop('saaz', 30, 'hervido', 2)], yeast: { item: y('w3470'), amount: 23, viability: 95 },
    boil: { min: 90, wpTemp: 80, wpMin: 5 }, mash: { ratio: 3.2, sparge: 'continuo', grainTemp: 18, steps: [{ temp: 63, min: 40 }, { temp: 72, min: 25 }] }, ferm: { ambient: 18, steps: [{ temp: 12, days: 12 }, { temp: 17, days: 3 }], condTemp: 2, condDays: 28 }, pack: { method: 'barril', vols: 2.6, sugar: 'sacarosa', tempC: 4, weeks: 2 } },
  { ...base(), name: 'Stout de sobremesa', styleId: 'stout', grains: [{ item: g('maris'), kg: 2.9 }, { item: g('avena'), kg: .5 }, { item: g('cebadatost'), kg: .35 }], hops: [hop('ekg', 60, 'hervido', 60)], yeast: { item: y('s04'), amount: 11.5, viability: 95 }, salts: { gypsum: 0, cacl: 3, lactic: 0 }, pack: { method: 'botella', vols: 2, sugar: 'sacarosa', tempC: 8, weeks: 4 } },
  { ...base(), name: 'Trigo de terraza', styleId: 'weizen', grains: [{ item: g('trigo'), kg: 2.3 }, { item: g('pilsen'), kg: 2 }, { item: g('cascarilla'), kg: .15 }], hops: [hop('hallertau', 20, 'hervido', 60)], yeast: { item: y('munichc'), amount: 11.5, viability: 95 }, mill: { gap: 1.2 }, ferm: { ambient: 20, steps: [{ temp: 19, days: 9 }], condTemp: 10, condDays: 2 }, pack: { method: 'botella', vols: 3.2, sugar: 'sacarosa', tempC: 6, weeks: 2 } },
  { ...base(), name: 'Tripel de domingo', styleId: 'tripel', grains: [{ item: g('pilsen'), kg: 5.7 }, { item: g('azucar'), kg: .6 }], hops: [hop('hallertau', 55, 'hervido', 60), hop('saaz', 25, 'hervido', 10)], yeast: { item: y('be256'), amount: 23, viability: 95 }, mash: { ratio: 3, sparge: 'lotes', grainTemp: 18, steps: [{ temp: 67, min: 60 }] }, boil: { min: 90, wpTemp: 80, wpMin: 0 }, ferm: { ambient: 20, steps: [{ temp: 19, days: 5 }, { temp: 23, days: 12 }], condTemp: 4, condDays: 10 }, pack: { method: 'botella', vols: 3, sugar: 'sacarosa', tempC: 8, weeks: 8 } }
]
