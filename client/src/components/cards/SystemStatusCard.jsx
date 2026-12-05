import {
  Activity,
  Database,
  Monitor,
  RefreshCw,
  Server,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { useSystemHealth } from '../../hooks/useSystemHealth';
import StatusBadge from '../common/StatusBadge';

export default function SystemStatusCard() {
  const { health, loading, error, lastChecked, checkHealth } = useSystemHealth();

  const backendOnline = Boolean(health && health.success);
  const dbConnected = Boolean(health?.database?.connected);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-blue-700 uppercase">
            <Activity className="h-4 w-4" />
            <span>Live System Diagnostics</span>
          </div>
          <h2 className="mt-1 text-xl font-semibold text-slate-900">
            Platform Connectivity Status
          </h2>
        </div>

        <div className="flex items-center gap-3">
          {lastChecked && (
            <span className="text-xs text-slate-500">Last checked: {lastChecked}</span>
          )}
          <button
            type="button"
            onClick={checkHealth}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-medium">Backend connection failed</p>
            <p className="mt-0.5 text-rose-700">
              {error}. Ensure the Express server is running on port 5000.
            </p>
          </div>
        </div>
      )}

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <Monitor className="h-4 w-4 text-blue-700" />
              <span>Frontend Client</span>
            </div>
            <StatusBadge label="Online" tone="success" icon={CheckCircle2} />
          </div>
          <p className="mt-3 text-xs text-slate-500">
            React + Vite application communicating via Axios.
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <Server className="h-4 w-4 text-blue-700" />
              <span>Backend API</span>
            </div>
            <StatusBadge
              label={loading ? 'Checking...' : backendOnline ? 'Online' : 'Offline'}
              tone={backendOnline ? 'success' : 'danger'}
              icon={backendOnline ? CheckCircle2 : AlertCircle}
            />
          </div>
          <p className="mt-3 text-xs text-slate-500">
            {backendOnline
              ? `${health.service} (${health.environment}) — Uptime: ${health.uptimeSeconds}s`
              : 'GET /api/health did not respond.'}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <Database className="h-4 w-4 text-blue-700" />
              <span>MongoDB Database</span>
            </div>
            <StatusBadge
              label={
                loading
                  ? 'Checking...'
                  : dbConnected
                    ? 'Connected'
                    : health?.database?.status || 'Disconnected'
              }
              tone={dbConnected ? 'success' : 'danger'}
              icon={dbConnected ? CheckCircle2 : AlertCircle}
            />
          </div>
          <p className="mt-3 text-xs text-slate-500">
            {dbConnected
              ? `Database "${health.database.name}" connected on ${health.database.host}`
              : 'Waiting for MongoDB connection (mongodb://127.0.0.1:27017/secureballot).'}
          </p>
        </div>
      </div>
    </div>
  );
}

