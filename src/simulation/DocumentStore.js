/**
 * DocumentStore.js — Simulated IBM Docling vector database for TrackSentinel AI.
 *
 * Contains paraphrased FIA International Sporting Code Appendix H references
 * and real historical F1 incident records. Provides basic keyword-matching
 * retrieval via the `query(text)` method.
 *
 * @module DocumentStore
 */

// ─── FIA Appendix H Article References (paraphrased) ──────────────────────────
/**
 * @typedef {Object} FIAArticle
 * @property {string} id         - Document ID
 * @property {string} type       - Always 'regulation'
 * @property {string} article    - Appendix H article number
 * @property {string} title      - Article title
 * @property {string} summary    - Paraphrased summary of the article
 * @property {string[]} keywords - Search keywords
 */
const FIA_ARTICLES = [
  {
    id: 'fia-h-2.4.5',
    type: 'regulation',
    article: 'Appendix H, Art. 2.4.5',
    title: 'Yellow Flag Procedures',
    summary:
      'When a yellow flag is displayed, drivers must reduce speed significantly, not overtake, ' +
      'and be prepared to change direction or stop. A single waved yellow indicates danger beside ' +
      'the track; double waved yellows indicate that the track is wholly or partly blocked. ' +
      'Drivers must slow down sufficiently to ensure they can maintain control and stop if necessary.',
    keywords: ['yellow', 'flag', 'caution', 'slow', 'danger', 'overtake', 'waved'],
  },
  {
    id: 'fia-h-2.4.6',
    type: 'regulation',
    article: 'Appendix H, Art. 2.4.6',
    title: 'Red Flag Procedures',
    summary:
      'The red flag signals that the session or race has been suspended. All drivers must ' +
      'immediately slow down, cease overtaking, and proceed slowly to the pit lane or a ' +
      'designated stopping area. The Clerk of the Course may order the red flag when conditions ' +
      'are deemed too dangerous to continue, such as major debris, extreme weather, or a ' +
      'critical safety incident requiring immediate marshalling.',
    keywords: ['red', 'flag', 'stop', 'suspend', 'session', 'halted', 'race stopped', 'dangerous'],
  },
  {
    id: 'fia-h-2.5.5',
    type: 'regulation',
    article: 'Appendix H, Art. 2.5.5',
    title: 'Safety Car Deployment Criteria',
    summary:
      'The Safety Car may be deployed at the discretion of the Clerk of the Course when a ' +
      'vehicle is stranded in a dangerous position, when conditions require a significant ' +
      'reduction in speed by all competitors, when a vehicle or large piece of debris is on ' +
      'the racing line, or when marshals need to work on or near the circuit under conditions ' +
      'where local yellow flags alone are insufficient for safety.',
    keywords: ['safety car', 'SC', 'deploy', 'stranded', 'dangerous', 'marshals', 'racing line'],
  },
  {
    id: 'fia-h-2.5.5b',
    type: 'regulation',
    article: 'Appendix H, Art. 2.5.5.b',
    title: 'Virtual Safety Car (VSC) Deployment Criteria',
    summary:
      'The Virtual Safety Car procedure may be initiated when double yellow flags are needed ' +
      'on any section of track but the circumstances do not warrant deployment of the physical ' +
      'Safety Car. Under VSC, all drivers must reduce their speed to a prescribed minimum ' +
      'sector time and must not enter the pit lane unless permitted. VSC is suitable when a ' +
      'car is stationary beside the track in a non-critical position and recovery can be ' +
      'completed quickly.',
    keywords: ['VSC', 'virtual', 'safety car', 'double yellow', 'sector time', 'recovery'],
  },
  {
    id: 'fia-h-2.5.5n',
    type: 'regulation',
    article: 'Appendix H, Art. 2.5.5.n',
    title: 'Safety Car Restart Procedures',
    summary:
      'When the Clerk of the Course determines it is safe to resume racing, the Safety Car ' +
      'lights will be extinguished. Drivers must maintain formation and not overtake until they ' +
      'pass the first Safety Car line on the start/finish straight. The race leader dictates ' +
      'the pace until the green flag or light panels indicate full race speed may be resumed.',
    keywords: ['restart', 'resume', 'green', 'formation', 'leader', 'safety car in'],
  },
  {
    id: 'fia-h-3.2',
    type: 'regulation',
    article: 'Appendix H, Art. 3.2',
    title: 'Post-Incident Procedures',
    summary:
      'After any incident, the Clerk of the Course must be informed immediately via radio by ' +
      'the nearest marshal post. An incident report (Form I) must be filed within 30 minutes. ' +
      'Any vehicle involved in an incident must be inspected by the technical delegate before ' +
      'returning to the circuit. Medical services must attend any incident involving driver ' +
      'contact with barriers exceeding a threshold g-force reading.',
    keywords: ['incident', 'report', 'post', 'medical', 'inspection', 'barrier', 'contact', 'form'],
  },
  {
    id: 'fia-h-4.1',
    type: 'regulation',
    article: 'Appendix H, Art. 4.1',
    title: 'Marshal Duties and Positioning',
    summary:
      'Marshals must be stationed at designated posts around the circuit with clear visibility ' +
      'of their assigned zone. Each post must have a minimum complement of trained flag ' +
      'marshals, fire marshals, and a post chief. Marshals must not enter the track surface ' +
      'under green flag conditions. Under yellow flag conditions, marshals may enter the track ' +
      'only after receiving authorization from Race Control and confirming all approaching ' +
      'traffic has been warned.',
    keywords: ['marshal', 'post', 'station', 'flag', 'fire', 'track entry', 'zone', 'duty'],
  },
  {
    id: 'fia-h-2.6.2',
    type: 'regulation',
    article: 'Appendix H, Art. 2.6.2',
    title: 'Stationary Vehicle on Racing Line',
    summary:
      'If a vehicle is stationary on the racing line or in a position where it presents an ' +
      'immediate danger to other competitors, the Clerk of the Course must immediately deploy ' +
      'a minimum of double waved yellow flags in the relevant zone and consider deployment of ' +
      'the Safety Car or VSC. The vehicle must be recovered as quickly as possible using an ' +
      'approved recovery vehicle. Marshals must not push a vehicle that is on the racing line ' +
      'unless all traffic has been neutralised.',
    keywords: ['stationary', 'racing line', 'blocked', 'recovery', 'double yellow', 'vehicle', 'danger'],
  },
  {
    id: 'fia-h-2.7.1',
    type: 'regulation',
    article: 'Appendix H, Art. 2.7.1',
    title: 'Medical Intervention Criteria',
    summary:
      'The medical car shall be dispatched immediately when telemetry or visual evidence ' +
      'suggests an impact exceeding a threshold deceleration, when a driver does not exit ' +
      'the vehicle within a reasonable time after an incident, or when fire is reported. The ' +
      'medical delegate has authority to request race neutralization if medical access is ' +
      'impeded by circuit conditions.',
    keywords: ['medical', 'car', 'dispatch', 'impact', 'fire', 'deceleration', 'driver', 'exit', 'threshold'],
  },
];

// ─── Historical F1 Incidents (real, public knowledge) ──────────────────────────
/**
 * @typedef {Object} HistoricalIncident
 * @property {string}   id             - Document ID
 * @property {string}   type           - Always 'historical_incident'
 * @property {number}   year           - Year of incident
 * @property {string}   grandPrix      - Grand Prix name
 * @property {string}   track          - Circuit name
 * @property {string[]} driversInvolved - Driver names
 * @property {string}   description    - Brief description
 * @property {string}   severity       - MINOR | HIGH | CRITICAL
 * @property {string}   outcome        - Race outcome / result
 * @property {string}   responseDeployed - Flag / SC / Red Flag response
 * @property {number}   responseTimeSec  - Approximate response time in seconds
 * @property {string[]} keywords       - Search keywords
 */
const HISTORICAL_INCIDENTS = [
  {
    id: 'hist-bianchi-2014',
    type: 'historical_incident',
    year: 2014,
    grandPrix: 'Japanese Grand Prix',
    track: 'Suzuka',
    driversInvolved: ['Jules Bianchi'],
    description:
      'Bianchi\'s Marussia struck a recovery crane attending to Sutil\'s Sauber at Dunlop Curve under Safety Car conditions in heavy rain. The accident led to critical head injuries and ultimately proved fatal. This incident directly precipitated the introduction of the Halo device and reforms to recovery vehicle procedures.',
    severity: 'CRITICAL',
    outcome: 'Fatal injuries sustained; race not stopped at time of incident',
    responseDeployed: 'Safety Car (already deployed before incident)',
    responseTimeSec: 12,
    keywords: ['bianchi', 'suzuka', 'crane', 'rain', 'fatal', 'recovery', 'halo', 'marussia', '2014', 'critical'],
  },
  {
    id: 'hist-grosjean-2020',
    type: 'historical_incident',
    year: 2020,
    grandPrix: 'Bahrain Grand Prix',
    track: 'Bahrain International Circuit',
    driversInvolved: ['Romain Grosjean'],
    description:
      'Grosjean\'s Haas penetrated the Armco barrier at Turn 3 on the opening lap at approximately 220 km/h, splitting the car in half and igniting a fire. The driver was trapped for 28 seconds before self-extracting through flames. The Halo device was credited with saving his life. Peak deceleration was measured at 67G.',
    severity: 'CRITICAL',
    outcome: 'Driver extracted with burns to hands; red flag issued',
    responseDeployed: 'Red Flag',
    responseTimeSec: 8,
    keywords: ['grosjean', 'bahrain', 'fire', 'barrier', 'halo', 'haas', '2020', 'critical', 'split', 'armco', 'explosion'],
  },
  {
    id: 'hist-hubert-2019',
    type: 'historical_incident',
    year: 2019,
    grandPrix: 'Belgian Grand Prix (F2)',
    track: 'Spa-Francorchamps',
    driversInvolved: ['Anthoine Hubert', 'Juan Manuel Correa'],
    description:
      'Hubert\'s car was struck broadside by Correa at Raidillon/Eau Rouge at approximately 270 km/h after Hubert had spun and come to rest in the run-off area. The impact was measured at 81.8G. Hubert sustained fatal injuries; Correa suffered severe leg injuries requiring multiple surgeries.',
    severity: 'CRITICAL',
    outcome: 'Fatal for Hubert; Correa seriously injured; race cancelled',
    responseDeployed: 'Red Flag',
    responseTimeSec: 10,
    keywords: ['hubert', 'spa', 'correa', 'raidillon', 'f2', 'fatal', '2019', 'critical', 'eau rouge'],
  },
  {
    id: 'hist-senna-1994',
    type: 'historical_incident',
    year: 1994,
    grandPrix: 'San Marino Grand Prix',
    track: 'Imola',
    driversInvolved: ['Ayrton Senna'],
    description:
      'Senna\'s Williams left the track at Tamburello corner on lap 7, striking a concrete barrier at approximately 233 km/h. The deceleration was estimated at over 200G. The incident was fatal and led to sweeping safety reforms including circuit redesigns, improved barriers, and enhanced medical protocols across all FIA-sanctioned circuits.',
    severity: 'CRITICAL',
    outcome: 'Fatal; race continued under red flag procedures',
    responseDeployed: 'Red Flag',
    responseTimeSec: 15,
    keywords: ['senna', 'imola', 'tamburello', 'williams', 'fatal', '1994', 'critical', 'concrete'],
  },
  {
    id: 'hist-ratzenberger-1994',
    type: 'historical_incident',
    year: 1994,
    grandPrix: 'San Marino Grand Prix',
    track: 'Imola',
    driversInvolved: ['Roland Ratzenberger'],
    description:
      'Ratzenberger\'s Simtek suffered a front wing failure at Villeneuve corner during qualifying, striking the barrier at approximately 310 km/h. The incident proved fatal. Combined with Senna\'s death the next day, it catalyzed fundamental changes in F1 safety standards.',
    severity: 'CRITICAL',
    outcome: 'Fatal during qualifying',
    responseDeployed: 'Red Flag',
    responseTimeSec: 14,
    keywords: ['ratzenberger', 'imola', 'simtek', 'qualifying', 'fatal', '1994', 'wing', 'failure'],
  },
  {
    id: 'hist-leclerc-monaco-2021',
    type: 'historical_incident',
    year: 2021,
    grandPrix: 'Monaco Grand Prix',
    track: 'Circuit de Monaco',
    driversInvolved: ['Charles Leclerc'],
    description:
      'Leclerc crashed his Ferrari at the Swimming Pool chicane during Q3, hitting the barrier and causing a red flag that prevented other drivers from improving. The car suffered gearbox damage but Leclerc retained pole position. Impact speed was approximately 110 km/h.',
    severity: 'HIGH',
    outcome: 'Red flag in qualifying; car damaged; driver uninjured',
    responseDeployed: 'Red Flag',
    responseTimeSec: 6,
    keywords: ['leclerc', 'monaco', 'ferrari', 'qualifying', 'pool', 'chicane', '2021', 'barrier', 'gearbox'],
  },
  {
    id: 'hist-schumacher-monaco-2004',
    type: 'historical_incident',
    year: 2004,
    grandPrix: 'Monaco Grand Prix',
    track: 'Circuit de Monaco',
    driversInvolved: ['Michael Schumacher', 'Juan Pablo Montoya'],
    description:
      'Montoya crashed into the back of Schumacher while exiting the tunnel during a Safety Car period. The incident prompted debate about Safety Car restart procedures and maintaining appropriate distances under neutralization.',
    severity: 'MINOR',
    outcome: 'Both continued; racing incident under SC',
    responseDeployed: 'Safety Car (already deployed)',
    responseTimeSec: 0,
    keywords: ['schumacher', 'montoya', 'monaco', 'tunnel', 'safety car', 'rear end', '2004', 'restart'],
  },
  {
    id: 'hist-perez-monaco-2011',
    type: 'historical_incident',
    year: 2011,
    grandPrix: 'Monaco Grand Prix',
    track: 'Circuit de Monaco',
    driversInvolved: ['Sergio Perez'],
    description:
      'Perez suffered a heavy crash at the Tunnel exit chicane during qualifying, striking the barriers with significant force. He was temporarily knocked unconscious and required medical evaluation. The session was red-flagged.',
    severity: 'HIGH',
    outcome: 'Driver hospitalized for concussion assessment; car destroyed',
    responseDeployed: 'Red Flag',
    responseTimeSec: 8,
    keywords: ['perez', 'monaco', 'tunnel', 'crash', 'concussion', '2011', 'qualifying', 'barrier'],
  },
  {
    id: 'hist-zhou-silverstone-2022',
    type: 'historical_incident',
    year: 2022,
    grandPrix: 'British Grand Prix',
    track: 'Silverstone',
    driversInvolved: ['Guanyu Zhou', 'George Russell', 'Alexander Albon'],
    description:
      'Zhou\'s Alfa Romeo was launched upside down at the Abbey corner on the opening lap following contact, sliding inverted along the gravel trap and over the tyre barrier into the catch fencing. The Halo device prevented head contact with the ground. Russell and Albon were also involved. Zhou was uninjured.',
    severity: 'CRITICAL',
    outcome: 'Red flag; driver extracted uninjured; Halo credited',
    responseDeployed: 'Red Flag',
    responseTimeSec: 7,
    keywords: ['zhou', 'silverstone', 'halo', 'inverted', 'flip', 'alfa romeo', '2022', 'abbey', 'fence'],
  },
  {
    id: 'hist-magnussen-jeddah-2022',
    type: 'historical_incident',
    year: 2022,
    grandPrix: 'Saudi Arabian Grand Prix',
    track: 'Jeddah Corniche Circuit',
    driversInvolved: ['Kevin Magnussen', 'Mick Schumacher'],
    description:
      'Schumacher suffered a heavy impact at Turn 12 during Q2, splitting his Haas car and triggering a red flag. The driver was initially unresponsive on radio. Medical car attended; driver extracted and transported to medical centre. He was later cleared of serious injury.',
    severity: 'CRITICAL',
    outcome: 'Red flag; driver airlifted for precautionary checks; cleared',
    responseDeployed: 'Red Flag',
    responseTimeSec: 9,
    keywords: ['schumacher', 'jeddah', 'haas', 'qualifying', 'split', 'heavy', '2022', 'saudi'],
  },
  {
    id: 'hist-hamilton-verstappen-monza-2021',
    type: 'historical_incident',
    year: 2021,
    grandPrix: 'Italian Grand Prix',
    track: 'Monza',
    driversInvolved: ['Lewis Hamilton', 'Max Verstappen'],
    description:
      'Verstappen and Hamilton collided at the Turn 1-2 chicane. Verstappen\'s Red Bull was launched over the top of Hamilton\'s Mercedes, with the rear wheel striking Hamilton\'s helmet and Halo. Both drivers retired. The Halo was again credited with preventing serious injury.',
    severity: 'HIGH',
    outcome: 'Both retired; Halo credited; racing incident penalty applied',
    responseDeployed: 'Local Yellow / VSC',
    responseTimeSec: 5,
    keywords: ['hamilton', 'verstappen', 'monza', 'chicane', 'halo', 'collision', '2021', 'over', 'wheel'],
  },
  {
    id: 'hist-alonso-melbourne-2016',
    type: 'historical_incident',
    year: 2016,
    grandPrix: 'Australian Grand Prix',
    track: 'Albert Park',
    driversInvolved: ['Fernando Alonso', 'Esteban Gutierrez'],
    description:
      'Alonso\'s McLaren collided with Gutierrez\'s Haas, launching the McLaren into a barrel roll into the barriers at Turn 3. The car was destroyed but Alonso climbed out uninjured. Peak deceleration exceeded 46G. Red flag deployed for barrier repair.',
    severity: 'CRITICAL',
    outcome: 'Driver walked away; red flag for barrier repair; car destroyed',
    responseDeployed: 'Red Flag',
    responseTimeSec: 10,
    keywords: ['alonso', 'melbourne', 'barrel roll', 'mclaren', 'gutierrez', '2016', 'barrier', 'destroyed'],
  },
  {
    id: 'hist-kubica-montreal-2007',
    type: 'historical_incident',
    year: 2007,
    grandPrix: 'Canadian Grand Prix',
    track: 'Circuit Gilles Villeneuve',
    driversInvolved: ['Robert Kubica'],
    description:
      'Kubica\'s BMW Sauber struck the rear of Trulli\'s car, became airborne, and hit the barriers at approximately 300 km/h before bouncing back across the track. Peak deceleration was recorded at 75G. Kubica was extracted by marshals and medical personnel and sustained only a sprained ankle.',
    severity: 'CRITICAL',
    outcome: 'Driver sprained ankle only; car completely destroyed',
    responseDeployed: 'Safety Car then Red Flag',
    responseTimeSec: 11,
    keywords: ['kubica', 'montreal', 'airborne', 'bmw', '2007', 'trulli', '75g', 'destroyed', 'bounce'],
  },
  {
    id: 'hist-massa-hungary-2009',
    type: 'historical_incident',
    year: 2009,
    grandPrix: 'Hungarian Grand Prix',
    track: 'Hungaroring',
    driversInvolved: ['Felipe Massa'],
    description:
      'Massa was struck on the helmet by a suspension spring that fell from Barrichello\'s Brawn GP car ahead during qualifying. He was knocked unconscious and crashed into the barriers at Turn 4. He sustained a skull fracture and was placed in a medically induced coma.',
    severity: 'CRITICAL',
    outcome: 'Red flag; driver sustained skull fracture; season-ending',
    responseDeployed: 'Red Flag',
    responseTimeSec: 12,
    keywords: ['massa', 'hungary', 'spring', 'helmet', 'debris', 'skull', '2009', 'barrichello', 'unconscious'],
  },
  {
    id: 'hist-stroll-mugello-2020',
    type: 'historical_incident',
    year: 2020,
    grandPrix: 'Tuscan Grand Prix',
    track: 'Mugello',
    driversInvolved: ['Lance Stroll', 'Carlos Sainz', 'Kevin Magnussen', 'Antonio Giovinazzi'],
    description:
      'A multi-car collision occurred on the main straight during a Safety Car restart when the leader accelerated late. Multiple cars collided at high speed with significant debris across the track. The race was red-flagged twice during the event due to separate incidents.',
    severity: 'CRITICAL',
    outcome: 'Multiple retirements; two red flags during race; no serious injuries',
    responseDeployed: 'Red Flag',
    responseTimeSec: 6,
    keywords: ['mugello', 'multi-car', 'restart', 'pile-up', '2020', 'stroll', 'sainz', 'magnussen', 'debris'],
  },
  {
    id: 'hist-raikkonen-abu-dhabi-2014',
    type: 'historical_incident',
    year: 2014,
    grandPrix: 'Abu Dhabi Grand Prix',
    track: 'Yas Marina',
    driversInvolved: ['Kimi Raikkonen'],
    description:
      'Raikkonen reported severe pain after his Ferrari failed mechanically, causing a sudden steering lock and barrier impact. He was extracted complaining of back pain and transported to the medical centre. VSC was deployed while the car was recovered.',
    severity: 'HIGH',
    outcome: 'Driver taken to medical centre; VSC deployed',
    responseDeployed: 'VSC',
    responseTimeSec: 8,
    keywords: ['raikkonen', 'abu dhabi', 'mechanical', 'back pain', 'vsc', '2014', 'ferrari', 'steering'],
  },
  {
    id: 'hist-ricciardo-spa-2018',
    type: 'historical_incident',
    year: 2018,
    grandPrix: 'Belgian Grand Prix',
    track: 'Spa-Francorchamps',
    driversInvolved: ['Daniel Ricciardo', 'Fernando Alonso', 'Nico Hulkenberg', 'Charles Leclerc'],
    description:
      'First-lap contact at La Source sent Hulkenberg\'s Renault airborne over Alonso\'s McLaren, nearly striking Leclerc\'s Sauber cockpit. The incident highlighted the effectiveness of the Halo. Safety Car was deployed for debris clearance.',
    severity: 'HIGH',
    outcome: 'Multiple retirements; Safety Car deployed; no injuries',
    responseDeployed: 'Safety Car',
    responseTimeSec: 7,
    keywords: ['spa', 'la source', 'airborne', 'hulkenberg', 'alonso', 'leclerc', '2018', 'halo', 'first lap'],
  },
  {
    id: 'hist-verstappen-copse-2021',
    type: 'historical_incident',
    year: 2021,
    grandPrix: 'British Grand Prix',
    track: 'Silverstone',
    driversInvolved: ['Max Verstappen', 'Lewis Hamilton'],
    description:
      'Hamilton and Verstappen made wheel-to-wheel contact at Copse corner on the opening lap, sending Verstappen into the barriers at 51G. Verstappen was transported to hospital for precautionary checks. Red flag was deployed for barrier repair.',
    severity: 'HIGH',
    outcome: 'Verstappen to hospital; red flag for barrier repair; Hamilton continued',
    responseDeployed: 'Red Flag',
    responseTimeSec: 8,
    keywords: ['verstappen', 'hamilton', 'silverstone', 'copse', '51g', '2021', 'barrier', 'hospital'],
  },
];

// ─── Combined Document Corpus ──────────────────────────────────────────────────
const CORPUS = [...FIA_ARTICLES, ...HISTORICAL_INCIDENTS];

/**
 * DocumentStore — simulated IBM Docling-style vector database.
 *
 * Performs basic keyword matching against a curated corpus of FIA regulations
 * and historical F1 incidents. This is queried on demand by SeverityClassifier
 * and other modules; it does not emit events.
 *
 * @example
 *   import { DocumentStore } from './DocumentStore.js';
 *   const results = DocumentStore.query('safety car deployment barrier');
 */
class DocumentStoreClass {
  constructor() {
    /** @type {Array<FIAArticle|HistoricalIncident>} */
    this._corpus = CORPUS;
  }

  // ── Public API ──────────────────────────────────────────────────────────────

  /**
   * Query the document store with a natural-language text string.
   * Returns documents ranked by keyword-match relevance score.
   *
   * @param {string} text - Search query text
   * @param {number} [maxResults=5] - Maximum number of results to return
   * @returns {Array<{document: Object, score: number}>} Ranked results
   */
  query(text, maxResults = 5) {
    if (!text || typeof text !== 'string') return [];

    const queryTokens = this._tokenize(text);
    if (queryTokens.length === 0) return [];

    const scored = this._corpus.map((doc) => ({
      document: doc,
      score: this._score(doc, queryTokens),
    }));

    return scored
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, maxResults);
  }

  /**
   * Retrieve all FIA regulation documents.
   * @returns {FIAArticle[]}
   */
  getRegulations() {
    return this._corpus.filter((d) => d.type === 'regulation');
  }

  /**
   * Retrieve all historical incident documents.
   * @returns {HistoricalIncident[]}
   */
  getHistoricalIncidents() {
    return this._corpus.filter((d) => d.type === 'historical_incident');
  }

  /**
   * Retrieve a document by its ID.
   * @param {string} id
   * @returns {Object|undefined}
   */
  getById(id) {
    return this._corpus.find((d) => d.id === id);
  }

  /**
   * Find historical incidents matching a severity level.
   * @param {'MINOR'|'HIGH'|'CRITICAL'} severity
   * @param {number} [maxResults=3]
   * @returns {HistoricalIncident[]}
   */
  getIncidentsBySeverity(severity, maxResults = 3) {
    return this._corpus
      .filter((d) => d.type === 'historical_incident' && d.severity === severity)
      .slice(0, maxResults);
  }

  /**
   * Find regulations relevant to a specific response type.
   * @param {'yellow'|'red'|'safety car'|'VSC'|'medical'|'marshal'} responseType
   * @returns {FIAArticle[]}
   */
  getRegulationsForResponse(responseType) {
    const lower = responseType.toLowerCase();
    return this._corpus.filter(
      (d) => d.type === 'regulation' && d.keywords.some((k) => k.toLowerCase().includes(lower))
    );
  }

  /**
   * Return the total number of documents in the corpus.
   * @returns {number}
   */
  get size() {
    return this._corpus.length;
  }

  // ── Private helpers ─────────────────────────────────────────────────────────

  /**
   * Tokenize a string into lowercase alphanumeric tokens.
   * @param {string} text
   * @returns {string[]}
   * @private
   */
  _tokenize(text) {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length > 1);
  }

  /**
   * Score a document against a set of query tokens using keyword overlap
   * with TF-style weighting.
   * @param {Object} doc
   * @param {string[]} queryTokens
   * @returns {number}
   * @private
   */
  _score(doc, queryTokens) {
    // Gather all searchable text from the document
    const fields = [
      doc.title || '',
      doc.summary || doc.description || '',
      (doc.keywords || []).join(' '),
      doc.article || '',
      doc.track || '',
      (doc.driversInvolved || []).join(' '),
      doc.responseDeployed || '',
      doc.severity || '',
    ];
    const docText = fields.join(' ').toLowerCase();
    const docTokens = new Set(this._tokenize(docText));

    let score = 0;
    for (const qt of queryTokens) {
      if (docTokens.has(qt)) {
        score += 1;
      }
      // Partial substring bonus (smaller weight)
      if (docText.includes(qt)) {
        score += 0.3;
      }
    }

    // Boost exact keyword matches
    const keywordsLower = (doc.keywords || []).map((k) => k.toLowerCase());
    for (const qt of queryTokens) {
      if (keywordsLower.includes(qt)) {
        score += 0.5;
      }
    }

    // Normalize by query length to keep scores comparable
    return parseFloat((score / queryTokens.length).toFixed(3));
  }
}

/** Singleton instance */
export const DocumentStore = new DocumentStoreClass();
