import { Calendar, Users, CheckCircle2, Clock } from 'lucide-react';
import StatusBadge from '../common/StatusBadge';
import Button from '../common/Button';

const STATUS_TONE = {
  Active: 'success',
  Upcoming: 'info',
  Completed: 'neutral',
};

export default function ElectionCard({ election, actionLabel, onAction, showVoteState = false }) {
  const tone = STATUS_TONE[election.status] || 'neutral';

  return (
    <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-blue-700">{election.department}</span>
          <StatusBadge label={election.status} tone={tone} />
        </div>

        <h3 className="mt-2.5 text-base font-semibold text-slate-900">{election.title}</h3>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{election.description}</p>

        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-slate-400" />
            {election.startDate} – {election.endDate}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-slate-400" />
            {election.candidatesCount} Candidates
          </span>
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
        {showVoteState ? (
          election.voted ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              Ballot Submitted
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
              <Clock className="h-4 w-4" />
              {election.status === 'Upcoming' ? 'Opens Soon' : 'Not Voted Yet'}
            </span>
          )
        ) : (
          <span className="text-xs font-medium text-slate-500">
            Turnout: <strong className="text-slate-800">{election.turnout}</strong>
          </span>
        )}

        {actionLabel && (
          <Button
            variant={election.status === 'Active' && !election.voted ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => onAction?.(election)}
          >
            {actionLabel}
          </Button>
        )}
      </div>
    </div>
  );
}

