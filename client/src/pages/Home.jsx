import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Cpu,
  FileSearch,
  Link2,
  Lock,
  Shield,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import PublicLayout from '../layouts/PublicLayout';
import Button from '../components/common/Button';
import FeatureCard from '../components/cards/FeatureCard';
import SystemStatusCard from '../components/cards/SystemStatusCard';
import { HOW_IT_WORKS_STEPS, PLATFORM_FEATURES } from '../utils/sampleData';

const ICON_MAP = {
  UserCheck,
  Lock,
  Link2,
  Cpu,
  BarChart3,
  FileSearch,
};

export default function Home() {
  return (
    <PublicLayout>
      {/* Hero Section */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
              <Shield className="h-3.5 w-3.5" />
              <span>Academic Electronic Voting Platform</span>
            </div>

            <h1 className="mt-5 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl lg:text-5xl">
              Secure, verifiable digital elections built on cryptographic trust.
            </h1>

            <p className="mt-5 text-base leading-relaxed text-slate-600 sm:text-lg">
              SecureBallot is a modular electronic voting system designed for academic
              environments. It combines a clean web interface, privacy-aware ballot storage,
              and independent C++ SHA-256 hash-chain verification.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Button to="/register" variant="primary" size="lg">
                Get Started
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button href="#how-it-works" variant="secondary" size="lg">
                Learn More
              </Button>
            </div>

            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-blue-700" />
                One Vote Per Eligible Voter
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-blue-700" />
                SHA-256 Hash-Chain Integrity
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-blue-700" />
                Independent C++ Verification
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Live Backend & Database Health Check (Milestone 1 Integration) */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <SystemStatusCard />
      </section>

      {/* Feature Cards */}
      <section className="border-t border-slate-200 bg-slate-50 py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              Core Platform Capabilities
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
              Every layer of SecureBallot is structured to protect voter privacy while
              maintaining end-to-end auditability.
            </p>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {PLATFORM_FEATURES.map((feature) => (
              <FeatureCard
                key={feature.id}
                title={feature.title}
                description={feature.description}
                icon={ICON_MAP[feature.iconName]}
              />
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="border-t border-slate-200 bg-white py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">How It Works</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
              A straightforward four-stage workflow from voter verification to independent
              integrity auditing.
            </p>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {HOW_IT_WORKS_STEPS.map((item) => (
              <div
                key={item.step}
                className="rounded-xl border border-slate-200 bg-slate-50 p-5"
              >
                <span className="inline-block rounded-md bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white">
                  Step {item.step}
                </span>
                <h3 className="mt-4 text-base font-semibold text-slate-900">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Security & Transparency */}
      <section className="border-t border-slate-200 bg-slate-900 py-14 text-white">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-8 lg:grid-cols-2">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-slate-700 bg-slate-800 px-3 py-1 text-xs font-medium text-blue-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Security &amp; Transparency</span>
              </div>
              <h2 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
                Designed to make tampering mathematically visible.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
                Instead of relying solely on database trust, SecureBallot separates voter
                eligibility from ballot content and links every cast ballot in a SHA-256
                hash chain verified by an independent C++ tool.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-800 bg-slate-800/60 p-5">
                <h3 className="text-sm font-semibold text-white">Privacy-Aware Storage</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                  Voter participation flags are stored independently of ballot selections.
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-800/60 p-5">
                <h3 className="text-sm font-semibold text-white">Immutable Audit Trail</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                  Any alteration to a historical ballot invalidates all subsequent hashes.
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-800/60 p-5">
                <h3 className="text-sm font-semibold text-white">Role-Based Access</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                  Dedicated portals for election administrators and verified voters.
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-800/60 p-5">
                <h3 className="text-sm font-semibold text-white">Offline C++ Verification</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                  Independent verification binary compiled with MinGW G++ 6.3.0.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}

