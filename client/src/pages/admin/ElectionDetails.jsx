import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Edit3,
  UserCheck,
  Users,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/common/PageHeader';
import Button from '../../components/common/Button';
import StatusBadge from '../../components/common/StatusBadge';
import {
  extractApiErrorMessage,
  fetchElectionById,
  fetchElectionEligibility,
  finalizeElectionResults,
  transitionElectionStatus,
  updateVoterEligibility,
} from '../../services/api';
import {
  ADMIN_NAV_ITEMS,
  ELECTION_STATUS_BADGE,
  NEXT_ALLOWED_STATUSES,
  formatDateTime,
} from '../../utils/adminNav';

const ELIGIBILITY_TONE = {
  eligible: 'success',
  ineligible: 'danger',
  revoked: 'danger',
  pending: 'warning',
  not_assigned: 'neutral',
};

export default function ElectionDetails() {
  const { id } = useParams();
  const [election, setElection] = useState(null);
  const [eligibilityList, setEligibilityList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    Promise.all([fetchElectionById(id), fetchElectionEligibility(id)])
      .then(([elecRes, eligRes]) => {
        if (!active) return;
        setElection(elecRes.election);
        setEligibilityList(eligRes.voters || []);
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        setError(extractApiErrorMessage(err, 'Failed to load election details.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, reloadKey]);

  const handleTransition = async (nextAction) => {
    if (
      nextAction.confirm &&
      !window.confirm(
        `Confirm changing "${election.title}" status to "${nextAction.status}"?`
      )
    ) {
      return;
    }

    setBusy(true);
    setError('');
    setFeedback('');
    try {
      const res = await transitionElectionStatus(election._id, nextAction.status);
      setFeedback(res.message);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Status transition failed.'));
    } finally {
      setBusy(false);
    }
  };

  const handleEligibilityChange = async (voterId, nextStatus) => {
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      const res = await updateVoterEligibility(election._id, {
        voterId,
        eligibilityStatus: nextStatus,
      });
      setFeedback(res.message);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to update voter eligibility.'));
    } finally {
      setBusy(false);
    }
  };

  const handleFinalizeResults = async () => {
    if (
      !window.confirm(
        `Verify SHA256-v1 ballot integrity and publish official results for "${election.title}"?`
      )
    ) {
      return;
    }

    setBusy(true);
    setError('');
    setFeedback('');
    try {
      const res = await finalizeElectionResults(election._id);
      setFeedback(res.message);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to finalize election results.'));
    } finally {
      setBusy(false);
    }
  };

  const badge = election
    ? ELECTION_STATUS_BADGE[election.status] || { label: election.status, tone: 'neutral' }
    : null;
  const transitions = election ? NEXT_ALLOWED_STATUSES[election.status] || [] : [];
  const canEdit =
    election && (election.status === 'draft' || election.status === 'scheduled');

  return (
    <DashboardLayout roleLabel="Admin Portal" navItems={ADMIN_NAV_ITEMS}>
      <PageHeader
        title={election ? election.title : 'Election Details'}
        subtitle="Inspect election configuration, lifecycle controls, candidates, and voter eligibility."
        actions={
          <Button to="/admin/elections" variant="secondary">
            <ArrowLeft className="h-4 w-4" />
            All Elections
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

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
          Loading election...
        </div>
      ) : election ? (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <span className="text-sm font-medium text-slate-500">Current Status:</span>
                <StatusBadge label={badge.label} tone={badge.tone} />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {canEdit && (
                  <Button to={`/admin/elections/${election._id}/edit`} variant="secondary" size="sm">
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit Election
                  </Button>
                )}
                <Button
                  to={`/admin/elections/${election._id}/candidates`}
                  variant="secondary"
                  size="sm"
                >
                  <Users className="h-3.5 w-3.5" />
                  Manage Candidates ({election.candidates?.length ?? 0})
                </Button>
                {transitions.map((t) => (
                  <Button
                    key={t.status}
                    variant={t.variant}
                    size="sm"
                    disabled={busy}
                    onClick={() => handleTransition(t)}
                  >
                    {t.label}
                  </Button>
                ))}
                {election.status === 'completed' && !election.resultsPublished && (
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={busy}
                    onClick={handleFinalizeResults}
                  >
                    Verify Integrity &amp; Publish Results
                  </Button>
                )}
                {election.resultsPublished && (
                  <Button to="/results" variant="secondary" size="sm">
                    View Published Results
                  </Button>
                )}
              </div>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-slate-700">
              {election.description}
            </p>

            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  <Calendar className="h-3.5 w-3.5" />
                  Start Date
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {formatDateTime(election.startDate)}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  <Calendar className="h-3.5 w-3.5" />
                  End Date
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {formatDateTime(election.endDate)}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                <p className="text-xs font-medium text-slate-500">Created By</p>
                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {election.createdBy?.fullName || 'Admin'}
                </p>
              </div>
            </div>
          </div>

          {/* Candidates */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h2 className="text-lg font-semibold text-slate-900">
                Registered Candidates ({election.candidates?.length ?? 0})
              </h2>
              <Button
                to={`/admin/elections/${election._id}/candidates`}
                variant="primary"
                size="sm"
              >
                Manage Candidates
              </Button>
            </div>

            {!election.candidates?.length ? (
              <p className="py-6 text-sm text-slate-500">
                No candidates have been added to this election yet.
              </p>
            ) : (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {election.candidates.map((candidate) => (
                  <div
                    key={candidate._id}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-4"
                  >
                    <p className="text-sm font-semibold text-slate-900">{candidate.name}</p>
                    <p className="text-xs font-medium text-blue-700">
                      {candidate.partyOrAffiliation || 'Independent'}
                    </p>
                    {candidate.description && (
                      <p className="mt-2 text-xs text-slate-600">{candidate.description}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Voter Eligibility Management */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
                  <UserCheck className="h-5 w-5 text-blue-700" />
                  Voter Eligibility Roster
                </h2>
                <p className="text-xs text-slate-500">
                  Assign or revoke eligibility for registered voter accounts
                </p>
              </div>
              <span className="text-xs font-medium text-slate-500">
                {eligibilityList.length} voter(s)
              </span>
            </div>

            {eligibilityList.length === 0 ? (
              <p className="py-6 text-sm text-slate-500">
                No registered voter accounts found.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-slate-100">
                {eligibilityList.map((voter) => (
                  <div
                    key={voter.voterId}
                    className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-900">{voter.fullName}</p>
                      <p className="text-xs text-slate-500">{voter.email}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge
                        label={voter.eligibilityStatus.replace('_', ' ')}
                        tone={ELIGIBILITY_TONE[voter.eligibilityStatus] || 'neutral'}
                      />
                      {voter.eligibilityStatus !== 'eligible' ? (
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={busy}
                          onClick={() => handleEligibilityChange(voter.voterId, 'eligible')}
                        >
                          Grant Eligibility
                        </Button>
                      ) : (
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={busy}
                          onClick={() => handleEligibilityChange(voter.voterId, 'revoked')}
                        >
                          Revoke
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </DashboardLayout>
  );
}
