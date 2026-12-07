import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRightIcon, CheckIcon, DownloadIcon } from '../components/Icons';
import { trackEvent } from '../tracker/tracker';

const MODULES = [
  {
    name: 'Finance & GST Ledger',
    scope: 'Core in all tiers',
    summary:
      'General ledger, e-invoicing with IRN sync, TDS/GST returns, and consolidated multi-branch reporting.',
    points: [
      'Multi-branch trial balances',
      'Automated bank feed matching',
      'Audit-locked journal vouchers',
    ],
  },
  {
    name: 'Supply Chain & Warehousing',
    scope: 'Included in Medium+',
    summary:
      'Procurement workflows, multi-godown stock visibility, three-way PO matching, and dispatch tracking.',
    points: [
      'Vendor RFQs & PO approvals',
      'Batch & serial traceability',
      'Automated reorder thresholds',
    ],
  },
  {
    name: 'Workforce & Statutory Payroll',
    scope: 'Included in Medium+',
    summary:
      'Biometric shift attendance, PF/ESI deductions, salary registers, and department cost allocation.',
    points: [
      'Monthly automated pay runs',
      'Leave & reimbursement approvals',
      'Department cost center sync',
    ],
  },
  {
    name: 'Manufacturing & Shop Floor',
    scope: 'Included in Large',
    summary:
      'Multi-level Bills of Materials, machine capacity routing, work orders, and production variance costing.',
    points: [
      'Multi-level BOM revisions',
      'Shift work-order scheduling',
      'Scrap & yield variance ledger',
    ],
  },
];

const PIPELINE_MATRIX = [
  {
    workflow: 'Procure-to-Pay',
    trigger: 'Reorder threshold or approved RFQ',
    record: 'Purchase Order -> GRN -> Vendor Bill',
    ledger: 'Credits AP, updates weighted-avg inventory',
  },
  {
    workflow: 'Order-to-Cash',
    trigger: 'Sales dispatch confirmation',
    record: 'Delivery Challan -> GST E-Invoice',
    ledger: 'Posts AR, CGST/SGST/IGST liability & COGS',
  },
  {
    workflow: 'Make-to-Stock',
    trigger: 'Production work order release',
    record: 'Material Issue -> Floor Output',
    ledger: 'Transfers raw stock to WIP and finished SKU',
  },
];

function Products() {
  const [downloaded, setDownloaded] = useState(false);

  useEffect(() => {
    trackEvent('product_visit', { pageUrl: '/products' });
  }, []);

  const handleBrochureDownload = () => {
    trackEvent('brochure_download', {
      pageUrl: '/products',
      metadata: { asset: 'NovaERP-Product-Brochure.pdf' },
    });

    const content = [
      'NovaERP Product Architecture & Licensing Overview',
      'Modules: Finance & GST Ledger, Supply Chain & Warehousing, Workforce & Payroll, Manufacturing',
      'Annual Plans (INR): Small ₹50,000 | Medium ₹1,50,000 | Large ₹4,00,000',
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'NovaERP-Product-Brochure.txt';
    anchor.click();
    URL.revokeObjectURL(url);

    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 4500);
  };

  return (
    <div className="space-y-12">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between border-b border-stone-200 pb-8">
        <div className="max-w-2xl">
          <h1 className="font-display text-3xl font-bold tracking-[-0.02em] text-[#12181a] sm:text-4xl">
            ERP modules built on one shared ledger
          </h1>
          <p className="mt-2.5 text-base text-stone-600 leading-relaxed">
            Activate Finance &amp; GST today and enable Supply Chain, Payroll, or Shop-Floor BOM
            workflows without re-implementing master data.
          </p>
        </div>

        <button
          type="button"
          onClick={handleBrochureDownload}
          className="nova-btn-primary shrink-0 self-start sm:self-auto"
        >
          <DownloadIcon className="h-4 w-4" />
          <span>Download Product Brochure</span>
        </button>
      </div>

      <div role="status" aria-live="polite">
        {downloaded && (
          <div className="flex items-center gap-2.5 rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-950">
            <CheckIcon className="h-4 w-4 text-emerald-700 shrink-0" />
            <span>
              Specification brochure downloaded. Inspect module scope details below or compare INR
              plans.
            </span>
          </div>
        )}
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        {MODULES.map((mod) => (
          <section
            key={mod.name}
            className="rounded-xl border border-stone-200 bg-white p-6 flex flex-col justify-between space-y-4"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-semibold text-[#12181a]">{mod.name}</h2>
                <span className="rounded border border-stone-200 bg-stone-50 px-2 py-0.5 text-[11px] font-medium text-stone-700">
                  {mod.scope}
                </span>
              </div>
              <p className="text-sm text-stone-600 leading-relaxed">{mod.summary}</p>
            </div>
            <ul className="space-y-1.5 border-t border-stone-100 pt-3 text-sm text-stone-700">
              {mod.points.map((pt) => (
                <li key={pt} className="flex items-center gap-2">
                  <CheckIcon className="h-3.5 w-3.5 text-[#0f5c5c] shrink-0" />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <section className="rounded-xl border border-stone-200 bg-white overflow-hidden">
        <div className="border-b border-stone-200 px-6 py-4">
          <h2 className="font-display text-base font-semibold text-[#12181a]">
            Cross-module posting architecture
          </h2>
          <p className="mt-0.5 text-xs text-stone-600">
            Every operational document generates an auditable ledger entry automatically.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-50 text-[11px] font-semibold uppercase tracking-[0.04em] text-stone-500">
                <th className="px-6 py-3">Process</th>
                <th className="px-6 py-3">Operational trigger</th>
                <th className="px-6 py-3">Document chain</th>
                <th className="px-6 py-3">General ledger impact</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200">
              {PIPELINE_MATRIX.map((row) => (
                <tr key={row.workflow}>
                  <td className="px-6 py-3.5 font-medium text-[#12181a]">{row.workflow}</td>
                  <td className="px-6 py-3.5 text-stone-600">{row.trigger}</td>
                  <td className="px-6 py-3.5 font-mono text-xs text-[#0c4a4a]">{row.record}</td>
                  <td className="px-6 py-3.5 text-stone-700">{row.ledger}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="flex items-center justify-between border-t border-stone-200 pt-6">
        <p className="text-sm text-stone-600">
          Need annual pricing for your organization headcount?
        </p>
        <Link
          to="/pricing"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0c4a4a] hover:underline"
        >
          <span>Compare INR plans</span>
          <ArrowRightIcon className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}

export default Products;
