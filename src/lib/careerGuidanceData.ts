export type CareerSource = {
  label: string;
  url: string;
};

export type CareerProfile = {
  id: string;
  title: string;
  category: string;
  summary: string;
  dailyWork: string[];
  subjectsToExplore: string[];
  qualifications: string[];
  pathways: string[];
  industries: string[];
  skills: string[];
  challenges: string[];
  alternatives: string[];
  sources: CareerSource[];
};

export type AssessmentProfile = {
  grade: string;
  interests: string;
  strengths: string;
  favouriteSubjects: string;
  academicChallenges: string;
  mathsRoute: string;
  workEnvironment: string;
  constraints: string;
  ambition: string;
};

export type CareerMilestone = {
  id: string;
  title: string;
  status: 'not_started' | 'in_progress' | 'done';
};

export type CareerRoadmap = {
  profile: AssessmentProfile;
  selectedCareers: string[];
  personalGoal: string;
  academicGoals: string;
  pathways: string[];
  skillsToDevelop: string[];
  milestones: CareerMilestone[];
};

export const EMPTY_ASSESSMENT_PROFILE: AssessmentProfile = {
  grade: '',
  interests: '',
  strengths: '',
  favouriteSubjects: '',
  academicChallenges: '',
  mathsRoute: '',
  workEnvironment: '',
  constraints: '',
  ambition: '',
};

export const INITIAL_CAREER_ROADMAP: CareerRoadmap = {
  profile: EMPTY_ASSESSMENT_PROFILE,
  selectedCareers: [],
  personalGoal: '',
  academicGoals: '',
  pathways: [],
  skillsToDevelop: [],
  milestones: [],
};

const KHETHA = { label: 'Khetha National Career Advice Portal', url: 'https://www.careerhelp.org.za/' };
const SAQA = { label: 'SAQA qualification information', url: 'https://www.saqa.org.za/' };
const DHET = { label: 'Department of Higher Education and Training', url: 'https://www.dhet.gov.za/' };
const QCTO = { label: 'QCTO occupational qualifications', url: 'https://www.qcto.org.za/' };

export const CAREER_CATEGORIES = [
  'Technology & data',
  'Health & care',
  'Engineering & trades',
  'Education',
  'Business & finance',
] as const;

export const CAREER_FIELDS = [
  { id: 'agriculture-food', title: 'Agriculture, food & natural resources', examples: ['Agriculture', 'Animal care', 'Food science', 'Forestry', 'Conservation'] },
  { id: 'architecture-construction', title: 'Architecture, construction & property', examples: ['Architecture', 'Quantity surveying', 'Construction', 'Property management', 'Urban planning'] },
  { id: 'arts-media', title: 'Arts, culture, media & entertainment', examples: ['Design', 'Film and television', 'Journalism', 'Music', 'Performing arts'] },
  { id: 'beauty-wellness', title: 'Beauty, wellness & personal services', examples: ['Beauty and personal care', 'Wellness services', 'Hairdressing', 'Skincare', 'Customer services'] },
  { id: 'business-management', title: 'Business, management & entrepreneurship', examples: ['Entrepreneurship', 'Human resources', 'Operations', 'Project management', 'Administration'] },
  { id: 'education-training', title: 'Education, training & research', examples: ['Teaching', 'Early childhood development', 'Training', 'Academic support', 'Education research'] },
  { id: 'engineering-energy', title: 'Engineering, manufacturing & energy', examples: ['Civil engineering', 'Mechanical engineering', 'Renewable energy', 'Manufacturing', 'Industrial maintenance'] },
  { id: 'finance-accounting', title: 'Accounting, banking & finance', examples: ['Accounting', 'Banking', 'Financial planning', 'Insurance', 'Economics'] },
  { id: 'health-medicine', title: 'Health, medicine & care', examples: ['Medicine', 'Nursing', 'Pharmacy', 'Allied health', 'Community care'] },
  { id: 'hospitality-tourism', title: 'Hospitality, tourism & events', examples: ['Hotel services', 'Tour guiding', 'Travel', 'Food services', 'Event management'] },
  { id: 'information-technology', title: 'Information technology, data & cybersecurity', examples: ['Software development', 'Data analysis', 'Cybersecurity', 'IT support', 'Cloud services'] },
  { id: 'law-public-safety', title: 'Law, justice & public safety', examples: ['Legal services', 'Policing', 'Forensics', 'Fire and rescue', 'Corrections'] },
  { id: 'marketing-communications', title: 'Marketing, sales & communications', examples: ['Marketing', 'Public relations', 'Digital content', 'Sales', 'Market research'] },
  { id: 'public-service', title: 'Government, public service & international development', examples: ['Public administration', 'Diplomacy', 'Policy', 'Local government', 'Development work'] },
  { id: 'science-research', title: 'Science, research & laboratory work', examples: ['Biology', 'Chemistry', 'Physics', 'Laboratory technology', 'Scientific research'] },
  { id: 'social-community', title: 'Social work, community & human services', examples: ['Social work', 'Youth development', 'Counselling', 'Community development', 'Human services'] },
  { id: 'sport-fitness', title: 'Sport, fitness & recreation', examples: ['Coaching', 'Sports science', 'Fitness instruction', 'Recreation', 'Sports management'] },
  { id: 'transport-logistics', title: 'Transport, logistics & supply chain', examples: ['Logistics', 'Supply chain', 'Aviation', 'Transport planning', 'Warehousing'] },
  { id: 'fashion-textiles', title: 'Fashion, textiles & manufacturing', examples: ['Fashion design', 'Textile production', 'Garment technology', 'Merchandising', 'Quality control'] },
  { id: 'environment-climate', title: 'Environment, conservation & climate', examples: ['Environmental science', 'Wildlife conservation', 'Water management', 'Climate work', 'Sustainability'] },
  { id: 'other-fields', title: 'Other or emerging career fields', examples: ['Tell the AI any job title', 'Explore new industries', 'Compare related careers', 'Ask about a specific pathway'] },
] as const;

export const CAREER_PROFILES: CareerProfile[] = [
  {
    id: 'software-developer',
    title: 'Software developer',
    category: 'Technology & data',
    summary: 'Build and maintain software, websites or apps that solve practical problems.',
    dailyWork: ['Understand a user or business problem', 'Write and test code', 'Fix issues and work with a team'],
    subjectsToExplore: ['Mathematics or Mathematical Literacy', 'Information Technology or CAT where offered', 'English and problem-solving subjects'],
    qualifications: ['Computer science, software development or information technology qualifications; entry requirements differ by provider.'],
    pathways: ['University degree', 'University of Technology diploma', 'TVET or QCTO occupational programme', 'Portfolio projects and work-based learning'],
    industries: ['Technology companies', 'Banks and retailers', 'Government and public services', 'Any organisation with digital systems'],
    skills: ['Logical thinking', 'Programming fundamentals', 'Communication', 'Testing and teamwork'],
    challenges: ['Tools change often', 'Projects can involve debugging and deadlines', 'A qualification alone may not show practical experience'],
    alternatives: ['Software tester', 'IT support technician', 'Web designer', 'Data analyst'],
    sources: [KHETHA, SAQA],
  },
  {
    id: 'data-analyst',
    title: 'Data analyst',
    category: 'Technology & data',
    summary: 'Organise and study information to help people make better decisions.',
    dailyWork: ['Clean and check data', 'Create charts or reports', 'Explain patterns and limitations to a team'],
    subjectsToExplore: ['Mathematics or Mathematical Literacy', 'Accounting, Economics or IT where offered', 'English and clear communication'],
    qualifications: ['Data, statistics, business or information technology qualifications; compare each provider’s entry rules.'],
    pathways: ['University degree', 'University of Technology diploma', 'TVET programme followed by further study', 'Short courses and a small data-project portfolio'],
    industries: ['Finance and insurance', 'Retail and logistics', 'Health and research', 'Government and non-profits'],
    skills: ['Numeracy', 'Spreadsheets', 'Data visualisation', 'Questioning data quality'],
    challenges: ['Some roles expect strong statistics or coding', 'Poor data can lead to misleading conclusions', 'Entry-level roles may ask for practical examples'],
    alternatives: ['Business analyst', 'Research assistant', 'Bookkeeper', 'IT support technician'],
    sources: [KHETHA, SAQA],
  },
  {
    id: 'registered-nurse',
    title: 'Registered nurse',
    category: 'Health & care',
    summary: 'Support people’s health as part of a regulated healthcare team.',
    dailyWork: ['Assess and support patients', 'Record care and communicate with the team', 'Follow safety and professional standards'],
    subjectsToExplore: ['Life Sciences', 'Mathematics or Mathematical Literacy', 'English and other languages useful for patient communication'],
    qualifications: ['A nursing qualification recognised for registration; confirm programme approval and admission requirements with the provider and SANC.'],
    pathways: ['University or University of Technology nursing programme', 'Accredited nursing college route where available', 'Further study after an eligible qualification'],
    industries: ['Public hospitals and clinics', 'Private healthcare', 'Community health services', 'Occupational health'],
    skills: ['Care and patience', 'Communication', 'Teamwork', 'Accurate record keeping'],
    challenges: ['Shift work and emotionally demanding situations', 'Patient safety carries serious responsibility', 'Registration and programme recognition must be verified'],
    alternatives: ['Community health support roles where appropriately qualified', 'Emergency care', 'Health administration', 'Health promotion'],
    sources: [KHETHA, { label: 'South African Nursing Council', url: 'https://www.sanc.co.za/' }],
  },
  {
    id: 'electrician',
    title: 'Electrician',
    category: 'Engineering & trades',
    summary: 'Install, inspect and repair electrical systems while following safety rules.',
    dailyWork: ['Read plans and identify faults', 'Install or maintain electrical equipment', 'Test work and document safety checks'],
    subjectsToExplore: ['Mathematics or Mathematical Literacy', 'Physical Sciences', 'Technical subjects where offered'],
    qualifications: ['Use a recognised occupational or trade route and verify current assessment, workplace and registration requirements with QCTO and the relevant authority.'],
    pathways: ['TVET electrical programme', 'Apprenticeship with structured workplace learning', 'QCTO occupational qualification and trade assessment'],
    industries: ['Construction', 'Manufacturing', 'Energy', 'Facilities and maintenance'],
    skills: ['Practical problem-solving', 'Safety awareness', 'Precision', 'Reading technical instructions'],
    challenges: ['Work can be physical and safety-critical', 'Training may require access to a suitable workplace', 'Requirements vary by trade scope and employer'],
    alternatives: ['Electrical engineering technician', 'Renewable-energy installer', 'Instrumentation technician', 'Maintenance artisan'],
    sources: [KHETHA, QCTO, SAQA],
  },
  {
    id: 'teacher',
    title: 'Teacher',
    category: 'Education',
    summary: 'Help learners build knowledge, skills and confidence in a subject or phase.',
    dailyWork: ['Plan lessons and explain ideas', 'Assess learner progress', 'Work with families and other educators'],
    subjectsToExplore: ['The school subjects you may want to teach', 'English and other local languages', 'Mathematics or Mathematical Literacy'],
    qualifications: ['An eligible teaching qualification and professional registration; verify current requirements with the institution and SACE.'],
    pathways: ['Bachelor of Education', 'Relevant degree followed by an eligible PGCE route', 'Further study for specialist teaching areas'],
    industries: ['Public and independent schools', 'Early childhood development', 'Adult education', 'Learning and training organisations'],
    skills: ['Explaining ideas', 'Planning', 'Patience', 'Classroom communication'],
    challenges: ['Preparation and assessment take time outside lessons', 'Class sizes and resources differ', 'Teaching phase and subject affect qualification choices'],
    alternatives: ['Tutor', 'Training facilitator', 'Learning-content developer', 'Education support worker'],
    sources: [KHETHA, { label: 'South African Council for Educators', url: 'https://www.sace.org.za/' }],
  },
  {
    id: 'accountant',
    title: 'Accountant',
    category: 'Business & finance',
    summary: 'Prepare, check and explain financial information for organisations and people.',
    dailyWork: ['Record and review financial transactions', 'Prepare reports and budgets', 'Check that records follow relevant rules'],
    subjectsToExplore: ['Accounting', 'Mathematics or Mathematical Literacy', 'Economics and English'],
    qualifications: ['Accounting qualifications and professional designations have different academic and practical requirements; check the relevant institution and professional body.'],
    pathways: ['University accounting degree', 'University of Technology diploma', 'TVET accounting studies followed by further qualifications', 'Professional-body training route where eligible'],
    industries: ['Accounting firms', 'Businesses and non-profits', 'Government', 'Banks and financial services'],
    skills: ['Numeracy', 'Accuracy', 'Ethical judgement', 'Explaining information clearly'],
    challenges: ['Busy reporting periods', 'Rules and standards change', 'Professional designations require additional verified steps'],
    alternatives: ['Bookkeeper', 'Payroll administrator', 'Accounts clerk', 'Financial-services administrator'],
    sources: [KHETHA, SAQA, { label: 'South African Institute of Chartered Accountants', url: 'https://www.saica.org.za/' }],
  },
];

export const EDUCATION_PATHWAYS = [
  {
    id: 'university',
    title: 'University',
    description: 'Degrees and other programmes. Compare the exact admission rules, subject requirements, costs and application dates for each programme.',
    source: DHET,
  },
  {
    id: 'university-of-technology',
    title: 'University of Technology',
    description: 'Often career-focused diplomas and degrees. Programme names and entry rules vary by institution.',
    source: DHET,
  },
  {
    id: 'tvet',
    title: 'TVET college',
    description: 'Vocational and technical programmes, including options that can combine classroom and practical learning. Check which programmes the college currently offers.',
    source: DHET,
  },
  {
    id: 'occupational',
    title: 'Occupational qualification',
    description: 'Work-oriented learning and assessment. Confirm that the qualification and provider are current and recognised.',
    source: QCTO,
  },
  {
    id: 'apprenticeship',
    title: 'Apprenticeship',
    description: 'Structured workplace training for a trade. Availability, entry conditions and assessment depend on the employer and programme.',
    source: QCTO,
  },
  {
    id: 'learnership',
    title: 'Learnership',
    description: 'A time-limited learning programme that combines theory with workplace experience. Check the current provider, agreement and stipend terms.',
    source: SAQA,
  },
  {
    id: 'alternative',
    title: 'Alternative or bridging route',
    description: 'Foundation programmes, bridging study, short courses, portfolios or entry-level experience may help build toward a longer-term goal.',
    source: KHETHA,
  },
] as const;

export const OFFICIAL_CAREER_SOURCES = [
  {
    id: 'dhet-demand',
    title: 'Occupations in High Demand',
    category: 'Official occupational demand',
    description: 'Use DHET’s latest published list. FaceMeX does not currently import or independently rank that official dataset.',
    url: 'https://www.dhet.gov.za/',
    source: 'Department of Higher Education and Training',
    limitation: 'Publication date and occupation coverage are set by DHET; check the linked source for the current edition.',
  },
  {
    id: 'labour-market',
    title: 'Labour-market information',
    category: 'Labour-market context',
    description: 'Explore national research and labour-market information before making a decision.',
    url: 'https://lmi-research.org.za/',
    source: 'Labour Market Intelligence Partnership',
    limitation: 'Reports have their own collection periods and methods; they are not live vacancy counts.',
  },
  {
    id: 'khetha',
    title: 'Khetha career advice',
    category: 'Career exploration',
    description: 'Career information and advice for South African learners and job seekers.',
    url: 'https://www.careerhelp.org.za/',
    source: 'Khetha National Career Advice Portal',
    limitation: 'Use the portal’s own pages to confirm the latest information.',
  },
  {
    id: 'saqa',
    title: 'Check qualifications',
    category: 'Qualifications',
    description: 'Look up South African qualifications and verify details with the provider.',
    url: 'https://www.saqa.org.za/',
    source: 'South African Qualifications Authority',
    limitation: 'A qualification listing does not guarantee admission, funding or employment.',
  },
  {
    id: 'qcto',
    title: 'Occupational qualifications',
    category: 'Qualifications and training',
    description: 'Check occupational qualification and quality-assurance information.',
    url: 'https://www.qcto.org.za/',
    source: 'Quality Council for Trades and Occupations',
    limitation: 'Confirm the current qualification, provider and assessment arrangements.',
  },
];

export const FUNDING_AND_OPPORTUNITIES = [
  {
    id: 'nsfas',
    title: 'NSFAS',
    category: 'Student funding',
    description: 'Check current eligibility, application windows and funding rules directly with NSFAS.',
    url: 'https://www.nsfas.org.za/',
    source: 'National Student Financial Aid Scheme',
  },
  {
    id: 'khetha-funding',
    title: 'Career and study guidance',
    category: 'Bursaries and study options',
    description: 'Use career advisers and official links to investigate bursaries and study opportunities.',
    url: 'https://www.careerhelp.org.za/',
    source: 'Khetha National Career Advice Portal',
  },
  {
    id: 'dhet-opportunities',
    title: 'DHET opportunities',
    category: 'Scholarships and training',
    description: 'Check current announcements and eligibility on the Department’s official website.',
    url: 'https://www.dhet.gov.za/',
    source: 'Department of Higher Education and Training',
  },
  {
    id: 'qcto-opportunities',
    title: 'Occupational learning',
    category: 'Learnerships and apprenticeships',
    description: 'Verify occupational programmes and providers; specific openings are advertised by employers and training partners.',
    url: 'https://www.qcto.org.za/',
    source: 'Quality Council for Trades and Occupations',
  },
];

export const ASSESSMENT_QUESTIONS: Array<{
  key: keyof AssessmentProfile;
  question: string;
  hint: string;
}> = [
  { key: 'grade', question: 'What grade are you in now, or what was your latest completed qualification?', hint: 'For example: Grade 10, Grade 12, or first-year college.' },
  { key: 'interests', question: 'What activities or topics do you enjoy, and what are you curious to learn more about?', hint: 'You can include hobbies, school projects or things you like helping people with.' },
  { key: 'strengths', question: 'What do you feel you are good at, or what do other people ask you to help with?', hint: 'For example: explaining, fixing things, organising, creating or problem-solving.' },
  { key: 'favouriteSubjects', question: 'Which school subjects do you enjoy most, and why?', hint: 'Include any subjects you want to keep studying.' },
  { key: 'academicChallenges', question: 'Which subjects or study skills are challenging right now, and what would you like to improve?', hint: 'You can mention marks or learning goals, but you do not have to share private details.' },
  { key: 'mathsRoute', question: 'Are you taking Mathematics or Mathematical Literacy? How do you feel about it?', hint: 'If it does not apply to you, say so. Requirements differ by programme.' },
  { key: 'workEnvironment', question: 'What kind of work setting sounds appealing to you?', hint: 'For example: outdoors, an office, a workshop, a clinic, a school or working with people.' },
  { key: 'constraints', question: 'Are there practical limits we should consider, such as location, travel, study costs or needing to work while studying?', hint: 'Share only what you are comfortable sharing.' },
  { key: 'ambition', question: 'What would you like your future work or life to make possible?', hint: 'There is no wrong answer, and you can still be unsure.' },
];
