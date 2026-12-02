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
    teaser: 'A neural network is used to replan a trajectory on board after a thruster outage.',
    text: [
      'When a spacecraft deviates from its nominal path, for example after a thruster outage, a new trajectory needs to be generated. Doing this autonomously is challenging, because onboard flight computers can rarely solve the optimal control problem reliably from a cold start. We train a neural network to predict the initial costates of the indirect approach. A guidance algorithm then builds a recovery trajectory from repeated queries of the network at low computational cost.',
      'The animation shows a nominal transfer from a high Earth orbit to a halo orbit beyond the Moon. After a 2.1-day thruster outage, our guidance network successfully generates a recovery trajectory, with the corresponding switching function shown at the bottom. You can use the toggles at the top to compare it with common trajectory-tracking methods, which fail in this scenario, and with a re-solve by the numerical solver SNOPT, which succeeds but requires more fuel and is computationally more expensive.',
    ],
    scene: 'guidance',
    label:
      'Interactive figure: after an engine outage, up to four guidance methods fly a spacecraft from near the Earth toward a halo orbit beyond the Moon. Beside the flights, the fuel that the two methods that arrive add: the guidance network 34 percent of the nominal plan’s fuel, the re-solve 68 percent. Below, a sketch of the network lights up at each of its queries, and the switching function of its flight is drawn over time.',
    hint: 'Tick the boxes over the figure to choose the methods. You can also drag or pinch the trajectories to look closer.',
    papers: ['graebner2026jgcd'],
  },
  {
    id: 'global-search',
    title: 'Global search with diffusion models',
    teaser: 'A diffusion model generates many initial guesses at once for low-thrust transfers.',
    text: [
      'The global search for optimal low-thrust trajectories is computationally expensive, especially during preliminary mission design, when problem parameters are often not yet fully defined. With the indirect method, the main difficulty is finding good initial guesses for the non-intuitive costate variables. We train a conditional diffusion model to learn the structure of high-quality solutions in costate space, so that it can generate initial costates for new mission parameters.',
      'The animation visualizes the reverse diffusion process for a transfer from a geostationary transfer orbit (GTO) to a halo orbit near the Moon. The right panel shows the costate distribution in principal component (PC) space, which evolves from a Gaussian into a structured data distribution. The left panel shows the trajectory that corresponds to the sample highlighted in red, in the rotating frame of the circular restricted three-body problem.',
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
    teaser: 'A model trained in the Jupiter–Europa system is carried over to Saturn–Titan.',
    text: [
      'Diffusion models can accelerate the global search for low-thrust trajectories, but generating their training data remains expensive. We propose a transfer-learning framework that makes better use of past data: a homotopy changes a mission parameter in small steps, Markov chain Monte Carlo (MCMC) moves the samples to each new problem, and the results are used to fine-tune the diffusion model.',
      'The animation visualizes a continuation in the mass ratio of the circular restricted three-body problem for a transfer between two distant retrograde orbits (DROs). Starting from the Jupiter–Europa system (h = 0), the continuation parameter h is increased in discrete steps until it reaches the Saturn–Titan system (h = 1). For each step, the corresponding solutions found with MCMC are shown in the trade space of fuel consumption and time of flight, with one example trajectory drawn on the left.',
    ],
    scene: 'homotopy',
    label:
      'Interactive figure: a slider steps the system from Jupiter–Europa to Saturn–Titan; an example transfer between two distant retrograde orbits and the time of flight and fuel use of the feasible samples change with it.',
    hint: 'Move the slider above the figure to step through the homotopy.',
    papers: ['graebner2026transfer'],
  },
];
