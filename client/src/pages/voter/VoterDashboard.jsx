import { useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ListChecks,
  RefreshCw,
  Vote,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/common/PageHeader';
import Button from '../../components/common/Button';
import StatusBadge from '../../components/common/StatusBadge';
import StatCard from '../../components/cards/StatCard';
import { fetchVoterDashboard, fetchVoterElections } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { formatDateTime } from '../../utils/adminNav';
import { VOTER_ELECTION_STATUS_BADGE, VOTER_NAV_ITEMS } from '../../utils/voterNav';

export default function VoterDashboard() {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [elections, setElections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    Promise.all([fetchVoterDashboard(), fetchVoterElections({ limit: 4, sort: 'asc' })])
      .then(([dashRes, elecRes]) => {
        if (!active) return;
        setDashboard(dashRes.data);
        setElections(elecRes.elections || []);
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        setError(err.response?.data?.message || 'Failed to load voter dashboard.');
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

  const displayName = dashboard?.profile?.fullName || user?.fullName || 'Voter';
  const stats = dashboard?.stats;

  return (
    <DashboardLayout roleLabel="Voter Portal" navItems={VOTER_NAV_ITEMS}>
      <PageHeader
        badge="Eligible Voter Portal"
        title={`Welcome, ${displayName}`}
        subtitle="Review your eligible elections, upcoming schedules, and participation summary."
        actions={
          <>
            <Button variant="secondary" onClick={handleRefresh} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button to="/voter/elections" variant="primary">
              Browse Elections
              <ArrowRight className="h-4 w-4" />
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

      {/* Statistics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label="Eligible Elections"
          value={loading ? '—' : String(stats?.eligibleElections ?? 0)}
          helper="Assigned to your account"
          icon={ListChecks}
        />
        <StatCard
          label="Active Elections"
          value={loading ? '—' : String(stats?.activeElections ?? 0)}
          helper="Currently open"
          icon={Activity}
        />
        <StatCard
          label="Upcoming Elections"
          value={loading ? '—' : String(stats?.upcomingElections ?? 0)}
          helper="Scheduled to open"
          icon={Calendar}
        />
        <StatCard
          label="Completed Elections"
          value={loading ? '—' : String(stats?.completedElections ?? 0)}
          helper="Closed polls"
          icon={Vote}
        />
        <StatCard
          label="Participated"
          value={loading ? '—' : String(stats?.participatedElections ?? 0)}
          helper="Ballots submitted"
          icon={CheckCircle2}
        />
      </div>

      {/* Recent Eligible Elections */}
      <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Your Eligible Elections</h2>
            <p className="text-xs text-slate-500">
              Showing upcoming, active, and completed elections you are eligible for
            </p>
          </div>
          <Button to="/voter/elections" variant="secondary" size="sm">
            View All
          </Button>
        </div>

        {loading ? (
          <p className="py-6 text-sm text-slate-500">Loading eligible elections...</p>
        ) : elections.length === 0 ? (
          <p className="py-6 text-sm text-slate-500">
            You are not currently assigned to any scheduled, active, or completed elections.
          </p>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {elections.map((election) => {
              const badge = VOTER_ELECTION_STATUS_BADGE[election.status] || {
                label: election.status,
                tone: 'neutral',
              };
              return (
                <div
                  key={election._id}
                  className="flex flex-col justify-between rounded-lg border border-slate-200 bg-slate-50 p-4"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <StatusBadge label={badge.label} tone={badge.tone} />
                      <StatusBadge
                        label={election.hasVoted ? 'Participated' : 'Not Participated'}
                        tone={election.hasVoted ? 'success' : 'neutral'}
                      />
                    </div>
                    <h3 className="mt-3 text-base font-semibold text-slate-900">
                      {election.title}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                      {election.description}
                    </p>
                    <p className="mt-3 text-xs text-slate-500">
                      {formatDateTime(election.startDate)} – {formatDateTime(election.endDate)}
                    </p>
                  </div>

                  <div className="mt-4 border-t border-slate-200/70 pt-3">
                    <Button
                      to={`/voter/elections/${election._id}`}
                      variant="secondary"
                      size="sm"
                      className="w-full"
                    >
                      View Details
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </DashboardLayout>
  );
}
