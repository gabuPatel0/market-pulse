import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CheckIcon } from '../components/Icons';
import { trackEvent } from '../tracker/tracker';

const PLANS = [
  {
    name: 'Small',
    price: '₹50,000',
    period: 'per year',
    range: '1–49 employees',
    summary: 'Core GST ledger and invoicing for emerging finance teams.',
    features: [
      'Finance & GST ledger module',
      'Up to 15 named operators',
      'Email & onboarding support',
    ],
    highlighted: false,
  },
  {
    name: 'Medium',
    price: '₹1,50,000',
    period: 'per year',
    range: '50–249 employees',
    summary: 'Connected finance, warehousing, and statutory payroll for growing plants.',
    features: [
      'Finance, Supply Chain & Payroll',
      'Up to 75 named operators',
      'Multi-warehouse & priority SLA',
    ],
    highlighted: true,
  },
  {
    name: 'Large',
    price: '₹4,00,000',
    period: 'per year',
    range: '250+ employees',
    summary: 'Full multi-plant suite with BOM manufacturing and dedicated rollout support.',
    features: [
      'Full suite including Manufacturing',
      'Unlimited named operators',
      'Dedicated implementation engineer',
    ],
    highlighted: false,
  },
];

const MATRIX_ROWS = [
  { label: 'Annual INR license', small: '₹50,000', medium: '₹1,50,000', large: '₹4,00,000' },
  {
    label: 'Eligible company size',
    small: '1–49 staff',
    medium: '50–249 staff',
    large: '250+ staff',
  },
  { label: 'Named operator seats', small: 'Up to 15', medium: 'Up to 75', large: 'Unlimited' },
  { label: 'Finance & GST e-invoicing', small: 'Included', medium: 'Included', large: 'Included' },
  {
    label: 'Supply chain & warehousing',
    small: '—',
    medium: 'Up to 10 sites',
    large: 'Unlimited sites',
  },
  { label: 'Workforce & PF/ESI payroll', small: '—', medium: 'Included', large: 'Included' },
  { label: 'Multi-level BOM manufacturing', small: '—', medium: '—', large: 'Included' },
  {
    label: 'Support response SLA',
    small: 'Next business day',
    medium: '4 business hours',
    large: '1 hr + dedicated lead',
  },
];

function Pricing() {
  useEffect(() => {
    trackEvent('pricing_visit', { pageUrl: '/pricing' });
  }, []);

  return (
    <div className="space-y-12">
      <div className="max-w-2xl">
        <h1 className="font-display text-3xl font-bold tracking-[-0.02em] text-[#12181a] sm:text-4xl">
          Transparent annual INR licensing
        </h1>
        <p className="mt-2.5 text-base text-stone-600 leading-relaxed">
          Predictable tiers aligned to organization headcount, with statutory GST updates included
          and zero surprise per-module surcharges.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {PLANS.map((plan) => (
          <section
            key={plan.name}
            className={`rounded-xl border bg-white p-6 flex flex-col justify-between ${
              plan.highlighted
                ? 'border-[#0f5c5c] ring-1 ring-[#0f5c5c] shadow-[0_6px_20px_rgba(15,92,92,0.08)]'
                : 'border-stone-200'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-semibold text-[#12181a]">{plan.name}</h2>
                <span className="rounded border border-stone-200 bg-stone-50 px-2 py-0.5 text-xs font-medium tabular-nums text-stone-700">
                  {plan.range}
                </span>
              </div>
              <p className="mt-2 text-xs text-stone-600 leading-relaxed">{plan.summary}</p>
              <div className="mt-5 flex items-baseline gap-1.5">
                <span className="font-display text-3xl font-bold tabular-nums tracking-[-0.02em] text-[#12181a]">
                  {plan.price}
                </span>
                <span className="text-xs text-stone-500">{plan.period}</span>
              </div>

              <ul className="mt-6 space-y-2.5 border-t border-stone-100 pt-5 text-sm text-stone-700">
                {plan.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-2">
                    <CheckIcon className="h-4 w-4 text-[#0f5c5c] mt-0.5 shrink-0" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Link
              to={`/contact?plan=${encodeURIComponent(plan.name)}`}
              className={`mt-8 flex w-full items-center justify-center rounded-lg px-4 py-2.5 text-sm font-medium transition-colors ${
                plan.highlighted
                  ? 'bg-[#0f5c5c] text-white hover:bg-[#0c4a4a]'
                  : 'border border-stone-300 bg-white text-[#12181a] hover:bg-stone-50'
              }`}
            >
              Request {plan.name} Demo
            </Link>
          </section>
        ))}
      </div>

      <section className="rounded-xl border border-stone-200 bg-white overflow-hidden">
        <div className="border-b border-stone-200 px-6 py-4">
          <h2 className="font-display text-base font-semibold text-[#12181a]">
            Capabilities &amp; SLA comparison
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-50 text-[11px] font-semibold uppercase tracking-[0.04em] text-stone-500">
                <th className="px-6 py-3">Specification</th>
                <th className="px-6 py-3">Small</th>
                <th className="px-6 py-3 text-[#0c4a4a]">Medium</th>
                <th className="px-6 py-3">Large</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200">
              {MATRIX_ROWS.map((row) => (
                <tr key={row.label}>
                  <td className="px-6 py-3 font-medium text-[#12181a]">{row.label}</td>
                  <td className="px-6 py-3 tabular-nums text-stone-600">{row.small}</td>
                  <td className="px-6 py-3 tabular-nums font-medium text-[#12181a] bg-teal-50/40">
                    {row.medium}
                  </td>
                  <td className="px-6 py-3 tabular-nums text-stone-600">{row.large}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default Pricing;
