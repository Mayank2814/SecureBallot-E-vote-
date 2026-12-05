import { useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Plus,
  RefreshCw,
  UserCheck,
  Users,
  Vote,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/common/PageHeader';
import Button from '../../components/common/Button';
import StatusBadge from '../../components/common/StatusBadge';
import StatCard from '../../components/cards/StatCard';
import { extractApiErrorMessage, fetchAdminDashboard } from '../../services/api';
import { ADMIN_NAV_ITEMS, formatDateTime } from '../../utils/adminNav';

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    fetchAdminDashboard()
      .then((res) => {
        if (!active) return;
        setStats(res.data);
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        setError(extractApiErrorMessage(err, 'Failed to load dashboard statistics.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadKey]);

  const handleRefresh = () => {
    setLoading(true);
    setReloadKey((k) => k + 1);
  };

  return (
    <DashboardLayout roleLabel="Admin Portal" navItems={ADMIN_NAV_ITEMS}>
      <PageHeader
        badge="Live Database Metrics"
        title="Admin Dashboard"
        subtitle="Monitor registered voters, election metrics, and recent administrative activity."
        actions={
          <>
            <Button variant="secondary" onClick={handleRefresh} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button to="/admin/elections/create" variant="primary">
              <Plus className="h-4 w-4" />
              New Election
            </Button>
          </>
        }
      />

      {error && (
        <div className="mb-6 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Key Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label="Registered Voters"
          value={loading ? '—' : String(stats?.totalRegisteredVoters ?? 0)}
          helper="Verified voter accounts"
          icon={UserCheck}
        />
        <StatCard
          label="Total Elections"
          value={loading ? '—' : String(stats?.totalElections ?? 0)}
          helper={`${stats?.draftElections ?? 0} draft, ${stats?.scheduledElections ?? 0} scheduled`}
          icon={Vote}
        />
        <StatCard
          label="Active Elections"
          value={loading ? '—' : String(stats?.activeElections ?? 0)}
          helper="Currently open"
          icon={Activity}
        />
        <StatCard
          label="Completed Elections"
          value={loading ? '—' : String(stats?.completedElections ?? 0)}
          helper="Closed & finalized"
          icon={CheckCircle2}
        />
        <StatCard
          label="Total Candidates"
          value={loading ? '—' : String(stats?.totalCandidates ?? 0)}
          helper="Across all elections"
          icon={Users}
        />
      </div>

      {/* Quick Actions */}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Election Management</h2>
          <p className="text-xs text-slate-500">
            Create new elections, configure candidates, assign voter eligibility, and manage statuses.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button to="/admin/elections" variant="secondary">
            View All Elections
          </Button>
          <Button to="/admin/elections/create" variant="primary">
            Create Election
          </Button>
        </div>
      </div>

      {/* Recent Administrative Activity */}
      <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Recent Administrative Activity
            </h2>
            <p className="text-xs text-slate-500">Recorded from MongoDB AuditLog</p>
          </div>
          <StatusBadge label="Live Audit Trail" tone="info" />
        </div>

        {loading ? (
          <p className="py-6 text-sm text-slate-500">Loading recent activity...</p>
        ) : !stats?.recentActivity?.length ? (
          <p className="py-6 text-sm text-slate-500">
            No administrative activity recorded yet. Create an election to get started.
          </p>
        ) : (
          <div className="mt-2 divide-y divide-slate-100">
            {stats.recentActivity.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-2 py-3.5 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    {item.action.replace(/_/g, ' ')}
                    {item.details?.title ? ` — ${item.details.title}` : ''}
                    {item.details?.name ? ` — ${item.details.name}` : ''}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    By {item.actorName} &middot; {formatDateTime(item.createdAt)}
                  </p>
                </div>
                <StatusBadge label={item.entityType} tone="neutral" />
              </div>
            ))}
          </div>
        )}
      </section>
    </DashboardLayout>
  );
}
