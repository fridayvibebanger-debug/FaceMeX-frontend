export const SEO_SITE_ORIGIN = 'https://facemexsocial.com';

export function getSeoCanonicalUrl(path: string) {
  const normalizedPath = path.replace(/\/+$/, '') || '/';
  return `${SEO_SITE_ORIGIN}${normalizedPath === '/' ? '/' : `${normalizedPath}/`}`;
}

export type SeoSection = {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
};

export type SeoFaq = {
  question: string;
  answer: string;
};

export type SeoLandingPage = {
  path: string;
  title: string;
  description: string;
  heading: string;
  introduction: string;
  productShowcases?: Array<{
    image: string;
    alt: string;
    heading: string;
    description: string;
  }>;
  sections: SeoSection[];
  faqs?: SeoFaq[];
  cta: string;
};

export type SeoArticle = {
  slug: string;
  title: string;
  description: string;
  heading: string;
  introduction: string;
  sections: SeoSection[];
  updated: string;
  related: Array<{ label: string; href: string }>;
};

export const seoLandingPages: SeoLandingPage[] = [
  {
    path: '/',
    title: 'FaceMeX | AI Learning Workspace for Students and Teachers',
    description: 'Discover FaceMeX, an AI-powered learning workspace for students and teachers. Explore AI study support, PDF Chat, document creation and image analysis in Tzaneen, South Africa.',
    heading: 'Learn, understand and create more with FaceMeX.',
    introduction: 'An AI-powered workspace designed to support learning, teaching, document assistance and professional development.',
    sections: [
      {
        heading: 'Learn by asking and practising',
        paragraphs: ['Ask the AI assistant to explain a difficult topic, structure revision notes, or help you think through a learning task. The Practical Lab provides guided, hands-on activities across science, mathematics and environmental studies.'],
        bullets: ['Ask follow-up questions in a conversation.', 'Use Watch lessons to find learning videos and request lesson summaries.', 'Use Practical Lab activities to explore a concept step by step.'],
      },
      {
        heading: 'Prepare for work and opportunities',
        paragraphs: ['FaceMeX includes tools to explore jobs, prepare CV and application material, and practise interview answers. Job details and application destinations can change, so check the original source before sharing personal information or applying.'],
        bullets: ['Explore job opportunities and relevant application sources.', 'Get assistance with CVs, cover letters and professional documents.', 'Practise interview questions with context from the role you are preparing for.'],
      },
      {
        heading: 'A practical assistant, not a source of guarantees',
        paragraphs: ['AI responses can be incomplete or incorrect. Use them as a starting point, verify important facts with authoritative sources, and make decisions using your own judgement. FaceMeX does not guarantee grades, admission or employment.'],
      },
    ],
    faqs: [
      { question: 'What can I use FaceMeX for?', answer: 'FaceMeX provides an AI assistant for learning and everyday work, plus tools for lesson summaries, practical activities, job discovery, CV and document preparation, and interview practice.' },
      { question: 'Does FaceMeX guarantee a job or a particular result?', answer: 'No. FaceMeX offers assistance and tools, but does not guarantee employment, grades, admission or any other outcome.' },
      { question: 'Should I verify information from the AI assistant?', answer: 'Yes. AI-generated information may be inaccurate or out of date. Verify important information, especially job details, deadlines, requirements and application destinations.' },
    ],
    cta: 'Try FaceMeX AI',
  },
  {
    path: '/responsible-ai-use',
    title: 'Responsible AI Use for Learning and Careers | FaceMeX',
    description: 'Guidance for students, teachers and job seekers using FaceMeX AI responsibly: check outputs, follow academic rules and protect personal information.',
    heading: 'Use AI responsibly as you learn, teach and plan your career',
    introduction: 'FaceMeX AI can help explain topics, organise learning and support career preparation. Use its responses as a starting point, check important information and keep your own judgement at the centre.',
    sections: [
      {
        heading: 'Use AI to support learning',
        paragraphs: ['Ask FaceMeX to explain a concept, organise notes you provide or create practice questions. Try the work yourself, compare suggestions with your course materials and ask a teacher when you need authoritative guidance.'],
        bullets: ['Follow your school or institution’s rules for AI use.', 'Do not present AI-generated work as your own where that is not permitted.', 'Check facts, calculations and citations against trusted sources.'],
      },
      {
        heading: 'Review teaching materials before sharing them',
        paragraphs: ['Teachers can use AI suggestions as drafts for lesson planning and classroom support. Review materials for accuracy, level, curriculum fit and accessibility before using them with learners. Keep responsibility for teaching decisions with the educator.'],
      },
      {
        heading: 'Make career decisions with care',
        paragraphs: ['AI can help you explore career options and prepare CVs or interview answers, but it may miss important context or provide inaccurate suggestions. Keep application details truthful and verify roles, employers, deadlines and application links at their original sources. FaceMeX does not guarantee employment, admission or other outcomes.'],
      },
      {
        heading: 'Understand AI limitations',
        paragraphs: ['AI responses may be wrong, incomplete, out of date or reflect bias in the information used to develop AI systems. Consider different perspectives and verify consequential advice with qualified people or authoritative sources.'],
      },
      {
        heading: 'Protect personal and learning information',
        paragraphs: ['Only upload material you are authorised to use and share the minimum personal information needed for a task. Teachers and educational organisations should follow their learner privacy and safeguarding responsibilities. Read the FaceMeX Privacy Policy for more information about how submitted content may be processed.'],
      },
    ],
    faqs: [
      { question: 'Can FaceMeX AI make mistakes?', answer: 'Yes. Check important information against trusted educational, career or official sources before acting on it.' },
      { question: 'Can FaceMeX replace a teacher or career adviser?', answer: 'No. FaceMeX provides AI-supported tools; it does not replace educators, qualified advisers or your own judgement.' },
      { question: 'How should students use AI for schoolwork?', answer: 'Use AI to understand and practise, follow your institution’s rules, and do not submit AI-generated work as your own where that is not allowed.' },
    ],
    cta: 'Explore FaceMeX',
  },
  {
    path: '/ai-for-students',
    title: 'AI for Students in South Africa | FaceMeX',
    description: 'Study with AI support from FaceMeX: clarify difficult topics, organise revision and practise, then explore CV, interview and job-search tools in South Africa.',
    heading: 'AI for Students',
    introduction: 'Learn, understand, prepare and build. For students in South Africa, FaceMeX brings AI learning support together with practical tools for career preparation and opportunity discovery. Ask about a topic, work through what you do not understand, then use the workspace tools to prepare for your next step.',
    sections: [
      {
        heading: 'Use FaceMeX to study',
        paragraphs: ['Start with your course material and a clear goal. Ask the AI assistant to organise notes you provide, explain a term, or help you make a manageable revision plan. Compare the result with your class notes and course requirements.'],
        bullets: ['Break a broad topic into smaller questions.', 'Ask for a short summary of material you provide.', 'Use follow-up questions to check your understanding.'],
      },
      {
        heading: 'Use FaceMeX to understand difficult topics',
        paragraphs: ['Describe the subject, your level and the exact step that is confusing. Ask for a step-by-step explanation or an example, then try a similar question yourself. AI can make mistakes, so verify important facts and calculations against trusted learning materials.'],
      },
      {
        heading: 'Use FaceMeX to prepare for exams',
        paragraphs: ['Use the assistant to structure revision sessions or generate practice questions from topics you specify. Test yourself before looking at suggested answers, note what you still need to review, and check the plan against your syllabus and assessment dates.'],
      },
      {
        heading: 'Use FaceMeX to build your career',
        paragraphs: ['The AI workspace includes CV and document support and interview-practice prompts. Use your own accurate experience and examples, review every suggestion, and follow the application or institution’s requirements.'],
      },
      {
        heading: 'Use FaceMeX to find opportunities',
        paragraphs: ['The Jobs area helps users explore job opportunities. Check each listing, closing date, employer and application destination at the original source before sharing personal information. FaceMeX does not guarantee a job or interview.'],
      },
    ],
    faqs: [
      { question: 'What can students use FaceMeX for?', answer: 'Students can use the AI workspace for explanations and study support, and use existing tools for practical learning, CV and document preparation, interview practice and job discovery. Some tools require signing in.' },
      { question: 'Can FaceMeX help explain difficult subjects?', answer: 'You can ask the AI assistant to explain a topic in steps, define terms or provide an example. Check the answer against your course materials and ask a teacher when you need authoritative guidance.' },
      { question: 'Can students use FaceMeX for career preparation?', answer: 'Yes. The workspace includes CV and document support and interview-practice prompts. Review suggestions carefully and make sure your documents accurately reflect your experience.' },
      { question: 'Can FaceMeX help students find jobs?', answer: 'The Jobs area lets users explore opportunities. Job details can change, so verify the employer, listing and application destination at the original source. FaceMeX does not guarantee employment.' },
      { question: 'Is FaceMeX useful for university students?', answer: 'University students can use the AI assistant to work through course topics, organise revision and prepare career documents. Follow your institution’s academic-integrity and AI-use rules.' },
      { question: 'How does FaceMeX use AI?', answer: 'FaceMeX provides an AI assistant that responds to the questions and context you provide. Its responses can be incomplete or incorrect, so verify important information and avoid treating AI output as an authoritative source.' },
    ],
    cta: 'Try FaceMeX',
  },
  {
    path: '/ai-study-assistant',
    title: 'AI Study Assistant for South African Students | FaceMeX',
    description: 'Ask study questions, clarify course concepts, organise revision and practise with FaceMeX. Check AI answers against your South African course and institution guidance.',
    heading: 'A study assistant for questions, notes and practice',
    introduction: 'A useful study session starts with a specific question. FaceMeX can help explain a topic, organise notes from material you provide and create practice prompts that help you check your understanding alongside your course and institution guidance in South Africa.',
    productShowcases: [
      {
        image: '/facemex-showcase/pdf-chat.webp',
        alt: 'FaceMeX PDF Chat with document upload, Document and Chat tabs, and a study question field.',
        heading: 'Ask questions about your study documents',
        description: 'Open a PDF, DOCX, XLSX or TXT source in PDF Chat and ask questions about the material you are studying.',
      },
      {
        image: '/facemex-showcase/workspace-tools.webp',
        alt: 'FaceMeX workspace composer with file, photo and mode options.',
        heading: 'Start with the material you have',
        description: 'Use the workspace composer to add supporting material and choose a mode for the task. Options labelled Coming soon are not presented as available features.',
      },
    ],
    sections: [
      { heading: 'Ask focused questions', paragraphs: ['Include the subject, topic, level and the exact step that is difficult. If an answer is too broad, ask for one example, a simpler explanation or a check of your reasoning.'] },
      { heading: 'Use summaries as a study aid', paragraphs: ['Provide the text, notes or transcript you want to work with. Ask for key ideas, terms and a short recap. A summary is a study aid, not a substitute for the original material; verify it against the source.'] },
      { heading: 'Build a repeatable revision routine', paragraphs: ['Choose a realistic study goal, review the relevant material, and use short questions to test recall. Ask the assistant to help break a topic into smaller sessions, then adjust the plan to your timetable and course requirements.'] },
      { heading: 'Keep academic integrity in view', paragraphs: ['Follow your institution’s rules on AI use. Do not present generated text as your own work where that is prohibited, and confirm facts, citations and calculations before relying on them.'] },
    ],
    faqs: [
      { question: 'What information should I include in a study prompt?', answer: 'Name the subject, topic, course level and what you already understand. Include the exact question or material you are working from, and say what kind of help you need.' },
      { question: 'Can FaceMeX summarise any textbook or lesson?', answer: 'The assistant can help with content you provide, subject to your rights and applicable terms. Check the summary against the original text and your course materials.' },
    ],
    cta: 'Start learning with FaceMeX',
  },
  {
    path: '/student-career-guidance',
    title: 'Career Guidance for Students in South Africa | FaceMeX',
    description: 'Explore career ideas, skills, job-search steps, CV preparation and interview practice with FaceMeX tools for students and graduates in South Africa.',
    heading: 'Career guidance that starts with your interests',
    introduction: 'For students and graduates in South Africa, career planning means exploring possibilities, learning what different roles involve and choosing practical next steps. FaceMeX can help you organise that exploration without deciding your future for you.',
    sections: [
      { heading: 'Explore roles and skills', paragraphs: ['Describe subjects you enjoy, activities you are good at and the kinds of problems you like solving. Ask for possible career areas and the skills or questions you could research next. Treat suggestions as starting points, not a definitive assessment.'] },
      { heading: 'Prepare application materials', paragraphs: ['Use the CV and document tools to draft or improve professional material. Check every detail for accuracy, tailor it to the opportunity and do not include claims or experience you cannot support.'] },
      { heading: 'Practise interviews and job search', paragraphs: ['Use interview preparation to practise explaining your experience and answering role-related questions. For job opportunities, verify the employer, vacancy, deadlines and application URL through an official source before sharing sensitive information.'] },
      { heading: 'Make a plan you can review', paragraphs: ['Choose one small next step—such as researching an entry requirement, speaking with a trusted adviser or improving a document—and set a date to review what you learned. Career decisions benefit from current, local information and human guidance.'] },
    ],
    faqs: [
      { question: 'Can FaceMeX choose a career for me?', answer: 'No. FaceMeX can help you explore ideas and questions, but career choices depend on your interests, circumstances and reliable information. Use the assistant as one input among others.' },
      { question: 'Can students use FaceMeX to prepare a CV?', answer: 'FaceMeX includes CV and document assistance. Review every detail, keep it truthful, and tailor the final document to the role or opportunity.' },
    ],
    cta: 'Explore career tools',
  },
  {
    path: '/online-learning',
    title: 'Online Learning Tools for South African Students | FaceMeX',
    description: 'Use FaceMeX AI study support, lesson summaries and guided activities to work through course topics alongside your learning materials in South Africa.',
    heading: 'Online learning support that keeps you involved',
    introduction: 'Digital learning works best when it helps you engage with a subject rather than only consume information. FaceMeX gives learners in South Africa an AI assistant alongside tools for lesson review and guided practice.',
    productShowcases: [
      {
        image: '/facemex-showcase/image-analysis.webp',
        alt: 'FaceMeX conversation with an image attached and an AI-generated explanation beneath it.',
        heading: 'Ask questions about visual material',
        description: 'Add an image to a workspace conversation and ask questions about the information it contains. Check important interpretations against reliable sources.',
      },
    ],
    sections: [
      { heading: 'Ask, review and revisit', paragraphs: ['Use the assistant to ask follow-up questions about a concept, request a structured explanation or revisit a point from your notes. Keep the original course or lesson as the authority for what you need to learn.'] },
      { heading: 'Work from learning material', paragraphs: ['Watch lessons helps you find video learning content and work with lesson information you provide. You can ask for a recap or revision notes, then compare them with the lesson itself.'] },
      { heading: 'Learn through practical activities', paragraphs: ['Practical Lab offers guided activities across areas such as biology, science, mathematics and environmental studies. Use each activity to explore a concept and follow appropriate real-world safety instructions.'] },
      { heading: 'Use AI thoughtfully', paragraphs: ['AI can make mistakes and may not reflect your syllabus or local requirements. Check important facts, use your own reasoning, and follow your institution’s rules for AI-assisted work.'] },
    ],
    faqs: [
      { question: 'Is FaceMeX a replacement for school or a teacher?', answer: 'No. FaceMeX provides AI assistance and learning tools; it does not replace a teacher, course, assessment or official learning resource.' },
      { question: 'Can I learn at my own pace?', answer: 'You can ask questions and revisit explanations in the workspace at a pace that suits your study session. Your access to specific tools may depend on your account plan.' },
    ],
    cta: 'Start learning',
  },
  {
    path: '/ai-career-assistant',
    title: 'AI Career Assistant for South African Job Seekers | FaceMeX',
    description: 'Prepare CVs and interview answers, explore roles and organise job-search steps with FaceMeX. Verify South African vacancies with the original employer source.',
    heading: 'Practical AI assistance for career preparation',
    introduction: 'FaceMeX brings career-related help into an AI workspace for South African job seekers. Ask for support exploring roles, preparing application material or practising interview responses, while keeping your decisions and final checks in your hands.',
    productShowcases: [
      {
        image: '/facemex-showcase/cv-creation.webp',
        alt: 'CV layout in the FaceMeX document workspace while a user requests help drafting a CV.',
        heading: 'Draft and refine a professional CV',
        description: 'Use the document workspace to organise your experience into a CV, then review the details and edit the result to ensure it is accurate.',
      },
      {
        image: '/facemex-showcase/pdf-preview.webp',
        alt: 'Preview of a redacted FaceMeX document in the Save as PDF interface.',
        heading: 'Review a document before PDF output',
        description: 'Check the document preview and make any necessary corrections before preparing a final PDF.',
      },
    ],
    sections: [
      { heading: 'Explore opportunities carefully', paragraphs: ['The workspace can help you search for jobs and understand information about a listing. Confirm that the vacancy is current and use a verified employer or official application destination before sharing personal information.'] },
      { heading: 'Improve your CV and documents', paragraphs: ['Use CV and document features to draft, organise or refine material. Check names, dates, qualifications and contact details carefully, and ensure every statement is accurate and relevant.'] },
      { heading: 'Practise for interviews', paragraphs: ['Share the role and relevant experience you want to discuss. Ask for practice questions, then prepare answers that reflect your real examples rather than memorising generated scripts.'] },
      { heading: 'No outcome guarantees', paragraphs: ['An AI tool cannot ensure an interview, offer or employment. Use it for preparation, verify external information and seek advice from trusted people when you need context.'] },
    ],
    faqs: [
      { question: 'Can the assistant write a CV for me?', answer: 'FaceMeX includes CV and document assistance that can help you draft or revise material. You are responsible for checking accuracy and deciding what to submit.' },
      { question: 'Does FaceMeX verify every job listing?', answer: 'Do not assume every detail is verified or current. Check the role on the employer’s official site and be cautious of requests for money or sensitive information.' },
    ],
    cta: 'Try FaceMeX career assistant',
  },
  {
    path: '/jobs-in-south-africa',
    title: 'Job Search Tools for South Africa | FaceMeX',
    description: 'Explore FaceMeX job discovery and career preparation tools for South African opportunities, with guidance to verify listings and application sources.',
    heading: 'Explore job opportunities with careful source checks',
    introduction: 'FaceMeX includes job discovery and career preparation tools that can help you organise a search. Job availability and eligibility change; always check the employer or official listing before applying.',
    sections: [
      { heading: 'Search with a clear brief', paragraphs: ['Specify the type of work, location, experience level and any practical constraints that matter to you. A focused search can make it easier to review results and spot roles that need further checking.'] },
      { heading: 'Check the original source', paragraphs: ['Before applying, confirm the role exists on an employer or recognised official source. Check the location, closing date, requirements and application destination. FaceMeX does not guarantee that a listing is complete or still open.'] },
      { heading: 'Protect your personal information', paragraphs: ['Be cautious if a recruiter asks for payment, account passwords or unnecessary sensitive documents. Share personal information only through a destination you have independently verified and understand.'] },
      { heading: 'Prepare a truthful application', paragraphs: ['Use the CV, document and interview tools to prepare materials that accurately reflect your experience. Tailor your application to the role and verify every date, qualification and contact detail.'] },
    ],
    faqs: [
      { question: 'Does FaceMeX guarantee that a job listing is current?', answer: 'No. Job listings and deadlines can change. Verify the details and application route on the employer’s official source before acting.' },
      { question: 'Can FaceMeX help me prepare an application?', answer: 'FaceMeX includes AI support for CVs, documents and interview practice. Review generated content carefully and keep all application information truthful.' },
    ],
    cta: 'Explore FaceMeX job tools',
  },
  {
    path: '/about',
    title: 'About FaceMeX | AI Learning and Career Workspace',
    description: 'Learn about FaceMeX, a South African AI-powered platform helping students, graduates and job seekers build skills and prepare for work.',
    heading: 'About FaceMeX',
    introduction: 'FaceMeX is a South African AI-powered learning and career preparation platform for students, graduates and job seekers. It combines AI learning support and practical activities with job discovery, CV and document preparation, and interview practice.',
    sections: [
      { heading: 'What the workspace includes', paragraphs: ['The current workspace includes AI conversations, learning and lesson support, Practical Lab activities, job discovery, project conversations, CV and document assistance, and interview preparation. Feature availability may vary by account plan.'] },
      { heading: 'How to use AI responses', paragraphs: ['AI output is generated assistance, not authoritative advice. Review responses, confirm important information with suitable sources and use your own judgement before taking action.'] },
      { heading: 'Responsible job searching', paragraphs: ['Job information can become outdated or be incomplete. Confirm opportunities and application destinations with the employer or an official source. FaceMeX does not guarantee employment.'] },
    ],
    cta: 'Create a FaceMeX account',
  },
];

export const seoArticles: SeoArticle[] = [
  {
    slug: 'how-can-ai-help-students',
    title: 'How Can AI Help Students Learn? | FaceMeX',
    description: 'A practical guide to using AI for explanations, revision and practice while checking accuracy and following academic-integrity rules.',
    heading: 'How can AI help students learn?',
    introduction: 'AI can support a study session by explaining an idea, helping organise notes or generating questions for practice. It is most useful when learners stay active: ask, check, practise and revise.',
    updated: '2026-10-07',
    related: [{ label: 'AI for students', href: '/ai-for-students' }, { label: 'AI study assistant', href: '/ai-study-assistant' }],
    sections: [
      { heading: 'Ask for an explanation at the right level', paragraphs: ['Name the subject, level and concept. Explain what you already understand and where you get stuck. Ask for one clear explanation or worked example, then check each step against your course material.'] },
      { heading: 'Turn material into active revision', paragraphs: ['From notes or text you provide, ask for key terms, a concise outline or self-test questions. Try answering before looking at any suggested answers; retrieval practice helps reveal what you still need to review.'] },
      { heading: 'Use AI to plan, not replace, study', paragraphs: ['A revision plan should fit your assessment date, available time and syllabus. Ask AI to help break work into sessions, then adjust the plan yourself and use official course guidance to decide what matters.'] },
      { heading: 'Check accuracy and integrity', paragraphs: ['AI can produce plausible errors, omit context or invent sources. Verify facts, calculations and citations. Follow your school or institution’s rules and do not submit generated work as your own when that is not allowed.'] },
    ],
  },
  {
    slug: 'how-to-use-ai-for-studying',
    title: 'How to Use AI for Studying Effectively | FaceMeX',
    description: 'A step-by-step study method for asking focused questions, checking explanations, practising recall and using AI responsibly.',
    heading: 'How to use AI for studying effectively',
    introduction: 'A good AI study prompt describes the learning goal and the point of difficulty. The goal is not to collect more text; it is to improve understanding and test whether you can use what you learned.',
    updated: '2026-10-07',
    related: [{ label: 'AI study assistant', href: '/ai-study-assistant' }, { label: 'Online learning with FaceMeX', href: '/online-learning' }],
    sections: [
      { heading: '1. Set a specific goal', paragraphs: ['Replace “teach me science” with a focused task such as “explain how energy changes in this example at my course level.” Include the topic and what you have already tried.'] },
      { heading: '2. Ask for steps and examples', paragraphs: ['Request a short explanation, one worked example and a new question to try yourself. If the answer skips a step, ask about that step rather than restarting with a broader prompt.'] },
      { heading: '3. Test recall without looking', paragraphs: ['Close your notes and explain the idea in your own words. Ask for a few review questions, answer them independently and then compare with trusted course materials.'] },
      { heading: '4. Correct and record gaps', paragraphs: ['Mark what was wrong or uncertain and revisit the original lesson. AI feedback can be useful, but it may also be mistaken; check important corrections against a reliable source.'] },
      { heading: '5. Keep your work your own', paragraphs: ['Use AI according to your institution’s rules. Credit sources as required and make sure submitted work represents your understanding and effort.'] },
    ],
  },
  {
    slug: 'how-to-write-a-student-cv',
    title: 'How to Write a Student CV | FaceMeX',
    description: 'A practical student CV checklist covering contact details, education, projects, skills, truthful examples and role-specific review.',
    heading: 'How to write a student CV',
    introduction: 'A student CV can show potential even when formal work experience is limited. Make it easy to scan, accurate and specific to the opportunity instead of trying to fill space with generic claims.',
    updated: '2026-10-07',
    related: [{ label: 'Student career guidance', href: '/student-career-guidance' }, { label: 'FaceMeX career assistant', href: '/ai-career-assistant' }],
    sections: [
      { heading: 'Start with clear contact and education details', paragraphs: ['Use a professional email address and a phone number you can access. List your current or completed education accurately, including dates where relevant. Follow the application instructions about personal details.'] },
      { heading: 'Describe evidence, not just qualities', paragraphs: ['For projects, volunteering, school activities or informal responsibilities, explain what you did and what skills you used. Prefer a concrete example over unsupported phrases such as “hard-working team player.”'] },
      { heading: 'Choose skills relevant to the role', paragraphs: ['Include practical, digital, language or subject skills that you can explain or demonstrate. Avoid overstating proficiency and remove skills that do not help the reader assess your fit.'] },
      { heading: 'Tailor and proofread', paragraphs: ['Move the most relevant information up, use wording from the opportunity only when it accurately describes you, and check names, dates, spelling and contact details. Ask a trusted person to review the final version.'] },
      { heading: 'Use AI as an editor, not a source of facts', paragraphs: ['An AI assistant can help organise or improve wording, but it cannot know your experience unless you provide it. Verify every line and never submit invented qualifications, dates or achievements.'] },
    ],
  },
  {
    slug: 'how-to-prepare-for-an-interview',
    title: 'How to Prepare for a Job Interview | FaceMeX',
    description: 'Prepare for an interview by researching the role, choosing truthful examples, practising clearly and planning useful questions.',
    heading: 'How to prepare for a job interview',
    introduction: 'Interview preparation is easier when you understand the role and can give clear examples from your own experience. Practice should help you speak naturally, not memorise a script.',
    updated: '2026-10-07',
    related: [{ label: 'AI career assistant', href: '/ai-career-assistant' }, { label: 'Student career guidance', href: '/student-career-guidance' }],
    sections: [
      { heading: 'Understand the role and employer', paragraphs: ['Read the vacancy and check the employer’s official information. Note the responsibilities, required skills, interview format and any documents requested. Do not rely only on a reposted listing.'] },
      { heading: 'Prepare examples from your real experience', paragraphs: ['Choose examples from work, study, projects or volunteering. Explain the situation, what you were responsible for, the actions you took and what you learned. Keep the details accurate and relevant.'] },
      { heading: 'Practise concise answers', paragraphs: ['Say answers aloud and keep them focused. Practice likely questions, but adapt your response to the question asked. If you do not know something, be honest about how you would approach it.'] },
      { heading: 'Plan your logistics and questions', paragraphs: ['Confirm the time, location or meeting link, travel plan and contact person. Prepare a few genuine questions about the role, team or next steps.'] },
      { heading: 'Use AI practice with judgement', paragraphs: ['FaceMeX can help generate practice questions and structure answers from context you provide. Check suggestions, remove anything untrue and use your own voice during the interview.'] },
    ],
  },
  {
    slug: 'how-to-choose-a-career',
    title: 'How to Choose a Career Path | FaceMeX',
    description: 'A grounded process for exploring career options using interests, skills, real requirements, trusted guidance and small next steps.',
    heading: 'How to choose a career path',
    introduction: 'Choosing a career does not require predicting your whole future at once. It is a sequence of informed decisions: understand yourself, explore options and gather evidence about the paths available to you.',
    updated: '2026-10-07',
    related: [{ label: 'Student career guidance', href: '/student-career-guidance' }, { label: 'FaceMeX AI career assistant', href: '/ai-career-assistant' }],
    sections: [
      { heading: 'Notice interests, strengths and constraints', paragraphs: ['Write down activities you enjoy, tasks you learn quickly and environments where you work well. Also consider practical factors such as location, finances, caregiving or study requirements.'] },
      { heading: 'Explore several possibilities', paragraphs: ['Compare a few roles rather than settling on the first suggestion. Look up typical tasks, entry routes, working conditions and current demand using reliable local sources. Talk to people with relevant experience where possible.'] },
      { heading: 'Check requirements at the source', paragraphs: ['Training, licensing and entry requirements vary by employer and region. Confirm them with official institutions or employers instead of relying on a general AI response.'] },
      { heading: 'Try a small next step', paragraphs: ['A short project, introductory lesson, informational conversation or carefully chosen application can help you learn whether a path fits. Review what you learn and update your plan.'] },
      { heading: 'Use AI for questions and organisation', paragraphs: ['FaceMeX can help brainstorm options based on details you choose to share and turn your research into questions or next steps. Treat recommendations as prompts for further research, not a diagnosis of your future.'] },
    ],
  },
  {
    slug: 'how-ai-can-help-job-seekers',
    title: 'How AI Can Help Job Seekers in South Africa | FaceMeX',
    description: 'Learn how AI can support a South African job search, improve truthful application materials and practise interviews—plus what to verify.',
    heading: 'How AI can help job seekers',
    introduction: 'AI can help organise parts of a job search, from clarifying a role’s requirements to practising interview answers. It cannot verify every vacancy or replace your judgement about an opportunity.',
    updated: '2026-10-07',
    related: [{ label: 'FaceMeX career assistant', href: '/ai-career-assistant' }, { label: 'South African job search tools', href: '/jobs-in-south-africa' }],
    sections: [
      { heading: 'Turn a broad search into a plan', paragraphs: ['Set role, location, schedule and experience criteria. Track where you found each vacancy and when you checked it, so you can revisit the original source before applying.'] },
      { heading: 'Tailor materials without inventing experience', paragraphs: ['An AI tool can help compare a CV with a job description or improve clarity. Keep all claims accurate, include only skills you can support and proofread every generated change.'] },
      { heading: 'Practise interview communication', paragraphs: ['Generate practice questions based on the role and rehearse examples drawn from your real experience. Use feedback to improve clarity, not to memorise answers that do not sound like you.'] },
      { heading: 'Watch for scams and outdated listings', paragraphs: ['Confirm the employer and vacancy through an official channel. Be cautious about upfront fees, pressure to act immediately, requests for passwords or sensitive information, and application domains that do not match the organisation.'] },
      { heading: 'Know the limits', paragraphs: ['AI can make errors and job data can change. FaceMeX does not guarantee an interview or job. Verify deadlines, requirements and application destinations independently.'] },
    ],
  },
  {
    slug: 'how-to-find-jobs-in-south-africa',
    title: 'How to Find Jobs in South Africa | FaceMeX',
    description: 'A practical South African job-search checklist for focused searches, official employer sources, safe applications and follow-up.',
    heading: 'How to find jobs in South Africa',
    introduction: 'Finding work often involves repeated searching, careful source checks and tailored applications. A simple process can help you use your time well and reduce the risk of acting on misleading information.',
    updated: '2026-10-07',
    related: [{ label: 'South African job search tools', href: '/jobs-in-south-africa' }, { label: 'AI career assistant', href: '/ai-career-assistant' }],
    sections: [
      { heading: 'Define a realistic search', paragraphs: ['Write down role types, locations you can reach, work arrangements and experience requirements. Use alternative job titles when searching, but check that each result matches your skills and circumstances.'] },
      { heading: 'Start from trusted sources', paragraphs: ['Check employer career pages and established, verifiable opportunity sources. If you see a listing elsewhere, look for the same vacancy on the employer’s official site or contact channel.'] },
      { heading: 'Verify the listing before applying', paragraphs: ['Check the employer name, role, location, requirements, closing date and application URL. Be alert to payment demands, suspicious domains, unrealistic promises and requests for sensitive information unrelated to recruitment.'] },
      { heading: 'Keep applications accurate and organised', paragraphs: ['Tailor your CV to the role, record where and when you applied, and save a copy of the job description. Follow the instructions and avoid adding qualifications or experience you do not have.'] },
      { heading: 'Use FaceMeX as preparation support', paragraphs: ['FaceMeX offers job discovery, CV and document assistance and interview practice. Listings and AI suggestions may be incomplete or out of date, so confirm important information with the original source.'] },
    ],
  },
  {
    slug: 'how-to-build-career-skills',
    title: 'How to Build Career Skills | FaceMeX',
    description: 'A practical approach to building career skills through small projects, feedback, reflection and clear evidence of what you can do.',
    heading: 'How to build career skills',
    introduction: 'Career skills grow through practice and feedback, not only by collecting course titles. Choose a skill connected to a goal, practise it in a small project and keep evidence of what you learned.',
    updated: '2026-10-07',
    related: [{ label: 'Student career guidance', href: '/student-career-guidance' }, { label: 'Online learning', href: '/online-learning' }],
    sections: [
      { heading: 'Choose a skill with a purpose', paragraphs: ['Start from a role, study goal or task you want to handle. Identify the skill involved and check what credible employers, course providers or practitioners say it requires.'] },
      { heading: 'Practise in a small project', paragraphs: ['Create a manageable output, such as a short report, spreadsheet, design, presentation or practical exercise. Follow appropriate safety and privacy rules and avoid sharing confidential information.'] },
      { heading: 'Ask for specific feedback', paragraphs: ['Request feedback on a clear criterion: accuracy, structure, clarity or usability. Compare advice from more than one source and decide which changes improve the result.'] },
      { heading: 'Record evidence honestly', paragraphs: ['Keep a short note of what you made, the tools you used, the challenges you solved and what you would improve. Use this evidence when describing skills in a CV or interview.'] },
      { heading: 'Keep learning current', paragraphs: ['Requirements differ across occupations and change over time. Check current role descriptions and trusted learning sources, then revisit your plan as your interests and opportunities develop.'] },
    ],
  },
];

export function getSeoPage(path: string) {
  return seoLandingPages.find((page) => page.path === path);
}

export function getSeoArticle(path: string) {
  const prefix = '/resources/';
  if (!path.startsWith(prefix)) return undefined;
  const slug = path.slice(prefix.length).replace(/\/+$/, '');
  return seoArticles.find((article) => article.slug === slug);
}

export function isPublicSeoPath(path: string) {
  const normalizedPath = path.replace(/\/+$/, '') || '/';
  return normalizedPath === '/' ||
    normalizedPath === '/facemex-plus' ||
    normalizedPath === '/resources' ||
    Boolean(getSeoPage(normalizedPath)) ||
    Boolean(getSeoArticle(normalizedPath));
}

export const nonIndexableSeoRoutes: Record<string, { title: string; description: string }> = {
  '/login': {
    title: 'Sign In | FaceMeX',
    description: 'Sign in to your FaceMeX account to access your private workspace.',
  },
  '/signup': {
    title: 'Create an Account | FaceMeX',
    description: 'Create a FaceMeX account to access the learning and career workspace.',
  },
  '/auth': {
    title: 'Account Authentication | FaceMeX',
    description: 'Authenticate to access your FaceMeX account.',
  },
  '/reset-password': {
    title: 'Reset Your Password | FaceMeX',
    description: 'Reset the password for your FaceMeX account.',
  },
  '/tos': {
    title: 'Terms of Service | FaceMeX',
    description: 'Read the terms for using FaceMeX AI-powered learning, teaching and career-support tools.',
  },
  '/privacy': {
    title: 'Privacy Policy | FaceMeX',
    description: 'Learn how FaceMeX handles account details, learning materials and AI requests across its education and career features.',
  },
  '/facemex-plus': {
    title: 'FaceMeX Plans and Pricing | FaceMeX',
    description: 'Compare FaceMeX Plus, Pro and teacher plans, review monthly pricing and choose the plan that fits your learning or teaching needs.',
  },
  '/ethics': {
    title: 'Responsible AI Use | FaceMeX',
    description: 'Read FaceMeX guidance for responsible AI use in learning, teaching and career preparation.',
  },
  '/screenshot-policy': {
    title: 'Screenshot and Recording Policy | FaceMeX',
    description: 'Review FaceMeX guidance on screenshots and recordings.',
  },
  '/community-rules': {
    title: 'Community Rules | FaceMeX',
    description: 'Review the rules that apply to FaceMeX community spaces.',
  },
  '/pricing': {
    title: 'Plans and Pricing | FaceMeX',
    description: 'View plan information for FaceMeX.',
  },
  '/prd': {
    title: 'Product Requirements | FaceMeX',
    description: 'Internal product requirements information for FaceMeX.',
  },
};

export function getSeoMetadata(path: string) {
  const page = getSeoPage(path);
  if (page) return { title: page.title, description: page.description, canonical: getSeoCanonicalUrl(page.path), indexable: true };

  const article = getSeoArticle(path);
  if (article) {
    const articlePath = `/resources/${article.slug}`;
    return { title: article.title, description: article.description, canonical: getSeoCanonicalUrl(articlePath), indexable: true };
  }

  if (path === '/resources') {
    return {
      title: 'Learning and Career Guides | FaceMeX Resources',
      description: 'Practical guides to AI-assisted study, student CVs, interviews, career choices, job searching and skill development.',
      canonical: getSeoCanonicalUrl('/resources'),
      indexable: true,
    };
  }

  if (path === '/jobs') {
    return {
      title: 'Jobs | FaceMeX',
      description: 'Sign in to use FaceMeX job discovery and career preparation tools.',
      canonical: '',
      indexable: false,
    };
  }

  const nonIndexableRoute = nonIndexableSeoRoutes[path];
  if (nonIndexableRoute) {
    return { ...nonIndexableRoute, canonical: '', indexable: false };
  }

  return {
    title: 'FaceMeX',
    description: 'Sign in to access your private FaceMeX workspace.',
    canonical: '',
    indexable: false,
  };
}
