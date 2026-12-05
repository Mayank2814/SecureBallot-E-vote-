import { Mail, ShieldCheck, User, CheckCircle2 } from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/common/PageHeader';
import StatusBadge from '../../components/common/StatusBadge';
import { useAuth } from '../../hooks/useAuth';
import { VOTER_NAV_ITEMS } from '../../utils/voterNav';

export default function VoterProfile() {
  const { user } = useAuth();

  return (
    <DashboardLayout roleLabel="Voter Portal" navItems={VOTER_NAV_ITEMS}>
      <PageHeader
        title="Voter Profile"
        subtitle="Your verified SecureBallot account information."
      />

      <div className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex items-center gap-4 border-b border-slate-100 pb-6">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-900 text-white">
            <User className="h-7 w-7 text-blue-400" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {user?.fullName || 'Voter'}
            </h2>
            <p className="text-sm text-slate-500">{user?.email}</p>
          </div>
        </div>

        <dl className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <User className="h-3.5 w-3.5" />
              Full Name
            </dt>
            <dd className="mt-1.5 text-sm font-semibold text-slate-900">
              {user?.fullName || '—'}
            </dd>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Mail className="h-3.5 w-3.5" />
              Email Address
            </dt>
            <dd className="mt-1.5 text-sm font-semibold text-slate-900">
              {user?.email || '—'}
            </dd>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5" />
              Account Role
            </dt>
            <dd className="mt-1.5">
              <StatusBadge label={user?.role || 'voter'} tone="info" />
            </dd>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Account Status
            </dt>
            <dd className="mt-1.5">
              <StatusBadge
                label={user?.accountStatus || 'active'}
                tone={user?.accountStatus === 'active' ? 'success' : 'warning'}
              />
            </dd>
          </div>
        </dl>
      </div>
    </DashboardLayout>
  );
}

