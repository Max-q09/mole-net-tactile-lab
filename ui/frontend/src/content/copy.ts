export const OVERVIEW_COPY = {
  eyebrow: 'Bio-inspired tactile object recognition',
  h1: 'Recognise objects from a single, partial touch.',
  sub: 'Mole-Net takes sensor-placement inspiration from the star-nosed mole to arrange a robotic tactile array—not to replicate how a mole catches objects, but to learn which few sensors matter.',
  primaryCta: 'Open Touch Lab',
  secondaryCta: 'Take the tour',
  howItWorks: [
    {
      step: '1 Touch',
      body: '1 Touch — a simulated 22-ray robotic array touches 3D objects from controlled approach angles.',
    },
    {
      step: '2 Learn',
      body: '2 Learn — a small neural network names the object from the touch map.',
    },
    {
      step: '3 Shrink',
      body: '3 Shrink — the weakest sensors are removed until accuracy starts to drop.',
    },
  ],
};

export const NOSE_FACTS = [
  {
    title: 'Same budget',
    body: 'Uniform and mole-style layouts both use 80 sensors, so differences come from placement, not quantity.',
  },
  {
    title: 'Dense centre',
    body: "Two central rays carry 10 sensors each, like the mole's touch fovea.",
  },
  {
    title: 'Sparse edge',
    body: 'The other 20 rays carry 3 sensors each.',
  },
];

export const PRUNING_FOOTNOTE =
  'This curve is an inference-only estimate: the trained mole model is evaluated with sensors removed, without retraining at each step.';

export const VERBATIM_LIMITATION_TEXT =
  'The simulator treats objects and rays as rigid, so it cannot capture real soft bending. Results show the layout idea works, not that a physical sensor would match exactly. Accuracy targets in this project are starting guesses and should be adjusted after the first run.';
