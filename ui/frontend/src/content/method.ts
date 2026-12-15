export const PIPELINE_PHASES = [
  {
    step: '1',
    title: 'Build the world',
    detail: 'Generate procedural 3D object meshes (cube, sphere) and two 80-sensor ray layouts.',
  },
  {
    step: '2',
    title: 'Create the data',
    detail: 'Simulate tilted, off-center robotic touches at 100%, 50%, and 20% contact.',
  },
  {
    step: '3',
    title: 'Learn',
    detail: 'Train compact CNNs with taxel dropout on CPU.',
  },
  {
    step: '4',
    title: 'Shrink the sensors',
    detail: 'Rank sensors by ANOVA F-score and prune until accuracy drops 5 pts.',
  },
  {
    step: '5',
    title: 'Result',
    detail: 'Compare uniform, mole-style, and pruned layouts on accuracy and speed.',
  },
];

export const TOOLS_LIST = [
  { tool: 'Python 3', role: 'all code' },
  { tool: 'PyBullet', role: 'touch simulation via ray tests' },
  { tool: 'trimesh', role: 'procedural 3D objects' },
  { tool: 'NumPy, pandas', role: 'arrays and tables' },
  { tool: 'PyTorch', role: 'CNN classifier, CPU' },
  { tool: 'scikit-learn', role: 'ANOVA sensor ranking' },
  { tool: 'FastAPI + React', role: 'this interface' },
];

export const DESIGN_CHOICES = [
  'Bio-inspired sensor placement (dense central fovea, sparser outer rays) for a robotic array—not replicating biological catching.',
  'Same 80-sensor budget for uniform and mole-style layouts.',
  'Training on partial and off-center touches from the start.',
  'Taxel dropout during training so one model serves any sensor subset.',
  'Pruning measured against validation accuracy, not guessed.',
  'At most 3 models trained in total.',
];
