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
  // what the scene shows, for screen readers, and how to work it, in a line under the figure. a figure has no
  // caption: the text above it says what it shows
  label: string;
  hint: string;
  // its main papers: the journal article or the manuscript under review, not the conference papers around it.
  // the publications page has all of them
  papers: string[];
  code?: { label: string; href: string };
}

export const intro =
  'I work on methods that bring together optimal control and machine learning to design spacecraft trajectories. Here are three projects, each with a figure made from our results that you can play, pause, and explore. All of it is joint work with my advisor, Ryne Beeson.';

export const projects: Project[] = [
  {
    id: 'guidance',
    title: 'Autonomous spacecraft guidance',
    teaser: 'A neural network lets a spacecraft replan its trajectory on its own.',
    text: [
      'A spacecraft far from Earth cannot always wait for a new plan from the ground. We train a neural network that predicts, from the spacecraft’s current state, the costates of an optimal path to the target, so the spacecraft can replan on its own.',
      'The costates are seven numbers that fix the rest of the flight: they give the direction of thrust at every moment and, through the switching function, whether the engine fires or the spacecraft coasts. Small errors in them grow quickly, so the spacecraft queries the network again at regular intervals, and corrects each prediction with a few steps of a differential corrector before it flies on.',
      'In the example below, a transfer from a high Earth orbit to a halo orbit beyond the Moon, the engine fails for 2.1 days soon after the departure. Once it works again, four guidance methods fly the rest: our guidance network, two controllers that steer back to the original plan (PD and LQR tracking), and solving the optimal-control problem again on board (with SNOPT). Here the guidance network and the re-solve arrive at the target orbit, and the network adds half as much fuel.',
      'In the figure, a star marks an arrival at the target orbit within the tolerance, and a cross a miss. For the guidance network, the sketch of the network lights up at each of its 14 queries, and the switching function is drawn as the spacecraft flies: the engine fires while it is positive (shaded), and the dotted curve is the switching function of the nominal plan.',
    ],
    scene: 'guidance',
    label:
      'Interactive figure: after an engine outage, up to four guidance methods fly a spacecraft from near the Earth toward a halo orbit beyond the Moon. Beside the flights, the fuel that the two methods that arrive add: the guidance network 34 percent of the nominal plan’s fuel, the re-solve 68 percent. Below, a sketch of the network lights up at each of its queries, and the switching function of its flight is drawn over time.',
    hint: 'Tick the boxes over the figure to choose the methods. The bar below plays, pauses, and scrubs through the flight; drag or pinch the flights to look closer.',
    papers: ['graebner2026jgcd'],
  },
  {
    id: 'global-search',
    title: 'Global search with diffusion models',
    teaser: 'A diffusion model generates starting guesses for low-thrust transfers.',
    text: [
      'Designing a low-thrust transfer means solving an optimal-control problem, and the solver converges only from a good starting guess. With the indirect method, that guess is a handful of numbers, the initial costates, and the problem has many local solutions.',
      'We train a diffusion model on many previously solved transfers, so that it can generate good guesses for a new problem, many at once. The example is a transfer from a geostationary transfer orbit (GTO) to a halo orbit near the Moon. The animation follows one sample as its noise is removed: its trajectory, and next to it the costates of 1,500 samples, with that sample in red.',
    ],
    scene: 'reverse-diffusion',
    label:
      'Interactive figure: one sample of the diffusion model turns from noise into a trajectory from GTO toward the Moon, while the cloud of samples in costate space collapses from noise into clusters.',
    hint: 'Drag the cloud of samples to turn it. The bar below plays, pauses, and scrubs through the process.',
    papers: ['graebner2025globaljas'],
  },
  {
    id: 'transfer-learning',
    title: 'Transfer learning with MCMC',
    teaser: 'A model trained at Jupiter’s moon Europa is carried over to Saturn’s moon Titan.',
    text: [
      'A diffusion model only knows the problem it was trained on. Here, a model trained on low-thrust transfers between two distant retrograde orbits (DROs) around Jupiter’s moon Europa is carried over to the same kind of transfer at Saturn’s moon Titan.',
      'The mass ratio of the system is changed in small steps by a homotopy parameter h, from Jupiter–Europa (h = 0) to Saturn–Titan (h = 1). At each step, gradient-based MCMC sampling (MALA) moves the samples to the new dynamics, and the model is then fine-tuned on the result. For each step, the figure shows an example transfer between the initial and the target DRO, and the time of flight and fuel use of the feasible samples, with the Pareto-optimal ones.',
    ],
    scene: 'homotopy',
    label:
      'Interactive figure: a slider steps the system from Jupiter–Europa to Saturn–Titan; an example transfer between two distant retrograde orbits and the time of flight and fuel use of the feasible samples change with it.',
    hint: 'Move the slider above the figure to step through the homotopy.',
    papers: ['graebner2026transfer'],
  },
];
