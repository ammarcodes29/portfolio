/**
 * Single source of truth for portfolio content.
 * Everything the computer shows about Ammar lives here.
 * Last synced with the resume dated January 2027.
 */

export const PROFILE = {
  name: 'Ammar Suleyman',
  handle: 'ammarcodes29',
  title: 'Software Engineer',
  status: 'Joining Zoox in January 2027 · B.S. Computer Science, San Jose State',
  location: 'San Jose, CA',
  email: 'ammarsuleyman11@gmail.com',
  github: 'https://github.com/ammarcodes29',
  linkedin: 'https://linkedin.com/in/ammar-suleyman',
  resumeUrl: 'AmmarSuleyman-Resume.pdf',
};

/** The plain-text README that opens in Notepad when the computer boots. */
export const README = `Ammar Suleyman
Software Engineer, San Jose, CA

Hi, I'm Ammar. I finished my B.S. in Computer Science at San Jose State University in December 2026. In January I'm joining Zoox as a software engineer on the Tools & Automation team, building engineering tools, test automation, and LLM-powered workflows for autonomous vehicle software.

This past summer I interned at Axon in Seattle, where I owned a network segmentation feature end to end: six services, four languages, and a feature-flagged production rollout. Before that I spent two and a half years at Apple as a Product Specialist, helping business and education customers figure out the right technology for how they work.

On the side I co-founded elafate.com, an agentic AI job-search platform, and built SignConnect, a real-time ASL tutor that recognizes hand signs in the browser. For my machine learning class I worked on BiteSense, which detects eating and drinking from smartwatch motion.

What's on this computer
-----------------------
  Projects         things I've built, with source code and live demos
  Experience.doc   where I've worked, plus education and skills
  Resume.pdf       my resume (you can download a copy)
  Internet         links and my public GitHub repositories
  Contact          write me an email

Email      ammarsuleyman11@gmail.com
LinkedIn   linkedin.com/in/ammar-suleyman
GitHub     github.com/ammarcodes29
`;

export type ProjectKind = 'web' | 'game' | 'repo';

export interface Project {
  slug: string;
  name: string;
  kind: ProjectKind;     // decides the icon in Explorer
  year: string;
  blurb: string;
  details: string[];
  stack: string[];
  repo?: string;
  live?: string;
}

export const PROJECTS: Project[] = [
  {
    slug: 'bitesense',
    name: 'BiteSense',
    kind: 'repo',
    year: '2026',
    blurb: 'Detects eating and drinking from the motion of a smartwatch, so an app could remind you to log a meal.',
    details: [
      'A two-person machine learning class project, trained on the WISDM dataset: 16,543 ten-second windows of accelerometer and gyroscope data from 51 people.',
      'I cleaned the data, synced the two sensors within 40 ms, extracted 28 features per window, and trained a class-weighted Random Forest. It reached 90.4% accuracy and 0.801 macro F1 on 11 people it had never seen.',
      'Next to our PyTorch GRU, the Random Forest raised a third fewer false alarms (4.59% vs. 6.88%), while the GRU was better at recognizing drinking.',
    ],
    stack: ['Python', 'scikit-learn', 'PyTorch', 'pandas', 'NumPy'],
    repo: 'https://github.com/ammarcodes29/BiteSense',
  },
  {
    slug: 'elafate',
    name: 'elafate.com',
    kind: 'web',
    year: '2026',
    blurb: 'An agentic AI job-search platform I co-founded. It ranks jobs by fit, ATS-scores resumes, and plans a weekly roadmap through LLM tool calling.',
    details: [
      'Designed the LLM agent harness: 58 Zod-typed tools behind read, reversible, and consequential risk tiers, with approval gates, prompt-injection taint tracking, and resumable SSE streaming.',
      'Shipped full-stack features: backend-for-frontend WorkOS auth, scheduled job ingestion from six ATS boards, and a Chrome extension that autofills five ATS boards in 9 seconds, down from 47.',
    ],
    stack: ['TypeScript', 'NestJS', 'React 19', 'PostgreSQL', 'Prisma', 'OpenRouter', 'Docker'],
    live: 'https://elafate.com',
  },
  {
    slug: 'signconnect',
    name: 'SignConnect',
    kind: 'web',
    year: '2025',
    blurb: 'A real-time ASL learning assistant that combines hand-sign recognition, conversational voice coaching, and live captions.',
    details: [
      'Built end to end with React, TypeScript, FastAPI, and WebSockets.',
      'Collected MediaPipe hand-landmark data and trained a TensorFlow neural network that classifies the 26 ASL letters with 94% accuracy, then shipped it with TensorFlow.js for low-latency inference in the browser.',
      'Multimodal pipeline: MediaPipe for vision, Deepgram for speech recognition, Gemini for intent parsing, and ElevenLabs for streaming voice feedback.',
    ],
    stack: ['TypeScript', 'Python', 'OpenCV', 'MediaPipe', 'TensorFlow', 'Gemini', 'Deepgram', 'ElevenLabs'],
    repo: 'https://github.com/ammarcodes29/SignConnect',
    live: 'https://sign-connect-iota.vercel.app/',
  },
  {
    slug: 'voidrunner',
    name: 'VoidRunner',
    kind: 'game',
    year: '2025',
    blurb: 'A 2D space survival shooter you can steer with your hand.',
    details: [
      'Pygame arcade shooter with a wave system, frame-independent movement, sprite-group collision detection, and a state-machine game loop.',
      'OpenCV and MediaPipe let you fly the ship by moving your hand in front of the webcam.',
      'A small keyboard version runs on this computer: open VoidRunner on the desktop.',
    ],
    stack: ['Python', 'Pygame', 'OpenCV', 'MediaPipe'],
    repo: 'https://github.com/ammarcodes29/VoidRunner',
  },
  {
    slug: 'syllabus-agent',
    name: 'Syllabus Agent',
    kind: 'repo',
    year: '2025',
    blurb: 'An AI agent on Cloudflare that turns a syllabus PDF into a personalized study plan.',
    details: [
      'Runs entirely on Cloudflare: Workers AI (Llama 3.3 70B) for inference, Workflows for orchestration, and Durable Objects for per-user memory.',
      'WebSocket chat UI in plain JavaScript.',
    ],
    stack: ['TypeScript', 'Cloudflare Workers', 'Workers AI', 'Durable Objects'],
    repo: 'https://github.com/ammarcodes29/cf_ai_syllabus_agent',
  },
  {
    slug: 'gpu-triage',
    name: 'GPU Triage Copilot',
    kind: 'web',
    year: '2025',
    blurb: 'An assistant that speeds up log analysis and debugging for GPU issues.',
    details: ['LLM copilot powered by NVIDIA Nemotron that helps hardware engineers triage logs.'],
    stack: ['TypeScript', 'Next.js', 'NVIDIA Nemotron'],
    repo: 'https://github.com/ammarcodes29/GPU_Triage_Copilot',
    live: 'https://v0-gpu-log-analyzer.vercel.app/',
  },
  {
    slug: 'salesvision',
    name: 'SalesVision AI',
    kind: 'repo',
    year: '2025',
    blurb: 'Sales forecasting with gradient boosting and external feature enrichment.',
    details: ['Gradient boosting model enriched with external features through Upgini to forecast three-month sales trends.'],
    stack: ['Python', 'pandas', 'NumPy', 'Upgini', 'Jupyter'],
    repo: 'https://github.com/ammarcodes29/SalesVision-AI',
  },
  {
    slug: 'mindsync',
    name: 'MindSync',
    kind: 'repo',
    year: '2025',
    blurb: 'A study planner with an assistant that adapts to how you study.',
    details: [
      'Course management, assignment tracking, session scheduling, and analytics dashboards.',
      'React and TypeScript frontend with shadcn/ui, an Express backend, PostgreSQL through Drizzle ORM, and Passport sessions.',
    ],
    stack: ['React', 'TypeScript', 'Express', 'PostgreSQL', 'Drizzle'],
    repo: 'https://github.com/ammarcodes29/MindSync',
  },
  {
    slug: 'cryptoapi',
    name: 'CryptoAPI',
    kind: 'repo',
    year: '2025',
    blurb: 'A FastAPI service for real-time cryptocurrency data.',
    details: ['Async endpoints with httpx, Pydantic v2 validation, TTL caching, rate limiting, health checks, and Docker support.'],
    stack: ['Python', 'FastAPI', 'Pydantic', 'Docker'],
    repo: 'https://github.com/ammarcodes29/cryptoAPI',
  },
  {
    slug: 'ai-chatbot',
    name: 'AI Chatbot',
    kind: 'web',
    year: '2025',
    blurb: 'A conversational chatbot with memory, built with LangChain and Streamlit.',
    details: ['Remembers earlier turns in the conversation. Deployed on Streamlit Cloud.'],
    stack: ['Python', 'LangChain', 'Streamlit', 'OpenAI'],
    repo: 'https://github.com/ammarcodes29/AI-Chatbot',
    live: 'https://ammarschatbot.streamlit.app/',
  },
];

export interface Experience {
  company: string;
  role: string;
  location: string;
  period: string;
  bullets: string[];
}

export const EXPERIENCE: Experience[] = [
  {
    company: 'Zoox (Amazon)',
    role: 'Incoming Software Engineer (Contract via Procom)',
    location: 'Foster City, CA',
    period: 'Jan 2027 – Jul 2027',
    bullets: [
      'Joining the Tools & Automation team to develop full-stack engineering tools, automated testing frameworks, and LLM-powered workflows for autonomous vehicle software using Python and TypeScript.',
    ],
  },
  {
    company: 'Axon Enterprise',
    role: 'Software Engineering Intern',
    location: 'Seattle, WA',
    period: 'May 2026 – Aug 2026',
    bullets: [
      'Owned end-to-end delivery of a network segmentation feature for an enterprise healthcare customer across 6 services (Scala, TypeScript/React, Thrift, SQL), including a feature-flagged production rollout.',
      'Designed and built the Scala backend, including database schema, transactional persistence, and a backward-compatible Thrift API for configuring network settings by device group.',
      'Fixed a cross-device network configuration leak by restructuring the encrypted cache to isolate settings per device, deploying the fix with zero downtime.',
      'Traced intermittent production failures to a stale pod receiving traffic from the load balancer after deploys; partnered with the platform team to correct Kubernetes and ArgoCD configuration.',
      'Instrumented production logging, metrics, and dashboards with Splunk, OpenTelemetry, and Grafana.',
    ],
  },
  {
    company: 'Apple',
    role: 'Product Specialist',
    location: 'San Jose, CA',
    period: 'Oct 2023 – May 2026',
    bullets: [
      'Drove $1M+ in sales and delivered tailored technology solutions to 150+ business and education customers through technical consultation, device recommendations, and workflow guidance.',
    ],
  },
];

export const EDUCATION = {
  school: 'San Jose State University',
  degree: 'B.S. Computer Science',
  period: 'Dec 2026',
  location: 'San Jose, CA',
  coursework: [
    'Machine Learning', 'Artificial Intelligence', 'Data Structures & Algorithms',
    'Operating Systems', 'Computer Architecture', 'Databases',
  ],
};

export const SKILLS: Record<string, string[]> = {
  Languages: ['Python', 'Java', 'Scala', 'TypeScript', 'JavaScript', 'Swift', 'C/C++', 'SQL'],
  'ML/AI': ['scikit-learn', 'PyTorch', 'TensorFlow', 'OpenCV', 'MediaPipe', 'pandas', 'NumPy', 'LangChain/LangGraph', 'OpenRouter'],
  'Frameworks/Libraries': ['React', 'Node.js', 'NestJS', 'Express', 'FastAPI', 'SwiftUI', 'Apache Thrift'],
  Infrastructure: ['PostgreSQL', 'Docker', 'Kubernetes', 'AWS EC2', 'ArgoCD', 'Splunk', 'OpenTelemetry', 'Grafana'],
};

export const LINKS = [
  { label: 'GitHub', url: PROFILE.github, note: 'github.com/ammarcodes29' },
  { label: 'LinkedIn', url: PROFILE.linkedin, note: 'linkedin.com/in/ammar-suleyman' },
  { label: 'elafate.com', url: 'https://elafate.com', note: 'Agentic AI job-search platform I co-founded' },
  { label: 'SignConnect', url: 'https://sign-connect-iota.vercel.app/', note: 'Live demo of the ASL learning assistant' },
  { label: 'GPU Triage Copilot', url: 'https://v0-gpu-log-analyzer.vercel.app/', note: 'Live demo' },
  { label: 'AI Chatbot', url: 'https://ammarschatbot.streamlit.app/', note: 'Live demo on Streamlit' },
];

/** The (fictional) machine on the desk. Its maker's name is printed all over the photo. */
export const MACHINE = {
  vendor: 'Analog Echo Systems, Inc.',
  model: 'AE-98 Personal Workstation',
  biosVersion: 'v4.51',
  biosDate: '09/18/98',
};

/** Date stamped on the files on the computer (the last content update). */
export const UPDATED = new Date(2026, 11, 19, 10, 42);
