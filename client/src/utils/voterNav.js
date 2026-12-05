import { BarChart3, LayoutDashboard, User, Vote } from 'lucide-react';

export const VOTER_NAV_ITEMS = [
  { label: 'Voter Dashboard', to: '/voter/dashboard', icon: LayoutDashboard },
  { label: 'Available Elections', to: '/voter/elections', icon: Vote },
  { label: 'Election Results', to: '/results', icon: BarChart3 },
  { label: 'My Profile', to: '/voter/profile', icon: User },
];

export const VOTER_ELECTION_STATUS_BADGE = {
  scheduled: { label: 'Upcoming', tone: 'info' },
  active: { label: 'Active', tone: 'success' },
  completed: { label: 'Completed', tone: 'neutral' },
};

