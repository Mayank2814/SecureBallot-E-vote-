import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Edit3,
  Lock,
  Plus,
  Trash2,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/common/PageHeader';
import Button from '../../components/common/Button';
import StatusBadge from '../../components/common/StatusBadge';
import {
  addElectionCandidate,
  deleteCandidate,
  fetchElectionById,
  updateCandidate,
} from '../../services/api';
import { ADMIN_NAV_ITEMS, ELECTION_STATUS_BADGE } from '../../utils/adminNav';

export default function ManageCandidates() {
  const { id: electionId } = useParams();

  const [election, setElection] = useState(null);
  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState('');
  const [partyOrAffiliation, setPartyOrAffiliation] = useState('');
  const [description, setDescription] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchElectionById(electionId);
      setElection(res.election);
      setCandidates(res.election?.candidates || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load election candidates.');
    } finally {
      setLoading(false);
    }
  }, [electionId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setPartyOrAffiliation('');
    setDescription('');
  };

  const startEdit = (candidate) => {
    setEditingId(candidate._id);
    setName(candidate.name || '');
    setPartyOrAffiliation(candidate.partyOrAffiliation || '');
    setDescription(candidate.description || '');
    setError('');
    setFeedback('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setFeedback('');

    if (name.trim().length < 2) {
      setError('Candidate name must be at least 2 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: name.trim(),
        partyOrAffiliation: partyOrAffiliation.trim() || 'Independent',
        description: description.trim(),
      };

      if (editingId) {
        const res = await updateCandidate(editingId, payload);
        setFeedback(res.message || 'Candidate updated.');
      } else {
        const res = await addElectionCandidate(electionId, payload);
        setFeedback(res.message || 'Candidate added.');
      }

      resetForm();
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save candidate.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (candidate) => {
    if (!window.confirm(`Delete candidate "${candidate.name}"? This cannot be undone.`)) {
      return;
    }

    setError('');
    setFeedback('');
    try {
      const res = await deleteCandidate(candidate._id);
      setFeedback(res.message || 'Candidate deleted.');
      if (editingId === candidate._id) resetForm();
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete candidate.');
    }
  };

  const isMutable =
    election && (election.status === 'draft' || election.status === 'scheduled');
  const badge = election
    ? ELECTION_STATUS_BADGE[election.status] || { label: election.status, tone: 'neutral' }
    : null;

  return (
    <DashboardLayout roleLabel="Admin Portal" navItems={ADMIN_NAV_ITEMS}>
      <PageHeader
        title="Manage Candidates"
        subtitle={
          election
            ? `Election: ${election.title}`
            : 'Add, update, or remove candidates for this election.'
        }
        actions={
          <Button to={`/admin/elections/${electionId}`} variant="secondary">
            <ArrowLeft className="h-4 w-4" />
            Back to Election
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

      {election && !isMutable && (
        <div className="mb-6 flex items-center gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <Lock className="h-4 w-4 shrink-0" />
          <span>
            Candidate modifications are locked because this election is{' '}
            <strong>{election.status}</strong>.
          </span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Candidate Form */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-1">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-base font-semibold text-slate-900">
              {editingId ? 'Edit Candidate' : 'Add Candidate'}
            </h2>
            {badge && <StatusBadge label={badge.label} tone={badge.tone} />}
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div>
              <label htmlFor="cand-name" className="block text-sm font-medium text-slate-700">
                Candidate Name
              </label>
              <input
                id="cand-name"
                type="text"
                required
                disabled={!isMutable || submitting}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Priya Sharma"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none disabled:bg-slate-100"
              />
            </div>

            <div>
              <label htmlFor="cand-party" className="block text-sm font-medium text-slate-700">
                Party / Affiliation
              </label>
              <input
                id="cand-party"
                type="text"
                disabled={!isMutable || submitting}
                value={partyOrAffiliation}
                onChange={(e) => setPartyOrAffiliation(e.target.value)}
                placeholder="e.g., Independent / CSE Dept"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none disabled:bg-slate-100"
              />
            </div>

            <div>
              <label htmlFor="cand-desc" className="block text-sm font-medium text-slate-700">
                Manifesto / Bio
              </label>
              <textarea
                id="cand-desc"
                rows={3}
                disabled={!isMutable || submitting}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short candidate statement..."
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none disabled:bg-slate-100"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                type="submit"
                variant="primary"
                disabled={!isMutable || submitting}
                className="flex-1"
              >
                <Plus className="h-4 w-4" />
                {submitting
                  ? 'Saving...'
                  : editingId
                    ? 'Update Candidate'
                    : 'Add Candidate'}
              </Button>
              {editingId && (
                <Button type="button" variant="secondary" onClick={resetForm}>
                  Cancel
                </Button>
              )}
            </div>
          </form>
        </div>

        {/* Candidate List */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-2">
          <h2 className="border-b border-slate-100 pb-3 text-base font-semibold text-slate-900">
            Candidate Roster ({candidates.length})
          </h2>

          {loading ? (
            <p className="py-6 text-sm text-slate-500">Loading candidates...</p>
          ) : candidates.length === 0 ? (
            <p className="py-6 text-sm text-slate-500">
              No candidates registered yet. Add candidates using the form.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {candidates.map((candidate) => (
                <div
                  key={candidate._id}
                  className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{candidate.name}</p>
                    <p className="text-xs font-medium text-blue-700">
                      {candidate.partyOrAffiliation || 'Independent'}
                    </p>
                    {candidate.description && (
                      <p className="mt-1 text-xs text-slate-600">{candidate.description}</p>
                    )}
                  </div>

                  {isMutable && (
                    <div className="flex items-center gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => startEdit(candidate)}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleDelete(candidate)}
                        className="text-rose-700 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}

