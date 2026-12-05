// Static informational content for the public Home page.
// All dashboard, election, candidate, and voter data is fetched from backend APIs.

export const PLATFORM_FEATURES = [
  {
    id: 'eligibility',
    title: 'Eligibility & Role Separation',
    description:
      'Enforces strict separation between election administrators and verified voters, allowing one accepted vote per eligible voter.',
    iconName: 'UserCheck',
  },
  {
    id: 'privacy',
    title: 'Privacy-Aware Ballot Storage',
    description:
      'Decouples voter identity from cast ballot selections so individual choices remain private while totals stay verifiable.',
    iconName: 'Lock',
  },
  {
    id: 'hash-chain',
    title: 'SHA-256 Hash-Chain Ledger',
    description:
      'Links each ballot record cryptographically to the previous record so any post-cast modification is immediately detectable.',
    iconName: 'Link2',
  },
  {
    id: 'cpp-verifier',
    title: 'Independent C++ Verifier',
    description:
      'A standalone MinGW G++ executable recomputes and validates the ballot hash chain independently of the web backend.',
    iconName: 'Cpu',
  },
  {
    id: 'analytics',
    title: 'Election Results & Analytics',
    description:
      'Provides transparent voter turnout metrics, candidate tallies, and structured election lifecycle management.',
    iconName: 'BarChart3',
  },
  {
    id: 'audit',
    title: 'Audit Logs & Integrity Dashboard',
    description:
      'Maintains chronological audit events and clear integrity status indicators for observers and administrators.',
    iconName: 'FileSearch',
  },
];

export const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Verify Eligibility',
    description:
      'Voters authenticate and are checked against the election eligibility roster before receiving ballot access.',
  },
  {
    step: '02',
    title: 'Cast Protected Ballot',
    description:
      'Selections are submitted securely while voter participation is recorded separately from the ballot choice.',
  },
  {
    step: '03',
    title: 'Append to Hash Chain',
    description:
      'Each accepted ballot is linked to the previous record using a SHA-256 cryptographic digest.',
  },
  {
    step: '04',
    title: 'Independent Verification',
    description:
      'Results and the exported ballot chain can be independently audited using the C++ integrity module.',
  },
];
