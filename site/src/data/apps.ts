export interface AppShot {
  src: string;
  alt: string;
}

export interface AppEntry {
  slug: string;
  id: string;
  name: string;
  summary: string;
  shots: AppShot[];
  caps?: string[];
  note?: string;
}

export const APPS: AppEntry[] = [
  {
    slug: 'calculation',
    id: '00',
    name: 'Calculation',
    summary:
      'The scientific calculator, exact. Fractions stay fractions, results are typeset rather than printed, and the last fifty calculations are one key away.',
    shots: [
      {
        src: '/assets/img/apps/calculation-1.webp',
        alt: '1/3 + 1/6 evaluated to the exact stacked fraction 1/2',
      },
      {
        src: '/assets/img/apps/calculation-2.webp',
        alt: 'Same result toggled via S<=>D to the extended decimal',
      },
      {
        src: '/assets/img/apps/calculation-3.webp',
        alt: 'sqrt(8) simplified symbolically to 2*sqrt(2)',
      },
      {
        src: '/assets/img/apps/calculation-4.webp',
        alt: 'Stacked fraction division (1/2)/(1-1/3) resolving to 3/4',
      },
      {
        src: '/assets/img/apps/calculation-5.webp',
        alt: '2^100 as the exact 31-digit integer',
      },
      {
        src: '/assets/img/apps/calculation-6.webp',
        alt: 'F2 step viewer showing 2 + 3 x 4 one step at a time',
      },
    ],
    caps: [
      'Exact symbolic and decimal evaluation via the CAS',
      'Stacked fractions, roots, powers and trig, typeset',
      'Fifty-entry history with expression recall',
      'Variables A to F stored to flash',
      'Prime factorisation',
    ],
  },
  {
    slug: 'grapher',
    id: '01',
    name: 'Grapher',
    summary:
      'Plot several relations at once including implicit curves and shaded inequalities, then trace them and snap to the points that matter.',
    shots: [
      { src: '/assets/img/apps/grapher-1.webp', alt: 'Grapher expression list and split view' },
      { src: '/assets/img/apps/grapher-2.webp', alt: 'Grapher plotted curve with trace and overlays' },
      { src: '/assets/img/apps/grapher-3.webp', alt: 'Grapher analysis view on the 320x156 canvas' },
    ],
    caps: [
      'y = f(x), x = f(y), implicit relations and inequalities',
      'Roots, minima, maxima, y-intercepts and intersections',
      'Tangent and integral overlays drawn on the curve',
      'Casio split view with numbered slots and a value table',
    ],
  },
  {
    slug: 'equations',
    id: '02',
    name: 'Equations',
    summary:
      'Solve one equation or a system of up to three, exactly, with the steps laid out when the solver can justify them.',
    shots: [
      { src: '/assets/img/apps/equations-1.webp', alt: 'Equations input screen' },
      { src: '/assets/img/apps/equations-3.webp', alt: 'Equations exact solution output' },
    ],
    caps: [
      'Up to three equations, solved exactly',
      'Polynomial, exponential and logarithmic templates',
      'Quadratic and cubic step-by-step solving',
      'Complex roots when the domain is switched on',
    ],
  },
  {
    slug: 'calculus',
    id: '03',
    name: 'Calculus',
    summary:
      'Derivatives and indefinite integrals, with the working shown when the native solver can prove it agrees with the CAS.',
    shots: [
      { src: '/assets/img/apps/calculus-1.webp', alt: 'Symbolic differentiation in Calculus' },
      { src: '/assets/img/apps/calculus-2.webp', alt: 'Symbolic indefinite integration in Calculus' },
      { src: '/assets/img/apps/calculus-3.webp', alt: 'Verified step-by-step Calculus output' },
    ],
    caps: [
      'Symbolic differentiation and indefinite integration',
      'Results typeset with real fraction bars and radicals',
      'Step-by-step view, shown only when it verifies against the CAS',
    ],
  },
  {
    slug: 'statistics',
    id: '04',
    name: 'Statistics',
    summary:
      'Type in values and their frequencies, and get the descriptive statistics and a histogram back.',
    shots: [
      { src: '/assets/img/apps/statistics-1.webp', alt: 'Statistics value and frequency table' },
      { src: '/assets/img/apps/statistics-2.webp', alt: 'Descriptive statistics output' },
      { src: '/assets/img/apps/statistics-3.webp', alt: 'Histogram plot' },
    ],
    caps: [
      'Twenty-row value and frequency table',
      'Mean, median, standard deviation, min, max, sum, n',
      'Live histogram on the graph tab',
    ],
  },
  {
    slug: 'probability',
    id: '05',
    name: 'Probability',
    summary:
      'Set the mean, the spread and a boundary, and read the probability straight off the curve.',
    shots: [
      { src: '/assets/img/apps/probability-1.webp', alt: 'Probability distribution parameters' },
      { src: '/assets/img/apps/probability-2.webp', alt: 'Shaded normal curve area' },
      { src: '/assets/img/apps/probability-3.webp', alt: 'Probability read-out to six decimal places' },
    ],
    caps: [
      'Normal density and cumulative probability',
      'Shaded area up to the boundary',
      'Values shown to six decimal places',
    ],
  },
  {
    slug: 'regression',
    id: '06',
    name: 'Regression',
    summary:
      'Enter paired data and fit a straight line or a parabola, with the fit judged in front of you.',
    shots: [
      {
        src: '/assets/img/apps/regression-2.webp',
        alt: 'Scatter plot with the fitted regression curve passing through the entered points',
      },
    ],
    caps: [
      'Linear and quadratic least squares',
      'Coefficient of determination shown for both',
      'Scatter plot with the fitted curve',
    ],
  },
  {
    slug: 'sequences',
    id: '07',
    name: 'Sequences',
    summary: 'A two-sequence table.',
    shots: [
      { src: '/assets/img/apps/sequences-1.webp', alt: 'Sequences table row 1' },
      { src: '/assets/img/apps/sequences-2.webp', alt: 'Sequences table row 2' },
    ],
    note: 'No capability claim is made for this app yet: the formula reader only understands a handful of shapes (n, n², a·n + b, or a constant) and silently mis-reads anything else.',
  },
  {
    slug: 'settings',
    id: '10',
    name: 'Settings',
    summary:
      'Angle mode, precision, the theme, and the Wi-Fi setup that runs on the device itself.',
    shots: [
      { src: '/assets/img/apps/settings-1.webp', alt: 'Device settings menu' },
      { src: '/assets/img/apps/settings-3.webp', alt: 'Theme and display settings' },
    ],
    caps: [
      'Degrees and radians',
      'Six to twelve significant figures',
      'NumOS and Casio themes',
      'Wi-Fi provisioning from the device',
      'Settings persist to flash',
    ],
  },
  {
    slug: 'gameboy',
    id: '21',
    name: 'Game Boy',
    summary:
      'A Game Boy and Game Boy Color core, driven by the calculator keypad. Load a ROM from the card and the saves go back to the card.',
    shots: [
      { src: '/assets/img/apps/gameboy-1.webp', alt: 'Game Boy emulator screen 1' },
      { src: '/assets/img/apps/gameboy-2.webp', alt: 'Game Boy emulator screen 2' },
      { src: '/assets/img/apps/gameboy-3.webp', alt: 'Game Boy emulator screen 3' },
    ],
    caps: [
      'Game Boy and Game Boy Color',
      'MBC1, MBC2, MBC3 and MBC5 mappers, plus RTC',
      'Cartridge save files written back to the card',
      'Homebrew ROMs only (no commercial titles shipped)',
    ],
  },
  {
    slug: 'ai',
    id: '23',
    name: 'AI',
    summary:
      'An assistant that lives on the device and answers in markdown: watch it stream, then page through the answer with the same keys you use everywhere else.',
    shots: [
      { src: '/assets/img/apps/ai-1.webp', alt: 'Greek alphabet page of an on-device answer' },
      { src: '/assets/img/apps/ai-2.webp', alt: 'Integral with real limit and fraction bar rendered on device' },
      { src: '/assets/img/apps/ai-3.webp', alt: 'Sum rendered as stacked fractions' },
      { src: '/assets/img/apps/ai-4.webp', alt: 'Comparison operator glyphs' },
      { src: '/assets/img/apps/ai-5.webp', alt: 'Implication and arrow glyphs' },
      { src: '/assets/img/apps/ai-6.webp', alt: 'Model picker with one row per model' },
    ],
    caps: [
      'Markdown rendered and paginated on the device',
      'Answers stream in token by token',
      'Every answer saved as a .md file on the card',
      'Prompts typed on the calculator keypad',
    ],
  },
];

export interface ComingSoonApp {
  id: string;
  name: string;
  desc: string;
}

export const COMING_SOON: ComingSoonApp[] = [
  { id: '08', name: 'Python', desc: 'A script editor and a console, on the device.' },
  { id: '09', name: 'Matrices', desc: 'Three matrix slots up to 5×5: add, multiply, determinants and inverses.' },
  { id: '11', name: 'Chemistry', desc: 'All 118 elements, molar-mass calculator, and an exact-fraction equation balancer.' },
  { id: '12', name: 'Bridge', desc: 'Build a truss out of wood, steel and cable, then drive a truck across it.' },
  { id: '13', name: 'Circuit', desc: 'Place components on a grid and watch voltages and currents live.' },
  { id: '14', name: 'Fluid 2D', desc: 'Incompressible fluid solver with dye injection and eddies.' },
  { id: '15', name: 'ParticleLab', desc: 'Falling-sand sandbox with 31 materials, heat, phase changes and electricity.' },
  { id: '16', name: 'Neural Lab', desc: 'Train a small neural network on the calculator and watch the boundary form.' },
  { id: '17', name: 'OpticsLab', desc: 'Two-lens optical bench with ray tracing and paraxial numbers.' },
  { id: '18', name: 'NeoLang', desc: 'Small scripting language wired directly into the CAS.' },
  { id: '19', name: 'Fractals', desc: 'Four fractals with deep zoom, rendered in progressive passes.' },
];
