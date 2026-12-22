/* Everything the homepage says. This is the only file to edit when there is news.
   A new paper: copy an entry in `works`, give it an id, a colour, a venue, a title, a line, its authors, its project page and the `area` it belongs to.
   Its moon, its star on the river and its place in the list of papers follow from that. */
window.COSMOS = {
  now: 2026.93,
  span: [2022, 2027],

  me: {
    id: 'me',
    kind: 'me',
    name: 'Yiyan Wang',
    role: 'PhD student, The University of Tokyo', school: 'Graduate School of Information Science and Technology',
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
     `line` describes the picture to anyone who cannot see it. `authors` in the order of the paper, `equal` = how many of the first ones contributed equally;
     `scores` are those of the reviewers, only where they are to be shown;
     `project` is the one address the paper links to, empty as long as there is none (the page then says "Coming soon").
     `law` is what the paper adds to the shared world: `name` in one word, `gives` in one short sentence. */
  works: [
    {
      id: 'i2vfocal', kind: 'work', area: 'generation', name: 'I2V-FOCAL', tag: 'Driving', born: 2026.08, color: '#ff6f91',
      law: { name: 'Cars', gives: 'Keeps dropping cars into the world.' },
      status: 'published', venue: 'IROS 2026, Oral · Solidarity AI 2026',
      authors: ['Yiyan Wang', 'Jingqi Wang', 'Haohan Liu', 'Yuzhou Tang', 'Jialei Chen', 'Dongchun Ren', 'Tetsuo Shibuya'], equal: 3, project: 'https://ooosn.github.io/solidarity-ai-i2v-focal/',
      title: 'Fusion of Consistent Appearance and Lighting for Infrastructure-to-Vehicle Synthesis',
      line: 'A few roadside cameras become relightable, editable driving scenes seen from any vehicle.',
      media: { still: 'assets/media/i2vfocal-io.jpg', film: 'assets/media/i2vfocal-io.mp4' },
    },
    {
      id: 'geofield', kind: 'work', area: 'other', name: 'Geofield-LoRA', tag: 'Language', born: 2026.33, color: '#b49bff',
      law: { name: 'Comets', gives: 'Sends the comets. Grab one and throw it.' },
      status: 'forming', venue: 'Under review',
      authors: ['Yiyan Wang', 'Runwu Shi', 'Tetsuo Shibuya'], project: 'https://github.com/Ooosn/Geofield-LoRA',
      title: 'Reading Task-Specific Adapters from a Shared Gaussian Primitive Field',
      line: 'The same idea outside graphics: each task is a viewpoint onto a shared field of Gaussians, and reads out its own adapter.',
      media: { still: 'assets/media/geofield-flow.jpg', film: 'assets/media/geofield-flow.mp4' },
    },
    {
      id: 'gaussolve', kind: 'work', area: 'gaussians', name: 'Gaussians Can Subtract', tag: 'Scenes', born: 2026.46, color: '#7ee0b5',
      law: { name: 'Builders', gives: 'Moves the little builders who repair the houses and trees.' },
      status: 'published', venue: 'WACV 2027, Oral', scores: '6/5/5, max 6',
      authors: ['Yiyan Wang', 'Haohan Liu', 'Tetsuo Shibuya'], equal: 2, project: 'https://ooosn.github.io/gaussians-can-subtract/',
      title: 'Neural Dissolve Fields for Hybrid Scene Rendering',
      line: 'A learned field dissolves the mesh where views disagree, and Gaussians refill the gap.',
      media: { still: 'assets/media/gaussolve-sub.jpg', film: 'assets/media/gaussolve-sub.mp4' },
    },
    {
      id: 'loftgs', kind: 'work', area: 'gaussians', name: 'LoFT-GS', tag: 'Light', born: 2026.65, color: '#ffd27d',
      law: { name: 'Light', gives: 'Is the sun. Drag it to move the light.' },
      status: 'published', venue: 'ICLR 2027, presentation type TBD', scores: '4/3/3, max 4',
      authors: ['Yiyan Wang', 'Tetsuo Shibuya'], project: 'https://ooosn.github.io/LoFTGS/',
      title: 'Factorized Local Transport for Relightable Gaussian Splatting',
      line: 'Relightable Gaussians that keep shadow detail inside each primitive, so shadows stay sharp as the light moves.',
      media: { still: 'assets/media/loftgs-six.jpg', film: 'assets/media/loftgs-six.mp4' },
    },
    {
      id: 'evorig', kind: 'work', area: 'rigging', name: 'EvoRig', tag: 'Motion', born: 2026.86, color: '#6ec8ff',
      law: { name: 'Bones', gives: 'Gives every animal its bones, so it can move.' },
      status: 'forming', venue: 'Under review',
      authors: ['Yiyan Wang', 'et al.'], project: '',
      title: 'Self-Evolving Gaussian Skeletal Fields for Motion-Driven Rigging',
      line: 'A standard, editable skeletal rig recovered from nothing but a moving mesh.',
      media: { still: 'assets/media/evorig-weights.jpg', film: 'assets/media/evorig-weights.mp4', light: true },
    },
    {
      id: 'anigroom', kind: 'work', area: 'generation', name: 'AniGroom', tag: 'Fur', born: 2026.88, color: '#ff9f6b',
      law: { name: 'Animals', gives: 'Grows the animals and the meadow.' },
      status: 'forming', venue: 'Under review',
      authors: ['Yiyan Wang', 'et al.'], project: '',
      title: 'RGB-Driven Fur Reconstruction for 3D Animal Assets',
      line: 'From images of an animal to explicit fur strands you can edit, animate, and stroke in real time.',
      media: { still: 'assets/media/anigroom-image.jpg', film: 'assets/media/anigroom-image.mp4', light: true },
    },
  ],

  /* Smaller entries: a `law` gives them a place in the world too. */
  minor: [],

  /* What came before, at the end of the page. While it is being read the world goes back too, one paper at a time, until only the air is left. */
  origin: {
    id: 'origin', kind: 'origin', name: 'Origin', label: 'Atmosphere', tag: 'Chemistry', born: 2022.25, until: 2023.5, count: 5, color: '#c9b79a',
    law: { name: 'Atmosphere', gives: 'Is the atmosphere. It cleans the air and makes the builders.' },
    title: 'Before 3D Vision',
    line: 'At Zhejiang University I worked on heterogeneous catalysis for environmental applications: the abatement of volatile organic compounds (VOCs) and the selective catalytic reduction of nitrogen oxides (NOₓ).',
    items: [
      { what: 'Highly Dispersed Pt Catalysts for VOCs Abatement',
        text: 'How the dispersion and the chemical state of Pt on CeO₂–TiO₂ govern the low-temperature removal of VOCs.',
        links: [
          { label: 'Green Energy & Environment 2023', href: 'https://www.sciencedirect.com/science/article/pii/S2468025722000607' },
          { label: 'Colloids and Surfaces A 2022', href: 'https://www.sciencedirect.com/science/article/pii/S0927775722016879' },
        ] },
      { what: 'Bimetallic Cr–Pt/ZSM‑5 for Chlorinated VOCs',
        text: 'The synergy between Cr and Pt on ZSM‑5 in the low-temperature removal of chlorinated VOCs.',
        links: [{ label: 'Journal of Environmental Chemical Engineering 2022', href: 'https://www.sciencedirect.com/science/article/pii/S2213343722005024' }] },
      { what: 'Metal-Doped Cu‑SSZ‑13 Zeolites for NH₃‑SCR',
        text: 'The effect of Fe, Ti, Mn and Ce doping on Cu‑SSZ‑13, and a one-pot synthesis of Ti/Cu‑SSZ‑13 with higher tolerance to H₂O and SO₂.',
        links: [
          { label: 'Industrial & Engineering Chemistry Research 2022', href: 'https://pubs.acs.org/doi/abs/10.1021/acs.iecr.2c01560' },
          { label: 'Catalysis Surveys from Asia 2022', href: 'https://link.springer.com/article/10.1007/s10563-022-09374-8' },
        ] },
    ],
  },
};
