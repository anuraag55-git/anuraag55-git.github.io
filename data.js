/* All portfolio content lives here. Every project statement below is taken from the
   project's own repository, README or captures. Update text here, not in the markup. */

export const RINGS = [
  { key: 'marketing', name: 'Campaign Analytics', kind: 'project', color: '#e2b04a',
    form: 'Twelve teeth, one per month, cut to the height of the report’s 2024 revenue.' },
  { key: 'aeromind', name: 'AeroMind', kind: 'project', color: '#2fc48d',
    form: 'Six nodes on twin rails: a router, four specialists and the human operator.' },
  { key: 'jarvis', name: 'JARVIS', kind: 'project', color: '#4d9fff',
    form: 'Three counter-turning blued-steel bands with a voice waveform between them.' },
  { key: 'houseai', name: 'HouseAI', kind: 'project', color: '#e08a4e',
    form: 'An eight-sided ring of gables with lit windows.' },
  { key: 'aegis', name: 'AEGIS', kind: 'project', color: '#e2453a',
    form: 'Ten overlapping shield plates around a crimson core.' },
  { key: 'neurobeats', name: 'NeuroBeats', kind: 'project', color: '#58cfe0',
    form: 'A grooved record pinned like a music box with 100 real generated notes.' },
  { key: 'journey', name: 'About me', kind: 'section', color: '#f0b765',
    form: 'The plainest part, and the one the others lock to: hammered gold, a rope edge, a carved wave.' },
  { key: 'skills', name: 'Technical skills', kind: 'section', color: '#c9b48a',
    form: 'Seven segments, one for each area I work in.' },
  { key: 'artist', name: 'Art', kind: 'section', color: '#e0607a',
    form: 'A single brush stroke in black lacquer, its cracks repaired with gold.' },
  { key: 'experience', name: 'Experience and education', kind: 'section', color: '#f3dfae',
    form: 'Two strands, work and study, braided into one band.' }
];

const GH = 'https://github.com/anuraag55-git/';

export const RING_TEXT = {
  marketing: 'A three-page Power BI report that follows campaign money from spend to revenue, by platform, audience and region.',
  aeromind: 'A LangGraph workflow that routes inspection requests between specialist agents, with safety rules that can refuse an action. Everything it flies is simulated.',
  jarvis: 'A Windows desktop assistant that listens for a wake word, acts on the desktop, then checks that the action worked.',
  houseai: 'A house-price model that shows its reasoning: every estimate comes with the features that pushed it up or down.',
  aegis: 'A surveillance concept that turns recorded video into searchable, timestamped observations. The source is private and its telemetry is simulated.',
  neurobeats: 'A small Flask app that generates a 100-note MIDI file you can download. You can play a real one here.',
  journey: 'Final-year Computer Science and Data Science student at GITAM University, Visakhapatnam.',
  skills: 'The languages, libraries and tools I have used in the projects on this page.',
  artist: 'I was an artist in two clubs at GITAM. This section draws while you move.',
  experience: 'Full stack internship at Steel City Securities, and a B.Tech in progress.'
};

export const PROJECTS = {
  marketing: {
    title: 'Marketing Campaign Analytics Dashboard', ring: 0,
    short: 'Where did the campaign budget go, and what came back?',
    problem: 'Campaign results sit across six platforms, five campaign types and five audience segments. A single total hides which of them worked.',
    objective: 'Bring spend, revenue, conversion stages and audience cost into one interactive report, so a viewer can move from the headline number to the platform or segment behind it.',
    contribution: 'I built the report in Power BI: data preparation in Power Query, the KPI measures in DAX, and the three-page layout with shared slicers for platform, campaign type, audience segment and year.',
    how: ['Campaign data is prepared in Power Query and joined to a date table.', 'DAX measures define spend, revenue, ROI, CTR, conversion rate, cost per click and acquisition cost.', 'Three pages read from the same model: Campaign Overview, Platform & Funnel, Audience & Region.', 'Four slicers filter every visual on the page together.'],
    features: ['Headline KPIs: ₹15M spend, ₹43M revenue, 190.1% ROI, 3.8% CTR', 'Spend and revenue compared across six platforms', 'Funnel from 17M impressions to 20K conversions', 'Acquisition cost by audience segment and a campaign-level table'],
    tech: ['Power BI', 'Power Query', 'DAX'],
    links: [{ href: GH + 'marketing-campaign-performance-powerbi', text: 'Report and PBIX on GitHub' }],
    lab: 'Compare the six platforms', labNote: 'Values are read off the exported report charts, so bar heights are approximate.',
    gallery: [
      { src: 'assets/evidence-marketing-overview.jpg', w: 1162, h: 652, kind: 'Report export', cap: 'Campaign Overview: spend, revenue, ROI and monthly trend' },
      { src: 'assets/evidence-marketing-funnel.jpg', w: 1162, h: 657, kind: 'Report export', cap: 'Platform & Funnel: impressions to conversions, cost per click' },
      { src: 'assets/evidence-marketing-audience.jpg', w: 1167, h: 655, kind: 'Report export', cap: 'Audience & Region: the map visual was disabled when this page was exported' },
      { src: 'assets/project-marketing-banner.jpg', w: 1200, h: 480, kind: 'Artwork', cap: 'Project banner, decorative' }
    ]
  },
  aeromind: {
    title: 'AeroMind Multi-Agent AI', ring: 1,
    short: 'Specialist agents that plan a drone inspection, and one that can say no.',
    problem: 'One general chatbot is a poor fit for inspection work, where finding a procedure, reading an image, running a mission and judging safety are different jobs with different rules.',
    objective: 'Route each request to the right specialist and check proposed actions against explicit safety rules before they run.',
    contribution: 'I worked on the inspection scenario end to end: agent hand-offs in LangGraph, knowledge retrieval with a keyword fallback, the drone simulator and its safety rules, a Gradio console and the tests.',
    how: ['A mission router reads the request and hands off to the knowledge, vision, mission or safety agent.', 'The knowledge agent searches local inspection procedures, using Chroma when embeddings are configured and keyword scoring when they are not.', 'The mission agent works on simulated drone state: battery, location and waypoints.', 'Risky actions pause the graph and wait for a human operator.'],
    features: ['Rejects missions below 15% battery and recommends return-to-home', 'Needs at least 30% battery to create a mission', 'Waypoints under 15 metres need operator approval', '13 automated tests covering routing, retrieval, missions and safety'],
    tech: ['Python', 'LangGraph', 'LangChain', 'Chroma', 'Gradio'],
    links: [{ href: GH + 'aeromind-multi-agent', text: 'Source on GitHub' }],
    note: 'AeroMind does not connect to a physical drone. Missions and telemetry are simulated, and the image analyser is a filename-based mock.',
    lab: 'Send a request through the graph', labNote: 'A scripted walk-through of the routing. No model is running on this page.',
    gallery: [
      { src: 'assets/evidence-aeromind-ui.jpg', w: 1920, h: 1200, kind: 'App capture', cap: 'The Gradio operator console, captured from the running app' },
      { src: 'assets/evidence-aeromind-tests.jpg', w: 1600, h: 900, kind: 'Test run', cap: 'Test suite output, 28 December 2026: 13 of 13 passing' },
      { src: 'assets/project-aeromind-banner.jpg', w: 1200, h: 480, kind: 'Artwork', cap: 'Project banner, decorative' }
    ]
  },
  jarvis: {
    title: 'JARVIS AI Assistant', ring: 2,
    short: 'Say the wake word. It listens, acts, then checks its own work.',
    problem: 'Voice assistants often report success without knowing whether anything happened on screen.',
    objective: 'Build a desktop assistant that handles simple commands locally, uses AI reasoning for open requests, and verifies the result of what it did.',
    contribution: 'I built the voice loop, the command router, the Groq-backed reasoning layer, the screen-reading helpers, the action verification and the PySide6 interface.',
    how: ['Microphone input goes through speech recognition and wake-word detection.', 'A router sends known commands to local handlers and open requests to the Groq-backed model.', 'Multi-step tasks follow a loop: observe the screen, reason, act, verify.', 'OCR and window context tell it what is on screen before and after an action.'],
    features: ['Wake-word listening and spoken replies', 'App, volume, media and file commands', 'Screen text search through OCR', 'Bounded retries, and checks around destructive actions'],
    tech: ['Python', 'PySide6', 'Groq', 'Speech recognition', 'OCR'],
    links: [{ href: GH + 'Repository-name-Jarvis-AI-Assistant', text: 'Source on GitHub' }],
    note: 'JARVIS runs on Windows 10 and 11.',
    lab: 'Change the assistant’s state', labNote: 'The ribbons use the same wave formula and state colours as the app’s own widget.',
    gallery: [
      { src: 'assets/evidence-jarvis-widget.jpg', w: 1140, h: 990, kind: 'Interface render', cap: 'The floating voice widget in three states, rendered from the app’s PySide6 code' },
      { src: 'assets/evidence-jarvis-orb.jpg', w: 900, h: 600, kind: 'Artwork', cap: 'JARVIS orb, the app’s logo artwork' },
      { src: 'assets/project-jarvis-banner.jpg', w: 1200, h: 480, kind: 'Artwork', cap: 'Project banner, decorative' }
    ]
  },
  houseai: {
    title: 'HouseAI', ring: 3,
    short: 'A price estimate that explains itself.',
    problem: 'A predicted price on its own gives a buyer nothing to question. They need to know what drove it.',
    objective: 'Estimate a price from a property’s attributes and show how much each attribute added or took away.',
    contribution: 'I wrote the training and preprocessing scripts, trained the XGBoost regressor, built the Streamlit app and connected SHAP explanations to each prediction.',
    how: ['Pandas loads the dataset and one-hot encodes its categories.', 'The data is split 80/20 and an XGBoost regressor with 200 estimators is trained.', 'The Streamlit form collects nine attributes and aligns them to the trained features.', 'SHAP breaks the prediction into a contribution from each feature.'],
    features: ['Nine inputs, including area, bathrooms, parking and air conditioning', 'SHAP waterfall for every estimate', 'Chart of the ten most important features', 'Trains itself on first run if no model file exists'],
    tech: ['Python', 'Pandas', 'Scikit-learn', 'XGBoost', 'SHAP', 'Streamlit'],
    links: [{ href: GH + 'house-price-ml', text: 'Source on GitHub' }],
    note: 'Estimates come from the sample dataset. They are not property valuations.',
    lab: 'Build one prediction, step by step', labNote: 'The actual SHAP values from the captured run, in rupees.',
    gallery: [
      { src: 'assets/evidence-houseai-prediction.jpg', w: 1200, h: 1060, kind: 'App capture', cap: 'A prediction with its SHAP explanation' },
      { src: 'assets/evidence-houseai-full.jpg', w: 1200, h: 1890, kind: 'App capture', cap: 'The full Streamlit page: inputs, estimate, explanation and feature importance' },
      { src: 'assets/project-houseai-banner.jpg', w: 1200, h: 480, kind: 'Artwork', cap: 'Project banner, decorative' }
    ]
  },
  aegis: {
    title: 'AEGIS', ring: 4,
    short: 'Hours of footage, turned into something you can search.',
    problem: 'Surveillance produces more video and telemetry than an analyst can watch, and most of it is never looked at again.',
    objective: 'Organise recorded footage into timestamped observations an analyst can query, and raise clear alerts for operational events.',
    contribution: 'I designed the concept and built the prototype: video processing and backend workflows, the observation store, the analyst interface and the alert dashboard.',
    how: ['OpenCV processes frames from recorded video.', 'Observations are stored in SQLite with their timestamps.', 'An analyst interface queries the stored observations.', 'A Next.js dashboard shows alerts raised by simulated telemetry.'],
    features: ['Timestamped, searchable observations', 'Low-battery alerts', 'Geofence-violation alerts', 'Simulated telemetry kept separate from recorded evidence'],
    tech: ['Python', 'FastAPI', 'OpenCV', 'SQLite', 'Next.js'],
    links: [{ href: GH + 'anuraag55-git/blob/main/docs/aegis-case-study.md', text: 'Public case study' }],
    note: 'The source code is private, so no application screenshots are published. All telemetry is simulated.',
    lab: 'Trigger a simulated alert', labNote: 'Simulated events. Nothing here is connected to a camera or an aircraft.',
    gallery: [
      { src: 'assets/project-aegis-banner.jpg', w: 1200, h: 480, kind: 'Artwork', cap: 'Concept banner, decorative' }
    ]
  },
  neurobeats: {
    title: 'NeuroBeats', ring: 5,
    short: 'One button, one hundred notes, one MIDI file.',
    problem: 'Turning a set of notes into a playable file normally means opening music software.',
    objective: 'Generate a complete MIDI sequence from a web page and hand it straight to the visitor.',
    contribution: 'I built the Flask app, the note selection with NumPy, and the Music21 step that writes the MIDI file.',
    how: ['Flask loads a local set of note names, with a built-in fallback.', 'NumPy picks 100 notes at random from that set.', 'Music21 places each note half a beat after the last and writes the file.', 'The browser downloads generated.mid.'],
    features: ['One-click generation from a web form', '100-note sequence at half-beat spacing', 'Standard MIDI that opens in any player or DAW', 'Falls back to a default scale if note data is missing'],
    tech: ['Python', 'Flask', 'Music21', 'NumPy'],
    links: [{ href: GH + 'neuro-beats', text: 'Source on GitHub' }, { href: 'assets/neurobeats-example.mid', text: 'Download this MIDI file', download: true }],
    note: 'This prototype selects notes at random. It does not run a neural network yet.',
    lab: 'Play a generated sequence', labNote: 'These are the 100 notes from a real generated file. The sound is synthesised by this page.',
    gallery: [
      { src: 'assets/evidence-neurobeats-ui.jpg', w: 1100, h: 750, kind: 'App capture', cap: 'The Flask page, captured from the running app' },
      { src: 'assets/project-neurobeats-banner.jpg', w: 1200, h: 480, kind: 'Artwork', cap: 'Project banner, decorative' }
    ]
  }
};
export const PROJECT_ORDER = ['marketing', 'aeromind', 'jarvis', 'houseai', 'aegis', 'neurobeats'];

export const SKILLS = [
  { key: 'programming', title: 'Programming', items: ['Python', 'SQL', 'HTML', 'JavaScript'], where: 'Python runs through five of the six projects. SQL is how I query data, and HTML, CSS and JavaScript built this site.' },
  { key: 'ai', title: 'Artificial intelligence', items: ['LangGraph', 'LangChain', 'Chroma', 'Groq', 'OCR'], where: 'AeroMind routes requests between LangGraph agents. JARVIS pairs Groq reasoning with local commands and screen OCR.' },
  { key: 'ml', title: 'Machine learning', items: ['Scikit-learn', 'XGBoost', 'SHAP', 'TensorFlow'], where: 'HouseAI trains an XGBoost regressor and explains each prediction with SHAP.' },
  { key: 'data', title: 'Data science', items: ['Pandas', 'Excel', 'Power BI', 'Power Query', 'DAX'], where: 'The campaign dashboard uses Power Query and DAX. HouseAI prepares its dataset in Pandas.' },
  { key: 'web', title: 'Applications', items: ['Flask', 'FastAPI', 'Streamlit', 'Gradio', 'PySide6'], where: 'Flask serves NeuroBeats, Streamlit runs HouseAI, Gradio fronts AeroMind, and PySide6 draws the JARVIS desktop widget.' },
  { key: 'databases', title: 'Databases', items: ['MySQL', 'SQLite'], where: 'SQLite stores the searchable observations in AEGIS. MySQL is where I practise structured queries.' },
  { key: 'tools', title: 'Developer tools', items: ['Git', 'GitHub'], where: 'Five of the six projects are public on GitHub, with their limitations documented.' }
];

/* Architecture traces. Nodes are [id, label, column, row]; `steps` lists the nodes each
   'How it works' sentence refers to. Taken from the workflow in each project's README. */
export const FLOWS = {
  marketing: { nodes: [['src', 'Campaign data', 0, 1], ['pq', 'Power Query', 1, 1], ['dax', 'DAX measures', 2, 1], ['p1', 'Campaign Overview', 3, 0], ['p2', 'Platform & Funnel', 3, 1], ['p3', 'Audience & Region', 3, 2], ['sl', 'Slicers', 2, 2]], edges: ['src>pq', 'pq>dax', 'dax>p1', 'dax>p2', 'dax>p3', 'sl>p2', 'sl>p3', 'sl>p1'], steps: [['src', 'pq'], ['pq', 'dax'], ['dax', 'p1', 'p2', 'p3'], ['sl', 'p1', 'p2', 'p3']] },
  aeromind: { nodes: [['op', 'Operator', 0, 1.5], ['rt', 'Mission router', 1, 1.5], ['kn', 'Knowledge', 2, 0], ['vi', 'Vision (mock)', 2, 1], ['mi', 'Mission', 2, 2], ['sa', 'Safety', 2, 3], ['ch', 'Chroma or keywords', 3, 0], ['dr', 'Simulated drone', 3, 2]], edges: ['op>rt', 'rt>kn', 'rt>vi', 'rt>mi', 'rt>sa', 'kn>ch', 'mi>dr', 'mi>sa', 'sa>op'], steps: [['op', 'rt', 'kn', 'vi', 'mi', 'sa'], ['kn', 'ch'], ['mi', 'dr'], ['sa', 'op']] },
  jarvis: { nodes: [['mic', 'Microphone', 0, 1], ['wk', 'Wake word', 1, 1], ['rt', 'Command router', 2, 1], ['lo', 'Local handler', 3, 0], ['gq', 'Groq reasoning', 3, 1], ['tk', 'Task loop', 3, 2], ['oc', 'Screen and OCR', 2, 2]], edges: ['mic>wk', 'wk>rt', 'rt>lo', 'rt>gq', 'rt>tk', 'oc>tk'], steps: [['mic', 'wk'], ['rt', 'lo', 'gq'], ['rt', 'tk'], ['oc', 'tk']] },
  houseai: { nodes: [['csv', 'train.csv', 0, 0], ['pd', 'Pandas encoding', 1, 0], ['xg', 'XGBoost model', 2, 0], ['fm', 'Streamlit form', 0, 1.4], ['al', 'Feature alignment', 1, 1.4], ['pr', 'Price estimate', 3, 0.7], ['sh', 'SHAP waterfall', 3, 1.9]], edges: ['csv>pd', 'pd>xg', 'fm>al', 'al>pr', 'xg>pr', 'pr>sh'], steps: [['csv', 'pd'], ['pd', 'xg'], ['fm', 'al'], ['xg', 'pr', 'sh']] },
  aegis: { nodes: [['vd', 'Recorded video', 0, 0], ['cv', 'OpenCV frames', 1, 0], ['db', 'SQLite observations', 2, 0], ['an', 'Analyst interface', 3, 0], ['tl', 'Simulated telemetry', 0, 1.5], ['ru', 'Alert rules', 1, 1.5], ['ds', 'Next.js dashboard', 3, 1.5]], edges: ['vd>cv', 'cv>db', 'db>an', 'tl>ru', 'ru>ds'], steps: [['vd', 'cv'], ['cv', 'db'], ['db', 'an'], ['tl', 'ru', 'ds']] },
  neurobeats: { nodes: [['nd', 'Note names', 0, 1], ['fl', 'Flask', 1, 1], ['np', 'NumPy: 100 picks', 2, 1], ['m2', 'Music21', 3, 0.4], ['md', 'generated.mid', 3, 1.6]], edges: ['nd>fl', 'fl>np', 'np>m2', 'm2>md'], steps: [['nd', 'fl'], ['np'], ['m2'], ['md']] }
};

/* The timeline. `at` is a position between 2023 and 2027. */
export const TIMELINE = [
  { at: 2023, label: '2023', title: 'Started at GITAM', text: 'Began a B.Tech in Computer Science and Data Science at GITAM University, Visakhapatnam.' },
  { at: 2024.6, label: 'In college', title: 'An artist in two clubs', text: 'Joined the Kalakrithi Arts Club and the Anime & Manga Club as an artist, alongside the degree.' },
  { at: 2026.4, label: 'May 2026', title: 'Full stack internship', text: 'May to June at Steel City Securities: an eKYC onboarding application, identity verification APIs and automated validation.' },
  { at: 2026.98, label: 'Now', title: 'Final year', text: 'Six projects so far, from Power BI reporting to multi-agent AI. They are the six worlds on this page.' },
  { at: 2027.4, label: '2027', title: 'Graduating year', text: 'The degree completes. What comes after is still open.' }
];
