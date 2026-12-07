import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRightIcon, CheckIcon } from '../components/Icons';
import { trackEvent } from '../tracker/tracker';

const LEDGER_SPECS = [
  {
    subsystem: 'Finance & Statutory Ledger',
    capability: 'GSTR-1/3B reconciliation, TDS deductions, and multi-entity INR trial balance',
    cadence: 'Real-time posting',
  },
  {
    subsystem: 'Inventory & Procurement',
    capability: 'Warehouse bin levels, reorder thresholds, vendor PO approvals, and GRN matching',
    cadence: 'Sub-minute sync',
  },
  {
    subsystem: 'Production & BOM Costing',
    capability: 'Multi-level Bills of Materials, work-order routing, and scrap variance ledger',
    cadence: 'Per shift batch',
  },
  {
    subsystem: 'Workforce & Payroll',
    capability: 'Shift attendance, PF/ESI statutory schedules, and department cost centers',
    cadence: 'Monthly automated',
  },
];

const BENCHMARK_PROOF = [
  { metric: 'Month-end close', value: '3.2 days', note: 'Across multi-GSTIN entities' },
  { metric: 'Annual base license', value: '₹50,000', note: 'Transparent headcount tiers' },
  { metric: 'Rollout horizon', value: '28 days', note: 'Structured COA & SKU migration' },
];

function Home() {
  useEffect(() => {
    trackEvent('homepage_visit', { pageUrl: '/' });
  }, []);

  return (
    <div className="space-y-16">
      <section className="grid gap-10 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-7 space-y-6">
          <h1 className="font-display text-4xl font-bold tracking-[-0.025em] text-[#12181a] sm:text-5xl leading-[1.08] text-balance">
            Financial ledger, inventory, and shop-floor ERP built for Indian operators.
          </h1>
          <p className="max-w-[62ch] text-base sm:text-lg text-stone-600 leading-relaxed">
            NovaERP replaces disconnected tally sheets, warehouse trackers, and manual payroll
            spreadsheets with one auditable ledger priced cleanly in INR.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link to="/pricing" className="nova-btn-primary">
              <span>Compare INR plans</span>
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
            <Link to="/products" className="nova-btn-secondary">
              Inspect architecture
            </Link>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-stone-200 bg-white overflow-hidden shadow-[0_1px_3px_rgba(18,24,26,0.05)]">
          <div className="flex items-center justify-between border-b border-stone-200 bg-stone-50 px-4 py-2.5 text-xs">
            <span className="font-semibold text-[#12181a]">Unified Sub-Ledger Status</span>
            <span className="font-mono text-[11px] text-[#0c4a4a]">FY 2026-27 · INR</span>
          </div>
          <div className="divide-y divide-stone-200">
            {LEDGER_SPECS.map((row) => (
              <div key={row.subsystem} className="px-4 py-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#12181a]">{row.subsystem}</p>
                  <p className="mt-0.5 text-xs text-stone-600 leading-snug">{row.capability}</p>
                </div>
                <span className="shrink-0 rounded border border-teal-200 bg-teal-50 px-2 py-0.5 font-mono text-[10px] font-medium text-[#0c4a4a]">
                  {row.cadence}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-stone-200 py-8 grid gap-6 sm:grid-cols-3">
        {BENCHMARK_PROOF.map((item) => (
          <div key={item.metric} className="space-y-1">
            <p className="text-xs font-medium text-stone-500">{item.metric}</p>
            <p className="font-display text-2xl font-bold tabular-nums tracking-[-0.02em] text-[#12181a]">
              {item.value}
            </p>
            <p className="text-xs text-stone-600">{item.note}</p>
          </div>
        ))}
      </section>

      <section className="space-y-6">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#12181a]">
            Designed around statutory compliance and plant-floor accuracy
          </h2>
          <p className="mt-2 text-sm text-stone-600 leading-relaxed">
            Every purchase order, stock transfer, and journal voucher reconciles against one chart
            of accounts so finance teams close books without spreadsheet exports.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-3">
          <div className="rounded-xl border border-stone-200 bg-white p-6 space-y-2.5">
            <div className="flex items-center gap-2 text-[#0c4a4a]">
              <CheckIcon className="h-4 w-4 shrink-0" />
              <h3 className="text-base font-semibold text-[#12181a]">GST-native accounting</h3>
            </div>
            <p className="text-sm text-stone-600 leading-relaxed">
              IRN generation, HSN summaries, TDS ledgers, and multi-branch trial balances out of the
              box.
            </p>
          </div>

          <div className="rounded-xl border border-stone-200 bg-white p-6 space-y-2.5">
            <div className="flex items-center gap-2 text-[#0c4a4a]">
              <CheckIcon className="h-4 w-4 shrink-0" />
              <h3 className="text-base font-semibold text-[#12181a]">
                Batch &amp; warehouse control
              </h3>
            </div>
            <p className="text-sm text-stone-600 leading-relaxed">
              Live bin inventory, vendor RFQ workflows, three-way invoice matching, and automatic
              reorder triggers.
            </p>
          </div>

          <div className="rounded-xl border border-stone-200 bg-white p-6 space-y-2.5">
            <div className="flex items-center gap-2 text-[#0c4a4a]">
              <CheckIcon className="h-4 w-4 shrink-0" />
              <h3 className="text-base font-semibold text-[#12181a]">Predictable INR seats</h3>
            </div>
            <p className="text-sm text-stone-600 leading-relaxed">
              Annual licensing matched cleanly to team headcount across Small, Medium, and Large
              deployments.
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-xl bg-[#0a3335] px-6 py-8 sm:px-10 text-white flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-xl">
          <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-[-0.015em]">
            Evaluate NovaERP against your chart of accounts
          </h2>
          <p className="mt-1.5 text-sm text-teal-100 leading-relaxed">
            Book a 30-minute technical walkthrough tailored to your entity count and module scope.
          </p>
        </div>
        <Link
          to="/contact"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-[#0a3335] hover:bg-teal-50 shrink-0 transition-colors"
        >
          <span>Request a walkthrough</span>
          <ArrowRightIcon className="h-4 w-4" />
        </Link>
      </section>
    </div>
  );
}

export default Home;
