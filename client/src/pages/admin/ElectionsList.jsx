import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  Plus,
  Search,
  Users,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/common/PageHeader';
import Button from '../../components/common/Button';
import StatusBadge from '../../components/common/StatusBadge';
import { fetchElections, transitionElectionStatus } from '../../services/api';
import {
  ADMIN_NAV_ITEMS,
  ELECTION_STATUS_BADGE,
  NEXT_ALLOWED_STATUSES,
  formatDateTime,
} from '../../utils/adminNav';

const STATUS_OPTIONS = [
  { value: 'all', label: 'All Statuses' },
  { value: 'draft', label: 'Draft' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'active', label: 'Active' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];

export default function ElectionsList() {
  const [elections, setElections] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [busyId, setBusyId] = useState('');

  const loadElections = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchElections({
        page,
        limit: 8,
        search: search.trim(),
        status: statusFilter,
        sort,
      });
      setElections(res.elections || []);
      setPagination(res.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load elections.');
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, sort]);

  useEffect(() => {
    loadElections();
  }, [loadElections]);

  const handleStatusTransition = async (election, nextAction) => {
    if (
      nextAction.confirm &&
      !window.confirm(
        `Are you sure you want to change "${election.title}" to "${nextAction.status}"?`
      )
    ) {
      return;
    }

    setBusyId(election._id);
    setError('');
    setFeedback('');
    try {
      const res = await transitionElectionStatus(election._id, nextAction.status);
      setFeedback(res.message || 'Status updated successfully.');
      await loadElections();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to transition election status.');
    } finally {
      setBusyId('');
    }
  };

  return (
    <DashboardLayout roleLabel="Admin Portal" navItems={ADMIN_NAV_ITEMS}>
      <PageHeader
        title="Elections Management"
        subtitle="Search, filter, create, edit, and manage election lifecycle statuses."
        actions={
          <Button to="/admin/elections/create" variant="primary">
            <Plus className="h-4 w-4" />
            Create Election
          </Button>
        }
      />

      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {feedback && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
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
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by election title..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-600 focus:outline-none"
        >
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <select
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-600 focus:outline-none"
        >
          <option value="newest">Newest First</option>
          <option value="oldest">Oldest First</option>
        </select>
      </div>

      {/* Elections Table / Cards */}
      <div className="space-y-4">
        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Loading elections...
          </div>
        ) : elections.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
            <p className="text-sm text-slate-600">No elections match your current filters.</p>
            <Button to="/admin/elections/create" variant="primary" size="sm" className="mt-4">
              <Plus className="h-4 w-4" />
              Create Your First Election
            </Button>
          </div>
        ) : (
          elections.map((election) => {
            const badge = ELECTION_STATUS_BADGE[election.status] || {
              label: election.status,
              tone: 'neutral',
            };
            const transitions = NEXT_ALLOWED_STATUSES[election.status] || [];
            const canEdit = election.status === 'draft' || election.status === 'scheduled';

            return (
              <div
                key={election._id}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-base font-semibold text-slate-900">
                        {election.title}
                      </h2>
                      <StatusBadge label={badge.label} tone={badge.tone} />
                    </div>
                    <p className="mt-1 line-clamp-2 text-sm text-slate-600">
                      {election.description}
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500">
                      <span>Starts: {formatDateTime(election.startDate)}</span>
                      <span>Ends: {formatDateTime(election.endDate)}</span>
                      <span>Candidates: {election.candidatesCount ?? 0}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button to={`/admin/elections/${election._id}`} variant="secondary" size="sm">
                      <Eye className="h-3.5 w-3.5" />
                      View
                    </Button>
                    <Button
                      to={`/admin/elections/${election._id}/candidates`}
                      variant="secondary"
                      size="sm"
                    >
                      <Users className="h-3.5 w-3.5" />
                      Candidates
                    </Button>
                    {canEdit && (
                      <Button
                        to={`/admin/elections/${election._id}/edit`}
                        variant="secondary"
                        size="sm"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                    )}
                    {transitions.map((t) => (
                      <Button
                        key={t.status}
                        variant={t.variant}
                        size="sm"
                        disabled={busyId === election._id}
                        onClick={() => handleStatusTransition(election, t)}
                      >
                        {t.label}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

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
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="h-4 w-4" />
              Prev
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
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

