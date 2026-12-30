import type { Notice, Recipe, Stage, Tuning } from './types'
import { ibuBrau } from './legacy'

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
const sum = <T,>(xs: T[], f: (x: T) => number) => xs.reduce((s, x) => s + f(x), 0)
/** Puntos de densidad · L aportados por 1 kg de sacarosa */
const POINTS = 384
/** Volumen que ocupa 1 kg de extracto disuelto */
const EXTRACT_VOL = 0.62
const SHRINK = 0.96
export const NO_TUNING: Tuning = { eff: 1, att: 1, ibu: 1, evap: 1 }

export const sgToPlato = (sg: number) => -616.868 + 1111.14 * sg - 630.272 * sg ** 2 + 135.997 * sg ** 3
export const boilingPoint = (altitude: number) => 100 - altitude / 300

/** Isomerización de alfa-ácidos respecto a 100 °C (Malowicki, 2005) */
const isoRate = (t: number) => Math.exp(-11858 * (1 / (t + 273.15) - 1 / 373.15))
/** Utilización de Tinseth */
const tinseth = (min: number, sg: number) => 1.65 * 0.000125 ** (sg - 1) * (1 - Math.exp(-0.04 * min)) / 4.15

/* ---------- Macerado: cinética de las amilasas, paso de 1 minuto ---------- */
export interface MashPoint { min: number; temp: number; converted: number; fermentable: number; alpha: number; beta: number }
export function mashKinetics(steps: { temp: number; min: number }[], dp: number, ph: number) {
  const phAlpha = Math.exp(-(((ph - 5.6) / 0.75) ** 2)), phBeta = Math.exp(-(((ph - 5.4) / 0.65) ** 2))
  const power = clamp(dp / 45, 0, 1) ** 1.3
  let starch = 1, dextrin = 0, limit = 0, sugar = 0, alpha = power, beta = power, min = 0
  let temp = steps[0]?.temp ?? 66
  const out: MashPoint[] = [{ min, temp, converted: 0, fermentable: 0, alpha, beta }]
  for (const s of steps) {
    let held = 0
    while (held < s.min && min < 400) {
      // las rampas suben o bajan 1 °C por minuto y no cuentan como reposo
      if (Math.abs(temp - s.temp) > 0.5) temp += Math.sign(s.temp - temp)
      else { temp = s.temp; held++ }
      min++
      const speed = 2 ** ((temp - 66) / 10)
      const gel = 1 / (1 + Math.exp(-(temp - 60.5) / 1.3))
      const dS = starch * (1 - Math.exp(-0.085 * alpha * phAlpha * speed * gel))
      starch -= dS
      sugar += dS * 0.46; dextrin += dS * 0.4; limit += dS * 0.14
      const dD = dextrin * (1 - Math.exp(-0.06 * beta * phBeta * speed))
      dextrin -= dD; sugar += dD
      beta *= 2 ** (-1 / (45 * Math.exp(-0.33 * (temp - 65))))
      alpha *= 2 ** (-1 / (90 * Math.exp(-0.33 * (temp - 72))))
      const converted = 1 - starch
      out.push({ min, temp, converted, fermentable: converted > 0 ? sugar / converted : 0, alpha, beta })
    }
  }
  return out
}
const REF_FERMENTABLE = mashKinetics([{ temp: 66, min: 60 }], 100, 5.4).at(-1)!.fermentable

/* ---------- Color ---------- */
/** Morey, en EBC, para la simulación y las miniaturas de recetas. */
export function colorReceta(r: Recipe) {
  const postBoil = r.batchL + r.equipment.kettleLoss
  const mcu = sum(r.grains, g => g.kg * 2.20462 * (g.item.ebc / 1.97 + 0.76) / 1.3546) / (postBoil / 3.78541)
  return mcu > 0 ? 1.4922 * mcu ** 0.6859 * 1.97 * (1 + 0.0006 * (r.boil.min - 60)) : 0
}

export function ebcToHex(ebc: number) {
  const srm = clamp(ebc / 1.97, 0.5, 50)
  const stops: [number, number, number, number][] = [
    [0.5, 255, 240, 165], [2, 252, 222, 100], [4, 246, 193, 50], [6, 236, 160, 28], [9, 217, 122, 16], [13, 188, 84, 12],
    [18, 150, 52, 12], [24, 108, 30, 12], [30, 74, 19, 11], [40, 40, 11, 9], [50, 20, 7, 7]]
  let i = 1
  while (i < stops.length - 1 && stops[i][0] < srm) i++
  const a = stops[i - 1], b = stops[i], k = clamp((srm - a[0]) / (b[0] - a[0]), 0, 1)
  return '#' + [1, 2, 3].map(j => Math.round(a[j] + (b[j] - a[j]) * k).toString(16).padStart(2, '0')).join('')
}

/* ---------- Simulación completa ---------- */
export function simulate(r: Recipe, tune: Tuning = NO_TUNING) {
  const eq = r.equipment
  const notices: Notice[] = []
  const warn = (level: Notice['level'], stage: Stage, text: string, fix: string) => notices.push({ level, stage, text, fix })
  const f1 = (x: number) => x.toFixed(1).replace('.', ',')

  const mashed = r.grains.filter(g => g.kg > 0 && g.item.group !== 'azucar' && g.item.group !== 'extracto')
  const direct = r.grains.filter(g => g.kg > 0 && (g.item.group === 'azucar' || g.item.group === 'extracto'))
  const grainKg = sum(mashed, g => g.kg)
  const totalKg = grainKg + sum(direct, g => g.kg)
  const share = (group: string) => totalKg ? sum(r.grains.filter(g => g.item.group === group), g => g.kg) / totalKg : 0

  /* Molienda y tolva. La cascarilla y los copos no pasan por el molino. */
  const milled = mashed.filter(g => g.item.group !== 'copos' && g.item.group !== 'cascarilla')
  const millKg = sum(milled, g => g.kg)
  const millVolume = sum(milled, g => g.kg / g.item.density)
  const density = millVolume ? millKg / millVolume : 0.56
  const loadKg = eq.hopperL * 0.95 * density
  const loads = millKg ? Math.ceil(millKg / loadKg - 1e-9) : 0
  const kgPerMin = Math.PI * eq.rollerDiameter * eq.rollerLength * eq.rpm * (r.mill.gap / 10) * 0.55 / 1000
  const millMin = millKg / kgPerMin
  const reloadMin = Math.max(0, loads - 1) * 0.75
  const crush = clamp(1 - 0.35 * Math.max(0, r.mill.gap - 0.95) ** 1.6, 0.3, 1)
  if (loads > 6) warn('aviso', 'molienda', `Hay que rellenar la tolva ${loads} veces.`, `Una tolva de ${Math.ceil(millVolume / 3 / 0.95)} L lo dejaría en 3 cargas.`)
  if (r.mill.gap > 1.4) warn('aviso', 'molienda', 'Molienda gruesa: quedará grano sin romper y bajará la densidad.', 'Cierra los rodillos a 1,0–1,3 mm.')

  /* Volúmenes */
  const boilH = r.boil.min / 60
  const intoFermenter = r.batchL
  const postBoil = intoFermenter + eq.kettleLoss
  const evaporated = eq.evaporation * tune.evap * boilH
  const preBoil = postBoil / SHRINK + evaporated
  const potential = sum(mashed, g => g.kg * g.item.yield * (1 - g.item.moisture))
  const absorption = r.mash.sparge === 'bolsa' ? 0.55 : 0.96
  const retained = grainKg * absorption + eq.deadSpace
  const totalWater = grainKg ? Math.max(preBoil + retained - potential * 0.82 * EXTRACT_VOL, grainKg * 1.5) : preBoil
  const noSparge = r.mash.sparge === 'ninguno' || r.mash.sparge === 'bolsa'
  const mashWater = grainKg ? (noSparge ? totalWater : Math.min(totalWater, grainKg * r.mash.ratio)) : 0
  const spargeWater = totalWater - mashWater
  const ratio = grainKg ? mashWater / grainKg : 0
  const mashVolume = mashWater + grainKg * 0.67
  const bedDepth = grainKg * 1.9 / (Math.PI * (eq.mashTunDiameter / 200) ** 2 * 1000) * 100
  const t0 = r.mash.steps[0]?.temp ?? 66
  const strikeTemp = ratio ? (0.41 / ratio) * (t0 - r.mash.grainTemp) + t0 + 1 : t0

  /* Agua y pH de macerado */
  const w = r.water, tw = Math.max(1, totalWater)
  const ca = w.ca + (r.salts.gypsum * 232.8 + r.salts.cacl * 272.6) / tw
  const so4 = w.so4 + r.salts.gypsum * 557.7 / tw
  const cl = w.cl + r.salts.cacl * 482.3 / tw
  const alkalinity = w.hco3 * 0.82 - r.salts.lactic * 590 / tw
  const residualAlk = alkalinity - ca / 1.4 - w.mg / 1.7
  const gristPh = grainKg ? sum(mashed, g => g.kg * (
    g.item.group === 'tostada' ? 4.7 : g.item.group === 'caramelo' ? 5.22 - 0.0025 * g.item.ebc : 5.78 - 0.006 * Math.min(g.item.ebc, 60))) / grainKg : 5.6
  const ph = clamp(gristPh + 0.00168 * residualAlk * clamp(ratio / 4, 0.4, 2), 4.4, 6.8)

  /* Macerado */
  const dp = grainKg ? sum(mashed, g => g.kg * g.item.dp) / grainKg : 0
  const mash = mashKinetics(r.mash.steps, dp, ph)
  const end = mash.at(-1)!
  const mashFactor = grainKg && end.fermentable ? end.fermentable / REF_FERMENTABLE : 1
  const conversion = end.converted * crush
  // Lavado: dilución del mosto retenido
  let left = mashWater ? clamp(retained / mashWater, 0, 1) : 0
  if (spargeWater > 0) {
    const n = r.mash.sparge === 'continuo' ? 2.2 : 1
    left *= (retained / (retained + spargeWater / n)) ** n
  }
  const lauter = 1 - left
  const mashEff = grainKg ? clamp(conversion * lauter * eq.efficiency * tune.eff, 0, 0.98) : 0
  const mashExtract = potential * mashEff
  const directExtract = sum(direct, g => g.kg * g.item.yield * (1 - g.item.moisture))
  const extract = mashExtract + directExtract
  const og = 1 + extract * POINTS / postBoil / 1000
  const preBoilGravity = 1 + mashExtract * POINTS / (preBoil * SHRINK) / 1000
  const plato = sgToPlato(og)

  const huskless = grainKg ? sum(mashed.filter(g => g.item.group === 'copos' || /trigo|centeno/i.test(g.item.name)), g => g.kg) / grainKg : 0
  const hulls = grainKg ? sum(mashed.filter(g => g.item.group === 'cascarilla'), g => g.kg) / grainKg : 0
  const stuck = clamp((r.mash.sparge === 'bolsa' ? 0 : 1) * (0.05 + Math.max(0, 1.05 - r.mill.gap) * 1.3 + huskless * 0.75 + Math.max(0, bedDepth - 40) / 80 - hulls * 5), 0, 1)

  if (grainKg) {
    if (mashVolume > eq.mashTunL) warn('peligro', 'macerado', `El macerado ocupa ${f1(mashVolume)} L y tu macerador es de ${eq.mashTunL} L.`, noSparge ? 'Pasa a lavado por lotes o reduce el lote.' : 'Baja la relación agua/grano o el tamaño del lote.')
    if (end.converted < 0.93) warn('aviso', 'macerado', `Quedará un ${Math.round((1 - end.converted) * 100)} % de almidón sin convertir.`, dp < 45 ? 'Añade malta base: faltan enzimas.' : 'Alarga el reposo o súbelo hacia 65–68 °C.')
    if (ph > 5.75 || ph < 5.15) warn('aviso', 'macerado', `pH de macerado estimado ${ph.toFixed(2).replace('.', ',')}, fuera de 5,2–5,6.`, ph > 5.75 ? 'Añade ácido láctico o cloruro cálcico.' : 'Reduce el ácido o las maltas tostadas.')
    if (stuck > 0.45) warn('aviso', 'macerado', `Riesgo alto de que se atasque el filtrado (${Math.round(stuck * 100)} %).`, 'Abre un poco los rodillos o añade cascarilla de arroz.')
  } else if (!direct.length) warn('peligro', 'molienda', 'No hay ningún fermentable en la receta.', 'Añade una malta base para empezar.')
  if (preBoil > eq.kettleL * 0.95) warn('peligro', 'hervido', `Necesitas hervir ${f1(preBoil)} L en una olla de ${eq.kettleL} L: se desbordará.`, 'Reduce el lote o hierve menos tiempo.')

  /* Hervido y lúpulo */
  const boilT = boilingPoint(eq.altitude)
  const boilGravity = 1 + extract * POINTS / ((preBoil * SHRINK + postBoil) / 2) / 1000
  const kettleScale = 1 + 0.04 * clamp(Math.log10(r.batchL / 20), -0.5, 2)
  const ibuFor = (h: Recipe['hops'][number], elapsed: number, whirl: number) => {
    if (h.use === 'dry-hop') return 0
    const inBoil = h.use === 'whirlpool' ? 0 : h.use === 'primer-mosto' ? elapsed : clamp(elapsed - (r.boil.min - h.min), 0, r.boil.min)
    const minutes = inBoil * isoRate(boilT) + whirl * isoRate(r.boil.wpTemp)
    const util = tinseth(minutes, boilGravity) * (h.form === 'pellet' ? 1.1 : 1) * (h.use === 'primer-mosto' ? 1.1 : 1) * kettleScale
    return util * (h.item.alpha / 100) * h.g * 1000 / postBoil * tune.ibu
  }
  const legacyFor = (h: Recipe['hops'][number], elapsed: number) => h.use === 'dry-hop' || h.use === 'whirlpool' ? 0
    : ibuBrau(h.g, h.item.alpha, h.use === 'primer-mosto' ? elapsed : clamp(elapsed - (r.boil.min - h.min), 0, r.boil.min), h.form === 'pellet', preBoil) * tune.ibu
  const brau = r.ibuMethod === 'brau', shownFor = (h: Recipe['hops'][number], elapsed: number, whirl: number) => brau ? legacyFor(h, elapsed) : ibuFor(h, elapsed, whirl)
  const hopIbu = r.hops.map(h => shownFor(h, r.boil.min, r.boil.wpMin))
  const ibuTinseth = sum(r.hops, h => ibuFor(h, r.boil.min, r.boil.wpMin)), ibuTabla = sum(r.hops, h => legacyFor(h, r.boil.min))
  const ibuShown = brau ? ibuTabla : ibuTinseth
  // El sabor se estima siempre con Tinseth, que tiene en cuenta densidad y altitud
  const ibu = ibuTinseth
  const dryG = sum(r.hops.filter(h => h.use === 'dry-hop'), h => h.g) / r.batchL
  const hopOil = r.hops.map(h => {
    const perL = h.g * h.item.oil / 100 / r.batchL * 1000 // µL/L
    if (h.use === 'dry-hop') return perL * 0.55 * (dryG > 8 ? 8 / dryG : 1)
    if (h.use === 'whirlpool') return perL * 0.4 * Math.exp(-r.boil.wpMin * Math.max(0, r.boil.wpTemp - 55) / 2500)
    return perL * 0.35 * Math.exp(-(h.use === 'primer-mosto' ? r.boil.min : h.min) / 9)
  })
  const fade = Math.exp(-Math.max(0, r.pack.weeks - 2) * 0.05)
  const oil = sum(hopOil, x => x) * fade
  const aroma = { citrico: 0, tropical: 0, floral: 0, herbal: 0, resina: 0 }
  for (const k of Object.keys(aroma) as (keyof typeof aroma)[])
    aroma[k] = clamp(10 * (1 - Math.exp(-sum(r.hops, h => hopOil[r.hops.indexOf(h)] * h.item.aroma[k] / 10) * fade / 38)), 0, 10)

  const ebc = colorReceta(r)
  const pilsShare = totalKg ? sum(mashed.filter(g => g.item.group === 'base' && g.item.ebc < 4.5), g => g.kg) / totalKg : 0
  if (pilsShare > 0.5 && r.boil.min < 60) warn('aviso', 'hervido', 'Mucha malta Pilsen y hervido corto: puede quedar sabor a maíz cocido (DMS).', 'Hierve al menos 60 minutos, mejor 75–90.')
  for (const h of r.hops) if (h.use === 'hervido' && h.min > r.boil.min) warn('nota', 'hervido', `${h.item.name} está a ${h.min} min, más que el hervido.`, `Se calcula como si entrase al inicio, a ${r.boil.min} min.`)

  /* Fermentación */
  const y = r.yeast.item
  const firstT = r.ferm.steps[0]?.temp ?? 20
  const cells = r.yeast.amount * y.cells * r.yeast.viability / 100
  const cellsNeeded = (y.kind === 'lager' ? 1.5 : 0.75) * intoFermenter * plato
  const pitch = cellsNeeded > 0 ? cells / cellsNeeded : 0
  const cold = Math.max(0, y.tMin - Math.max(...r.ferm.steps.map(s => s.temp), firstT))
  const yeastAtt = y.attenuation * clamp(1 - cold * 0.05, 0.3, 1) * clamp(0.82 + 0.18 * Math.min(1, pitch / 0.6), 0, 1)
  const attOf = (g: Recipe['grains'][number]) => g.item.group === 'azucar' ? 1.2 * g.item.ferm : yeastAtt * mashFactor * g.item.ferm
  const extractOf = (g: Recipe['grains'][number]) => g.kg * g.item.yield * (1 - g.item.moisture) * (g.item.group === 'azucar' || g.item.group === 'extracto' ? 1 : mashEff)
  let att = extract ? sum(r.grains, g => extractOf(g) * attOf(g)) / extract * tune.att : 0
  att = pitch > 0 ? clamp(att, 0, 1.05) : 0
  const abvOf = (fg: number) => Math.max(0, 76.08 * (og - fg) / (1.775 - og) * (fg / 0.794))
  let fgLimit = 1 + (og - 1) * (1 - att)
  if (abvOf(fgLimit) > y.tolerance) {
    while (abvOf(fgLimit) > y.tolerance && fgLimit < og) fgLimit += 0.0005
    warn('aviso', 'fermentacion', `La levadura se parará al llegar a su límite de ${y.tolerance} % de alcohol.`, 'Usa una cepa más tolerante o baja la densidad inicial.')
  }

  const fermDays = sum(r.ferm.steps, s => s.days)
  const totalDays = fermDays + r.ferm.condDays
  const ferm: { day: number; temp: number; sg: number; abv: number; activity: number; diacetyl: number }[] = []
  const DT = 0.125, B = 3.2
  const progress = (tau: number) => { const g = (x: number) => Math.exp(-B * Math.exp(-x)); return clamp((g(tau) - g(0)) / (1 - g(0)), 0, 1) }
  let tau = 0, done = 0, dia = 0, warmth = 0, peakT = firstT
  const lag = pitch > 0 ? 0.35 / Math.sqrt(clamp(pitch, 0.1, 3)) : 1e9
  const stepAt = (d: number) => { let acc = 0; for (const s of r.ferm.steps) { acc += s.days; if (d < acc) return s.temp } return r.ferm.condTemp }
  let activity = 0
  for (let i = 0; i * DT <= totalDays + 1e-9; i++) {
    const day = i * DT, set = day < fermDays ? stepAt(day) : r.ferm.condTemp
    // Sin control de temperatura la propia fermentación calienta, y más cuanto mayor es el tanque
    const heat = eq.tempControl ? 0 : Math.min(9, activity * 5.5 * (r.batchL / 20) ** 0.22)
    const temp = eq.tempControl || day >= fermDays ? set : r.ferm.ambient + heat
    if (day < fermDays) peakT = Math.max(peakT, temp)
    ferm.push({ day, temp, sg: og - (og - fgLimit) * done, abv: abvOf(og - (og - fgLimit) * done), activity, diacetyl: dia })
    const speed = (y.kind === 'lager' ? 0.75 * 2 ** ((temp - 12) / 6) : 1.25 * 2 ** ((temp - 20) / 7)) * clamp(1 - Math.max(0, y.tMin - temp) * 0.14, 0.02, 1)
    if (day > lag) tau += speed * clamp(pitch, 0.1, 2) ** 0.25 * DT
    const next = progress(tau)
    activity = (next - done) / DT
    dia += (next - done) * (y.kind === 'lager' ? 9 : 6) * (pitch < 0.6 ? 1.3 : 1)
    dia *= Math.exp(-0.32 * 2 ** ((temp - 18) / 7) * DT * (0.3 + 0.7 * next))
    done = next
    if (temp > y.tMax) warmth += (temp - y.tMax) * DT * activity
  }
  const packIndex = Math.min(ferm.length - 1, Math.round(totalDays / DT))
  const fg = ferm[packIndex].sg
  const abv = abvOf(fg)
  const finished = ferm[Math.min(ferm.length - 1, Math.round(fermDays / DT))]
  const daysToFinish = ferm.find(p => p.sg <= og - (og - fgLimit) * 0.985)?.day ?? null
  const unfermented = (fg - fgLimit) * 1000
  const headspace = 1 - intoFermenter / eq.fermenterL

  if (pitch < 0.6) warn('aviso', 'fermentacion', `Poca levadura: un ${Math.round(pitch * 100)} % de lo recomendado.`, `Usa unos ${Math.ceil(cellsNeeded / (y.cells * r.yeast.viability / 100))} ${y.unit === 'g' ? 'g' : 'sobres'}.`)
  if (peakT > y.tMax + 0.5) warn('aviso', 'fermentacion', `La fermentación llegará a ${f1(peakT)} °C y la cepa trabaja bien hasta ${y.tMax} °C.`, eq.tempControl ? 'Baja la temperatura de fermentación.' : 'Enfría el fermentador o busca un sitio más fresco.')
  if (cold > 0) warn('aviso', 'fermentacion', `Demasiado frío para esta cepa: puede pararse por debajo de ${y.tMin} °C.`, 'Sube la temperatura de fermentación.')
  if (headspace < 0) warn('peligro', 'fermentacion', `${r.batchL} L no caben en un fermentador de ${eq.fermenterL} L.`, 'Reduce el lote o usa otro fermentador.')
  else if (headspace < 0.12) warn('aviso', 'fermentacion', `Solo queda un ${Math.round(headspace * 100)} % de espacio para la espuma.`, 'Deja al menos un 15–20 % libre o usa un tubo de desahogo.')

  /* Envasado */
  const warmest = Math.max(...r.ferm.steps.map(s => s.temp), firstT)
  const residualCo2 = 1.57 * 0.97 ** warmest
  const perVol = r.pack.sugar === 'sacarosa' ? 3.82 : 4.4 // dextrosa monohidrato
  const primingGL = r.pack.method === 'botella' ? Math.max(0, r.pack.vols - residualCo2) * perVol : 0
  // 1 punto de densidad por fermentar aporta aprox. 0,5 volúmenes de CO2
  const extraCo2 = Math.max(0, unfermented) * 0.5
  const vols = (r.pack.method === 'botella' ? Math.max(residualCo2, r.pack.vols) + extraCo2 : r.pack.vols)
  const tf = r.pack.tempC * 1.8 + 32
  const kegBar = Math.max(0, (-16.6999 - 0.0101059 * tf + 0.00116512 * tf ** 2 + 0.173354 * tf * r.pack.vols + 4.24267 * r.pack.vols - 0.0684226 * r.pack.vols ** 2) * 0.0689476)
  if (r.pack.method === 'botella' && vols > 3.6) warn('peligro', 'vaso', `Las botellas llegarían a ${f1(vols)} volúmenes de CO₂: pueden reventar.`, extraCo2 > 0.3 ? 'No embotelles aún: espera a que la densidad no cambie en 3 días.' : 'Baja la carbonatación o usa botellas gruesas de champán.')
  else if (extraCo2 > 0.3) warn('peligro', 'fermentacion', `Quedan ${f1(unfermented)} puntos de densidad por fermentar al envasar.`, 'Añade días de fermentación y confirma con el densímetro que está estable.')

  /* Sensorial: índices 0-10 orientativos */
  const re = 0.1808 * plato + 0.8192 * sgToPlato(fg)
  const buGu = og > 1 ? ibu / ((og - 1) * 1000) : 0
  const coldDays = r.ferm.condTemp < 8 ? r.ferm.condDays : r.ferm.condDays * 0.3
  const esters = clamp(y.esters * 6.5 * 1.09 ** (peakT - (y.tMin + y.tMax) / 2) * (pitch < 0.7 ? 1.25 : 1) * (1 + Math.max(0, og - 1.055) * 8), 0, 10)
  const fusel = clamp(warmth * 0.9 + Math.max(0, abv - 8) * 0.4, 0, 10)
  const diacetyl = ferm[packIndex].diacetyl
  const haze = clamp(huskless * 9 + dryG * 0.45 + (1 - y.floc) * 3 - coldDays * 0.12, 0, 10)
  const flavour = {
    amargor: clamp(10 * (1 - Math.exp(-ibu * (0.55 + Math.min(1, buGu) * 0.6) * (1 + clamp(Math.log((so4 + 20) / (cl + 20)), -1, 1) * 0.1) / 38)), 0, 10),
    dulzor: clamp((sgToPlato(fg) - 1) * 1.45 + share('caramelo') * 9 - ibu * 0.018, 0, 10),
    cuerpo: clamp(re * 1.35 + huskless * 2.5 + (vols < 2 ? 0.4 : 0) - 1.6, 0, 10),
    malta: clamp(plato * 0.22 + share('caramelo') * 14 + clamp(ebc / 9, 0, 4) - buGu * 1.2, 0, 10),
    tostado: clamp(10 * (1 - Math.exp(-share('tostada') * 24)), 0, 10),
    lupulo: clamp(10 * (1 - Math.exp(-oil / 45)), 0, 10),
    frutal: esters,
    especiado: clamp(y.phenols * 8, 0, 10),
    alcohol: clamp((abv - 3.5) * 0.95 + fusel * 0.3, 0, 10)
  }
  if (diacetyl > 0.9) warn('aviso', 'fermentacion', 'Puede quedar sabor a mantequilla (diacetilo).', 'Añade un reposo final de 2–3 días a 18–20 °C.')
  if (fusel > 2.5) warn('aviso', 'fermentacion', 'Riesgo de alcoholes superiores: sensación caliente, a disolvente.', 'Fermenta más fresco los tres primeros días.')
  const foam = clamp(4 + huskless * 5 + share('caramelo') * 6 + Math.min(ibu, 50) * 0.03 + (vols - 2.3) * 1.2 - Math.max(0, abv - 6) * 0.35, 0, 10)
  const shelfWeeks = Math.round(clamp(10 + (abv - 5) * 5 + ibu * 0.05 - oil * 0.12, 4, 104))

  /* Tiempos, energía y coste */
  const heat = (l: number, dt: number) => l * 4.186 * dt / 3600
  const energy = (heat(totalWater, strikeTemp - 15) + heat(preBoil, boilT - 68) + evaporated * 0.627) / 0.85
  const heatMin = (l: number, dt: number) => heat(l, dt) / 0.85 / Math.max(0.3, eq.kettlePower) * 60
  const times = {
    moler: millMin + reloadMin,
    calentar: grainKg ? heatMin(mashWater, strikeTemp - 15) : 0,
    macerar: grainKg ? end.min : 0,
    filtrar: grainKg ? (r.mash.sparge === 'continuo' ? 60 : r.mash.sparge === 'lotes' ? 30 : 12) * (1 + stuck) * clamp((r.batchL / 20) ** 0.15, 0.7, 2) : 0,
    llevar: heatMin(preBoil, boilT - (grainKg ? 68 : 15)),
    hervir: r.boil.min,
    enfriar: r.boil.wpMin + 25 * clamp((r.batchL / 20) ** 0.3, 0.5, 4)
  }
  const cost = sum(r.grains, g => g.kg * g.item.price) + sum(r.hops, h => h.g / 1000 * h.item.price) + r.yeast.amount * y.price + (tune.fijos ?? 0)
  const finalL = Math.max(0, intoFermenter * 0.95 - dryG * r.batchL * 0.006)

  return {
    og, fg, fgLimit, abv, ibu: ibuShown, ibuTinseth, ibuTabla, ebc, hex: ebcToHex(ebc), plato, attenuation: og > 1 ? (og - fg) / (og - 1) : 0, buGu: og > 1 ? ibuShown / ((og - 1) * 1000) : 0,
    kcal: (6.9 * (abv * 0.794 / fg) + 4 * (re - 0.1)) * fg * 3.3, finalL,
    mill: { kg: millKg, volume: millVolume, density, loadKg, loads, kgPerMin, min: millMin, total: millMin + reloadMin, crush, fill: loads ? Math.min(1, millKg / loadKg) : 0 },
    water: { total: totalWater, mash: mashWater, sparge: spargeWater, retained, strikeTemp, ratio, ca, so4, cl, residualAlk, ph },
    mash: { grainKg, volume: mashVolume, bedDepth, dp, points: mash, conversion: end.converted, factor: mashFactor, lauter, efficiency: mashEff, stuck },
    boil: { pre: preBoil, preGravity: preBoilGravity, post: postBoil, evaporated, temp: boilT, hopIbu, hopOil, ibuAt: (min: number, whirl = 0) => sum(r.hops, h => shownFor(h, min, whirl)) },
    ferm: { points: ferm, days: fermDays, totalDays, daysToFinish, cells, cellsNeeded, pitch, peakT, headspace, sgEnd: finished.sg },
    pack: { residualCo2, primingGL, primingG: primingGL * finalL, vols, kegBar, unfermented },
    sensory: { flavour, aroma, diacetyl: clamp(diacetyl * 3, 0, 10), fusel, haze, foam, shelfWeeks },
    times, brewDay: Object.values(times).reduce((a, b) => a + b, 0), energy, cost, costPerL: finalL ? cost / finalL : 0,
    notices
  }
}
export type Result = ReturnType<typeof simulate>
