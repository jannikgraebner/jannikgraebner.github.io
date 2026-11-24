// the projects of the research page, each with its animation (src/lib/viz/, data from scripts/research/export.py)
// and its papers, by their keys in the CV's publications.bib

export type SwatchStyle = 'line' | 'dashed' | 'dotted' | 'dot' | 'diamond';

export interface Project {
  id: string;
  title: string;
  text: string[];
  viz: 'reverse-diffusion' | 'homotopy' | 'guidance';
  // what the animation shows, for screen readers, and the caption under it
  label: string;
  caption: string;
  // each entry's colour is a CSS custom property of src/styles/global.css
  legend: { label: string; color: string; style: SwatchStyle }[];
  papers: string[];
  code?: { label: string; href: string };
}

export const intro =
  'I work on methods that bring together optimal control and generative machine learning to design spacecraft trajectories. Here are three projects, each with an animation made from our results. All of it is joint work with my advisor Ryne Beeson and, in places, with labmates.';

export const projects: Project[] = [
  {
    id: 'global-search',
    title: 'Turning noise into trajectories',
    text: [
      'Designing a low-thrust transfer means solving an optimal-control problem, and the solver converges only from a good starting guess. With the indirect method, that guess is a handful of numbers, the initial costates, and the problem has many local solutions.',
      'We train a diffusion model on many previously solved transfers, so that it can generate good guesses for a new problem, many at once. The example is a transfer from a geostationary transfer orbit (GTO) to a halo orbit near the Moon.',
    ],
    viz: 'reverse-diffusion',
    label:
      'Animation: one sample of the diffusion model turns from noise into a trajectory from GTO toward the Moon, then the converged transfer reaches the halo orbit; next to it, 600 samples in costate space collapse from noise into two clusters.',
    caption:
      'The trajectory of one sample as the model removes noise step by step, from n = 1000 to 0, and then the converged transfer, which joins the stable manifold of the halo orbit. Alongside, 600 samples in the space of the first three principal components of the costates collapse from noise into two clusters; the sample whose trajectory is shown is red.',
    legend: [
      { label: 'GTO spiral', color: '--color-muted', style: 'line' },
      { label: 'Stable manifold', color: '--viz-initial', style: 'dashed' },
      { label: 'Halo orbit', color: '--viz-target', style: 'line' },
      { label: 'One sample', color: '--viz-highlight', style: 'line' },
      { label: 'Other samples', color: '--color-accent', style: 'dot' },
    ],
    papers: ['graebner2025globaljas', 'graebner2025global', 'graebner2024learning'],
    code: { label: 'GTO_Halo_DM', href: 'https://github.com/jannikgraebner/GTO_Halo_DM' },
  },
  {
    id: 'transfer-learning',
    title: 'Carrying a model to a new system',
    text: [
      'A diffusion model only knows the problem it was trained on. Here, a model trained on low-thrust transfers between two distant retrograde orbits (DROs) around Jupiter’s moon Europa is carried over to the same kind of transfer at Saturn’s moon Titan.',
      'The mass ratio of the system is changed in small steps, from Jupiter–Europa to Saturn–Titan. At each step, gradient-based MCMC sampling (MALA) moves the samples to the new dynamics, and the model is then fine-tuned on the result.',
    ],
    viz: 'homotopy',
    label:
      'Animation: step by step from Jupiter–Europa to Saturn–Titan, a transfer between two distant retrograde orbits is redrawn, and the cloud of feasible samples moves to higher fuel use, with its Pareto front.',
    caption:
      'The transfer of one sample at each step h, between the initial and the target DRO, and the time of flight and fuel use of 900 feasible MCMC samples at each step with their Pareto front, as the system turns from Jupiter–Europa into Saturn–Titan. The ring marks the sample whose transfer is shown.',
    legend: [
      { label: 'Initial DRO', color: '--viz-initial', style: 'line' },
      { label: 'Target DRO', color: '--viz-target', style: 'line' },
      { label: 'Transfer', color: '--viz-highlight', style: 'line' },
      { label: 'Feasible samples', color: '--color-muted', style: 'dot' },
      { label: 'Pareto-optimal', color: '--color-accent', style: 'dot' },
    ],
    papers: ['graebner2026transfer', 'graebner2026gradient', 'graebner2025selfsupervised'],
  },
  {
    id: 'guidance',
    title: 'Replanning on board',
    text: [
      'A spacecraft far from Earth cannot always wait for a new plan from the ground. We train a neural network that predicts, from the spacecraft’s current state, the costates of an optimal path to the target, so the spacecraft can replan on its own.',
      'In this example, a transfer from a high Earth orbit to a halo orbit near the Moon, the engine fails for a while and the spacecraft coasts off its plan. The network is queried four times, the trajectory is replanned three times, and the spacecraft still arrives.',
    ],
    viz: 'guidance',
    label:
      'Animation: a spacecraft spirals out from Earth, its engine fails and it coasts off its plan, the network is queried four times, and the spacecraft flies the replanned trajectory to the halo orbit near the Moon.',
    caption:
      'The dotted line is the original plan and the dashed one the coast during the engine outage. After the outage, the red arcs are where the engine thrusts and the others where it coasts; the diamonds mark the queries of the network.',
    legend: [
      { label: 'Initial orbit', color: '--viz-initial', style: 'line' },
      { label: 'Target halo orbit', color: '--viz-target', style: 'line' },
      { label: 'Nominal plan', color: '--color-muted', style: 'dotted' },
      { label: 'Outage coast', color: '--color-subtle', style: 'dashed' },
      { label: 'Thrust', color: '--viz-highlight', style: 'line' },
      { label: 'Coast', color: '--color-text', style: 'line' },
      { label: 'Network query', color: '--color-accent', style: 'diamond' },
    ],
    papers: ['graebner2026jgcd', 'graebner2027neural'],
  },
];
