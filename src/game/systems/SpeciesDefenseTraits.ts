/**
 * Reusable, strictly species-specific biological defense & signaling traits.
 *
 * Biologische Regel: Verteidigungsmechanismen dürfen niemals pauschal auf eine gesamte
 * Tiergruppe übertragen werden (z. B. können nur Rollasseln wie *Armadillidium* eine
 * geschlossene Kugel bilden, nicht aber flache Kellerasseln wie *Oniscus asellus*).
 */

export type DefenseTrait =
  | 'chemicalDefense'
  | 'conglobation'
  | 'withdrawIntoShell'
  | 'escapeBySilk'
  | 'warningPosture'
  | 'startleResponse'
  | 'bioluminescence'
  /** Diplopoda of the family Julidae: coil into a flat spiral with the head inside (not a closed ball). */
  | 'spiralCoiling';

export type BiologicalEvidenceGrade = 'A' | 'B' | 'C' | 'Unverified';

export interface SpeciesDefenseProfile {
  readonly speciesKey: string;
  readonly germanName: string;
  readonly scientificName: string;
  readonly traits: readonly DefenseTrait[];
  readonly evidenceGrade: BiologicalEvidenceGrade;
  /** Whether this defense can trigger repeatedly in short succession (false e.g. for reflex bleeding / bombardier spray). */
  readonly easilyRepeatable: boolean;
  readonly biologicalNote: string;
}

export const SPECIES_DEFENSE_PROFILES: Readonly<Record<string, SpeciesDefenseProfile>> = {
  armadillidium_vulgare: {
    speciesKey: 'armadillidium_vulgare',
    germanName: 'Gemeine Rollassel',
    scientificName: 'Armadillidium vulgare',
    traits: ['conglobation'],
    evidenceGrade: 'A',
    easilyRepeatable: true,
    biologicalNote:
      'Nur echte Rollasseln (Armadillidiidae) bilden bei Störung eine geschlossene Kugel; flache Asseln wie Oniscus asellus oder Porcellio scaber können sich nicht vollständig einrollen.'
  },
  forficula_auricularia: {
    speciesKey: 'forficula_auricularia',
    germanName: 'Gemeiner Ohrwurm',
    scientificName: 'Forficula auricularia',
    traits: ['warningPosture'],
    evidenceGrade: 'A',
    easilyRepeatable: true,
    biologicalNote:
      'Hebt bei Bedrohung den Hinterleib mit den Cerci (Zangen) in Drohhaltung und weicht bei anhaltender Störung unter Rinde oder Totholz aus.'
  },
  cepaea_nemoralis: {
    speciesKey: 'cepaea_nemoralis',
    germanName: 'Hain-Bänderschnecke',
    scientificName: 'Cepaea nemoralis',
    traits: ['withdrawIntoShell'],
    evidenceGrade: 'A',
    easilyRepeatable: true,
    biologicalNote:
      'Zieht Fühler und Weichkörper bei mechanischer Berührung schützend in das Kalkgehäuse zurück.'
  },
  lampyris_noctiluca: {
    speciesKey: 'lampyris_noctiluca',
    germanName: 'Großer Leuchtkäfer (Glühwürmchen)',
    scientificName: 'Lampyris noctiluca',
    traits: ['bioluminescence'],
    evidenceGrade: 'A',
    easilyRepeatable: true,
    biologicalNote:
      'Saisonale Biolumineszenz im Spätsommer/Frühsommer (Weibchen senden stationäre gelbgrüne Lichtsignale aus niedriger Vegetation).'
  },
  carabus_nemoralis: {
    speciesKey: 'carabus_nemoralis',
    germanName: 'Hainlaufkäfer',
    scientificName: 'Carabus nemoralis',
    traits: ['startleResponse'],
    evidenceGrade: 'A',
    easilyRepeatable: true,
    biologicalNote:
      'Reagiert auf Erschütterung und Annäherung mit schnellem Fluchtlauf unter Steine, Totholz oder Laubstreu.'
  },
  brachinus_crepitans: {
    speciesKey: 'brachinus_crepitans',
    germanName: 'Großer Bombardierkäfer',
    scientificName: 'Brachinus crepitans',
    traits: ['chemicalDefense', 'startleResponse'],
    evidenceGrade: 'A',
    easilyRepeatable: false,
    biologicalNote:
      'Nur spezifische Laufkäferarten der Gattung Brachinus nutzen exotherme Chinon-Abwehrsekrete; begrenzter Vorrat, nicht beliebig wiederholbar.'
  },
  coccinella_septempunctata: {
    speciesKey: 'coccinella_septempunctata',
    germanName: 'Siebenpunkt-Marienkäfer',
    scientificName: 'Coccinella septempunctata',
    traits: ['chemicalDefense'],
    evidenceGrade: 'A',
    easilyRepeatable: false,
    biologicalNote:
      'Reflexbluten (Abgabe bitterer Alkaloid-Hämolymphe aus Beingelenken) ist eine kostenintensive Notabwehr, kein wiederholbarer Angriff.'
  },
  tachypodoiulus_niger: {
    speciesKey: 'tachypodoiulus_niger',
    germanName: 'Weißbeiniger Schnurfüßer',
    scientificName: 'Tachypodoiulus niger',
    traits: ['spiralCoiling', 'chemicalDefense'],
    evidenceGrade: 'A',
    easilyRepeatable: true,
    biologicalNote:
      'Doppelfüßer (Julidae) rollen sich bei Störung zu einer flachen Spirale, Kopf und Beine innen; Wehrdrüsen an den Seiten. Nicht auf Hundertfüßer übertragen.'
  },
  operophtera_brumata: {
    speciesKey: 'operophtera_brumata',
    germanName: 'Kleiner Frostspanner (Raupe)',
    scientificName: 'Operophtera brumata',
    traits: ['escapeBySilk'],
    evidenceGrade: 'A',
    easilyRepeatable: true,
    biologicalNote:
      'Lässt sich bei Erschütterung der Blätter an einem Spinnfaden aus der Krone ab. Raupenzeit im Frühjahr (April–Juni): passt nicht in die Spätsommer-/Herbstnächte des Spiels.'
  },
  geometridae_larva: {
    speciesKey: 'geometridae_larva',
    germanName: 'Spannerraupe (Art offen)',
    scientificName: 'Geometridae sp.',
    traits: ['escapeBySilk'],
    evidenceGrade: 'A',
    easilyRepeatable: true,
    biologicalNote:
      'Viele Spannerraupen lassen sich bei Erschütterung an einem Seidenfaden fallen und klettern danach am Faden zurück. Welche spätsommerliche Art im Garten frisst, ist noch eine offene biologische Entscheidung.'
  }
};

export function speciesHasDefenseTrait(speciesKey: string, trait: DefenseTrait): boolean {
  const profile = SPECIES_DEFENSE_PROFILES[speciesKey];
  return Boolean(profile && profile.traits.includes(trait));
}
