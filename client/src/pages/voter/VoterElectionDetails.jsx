import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Receipt,
  ShieldAlert,
  ShieldCheck,
  User,
  UserCheck,
  Vote,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/common/PageHeader';
import Button from '../../components/common/Button';
import StatusBadge from '../../components/common/StatusBadge';
import { fetchVoterElectionDetails, submitVote } from '../../services/api';
import { formatDateTime } from '../../utils/adminNav';
import { VOTER_ELECTION_STATUS_BADGE, VOTER_NAV_ITEMS } from '../../utils/voterNav';

function getElectionStateMessage(election, participation) {
  if (participation?.hasVoted) {
    return {
      tone: 'border-emerald-200 bg-emerald-50 text-emerald-800',
      icon: CheckCircle2,
      text: 'You have already participated in this election. Thank you for voting.',
    };
  }
  if (election.status === 'scheduled') {
    return {
      tone: 'border-blue-200 bg-blue-50 text-blue-800',
      icon: Clock,
      text: `This election has not started yet. Voting opens on ${formatDateTime(election.startDate)}.`,
    };
  }
  if (election.status === 'active') {
    const now = new Date();
    if (now < new Date(election.startDate)) {
      return {
        tone: 'border-blue-200 bg-blue-50 text-blue-800',
        icon: Clock,
        text: `Voting window opens on ${formatDateTime(election.startDate)}.`,
      };
    }
    if (now > new Date(election.endDate)) {
      return {
        tone: 'border-slate-200 bg-slate-100 text-slate-700',
        icon: Clock,
        text: `The voting window ended on ${formatDateTime(election.endDate)}.`,
      };
    }
    return {
      tone: 'border-emerald-200 bg-emerald-50 text-emerald-800',
      icon: Vote,
      text: 'This election is active. Select one candidate below and confirm your ballot.',
    };
  }
  return {
    tone: 'border-slate-200 bg-slate-100 text-slate-700',
    icon: Clock,
    text: `This election has completed as of ${formatDateTime(election.endDate)}.`,
  };
}

export default function VoterElectionDetails() {
  const { id } = useParams();
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedCandidateId, setSelectedCandidateId] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [receipt, setReceipt] = useState(null);

  useEffect(() => {
    let active = true;

    fetchVoterElectionDetails(id)
      .then((res) => {
        if (!active) return;
        setDetails(res);
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        setError(err.response?.data?.message || 'Unable to load election details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  const election = details?.election;
  const candidates = details?.candidates || [];
  const eligibility = details?.eligibility;
  const participation = details?.participation;

  const now = new Date();
  const canVote =
    Boolean(election) &&
    election.status === 'active' &&
    now >= new Date(election.startDate) &&
    now <= new Date(election.endDate) &&
    eligibility?.status === 'eligible' &&
    !participation?.hasVoted &&
    !receipt;

  const selectedCandidate = candidates.find((c) => c._id === selectedCandidateId);

  const handleConfirmSubmit = async () => {
    if (!selectedCandidateId || submitting) return;

    setSubmitting(true);
    setSubmitError('');
    try {
      const res = await submitVote({
        electionId: election._id,
        candidateId: selectedCandidateId,
      });

      setReceipt(res.receipt);
      setConfirming(false);
      setSelectedCandidateId('');
      setDetails((prev) =>
        prev
          ? {
              ...prev,
              participation: {
                hasVoted: true,
                submittedAt: res.receipt?.submittedAt || new Date().toISOString(),
              },
            }
          : prev
      );
    } catch (err) {
      setSubmitError(
        err.response?.data?.message || 'Unable to submit ballot. Please try again.'
      );
      setConfirming(false);
    } finally {
      setSubmitting(false);
    }
  };

  const badge = election
    ? VOTER_ELECTION_STATUS_BADGE[election.status] || {
        label: election.status,
        tone: 'neutral',
      }
    : null;
  const stateMessage =
    election && participation ? getElectionStateMessage(election, participation) : null;
  const StateIcon = stateMessage?.icon;

  return (
    <DashboardLayout roleLabel="Voter Portal" navItems={VOTER_NAV_ITEMS}>
      <PageHeader
        title={election ? election.title : 'Election Details'}
        subtitle="Inspect schedule, eligibility verification, participation status, and cast your ballot."
        actions={
          <Button to="/voter/elections" variant="secondary">
            <ArrowLeft className="h-4 w-4" />
            Back to Elections
          </Button>
        }
      />

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
          Loading election details...
        </div>
      ) : error ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">Access Unavailable</p>
            <p className="mt-1">{error}</p>
          </div>
        </div>
      ) : election ? (
        <div className="space-y-6">
          {/* Submission Receipt Screen (no candidate selection shown) */}
          {receipt && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 shadow-xs">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
                  <Receipt className="h-5 w-5" />
                </div>
                <div className="flex-1">
                  <h2 className="text-lg font-semibold text-emerald-950">
                    Ballot Submitted Successfully
                  </h2>
                  <p className="mt-1 text-sm text-emerald-800">
                    Your vote has been recorded anonymously. Keep your receipt reference
                    for confirmation.
                  </p>

                  <dl className="mt-4 grid gap-3 sm:grid-cols-3">
                    <div className="rounded-lg border border-emerald-200 bg-white p-3">
                      <dt className="text-xs font-medium text-slate-500">Election</dt>
                      <dd className="mt-1 text-sm font-semibold text-slate-900">
                        {receipt.electionTitle}
                      </dd>
                    </div>
                    <div className="rounded-lg border border-emerald-200 bg-white p-3">
                      <dt className="text-xs font-medium text-slate-500">Submitted At</dt>
                      <dd className="mt-1 text-sm font-semibold text-slate-900">
                        {formatDateTime(receipt.submittedAt)}
                      </dd>
                    </div>
                    <div className="rounded-lg border border-emerald-200 bg-white p-3">
                      <dt className="text-xs font-medium text-slate-500">
                        Receipt Reference
                      </dt>
                      <dd className="mt-1 font-mono text-sm font-semibold text-blue-700">
                        {receipt.receiptRef}
                      </dd>
                    </div>
                  </dl>

                  <p className="mt-3 text-xs text-emerald-700">
                    For your privacy, this receipt confirms submission only and does not
                    display your candidate selection.
                  </p>
                </div>
              </div>
            </div>
          )}

          {!receipt && stateMessage && (
            <div
              className={`flex items-center gap-2.5 rounded-xl border px-4 py-3.5 text-sm ${stateMessage.tone}`}
            >
              {StateIcon && <StateIcon className="h-4 w-4 shrink-0" />}
              <span>{stateMessage.text}</span>
            </div>
          )}

          {submitError && (
            <div className="flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm text-rose-800">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          {/* Election Info & Status Cards */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2.5">
                <span className="text-sm font-medium text-slate-500">Election Status:</span>
                <StatusBadge label={badge.label} tone={badge.tone} />
              </div>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-slate-700">
              {election.description}
            </p>

            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
                <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  <UserCheck className="h-3.5 w-3.5" />
                  Eligibility
                </p>
                <p className="mt-1 text-sm font-semibold capitalize text-emerald-700">
                  {eligibility?.status || 'Eligible'}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Participation
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {participation?.hasVoted ? 'Voted' : 'Not Voted'}
                </p>
              </div>
            </div>
          </div>

          {/* Candidate Selection & Confirmation */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Candidates ({candidates.length})
                </h2>
                {canVote && (
                  <p className="text-xs text-slate-500">
                    Select one candidate to cast your ballot
                  </p>
                )}
              </div>
            </div>

            {candidates.length === 0 ? (
              <p className="py-6 text-sm text-slate-500">
                No candidates have been listed for this election.
              </p>
            ) : (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {candidates.map((candidate) => {
                  const isSelected = selectedCandidateId === candidate._id;
                  return (
                    <button
                      key={candidate._id}
                      type="button"
                      disabled={!canVote || submitting || confirming}
                      onClick={() => {
                        setSelectedCandidateId(candidate._id);
                        setSubmitError('');
                      }}
                      className={`flex items-start gap-3.5 rounded-xl border p-4 text-left transition-colors ${
                        isSelected
                          ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-600/20'
                          : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                      } disabled:cursor-default disabled:hover:border-slate-200`}
                    >
                      {candidate.profileImage ? (
                        <img
                          src={candidate.profileImage}
                          alt={candidate.name}
                          className="h-11 w-11 shrink-0 rounded-full object-cover"
                        />
                      ) : (
                        <div
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
                            isSelected
                              ? 'bg-blue-700 text-white'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          <User className="h-5 w-5" />
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-base font-semibold text-slate-900">
                            {candidate.name}
                          </h3>
                          {isSelected && (
                            <CheckCircle2 className="h-5 w-5 shrink-0 text-blue-700" />
                          )}
                        </div>
                        <p className="text-xs font-medium text-blue-700">
                          {candidate.partyOrAffiliation || 'Independent'}
                        </p>
                        {candidate.description && (
                          <p className="mt-2 text-xs leading-relaxed text-slate-600">
                            {candidate.description}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Confirmation / Submit Controls */}
            {canVote && candidates.length > 0 && (
              <div className="mt-6 border-t border-slate-100 pt-5">
                {!confirming ? (
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <p className="text-xs text-slate-500">
                      {selectedCandidate
                        ? `Selected: ${selectedCandidate.name}`
                        : 'Select a candidate above to continue.'}
                    </p>
                    <Button
                      variant="primary"
                      size="lg"
                      disabled={!selectedCandidateId || submitting}
                      onClick={() => setConfirming(true)}
                    >
                      <Vote className="h-4 w-4" />
                      Review &amp; Submit Ballot
                    </Button>
                  </div>
                ) : (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-5">
                    <div className="flex items-start gap-3">
                      <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
                      <div className="flex-1">
                        <h3 className="text-sm font-semibold text-amber-950">
                          Confirm Your Ballot Submission
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-amber-800">
                          You are about to cast your vote for{' '}
                          <strong>{selectedCandidate?.name}</strong> (
                          {selectedCandidate?.partyOrAffiliation || 'Independent'}). Once
                          submitted, your vote is final and <strong>cannot be changed</strong>.
                        </p>
                        <div className="mt-4 flex flex-wrap gap-3">
                          <Button
                            variant="primary"
                            size="sm"
                            disabled={submitting}
                            onClick={handleConfirmSubmit}
                          >
                            {submitting ? 'Submitting Ballot...' : 'Confirm & Cast Vote'}
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={submitting}
                            onClick={() => setConfirming(false)}
                          >
                            Change Selection
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </DashboardLayout>
  );
}
