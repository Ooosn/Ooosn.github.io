/* Everything the homepage says. This is the only file to edit when there is news.
   A new paper: copy an entry in `works`, give it an id, a colour, a venue, a title, a line, its links and the `area` it belongs to.
   Its moon, its star on the river and its place in the list of papers follow from that. */
window.COSMOS = {
  now: 2026.93,
  span: [2022, 2027],

  me: {
    id: 'me',
    kind: 'me',
    name: 'Yiyan Wang',
    role: 'PhD student, The University of Tokyo',
    line: 'I work on 3D vision and graphics, mostly on representations that make what we see controllable and immersive.',
    creed: 'Each Gaussian is simple, and together they can become almost anything.',
    links: [
      { label: 'Google Scholar', href: 'https://scholar.google.com/citations?user=e6jegBgAAAAJ' },
      { label: 'GitHub', href: 'https://github.com/Ooosn' },
      { label: 'Email', href: 'mailto:5770716834@utac.u-tokyo.ac.jp' },
    ],
  },

  /* The research areas, in the order and the words of the CV. */
  areas: [
    { id: 'generation', name: '3D/4D Generation from Images & Video' },
    { id: 'gaussians', name: 'Gaussian Representations & Neural Rendering' },
    { id: 'rigging', name: 'Character Rigging & Animation' },
    { id: 'other', name: 'Other' },
  ],

  /* The six main bodies, in the order they were born; within an area they are listed newest first.
     `line` describes the picture to anyone who cannot see it. `authors` only once they are public.
     `law` is what the paper adds to the shared world: `name` in one word, `gives` in one short sentence. */
  works: [
    {
      id: 'i2vfocal', kind: 'work', area: 'generation', name: 'I2V-FOCAL', tag: 'Driving', born: 2026.08, color: '#ff6f91',
      law: { name: 'Cars', gives: 'Keeps dropping cars into the world.' },
      status: 'published', venue: 'IROS 2026, Oral',
      title: 'Fusion of Consistent Appearance and Lighting for Infrastructure-to-Vehicle Synthesis',
      line: 'A few roadside cameras become relightable, editable driving scenes seen from any vehicle.',
      media: { still: 'assets/media/i2vfocal-io.jpg', film: 'assets/media/i2vfocal-io.mp4' },
      links: [],
    },
    {
      id: 'geofield', kind: 'work', area: 'other', name: 'Geofield-LoRA', tag: 'Language', born: 2026.33, color: '#b49bff',
      law: { name: 'Comets', gives: 'Sends the comets. Grab one and throw it.' },
      status: 'forming', venue: 'Under review',
      title: 'Reading Task-Specific Adapters from a Shared Gaussian Primitive Field',
      line: 'The same idea outside graphics: each task is a viewpoint onto a shared field of Gaussians, and reads out its own adapter.',
      media: { still: 'assets/media/geofield-flow.jpg', film: 'assets/media/geofield-flow.mp4' },
      links: [],
    },
    {
      id: 'gaussolve', kind: 'work', area: 'gaussians', name: 'Gaussians Can Subtract', tag: 'Scenes', born: 2026.46, color: '#7ee0b5',
      law: { name: 'Builders', gives: 'Moves the little builders who repair the houses and trees.' },
      status: 'published', venue: 'WACV 2027, Oral',
      authors: ['Yiyan Wang', 'Haohan Liu', 'Tetsuo Shibuya'],
      title: 'Neural Dissolve Fields for Hybrid Scene Rendering',
      line: 'A learned field dissolves the mesh where views disagree, and Gaussians refill the gap.',
      media: { still: 'assets/media/gaussolve-sub.jpg', film: 'assets/media/gaussolve-sub.mp4' },
      links: [
        { label: 'Paper', href: 'https://arxiv.org/abs/2611.07049' },
        { label: 'Project', href: 'https://ooosn.github.io/gaussians-can-subtract/' },
        { label: 'Code', href: 'https://github.com/Ooosn/gaussians-can-subtract' },
      ],
    },
    {
      id: 'loftgs', kind: 'work', area: 'gaussians', name: 'LoFT-GS', tag: 'Light', born: 2026.65, color: '#ffd27d',
      law: { name: 'Light', gives: 'Is the sun. Drag it to move the light.' },
      status: 'published', venue: 'ICLR 2027',
      title: 'Factorized Local Transport for Relightable Gaussian Splatting',
      line: 'Relightable Gaussians that keep shadow detail inside each primitive, so shadows stay sharp as the light moves.',
      media: { still: 'assets/media/loftgs-six.jpg', film: 'assets/media/loftgs-six.mp4' },
      links: [],
    },
    {
      id: 'evorig', kind: 'work', area: 'rigging', name: 'EvoRig', tag: 'Motion', born: 2026.86, color: '#6ec8ff',
      law: { name: 'Bones', gives: 'Gives every animal its bones, so it can move.' },
      status: 'forming', venue: 'Under review',
      title: 'Self-Evolving Gaussian Skeletal Fields for Motion-Driven Rigging',
      line: 'A standard, editable skeletal rig recovered from nothing but a moving mesh.',
      media: { still: 'assets/media/evorig-gauss.jpg', film: 'assets/media/evorig-gauss.mp4' },
      links: [],
    },
    {
      id: 'anigroom', kind: 'work', area: 'generation', name: 'AniGroom', tag: 'Fur', born: 2026.88, color: '#ff9f6b',
      law: { name: 'Animals', gives: 'Grows the animals and the meadow.' },
      status: 'forming', venue: 'Under review',
      title: 'RGB-Driven Fur Reconstruction for 3D Animal Assets',
      line: 'From images of an animal to explicit fur strands you can edit, animate, and stroke in real time.',
      media: { still: 'assets/media/anigroom-run.jpg', film: 'assets/media/anigroom-run.mp4', light: true },
      links: [],
    },
  ],

  /* Smaller entries: a `law` gives them a place in the world too. */
  minor: [],

  /* What came before, at the end of the page. While it is being read the world goes back too, one paper at a time, until only the air is left. */
  origin: {
    id: 'origin', kind: 'origin', name: 'Origin', label: 'Atmosphere', tag: 'Chemistry', born: 2022.25, until: 2023.5, count: 5, color: '#c9b79a',
    law: { name: 'Atmosphere', gives: 'Is the atmosphere. It cleans the air and makes the builders.' },
    title: 'Before 3D Vision',
    line: 'I was a chemist, and I worked on clean air. At Zhejiang University I made catalysts: solids that take in what factories and engines breathe out, and let it go again as something harmless.',
    items: [
      { what: 'Platinum, one atom at a time',
        text: 'Half a percent of platinum, spread out until most of it sits as single atoms, burns off solvent vapors at low temperature.',
        links: [
          { label: 'Green Energy & Environment 2023', href: 'https://www.sciencedirect.com/science/article/pii/S2468025722000607' },
          { label: 'Colloids and Surfaces A 2022', href: 'https://www.sciencedirect.com/science/article/pii/S0927775722016879' },
        ] },
      { what: 'Taking the chlorine off',
        text: 'Chromium beside the platinum strips the chlorine from stubborn vapors, so that the rest can burn completely.',
        links: [{ label: 'Journal of Environmental Chemical Engineering 2022', href: 'https://www.sciencedirect.com/science/article/pii/S2213343722005024' }] },
      { what: 'Turning exhaust into nitrogen',
        text: 'A copper zeolite turns nitrogen oxides into plain nitrogen; with iron or titanium added, it also withstands steam and sulfur.',
        links: [
          { label: 'Industrial & Engineering Chemistry Research 2022', href: 'https://pubs.acs.org/doi/abs/10.1021/acs.iecr.2c01560' },
          { label: 'Catalysis Surveys from Asia 2022', href: 'https://link.springer.com/article/10.1007/s10563-022-09374-8' },
        ] },
    ],
    end: 'What draws me in has stayed the same: small, simple things that change the world around them once they are in the right place. They used to be atoms on a surface. Now they are Gaussians in space.',
  },
};
