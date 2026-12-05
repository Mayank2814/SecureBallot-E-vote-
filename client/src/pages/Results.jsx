import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Award,
  BarChart3,
  CheckCircle2,
  Clock,
  RefreshCw,
  ShieldCheck,
  Users,
  Vote,
} from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import PageHeader from '../components/common/PageHeader';
import Button from '../components/common/Button';
import StatusBadge from '../components/common/StatusBadge';
import StatCard from '../components/cards/StatCard';
import { useAuth } from '../hooks/useAuth';
import {
  extractApiErrorMessage,
  fetchElectionResults,
  fetchResultsSummary,
} from '../services/api';
import { ADMIN_NAV_ITEMS, ELECTION_STATUS_BADGE, formatDateTime } from '../utils/adminNav';
import { VOTER_NAV_ITEMS } from '../utils/voterNav';

const CHART_COLORS = [
  '#1d4ed8', // royal blue
  '#0f172a', // navy
  '#059669', // emerald
  '#d97706', // amber
  '#7c3aed', // violet
  '#0891b2', // cyan
];

function DonutChart({ candidates, totalVotes }) {
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const segments = [];
  let accumulated = 0;

  for (let i = 0; i < candidates.length; i += 1) {
    const c = candidates[i];
    const ratio = totalVotes > 0 ? c.votes / totalVotes : 0;
    const dashLength = ratio * circumference;
    segments.push({
      id: c.candidateId,
      name: c.name,
      votes: c.votes,
      percentage: c.percentage,
      color: CHART_COLORS[i % CHART_COLORS.length],
      dashArray: `${dashLength} ${circumference - dashLength}`,
      dashOffset: -accumulated,
    });
    accumulated += dashLength;
  }

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row">
      <div className="relative flex h-40 w-40 shrink-0 items-center justify-center">
        <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="transparent"
            stroke="#e2e8f0"
            strokeWidth="18"
          />
          {totalVotes > 0 &&
            segments.map((seg) => (
              <circle
                key={seg.id}
                cx="70"
                cy="70"
                r={radius}
                fill="transparent"
                stroke={seg.color}
                strokeWidth="18"
                strokeDasharray={seg.dashArray}
                strokeDashoffset={seg.dashOffset}
              />
            ))}
        </svg>
        <div className="absolute text-center">
          <p className="text-xl font-bold text-slate-900">{totalVotes}</p>
          <p className="text-[11px] font-medium text-slate-500">Total Votes</p>
        </div>
      </div>

      <div className="w-full space-y-2">
        {segments.map((seg) => (
          <div key={seg.id} className="flex items-center justify-between gap-3 text-xs">
            <div className="flex min-w-0 items-center gap-2">
              <span
                className="h-3 w-3 shrink-0 rounded-full"
                style={{ backgroundColor: seg.color }}
              />
              <span className="truncate font-medium text-slate-700">{seg.name}</span>
            </div>
            <span className="shrink-0 font-semibold text-slate-900">
              {seg.votes} ({seg.percentage}%)
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Results() {
  const { user } = useAuth();
  const navItems = user?.role === 'admin' ? ADMIN_NAV_ITEMS : VOTER_NAV_ITEMS;
  const roleLabel = user?.role === 'admin' ? 'Admin Portal' : 'Voter Portal';

  const [summary, setSummary] = useState(null);
  const [elections, setElections] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    fetchResultsSummary()
      .then((res) => {
        if (!active) return;
        setSummary(res.summary);
        const list = res.elections || [];
        setElections(list);
        if (list.length > 0) {
          const preferred =
            list.find((e) => e.status === 'completed' && e.resultsPublished) || list[0];
          setSelectedId((prev) => prev || preferred._id);
        }
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        setError(extractApiErrorMessage(err, 'Failed to load election results summary.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadKey]);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    setLoadingDetails(true);

    fetchElectionResults(selectedId)
      .then((res) => {
        if (!active) return;
        setDetails(res);
      })
      .catch((err) => {
        if (!active) return;
        setError(extractApiErrorMessage(err, 'Failed to load selected election results.'));
      })
      .finally(() => {
        if (active) setLoadingDetails(false);
      });

    return () => {
      active = false;
    };
  }, [selectedId, reloadKey]);

  const handleRefresh = () => {
    setLoading(true);
    setReloadKey((k) => k + 1);
  };

  const selectedBadge = details?.election
    ? ELECTION_STATUS_BADGE[details.election.status] || {
        label: details.election.status,
        tone: 'neutral',
      }
    : null;

  return (
    <DashboardLayout roleLabel={roleLabel} navItems={navItems}>
      <PageHeader
        badge="SHA256-v1 Verified Results"
        title="Election Results Dashboard"
        subtitle="Inspect verified, aggregate candidate tallies for finalized elections."
        actions={
          <Button variant="secondary" onClick={handleRefresh} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        }
      />

      {error && (
        <div className="mb-6 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Elections"
          value={loading ? '—' : String(summary?.totalElections ?? 0)}
          helper="Scheduled, active & closed"
          icon={BarChart3}
        />
        <StatCard
          label="Completed Elections"
          value={loading ? '—' : String(summary?.completedElections ?? 0)}
          helper={`${summary?.publishedElections ?? 0} published`}
          icon={CheckCircle2}
        />
        <StatCard
          label="Published Votes"
          value={loading ? '—' : String(summary?.totalVotes ?? 0)}
          helper="Across finalized elections"
          icon={Vote}
        />
        <StatCard
          label="Total Candidates"
          value={loading ? '—' : String(summary?.totalCandidates ?? 0)}
          helper="Across listed elections"
          icon={Users}
        />
      </div>

      {/* Election Selector */}
      <div className="mt-8 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <label
          htmlFor="results-election-select"
          className="block text-sm font-semibold text-slate-900"
        >
          Select Election
        </label>
        {loading ? (
          <p className="mt-2 text-sm text-slate-500">Loading elections...</p>
        ) : elections.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">
            No scheduled, active, or completed elections are available yet.
          </p>
        ) : (
          <select
            id="results-election-select"
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
          >
            {elections.map((elec) => (
              <option key={elec._id} value={elec._id}>
                {elec.title} ({elec.status}
                {elec.resultsPublished ? ' — Published' : ''})
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Selected Election Results */}
      {loadingDetails && (
        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading election results...
        </div>
      )}

      {!loadingDetails && details?.election && (
        <div className="mt-6 space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  {details.election.title}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {formatDateTime(details.election.startDate)} –{' '}
                  {formatDateTime(details.election.endDate)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {selectedBadge && (
                  <StatusBadge label={selectedBadge.label} tone={selectedBadge.tone} />
                )}
                {details.published && (
                  <StatusBadge
                    label="Integrity Verified"
                    tone="success"
                    icon={ShieldCheck}
                  />
                )}
              </div>
            </div>

            {!details.published ? (
              <div className="mt-5 flex items-start gap-3 rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
                <Clock className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
                <div>
                  <p className="font-semibold">Results Not Yet Available</p>
                  <p className="mt-1 text-xs text-blue-800">{details.message}</p>
                </div>
              </div>
            ) : (
              <>
                {/* Winner / Tie Announcement */}
                <div
                  className={`mt-5 flex items-start gap-3 rounded-xl border p-4 ${
                    details.isTie
                      ? 'border-amber-200 bg-amber-50 text-amber-950'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-950'
                  }`}
                >
                  <Award
                    className={`mt-0.5 h-6 w-6 shrink-0 ${
                      details.isTie ? 'text-amber-600' : 'text-emerald-600'
                    }`}
                  />
                  <div>
                    {details.totalVotes === 0 ? (
                      <>
                        <p className="text-sm font-semibold">No Ballots Cast</p>
                        <p className="mt-0.5 text-xs">
                          This election concluded with 0 submitted ballots.
                        </p>
                      </>
                    ) : details.isTie ? (
                      <>
                        <p className="text-sm font-semibold">
                          Tie Result ({details.winners.length} Candidates Tied)
                        </p>
                        <p className="mt-0.5 text-xs">
                          Tied winners:{' '}
                          <strong>
                            {details.winners.map((w) => w.name).join(', ')}
                          </strong>{' '}
                          with {details.winners[0].votes} vote(s) each (
                          {details.winners[0].percentage}%).
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="text-sm font-semibold">
                          Official Winner: {details.winners[0]?.name}
                        </p>
                        <p className="mt-0.5 text-xs">
                          {details.winners[0]?.partyOrAffiliation} &middot;{' '}
                          <strong>{details.winners[0]?.votes}</strong> vote(s) (
                          {details.winners[0]?.percentage}% of {details.totalVotes} total)
                        </p>
                      </>
                    )}
                  </div>
                </div>

                {/* Charts */}
                {details.candidates.length > 0 && (
                  <div className="mt-6 grid gap-6 lg:grid-cols-2">
                    {/* Bar Chart */}
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
                      <h3 className="text-sm font-semibold text-slate-900">
                        Vote Distribution (Bar Chart)
                      </h3>
                      <div className="mt-4 space-y-3.5">
                        {details.candidates.map((c, idx) => (
                          <div key={c.candidateId}>
                            <div className="flex justify-between text-xs">
                              <span className="font-medium text-slate-800">{c.name}</span>
                              <span className="font-semibold text-slate-900">
                                {c.votes} ({c.percentage}%)
                              </span>
                            </div>
                            <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-slate-200">
                              <div
                                className="h-full rounded-full transition-all"
                                style={{
                                  width: `${c.percentage}%`,
                                  backgroundColor:
                                    CHART_COLORS[idx % CHART_COLORS.length],
                                }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Donut Chart */}
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
                      <h3 className="mb-4 text-sm font-semibold text-slate-900">
                        Vote Share (Donut Chart)
                      </h3>
                      <DonutChart
                        candidates={details.candidates}
                        totalVotes={details.totalVotes}
                      />
                    </div>
                  </div>
                )}

                {/* Candidate Result Cards */}
                <div className="mt-6">
                  <h3 className="mb-3 text-sm font-semibold text-slate-900">
                    Candidate Breakdown
                  </h3>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {details.candidates.map((c, idx) => {
                      const isWinner = details.winners.some(
                        (w) => w.candidateId === c.candidateId
                      );
                      return (
                        <div
                          key={c.candidateId}
                          className={`rounded-lg border p-4 ${
                            isWinner
                              ? 'border-emerald-300 bg-emerald-50/50'
                              : 'border-slate-200 bg-slate-50'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-xs font-semibold text-slate-500">
                                Rank #{idx + 1}
                              </p>
                              <h4 className="text-base font-semibold text-slate-900">
                                {c.name}
                              </h4>
                              <p className="text-xs font-medium text-blue-700">
                                {c.partyOrAffiliation}
                              </p>
                            </div>
                            {isWinner && (
                              <StatusBadge
                                label={details.isTie ? 'Tied' : 'Winner'}
                                tone={details.isTie ? 'warning' : 'success'}
                              />
                            )}
                          </div>
                          <div className="mt-3 flex items-baseline justify-between border-t border-slate-200/70 pt-3">
                            <span className="text-lg font-bold text-slate-900">
                              {c.votes} vote(s)
                            </span>
                            <span className="text-sm font-semibold text-slate-700">
                              {c.percentage}%
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

