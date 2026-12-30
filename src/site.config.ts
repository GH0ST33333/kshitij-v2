/**
 * Everything personal on this website lives in this file.
 *
 * Change the words, links and projects here, save, and the whole site follows.
 * You should not need to open any other file.
 *
 * Links that still contain "YOUR_" count as placeholders. The site shows them,
 * marks them as not set, and never sends a visitor to a wrong number or page.
 */
import type { SiteConfig } from './lib/config-types.ts';

export const site: SiteConfig = {
  // ---------------------------------------------------------------- Basics
  name: 'Kshitij Kumar',
  firstName: 'Kshitij',
  role: 'Career Development Advisor',
  employer: 'College Vidya',
  location: 'Delhi NCR, India',

  education: { degree: 'B.Com', university: 'Utkal University', year: '2024' },

  // The big name has seven letters and the site has seven pages, so each page lives in one letter:
  // K Hello, S About, H Journey, I The Lab, T For learners, I Beyond work, J Contact.

  // The address of the published site, for link previews on WhatsApp and LinkedIn.
  // Example: 'https://your-username.github.io/'
  url: 'https://gh0st33333.github.io/kshitij-v2/',
  title: 'Kshitij Kumar, career advisor and builder',
  description:
    'Kshitij Kumar is a Career Development Advisor at College Vidya in Delhi NCR who helps learners make informed decisions and builds tools that make everyday work smarter.',

  // How the site looks for everyone who opens it. Choose a look in Settings on the site, tap
  // "Copy link", and put the part after ?look= here. 'white' is the original, 'red' the red version.
  look: 'white',

  // More pages for the three-dots menu, beside Home. Example: { label: 'Writing', href: 'writing/' }
  // "After life" is the black index page in public/more/index.html linking to Waves, Story Loop and Afterimage.
  pages: [{ label: 'After life', href: 'more/' }],

  // ----------------------------------------------------------------- Photo
  // Add a photo and the letters draw your face on the Hello page.
  // 1. Put it in public/images, for example public/images/me.png
  // 2. Set src to 'images/me.png'
  // A head-and-shoulders photo with the background removed (PNG or WebP) gives the clearest face.
  portrait: {
    src: '',
    alt: 'Portrait of Kshitij Kumar',
  },

  // ------------------------------------------------- Opening and the K page
  hero: {
    headline: [
      ['Curiosity is', 'my profession.'],
      ['Impact is', 'my ambition.'],
    ],
    intro:
      "I'm Kshitij — a career advisor by profession, a builder by curiosity, and a lifelong student of how people make decisions.",
    exploreLabel: 'Explore My Work',
    connectLabel: 'Connect With Me',
    helloTitle: "I'm Kshitij.",
    helloText: 'A career advisor by profession, a builder by curiosity, and a lifelong student of how people make decisions.',
    helloFacts: 'Career Development Advisor at College Vidya. From Cuttack, Odisha. B.Com, Utkal University, 2024.',
  },

  // ----------------------------------------------------------------- About
  about: {
    title: 'Three interests, one question: how do people decide?',
    intro:
      "I'm from Cuttack, Odisha. I studied commerce at Utkal University, graduated in 2024, and now work in Delhi NCR as a Career Development Advisor. People, education and technology overlap in almost everything I do.",
    core: {
      label: 'How people decide',
      text: 'The question under all of my work. I would rather help someone make an informed decision than sell them a degree.',
    },
    interests: [
      {
        id: 'people',
        label: 'People',
        line: 'Understanding ambitions, motivations, and decisions.',
        ideas: [
          {
            label: 'Ambitions',
            text: 'People rarely arrive with a course in mind. They arrive with a version of their life in mind, and the course comes later.',
          },
          {
            label: 'Motivations',
            text: 'A promotion, a parent, a second chance. The reason behind a question usually matters more than the question.',
          },
          {
            label: 'Learner psychology',
            text: 'Where people hesitate, what they are afraid to ask, and what helps them commit to a plan.',
          },
          {
            label: 'Relationships',
            text: 'Remember what someone told you, then act on it. Most of relationship management is that.',
          },
        ],
      },
      {
        id: 'education',
        label: 'Education',
        line: 'Helping learners navigate complex career choices.',
        ideas: [
          {
            label: 'Career choices',
            text: 'There is rarely one right answer. There are a few good ones, and a fair way to compare them.',
          },
          {
            label: 'Program fit',
            text: 'The same degree can be right for one person and wrong for the next. Fit comes before brand.',
          },
          {
            label: 'Return on a degree',
            text: 'Fees are the visible cost. Time, energy and what the degree opens up are the rest of the sum.',
          },
          {
            label: 'B.Com, Utkal University',
            text: 'Class of 2024. Commerce left me with a useful habit: asking whether something adds up.',
          },
        ],
      },
      {
        id: 'technology',
        label: 'Technology',
        line: 'Building systems that make everyday work smarter.',
        ideas: [
          {
            label: 'Browser extensions',
            text: 'The browser is where the work happens, so that is where the tools should live.',
          },
          {
            label: 'Automation',
            text: 'If a task repeats the same way every day, it probably should not need a person.',
          },
          {
            label: 'Artificial intelligence',
            text: 'Useful when it prepares a conversation. Risky when it tries to replace one.',
          },
          {
            label: 'Self-taught software',
            text: 'I learn by building something I wish existed, then finding out why it was hard.',
          },
        ],
      },
    ],
    crossings: [
      {
        between: ['people', 'education'],
        label: 'Career counselling',
        text: 'Turning "I don\'t know where to start" into a short list someone can explain to their family.',
      },
      {
        between: ['education', 'technology'],
        label: 'University discovery',
        text: 'There is no shortage of options. What is missing is a map. Synapse Atlas is my attempt at one.',
      },
      {
        between: ['technology', 'people'],
        label: 'Time for people',
        text: 'Automate the admin and the hour goes back to the conversation.',
      },
    ],
  },

  // --------------------------------------------------------------- Journey
  // Add dates in `period` and verified results in `highlights` when you want them shown.
  journey: {
    title: 'Each role added a strand.',
    intro:
      'Four teams, four ways of working with people. Follow the line: every role adds something, and nothing gets left behind.',
    roles: [
      {
        company: 'Unacademy',
        role: 'Business Development and UPSC Counselling',
        period: '',
        text: "First conversations with aspirants weighing up India's civil services exam, a choice that can shape years of someone's life.",
        strand: {
          label: 'Target achievement',
          text: 'Business development runs on targets. A useful conversation turned out to be the most reliable way to meet one.',
        },
        highlights: [],
      },
      {
        company: 'Univo Edtech',
        role: 'Career Counselling',
        period: '',
        text: 'From one exam to a wider question: what do you want to do next, and which program helps you get there?',
        strand: {
          label: 'Consultative selling',
          text: 'Ask first, recommend second. Good advice often starts with a question the learner had not thought to ask.',
        },
        highlights: [],
      },
      {
        company: 'MSM Unify',
        role: 'Client Relationship Management',
        period: '',
        text: 'Looking after people once they have said yes: staying in touch, solving problems, keeping promises.',
        strand: {
          label: 'Learner relationships',
          text: 'Trust is built in the follow-up. People remember who called back.',
        },
        highlights: [],
      },
      {
        company: 'College Vidya',
        role: 'Career Development Advisory',
        period: '',
        current: true,
        text: 'Helping learners compare online universities and programs, and choose one with their eyes open.',
        strand: {
          label: 'Professional growth',
          text: 'All of it in one conversation: the target, the questions, the relationship, and the judgement to say what fits.',
        },
        highlights: [],
      },
    ],
  },

  // --------------------------------------------------------------- The Lab
  // status can be 'completed', 'in-progress', 'experiment' or 'concept'.
  lab: {
    title: 'The Lab',
    intro: 'Personal projects. Zoom into one.',
    dataNote: 'Every preview runs on invented data. Nothing here comes from an employer or a learner.',
    projects: [
      {
        id: 'lsq-flow',
        name: 'LSQ Flow',
        status: 'in-progress',
        tagline: 'One action in, the whole record updated.',
        description:
          'A browser extension that automates the routine parts of working in a CRM, so a call is finished when the conversation is.',
        problem:
          'Every call leaves the same trail of admin: change the stage, set the follow-up, write the note, draft the message. Each one is small. Together they eat the day.',
        outcome: 'Fewer clicks between calls, cleaner records, and more attention for the next learner.',
        link: null,
      },
      {
        id: 'synapse-atlas',
        name: 'Synapse Atlas',
        status: 'concept',
        tagline: 'University discovery as a landscape.',
        description:
          'A concept for an interactive knowledge map, where programs, skills and careers sit near the things they relate to.',
        problem:
          'Searching for a program returns a long list. It says nothing about how the options relate to each other, or to the person looking.',
        outcome: 'Explore by interest, notice what sits nearby, and leave with a short list you can explain.',
        link: null,
      },
      {
        id: 'outreach-dashboard',
        name: 'Outreach Dashboard',
        status: 'in-progress',
        tagline: 'What a week of calls really looks like.',
        description:
          'A dashboard for sales performance and learner engagement, from the first dial to a booked counselling session.',
        problem:
          'Activity counts say how busy a day was. They do not say when people pick up, or where conversations go quiet.',
        outcome: 'Put effort into the hours and stages where it changes something.',
        link: null,
      },
      {
        id: 'counselling-workflows',
        name: 'AI Counselling Workflows',
        status: 'experiment',
        tagline: 'AI prepares. A person advises.',
        description:
          'Experiments in using AI to get ready for a career conversation: reading notes, spotting gaps and suggesting better questions.',
        problem: 'Good guidance depends on remembering details. Notes are messy, and the thing that matters is easy to miss.',
        outcome: 'Advisors who arrive prepared and learners who feel heard, with a person checking every suggestion.',
        link: null,
      },
    ],
  },

  // ---------------------------------------------------------- For learners
  learners: {
    title: 'Weighing up a decision? Talk it through with me.',
    intro: 'For students and working professionals. Choose what is on your mind and the message writes itself.',
    stagesLabel: "I'm",
    stages: ['a student', 'a working professional', 'returning to study', 'asking for someone in my family'],
    topicsLabel: "I'd like to talk about",
    topics: [
      {
        label: 'Online higher education guidance',
        text: 'How online degrees work, which approvals to check for, and whether the format fits your life.',
        phrase: 'whether an online degree would suit me',
      },
      {
        label: 'University and program comparison',
        text: 'Fees, approvals, curriculum and support, side by side and in plain language.',
        phrase: 'how to compare universities and programs',
      },
      {
        label: 'Career planning',
        text: 'Where you are, where you would like to be, and the realistic steps between the two.',
        phrase: 'where my career could go next',
      },
      {
        label: 'Choosing the right specialization',
        text: 'What you are good at, what employers need, and what you would happily do for years.',
        phrase: 'which specialization to choose',
      },
      {
        label: 'Understanding educational investments',
        text: 'The full cost, the time, the payment options, and what you can reasonably expect in return.',
        phrase: 'whether a degree is worth the investment',
      },
    ],
    message: "Hi Kshitij, I'm {stage} and I'd like to talk about {topic}.",
    ctaLabel: 'Start the conversation',
    askLabel: 'Ask me about this',
    promise: 'The aim is an informed decision, even if that decision is to wait.',
  },

  // ----------------------------------------------------------- Beyond work
  beyond: {
    title: 'Always running in the background.',
    intro: 'Seven subjects I keep going back to. Each one leads to another, which is roughly how my mind works.',
    // `related` lists the labels of the subjects this one leads to.
    items: [
      {
        label: 'Artificial intelligence',
        question: 'How sure should a machine be?',
        text: 'Turn one setting up and the same model gets bolder, stranger and less reliable. Worth knowing before you ask one for advice.',
        related: ['Technology', 'Human psychology'],
      },
      {
        label: 'Human psychology',
        question: 'Do you see what is there?',
        text: 'Two equal lines look different once you add arrows to their ends. If our eyes are fooled that easily, so are our plans.',
        related: ['Behavioural science', 'Design'],
      },
      {
        label: 'Behavioural science',
        question: 'Who is choosing, you or the menu?',
        text: 'Add a third option nobody wants and people change their mind between the first two. How a choice is laid out is part of the choice.',
        related: ['Productivity', 'Human psychology'],
      },
      {
        label: 'Productivity',
        question: 'Is it worth automating?',
        text: 'Small tasks hide well. Two minutes, five times a day, adds up to more than a full working week every year.',
        related: ['Technology', 'Behavioural science'],
      },
      {
        label: 'Technology',
        question: 'What happens if I change this?',
        text: 'The quickest way to understand a system is to change one line and see what breaks.',
        related: ['Continuous learning', 'Artificial intelligence'],
      },
      {
        label: 'Design',
        question: 'What is holding this together?',
        text: 'Good structure goes unnoticed. You only feel it when it is missing.',
        related: ['Human psychology', 'Technology'],
      },
      {
        label: 'Continuous learning',
        question: 'How do you keep what you learn?',
        text: 'Memory fades fast at first, then slowly. A short review at the right moment beats a long one later.',
        related: ['Artificial intelligence', 'Design'],
      },
    ],
  },

  // --------------------------------------------------------------- Contact
  contact: {
    title: "Let's figure out what's next.",
    text: 'A degree, a career move, or something you are building. Write to me wherever suits you.',

    // Country code and number, digits only. Example for India: '91' followed by the 10 digits.
    whatsapp: 'YOUR_NUMBER',
    email: 'YOUR_EMAIL',
    linkedin: 'https://www.linkedin.com/in/YOUR_HANDLE',
    github: 'https://github.com/YOUR_HANDLE',
    advisorProfile: 'https://collegevidya.com/YOUR_PROFILE',
  },

  footer: {
    note: 'A personal website. Views are my own.',
  },
};
