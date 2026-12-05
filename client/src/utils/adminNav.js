import { BarChart3, LayoutDashboard, ListChecks, PlusCircle } from 'lucide-react';

export const ADMIN_NAV_ITEMS = [
  { label: 'Dashboard Overview', to: '/admin/dashboard', icon: LayoutDashboard },
  { label: 'Manage Elections', to: '/admin/elections', icon: ListChecks },
  { label: 'Create Election', to: '/admin/elections/create', icon: PlusCircle },
  { label: 'Election Results', to: '/results', icon: BarChart3 },
];

export const ELECTION_STATUS_BADGE = {
  draft: { label: 'Draft', tone: 'neutral' },
  scheduled: { label: 'Scheduled', tone: 'info' },
  active: { label: 'Active', tone: 'success' },
  completed: { label: 'Completed', tone: 'neutral' },
  cancelled: { label: 'Cancelled', tone: 'danger' },
};

export const NEXT_ALLOWED_STATUSES = {
  draft: [
    { status: 'scheduled', label: 'Schedule Election', variant: 'primary', confirm: false },
    { status: 'cancelled', label: 'Cancel Election', variant: 'secondary', confirm: true },
  ],
  scheduled: [
    { status: 'active', label: 'Publish / Activate', variant: 'primary', confirm: true },
    { status: 'cancelled', label: 'Cancel Election', variant: 'secondary', confirm: true },
  ],
  active: [
    { status: 'completed', label: 'Complete Election', variant: 'navy', confirm: true },
  ],
  completed: [],
  cancelled: [],
};

export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function toDateTimeLocalInput(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const offsetMs = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

