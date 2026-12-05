export interface Project {
  id: string;
  title: string;
  subtitle: string;
  /** Shorter subtitle for the "All projects" index, where the full module name would wrap. */
  indexSubtitle?: string;
  year: string;
  kind: 'Hackathon' | 'Side project' | 'Kaggle' | 'Coursework';
  role: string;
  description: string;
  /** One-line lesson shown under the description. */
  learnt: string;
  /** Long form for the dialog. Blank lines split paragraphs; lines starting with "- " become a list. */
  writeup: string;
  tags: string[];
  /** Screenshot or chart, shown whole on the card. */
  image?: string;
  githubUrl?: string;
  demoUrl?: string;
}

export const projects: Project[] = [
  {
    id: 'agent-gateway',
    title: 'Agent Gateway Layer',
    subtitle: 'CodeJam hackathon · Agent Middleware track',
    year: '2026',
    kind: 'Hackathon',
    role: 'Backend · team of 5',
    description:
      'A gateway between coding agents and the model: each agent gets a short-lived, revocable credential instead of the API key, and every call is checked before it goes through.',
    learnt: 'Keep permissions out of the token: a short-lived JWT plus a live policy check on every call makes revoking instant.',
    writeup: `Built in five days for a hackathon’s Agent Middleware track. The coding agents in our starter kit held the real model API key, so a leaked agent could never be cut off.

The gateway sits in front of every model and tool call:
- Each agent run gets a short-lived JWT (about 11 minutes) that only identifies the run. The real API key never leaves the server.
- On every turn the gateway verifies the token and checks the live session and policy before anything reaches the model.
- Because permissions are looked up on every call, revoking an agent, demoting a user or cutting a budget takes effect on the very next call, even mid-run.
- Access is per role and per agent: admins can use the payments tool, basic users can’t, and an agent only gets the tools its owner delegated to it.
- Every call lands in an audit log, and a document you aren’t allowed to see returns the same 404 as one that doesn’t exist.

I wrote most of the core: the design, JWTs and sessions, revocation, the authorization check, the tool proxy, the audit trail and the operator console. Teammates built token budgets, tool delegation and audit retention.

What I took away: the gateway layer is where agent security lives. The model will do whatever its credential allows, so the credential has to be short-lived and checkable on every call.`,
    tags: ['TypeScript', 'Fastify', 'Auth', 'AI agents'],
    image: '/images/projects/agent-gateway.webp',
    githubUrl: 'https://github.com/justinwong2/CodeJam',
  },
  {
    id: 'laundry',
    title: 'Laundry Webapp',
    subtitle: 'Sheares Hall',
    year: '2026',
    kind: 'Side project',
    role: 'Fullstack',
    description:
      'A laundry monitoring solution built for Sheares Hall. Check which machines are available and get reminders on your own laundry, integrated directly with Telegram.',
    learnt: 'Staging and prod, CI/CD with GitHub Actions, and deploying on EC2, S3 and CloudFront.',
    writeup: `This was more of a fun side project for me to learn more about AWS and proper deployment workflows. The webapp provides a simple UI which allows users to view which washers and dryers are in use, claim machines and set timers which will send automatic reminders to pick up your laundry, ping users to collect their laundry if they are hogging the machines.

Through this project, I learnt more about deployment workflows — staging and prod environments, CI/CD with GitHub Actions, deployment via EC2 and S3 + CloudFront. Currently trying to integrate the project with EcoVolt Plugs for more accurate cycle tracking, but still a work in progress.`,
    tags: ['React', 'FastAPI'],
    image: '/images/projects/laundry.webp',
    githubUrl: 'https://github.com/justinwong2/laundry',
  },
  {
    id: 'eth-fraud',
    title: 'Ethereum Fraud Detection',
    subtitle: 'BT4012 Fraud Analytics',
    year: '2025',
    kind: 'Coursework',
    role: 'Development',
    description: 'Final Project focused on detecting fraudulent Ethereum Transactions using traditional ML and GNNs.',
    learnt: 'XGBoost with feature engineering held up better than the graph neural network.',
    writeup: `This was definitely one of the more challenging ML projects that I have completed due to the nature of blockchain fraud detection. Unlike traditional fraud where transactions are often independent, crypto fraud frequently involves coordinated fraud rings operating across multiple accounts. The high transaction volume and rapidly shifting account relationships make it difficult to establish meaningful patterns. We faced the usual issues with fraudulent datasets — the data was very imbalanced with many of the transactions being unlabelled, mimicking real world conditions.

Since the dataset actually contained real data with real account IDs, we made use of Etherscan to query for the transactions made by these accounts, and built a GNN to capture the transaction patterns. We also explored traditional methods such as XGBoost with Feature Engineering, which proved to be more robust compared to the GNNs.

The key challenge we faced would be the temporal nature of the dataset — each time period was independent from the previous, and the same account might not persist across the time periods, making it hard to establish long term trends.`,
    tags: ['ML', 'MLflow'],
    image: '/images/projects/eth-fraud.webp',
    githubUrl: 'https://github.com/justinwong2/BT4012_ML',
    demoUrl: 'https://njihin.github.io/bt4012_elliptic/src/graph/visualizations/address_graph_viewer.html',
  },
  {
    id: 'cc-fraud',
    title: 'Credit Card Fraud Detection',
    subtitle: 'BT4221 Advanced Analytics with Big Data Technologies',
    indexSubtitle: 'BT4221 Big Data Analytics',
    year: '2025',
    kind: 'Coursework',
    role: 'ML Development',
    description:
      'Final Project focused on Credit Card Fraud Detection, exploring different approaches including ensembles and cascade models.',
    learnt: 'My first end-to-end ML pipeline, from cleaning to evaluation, on PySpark and Databricks.',
    writeup: `This was my first full pipeline ML project which covered Data Cleaning and Exploration, Feature Engineering, Scaling, Model Training and Hyperparameter Tuning and finally model evaluation.

We made use of PySpark for distributed training and Databricks for the training environment, and this was important as the dataset was large (hence the module name big data analytics lol). Through this project I built up a strong understanding and foundation for building ML pipelines and the Dos and Don’ts when working with the data for training.`,
    tags: ['ML'],
    image: '/images/projects/cc-fraud.webp',
    githubUrl: 'https://github.com/justinwong2/Credit_Card_Fraud_Detection_ML',
  },
  {
    id: 'twitter-bot',
    title: 'Twitter Bot Detection',
    subtitle: 'BT4012 Fraud Analytics',
    year: '2025',
    kind: 'Kaggle',
    role: 'ML Development',
    description: 'Kaggle Competition, achieved 41/113 students.',
    learnt: 'Overfit the public leaderboard and dropped 35 places. I always keep a validation set now.',
    writeup: `Objective of this competition was to detect Twitter Bot users from human users based on profile features. This was another full ML pipeline project, and something notable I did was finetuning pretrained HuggingFace models to provide a confidence score for the text feature in the dataset while also ensuring no data leakage between the train and test sets.

As this was my first Kaggle competition, I made the fatal mistake of optimising for the public leaderboard and overfit my model to it. My ranking actually dropped 35 places after the full dataset was used to evaluate the model, which was devastating as we were graded based on our leaderboard positions. My mistake was not having a more robust validation — I only had a train and test set without an evaluation set, and this was something I definitely took note of for my future ML projects.`,
    tags: ['ML', 'MLflow'],
    image: '/images/projects/twitter-bot.webp',
    githubUrl: 'https://github.com/justinwong2/TwitterBot_Detection_ML',
  },
  {
    id: 'ai-text',
    title: 'AI Generated Text Detection',
    subtitle: 'BT4012 Fraud Analytics',
    year: '2025',
    kind: 'Kaggle',
    role: 'ML Development',
    description: 'Kaggle Competition, achieved 11/113 students.',
    learnt: 'Text-complexity features plus a fine-tuned HuggingFace confidence score.',
    writeup: `The objective of this project was to detect AI-generated text from human-written text based on text. I explored textual feature engineering such as text complexity, syntactic structure and lexical diversity. I also finetuned a pretrained HuggingFace model to provide a confidence score.`,
    tags: ['ML', 'MLflow'],
    image: '/images/projects/ai-text.webp',
    githubUrl: 'https://github.com/justinwong2/AI_Text_Detection_ML',
  },
];
