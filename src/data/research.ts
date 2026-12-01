// the projects of the research page, each with its TyCHO scene (public/research/, adapted by src/lib/tycho/scenes.ts)
// and its papers, by their keys in the CV's publications.bib
import type { SceneId } from '../lib/tycho/scenes';

export interface Project {
  id: string;
  title: string;
  // one sentence under the project's picture on the home page
  teaser: string;
  text: string[];
  scene: SceneId;
  // what the scene shows, for screen readers, its caption, and how to work it
  label: string;
  caption: string;
  hint: string;
  // its main papers: the journal article, not the conference paper it grew out of, and a conference paper only
  // where it adds a method the text describes. the publications page has all of them
  papers: string[];
  code?: { label: string; href: string };
}

export const intro =
  'I work on methods that bring together optimal control and machine learning to design spacecraft trajectories. Here are three projects, each with a figure made from our results that you can play, pause, and explore. All of it is joint work with my advisor Ryne Beeson and, in places, with labmates.';

export const projects: Project[] = [
  {
    id: 'global-search',
    title: 'Turning noise into trajectories',
    teaser: 'A diffusion model generates starting guesses for low-thrust transfers.',
    text: [
      'Designing a low-thrust transfer means solving an optimal-control problem, and the solver converges only from a good starting guess. With the indirect method, that guess is a handful of numbers, the initial costates, and the problem has many local solutions.',
      'We train a diffusion model on many previously solved transfers, so that it can generate good guesses for a new problem, many at once. The example is a transfer from a geostationary transfer orbit (GTO) to a halo orbit near the Moon.',
    ],
    scene: 'reverse-diffusion',
    label:
      'Interactive figure: one sample of the diffusion model turns from noise into a trajectory from GTO toward the Moon, while the cloud of samples in costate space collapses from noise into clusters.',
    caption:
      'One sample of the diffusion model as its noise is removed, from n = 1000 to 0. Its trajectory is drawn in the Earth–Moon rotating frame, with the GTO spiral in blue, the halo orbit in purple, and the stable manifold of the halo in orange. Alongside are 1,500 samples in the space of the first three principal components of the costates; the red point is the sample whose trajectory is shown.',
    hint: 'Drag the cloud of samples to turn it. The bar below plays, pauses, and scrubs through the process.',
    papers: ['graebner2025globaljas'],
  },
  {
    id: 'transfer-learning',
    title: 'Carrying a model to a new system',
    teaser: 'A model trained at Jupiter’s moon Europa is carried over to Saturn’s moon Titan.',
    text: [
      'A diffusion model only knows the problem it was trained on. Here, a model trained on low-thrust transfers between two distant retrograde orbits (DROs) around Jupiter’s moon Europa is carried over to the same kind of transfer at Saturn’s moon Titan.',
      'The mass ratio of the system is changed in small steps, from Jupiter–Europa to Saturn–Titan. At each step, gradient-based MCMC sampling (MALA) moves the samples to the new dynamics, and the model is then fine-tuned on the result.',
    ],
    scene: 'homotopy',
    label:
      'Interactive figure: a slider steps the system from Jupiter–Europa to Saturn–Titan; an example transfer between two distant retrograde orbits and the time of flight and fuel use of the feasible samples change with it.',
    caption:
      'The homotopy parameter h steps the system from Jupiter–Europa (h = 0) to Saturn–Titan (h = 1). For each step, an example transfer between the initial and the target DRO, and the time of flight and fuel use of the feasible MALA samples, with the Pareto-optimal ones.',
    hint: 'Move the slider above the figure to step through the homotopy.',
    papers: ['graebner2026transfer', 'graebner2026gradient'],
  },
  {
    id: 'guidance',
    title: 'Replanning on board',
    teaser: 'A neural network lets a spacecraft replan its trajectory on its own.',
    text: [
      'A spacecraft far from Earth cannot always wait for a new plan from the ground. We train a neural network that predicts, from the spacecraft’s current state, the costates of an optimal path to the target, so the spacecraft can replan on its own.',
      'In this example, a transfer from a high Earth orbit to a halo orbit near the Moon, the engine fails for a while and the spacecraft coasts off its plan. The network is queried four times, the trajectory is replanned three times, and the spacecraft still arrives.',
    ],
    scene: 'guidance',
    label:
      'Interactive figure: a spacecraft spirals out from Earth, its engine fails and it coasts off its plan, the network is queried four times, and the spacecraft flies the replanned trajectory to the halo orbit near the Moon.',
    caption:
      'After a 1.8-day engine outage, the spacecraft is far off its plan. The network is queried four times: each prediction is refined and flown, and after three replans the spacecraft arrives at the halo orbit. On a wider screen, the panels beside the trajectory show the costates of each query over time.',
    hint: 'The bar below plays, pauses, and scrubs through the recovery; drag or pinch the view to look closer.',
    papers: ['graebner2026jgcd'],
  },
];
