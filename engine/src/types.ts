export type GrainGroup = 'base' | 'caramelo' | 'tostada' | 'copos' | 'azucar' | 'extracto' | 'cascarilla'
export interface Fermentable {
  id: string; name: string; group: GrainGroup
  /** Extracto fino en seco, 0-1 */ yield: number
  moisture: number
  ebc: number
  /** Poder diastásico, °Lintner */ dp: number
  /** Fermentabilidad relativa a la malta base */ ferm: number
  /** Densidad aparente en la tolva, kg/L */ density: number
  /** €/kg orientativo */ price: number
  notes?: string
}
export interface HopAroma { citrico: number; tropical: number; floral: number; herbal: number; resina: number }
export interface Hop { id: string; name: string; alpha: number; /** mL/100 g */ oil: number; aroma: HopAroma; price: number; notes?: string }
export interface Yeast {
  id: string; name: string; kind: 'ale' | 'lager'; attenuation: number; tMin: number; tMax: number
  floc: number; tolerance: number; esters: number; phenols: number
  unit: 'g' | 'sobre'; /** miles de millones de células por unidad */ cells: number; price: number; notes?: string
}
export interface Water { id: string; name: string; ca: number; mg: number; na: number; cl: number; so4: number; hco3: number }
export type Sparge = 'continuo' | 'lotes' | 'ninguno' | 'bolsa'
export interface Equipment {
  id: string; name: string
  /** Capacidad de la tolva, L */ hopperL: number
  rollerLength: number; rollerDiameter: number; rpm: number
  mashTunL: number; mashTunDiameter: number; deadSpace: number
  kettleL: number; /** L/h */ evaporation: number; kettleLoss: number; kettlePower: number
  fermenterL: number; tempControl: boolean
  altitude: number
  /** Rendimiento base de extracción del equipo, 0-1 */ efficiency: number
  /** Separación habitual de los rodillos, mm */ gap?: number
  /** Qué medidas ha confirmado el usuario; el resto son supuestas */ medidos?: string[]
}
export interface GrainLine { item: Fermentable; kg: number }
export type HopUse = 'primer-mosto' | 'hervido' | 'whirlpool' | 'dry-hop'
export interface HopLine { item: Hop; g: number; use: HopUse; /** minutos restantes de hervido */ min: number; form: 'pellet' | 'flor' }
export interface Recipe {
  name: string; styleId: string; batchL: number
  grains: GrainLine[]; hops: HopLine[]
  yeast: { item: Yeast; amount: number; viability: number }
  mill: { gap: number }
  mash: { ratio: number; sparge: Sparge; grainTemp: number; steps: { temp: number; min: number }[] }
  water: Water
  salts: { gypsum: number; cacl: number; lactic: number }
  boil: { min: number; wpTemp: number; wpMin: number }
  ferm: { ambient: number; steps: { temp: number; days: number }[]; condTemp: number; condDays: number }
  pack: { method: 'botella' | 'barril'; vols: number; sugar: 'sacarosa' | 'dextrosa'; tempC: number; weeks: number }
  equipment: Equipment
  /** Fórmula de amargor: la clásica (tabla por tiempos) o Tinseth */ ibuMethod?: 'brau' | 'tinseth'
}
export interface Style { id: string; name: string; og: Range; fg: Range; abv: Range; ibu: Range; ebc: Range }
export type Range = [number, number]
export interface Tuning { /** agua, luz y limpieza por elaboración, en euros */ fijos?: number; eff: number; att: number; ibu: number; evap: number }
export type Stage = 'molienda' | 'macerado' | 'hervido' | 'fermentacion' | 'vaso'
export interface Notice { level: 'peligro' | 'aviso' | 'nota'; stage: Stage; text: string; fix: string }
