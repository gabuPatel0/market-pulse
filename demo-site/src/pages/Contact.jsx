import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckIcon } from '../components/Icons';
import { identifyVisitor, trackEvent } from '../tracker/tracker';

const ROLLOUT_MILESTONES = [
  { week: 'Week 1', task: 'Chart of accounts, GSTIN config & SKU master import' },
  { week: 'Week 2', task: 'Opening balances, warehouse bins & user permissions' },
  { week: 'Week 3', task: 'Parallel voucher run & operator training session' },
  { week: 'Week 4', task: 'Production go-live & month-end reconciliation check' },
];

function Contact() {
  const [searchParams] = useSearchParams();
  const initialPlan = searchParams.get('plan') || 'Medium';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [plan, setPlan] = useState(initialPlan);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    setSubmitting(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      await identifyVisitor(normalizedEmail);
      await trackEvent('contact_form', {
        pageUrl: '/contact',
        email: normalizedEmail,
        throwOnError: true,
        metadata: {
          name: name.trim(),
          company: company.trim(),
          plan,
          message: message.trim(),
        },
      });
      setSubmitted(true);
    } catch (err) {
      setSubmitError(err?.message || 'Unable to submit enquiry right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
      <div className="lg:col-span-7 space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-[-0.02em] text-[#12181a]">
            Schedule an ERP walkthrough
          </h1>
          <p className="mt-2 text-base text-stone-600 leading-relaxed">
            Share your work email and team profile. A solution architect will prepare a tailored
            environment with your industry workflows.
          </p>
        </div>

        {submitted ? (
          <div
            role="status"
            className="rounded-xl border border-emerald-300 bg-emerald-50 p-6 space-y-2.5"
          >
            <div className="flex items-center gap-2 text-emerald-950 font-semibold">
              <CheckIcon className="h-5 w-5 text-emerald-700" />
              <span>Walkthrough request recorded</span>
            </div>
            <p className="text-sm text-emerald-900 leading-relaxed">
              Thank you, {name}. Your enquiry for the <span className="font-medium">{plan}</span>{' '}
              tier is logged and our specialists will contact{' '}
              <span className="font-medium">{email}</span>.
            </p>
            <button
              type="button"
              onClick={() => {
                setSubmitted(false);
                setMessage('');
              }}
              className="mt-2 text-xs font-semibold text-emerald-900 underline underline-offset-4"
            >
              Submit another enquiry
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="rounded-xl border border-stone-200 bg-white p-6 space-y-4"
          >
            {submitError && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
              >
                {submitError}
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="c-name" className="block text-sm font-medium text-stone-700">
                  Full name
                </label>
                <input
                  id="c-name"
                  type="text"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Priya Nair"
                  className="nova-input mt-1.5"
                />
              </div>

              <div>
                <label htmlFor="c-email" className="block text-sm font-medium text-stone-700">
                  Work email
                </label>
                <input
                  id="c-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="priya@acme.in"
                  className="nova-input mt-1.5"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="c-company" className="block text-sm font-medium text-stone-700">
                  Company name
                </label>
                <input
                  id="c-company"
                  type="text"
                  autoComplete="organization"
                  required
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Acme India Pvt Ltd"
                  className="nova-input mt-1.5"
                />
              </div>

              <div>
                <label htmlFor="c-plan" className="block text-sm font-medium text-stone-700">
                  Licensing tier
                </label>
                <select
                  id="c-plan"
                  value={plan}
                  onChange={(e) => setPlan(e.target.value)}
                  className="nova-input mt-1.5"
                >
                  <option value="Small">Small (₹50,000/yr)</option>
                  <option value="Medium">Medium (₹1,50,000/yr)</option>
                  <option value="Large">Large (₹4,00,000/yr)</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="c-msg" className="block text-sm font-medium text-stone-700">
                Requirements &amp; rollout notes
              </label>
              <textarea
                id="c-msg"
                rows={3}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Share entity count, warehouse locations, and target go-live quarter…"
                className="nova-input mt-1.5"
              />
            </div>

            <button type="submit" disabled={submitting} className="nova-btn-primary w-full">
              {submitting ? 'Submitting enquiry…' : 'Submit walkthrough request'}
            </button>
          </form>
        )}
      </div>

      <aside className="lg:col-span-5 rounded-xl border border-stone-200 bg-white p-6 space-y-5">
        <div>
          <h2 className="font-display text-base font-semibold text-[#12181a]">
            Standard 28-day onboarding path
          </h2>
          <p className="mt-1 text-xs text-stone-600">
            Structured migration from legacy accounting tools without stopping plant dispatch.
          </p>
        </div>

        <ol className="divide-y divide-stone-200 border-y border-stone-200 text-xs">
          {ROLLOUT_MILESTONES.map((item) => (
            <li key={item.week} className="py-3 flex items-start gap-3">
              <span className="shrink-0 rounded border border-teal-200 bg-teal-50 px-2 py-0.5 font-mono font-medium text-[#0c4a4a]">
                {item.week}
              </span>
              <span className="text-stone-700 leading-relaxed">{item.task}</span>
            </li>
          ))}
        </ol>

        <p className="text-xs text-stone-500">
          Direct walkthrough enquiries create attributed contact activity inside MarketPulse when
          your work email matches an active CRM contact.
        </p>
      </aside>
    </div>
  );
}

export default Contact;
