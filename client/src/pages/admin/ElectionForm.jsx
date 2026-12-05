import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, Save } from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/common/PageHeader';
import Button from '../../components/common/Button';
import { createElection, fetchElectionById, updateElection } from '../../services/api';
import { ADMIN_NAV_ITEMS, toDateTimeLocalInput } from '../../utils/adminNav';

export default function ElectionForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!isEdit) return;
    let active = true;

    fetchElectionById(id)
      .then((res) => {
        if (!active) return;
        const e = res.election;
        setTitle(e.title || '');
        setDescription(e.description || '');
        setStartDate(toDateTimeLocalInput(e.startDate));
        setEndDate(toDateTimeLocalInput(e.endDate));
      })
      .catch((err) => {
        if (!active) return;
        setError(err.response?.data?.message || 'Failed to load election.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, isEdit]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (title.trim().length < 3) {
      setError('Election title must be at least 3 characters.');
      return;
    }

    if (!startDate || !endDate) {
      setError('Both start and end dates are required.');
      return;
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    if (end <= start) {
      setError('End date and time must be strictly after start date and time.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        startDate: start.toISOString(),
        endDate: end.toISOString(),
      };

      if (isEdit) {
        const res = await updateElection(id, payload);
        setSuccess(res.message || 'Election updated successfully.');
        setTimeout(() => navigate(`/admin/elections/${id}`), 700);
      } else {
        const res = await createElection(payload);
        setSuccess('Election created as draft.');
        setTimeout(() => navigate(`/admin/elections/${res.election._id}`), 700);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save election.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout roleLabel="Admin Portal" navItems={ADMIN_NAV_ITEMS}>
      <PageHeader
        title={isEdit ? 'Edit Election' : 'Create New Election'}
        subtitle={
          isEdit
            ? 'Update details for a draft or scheduled election.'
            : 'New elections start in draft status so you can add candidates before scheduling.'
        }
        actions={
          <Button to="/admin/elections" variant="secondary">
            <ArrowLeft className="h-4 w-4" />
            Back to Elections
          </Button>
        }
      />

      <div className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        {error && (
          <div className="mb-5 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="mb-5 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {loading ? (
          <p className="text-sm text-slate-500">Loading election details...</p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="election-title"
                className="block text-sm font-medium text-slate-700"
              >
                Election Title
              </label>
              <input
                id="election-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Student Council General Election 2026"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="election-description"
                className="block text-sm font-medium text-slate-700"
              >
                Description
              </label>
              <textarea
                id="election-description"
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the purpose, eligibility scope, and positions..."
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="election-start"
                  className="block text-sm font-medium text-slate-700"
                >
                  Start Date &amp; Time
                </label>
                <input
                  id="election-start"
                  type="datetime-local"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="election-end"
                  className="block text-sm font-medium text-slate-700"
                >
                  End Date &amp; Time
                </label>
                <input
                  id="election-end"
                  type="datetime-local"
                  required
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
              <Button to="/admin/elections" variant="secondary">
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={submitting}>
                <Save className="h-4 w-4" />
                {submitting
                  ? 'Saving...'
                  : isEdit
                    ? 'Save Changes'
                    : 'Create Draft Election'}
              </Button>
            </div>
          </form>
        )}
      </div>
    </DashboardLayout>
  );
}

