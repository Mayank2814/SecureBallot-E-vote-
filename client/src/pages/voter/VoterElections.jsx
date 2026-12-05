import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Search,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/common/PageHeader';
import Button from '../../components/common/Button';
import StatusBadge from '../../components/common/StatusBadge';
import { fetchVoterElections } from '../../services/api';
import { formatDateTime } from '../../utils/adminNav';
import { VOTER_ELECTION_STATUS_BADGE, VOTER_NAV_ITEMS } from '../../utils/voterNav';

const STATUS_FILTERS = [
  { value: 'all', label: 'All Eligible' },
  { value: 'active', label: 'Active' },
  { value: 'scheduled', label: 'Upcoming' },
  { value: 'completed', label: 'Completed' },
];

export default function VoterElections() {
  const [elections, setElections] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sort, setSort] = useState('asc');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    fetchVoterElections({
      page,
      limit: 6,
      search: search.trim(),
      status: statusFilter,
      sort,
    })
      .then((res) => {
        if (!active) return;
        setElections(res.elections || []);
        setPagination(res.pagination || { page: 1, totalPages: 1, total: 0 });
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        setError(err.response?.data?.message || 'Failed to load eligible elections.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [page, search, statusFilter, sort]);

  return (
    <DashboardLayout roleLabel="Voter Portal" navItems={VOTER_NAV_ITEMS}>
      <PageHeader
        title="Available Elections"
        subtitle="Discover elections you are eligible to participate in."
      />

      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Search & Filters */}
      <div className="mb-6 flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setLoading(true);
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search eligible elections by title..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setLoading(true);
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-600 focus:outline-none"
        >
          {STATUS_FILTERS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <select
          value={sort}
          onChange={(e) => {
            setLoading(true);
            setSort(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-600 focus:outline-none"
        >
          <option value="asc">Start Date: Earliest</option>
          <option value="desc">Start Date: Latest</option>
        </select>
      </div>

      {/* Elections Grid */}
      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading eligible elections...
        </div>
      ) : elections.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
          No eligible elections match your search or filter criteria.
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {elections.map((election) => {
            const badge = VOTER_ELECTION_STATUS_BADGE[election.status] || {
              label: election.status,
              tone: 'neutral',
            };
            return (
              <div
                key={election._id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <StatusBadge label={badge.label} tone={badge.tone} />
                    <StatusBadge label="Eligible" tone="info" icon={CheckCircle2} />
                  </div>

                  <h2 className="mt-3 text-base font-semibold text-slate-900">
                    {election.title}
                  </h2>
                  <p className="mt-1.5 line-clamp-2 text-sm text-slate-600">
                    {election.description}
                  </p>

                  <div className="mt-4 flex flex-col gap-1 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      Starts: {formatDateTime(election.startDate)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      Ends: {formatDateTime(election.endDate)}
                    </span>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                  <span className="text-xs font-medium text-slate-600">
                    {election.hasVoted ? 'Already Participated' : 'Not Voted Yet'}
                  </span>
                  <Button
                    to={`/voter/elections/${election._id}`}
                    variant="primary"
                    size="sm"
                  >
                    View Details
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="mt-6 flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
          <span className="text-xs text-slate-500">
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={page <= 1}
              onClick={() => {
                setLoading(true);
                setPage((p) => Math.max(1, p - 1));
              }}
            >
              <ChevronLeft className="h-4 w-4" />
              Prev
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={page >= pagination.totalPages}
              onClick={() => {
                setLoading(true);
                setPage((p) => p + 1);
              }}
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

