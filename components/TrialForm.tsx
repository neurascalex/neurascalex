import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { trackEvent } from '../lib/nsxSite';
import { requestTrial } from '../services/trialService';
import type { TrialRequest } from '../services/trialService';

const COUNTRIES = [
  { value: 'UK', label: 'United Kingdom' },
  { value: 'Ireland', label: 'Ireland' },
  { value: 'EU', label: 'European Union' },
  { value: 'US', label: 'United States' },
  { value: 'Other', label: 'Other' },
];

const GOALS = [
  { value: 'admin', label: 'Reduce routine admin queries (fees, booking, location, availability)' },
  { value: 'orientation', label: 'Improve patient orientation before first visit (what to expect, how you work)' },
  { value: 'education', label: 'Scale education in my voice (conditions, approach, resources)' },
  { value: 'pathway', label: 'Qualify enquiries / route to the right pathway (private/NHS/programme)' },
  { value: 'enrolment', label: 'Support programme or membership enrolment' },
  { value: 'reputation', label: 'Reduce misinformation / protect reputation online' },
  { value: 'other', label: 'Other (tell us below)' },
];

const DEPLOYMENTS = [
  { value: 'website', label: 'My existing website (embed)' },
  { value: 'link', label: 'Link-only (share via LinkedIn / QR / email)' },
  { value: 'both', label: 'Both' },
  { value: 'not-sure', label: 'Not sure yet' },
];

const STEP_LABELS = ['About you', 'Goals and deployment'];

const INITIAL: TrialRequest = {
  firstName: '',
  lastName: '',
  personalEmailId: '',
  speciality: '',
  personalWebsiteUrl: '',
  linkedInUrl: '',
  phoneNumber: '',
  country: 'UK',
  primaryGoal: '',
  deploymentPreference: '',
  message: '',
};

const Req = () => (
  <span className="req" aria-hidden="true">
    *
  </span>
);
const Optional = () => <span className="small">(optional)</span>;

const TrialForm = () => {
  const navigate = useNavigate();
  const formRef = useRef<HTMLFormElement>(null);
  const [step, setStep] = useState(1);
  const [values, setValues] = useState<TrialRequest>(INITIAL);
  const [consent, setConsent] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const started = useRef(false);
  const stepRef = useRef<HTMLFieldSetElement>(null);
  const shownStep = useRef(1);

  // Move focus to the first field when the step actually changes (not on first paint).
  useEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    stepRef.current?.querySelector<HTMLElement>('input:not([tabindex="-1"]),select,textarea')?.focus();
  }, [step]);

  const set = (key: keyof TrialRequest) => (event: { target: { value: string } }) => {
    if (!started.current) {
      started.current = true;
      trackEvent('form_start', { form_type: 'trial' });
    }
    setValues((previous) => ({ ...previous, [key]: event.target.value }));
  };

  const stepIsValid = () => {
    const fields = stepRef.current?.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('input,select,textarea');
    if (!fields) return true;
    for (const field of Array.from(fields)) {
      if (!field.reportValidity()) return false;
    }
    return true;
  };

  const next = () => {
    if (!stepIsValid()) return;
    setStep(2);
    trackEvent('form_step', { form_type: 'trial', step: '2' });
  };

  const emailHref = () => {
    const lines = Object.entries(values)
      .filter(([, value]) => value)
      .map(([key, value]) => `${key}: ${value}`);
    const subject = `Ask Page preview request — ${values.firstName} ${values.lastName}`.trim();
    return `mailto:info@neurascalex.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`Ask Page preview request\n\n${lines.join('\n')}`)}`;
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (sending || !stepIsValid()) return;
    // Hidden honeypot filled in: pretend it worked and send nothing.
    if (honeypot.trim()) {
      navigate('/thank-you/');
      return;
    }
    setSending(true);
    setFailed(null);
    try {
      const sent = await requestTrial(values);
      trackEvent(
        'generate_lead',
        { form_type: 'trial', speciality: sent.speciality, goal: sent.primaryGoal },
        () => navigate('/thank-you/'),
      );
    } catch {
      setSending(false);
      setFailed('We could not confirm your request was received.');
      trackEvent('lead_email_fallback', { form_type: 'trial' });
    }
  };

  return (
    <form ref={formRef} onSubmit={submit}>
      <div className="form-progress" aria-live="polite">
        Step {step} of {STEP_LABELS.length} · {STEP_LABELS[step - 1]}
      </div>

      <fieldset ref={step === 1 ? stepRef : undefined} hidden={step !== 1} disabled={step !== 1}>
        <legend className="sr-only">About you</legend>
        <div className="field-row">
          <div>
            <label htmlFor="firstName">
              First name <Req />
            </label>
            <input className="input" id="firstName" name="firstName" type="text" maxLength={100} placeholder="e.g. Sarah" autoComplete="given-name" required value={values.firstName} onChange={set('firstName')} />
          </div>
          <div>
            <label htmlFor="lastName">
              Last name <Req />
            </label>
            <input className="input" id="lastName" name="lastName" type="text" maxLength={100} placeholder="e.g. Chen" autoComplete="family-name" required value={values.lastName} onChange={set('lastName')} />
          </div>
        </div>
        <div>
          <label htmlFor="personalEmailId">
            Work email <Req />
          </label>
          <input className="input" id="personalEmailId" name="personalEmailId" type="email" maxLength={200} placeholder="you@yourpractice.co.uk" autoComplete="email" required value={values.personalEmailId} onChange={set('personalEmailId')} />
        </div>
        <div className="field-row">
          <div>
            <label htmlFor="speciality">
              Role / speciality <Req />
            </label>
            <input className="input" id="speciality" name="speciality" type="text" maxLength={200} placeholder="e.g. Pain medicine, GP, Therapist" required value={values.speciality} onChange={set('speciality')} />
          </div>
          <div>
            <label htmlFor="country">
              Country / primary location <Req />
            </label>
            <select className="input" id="country" name="country" required value={values.country} onChange={set('country')}>
              {COUNTRIES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="personalWebsiteUrl">
            Website / clinic page <Optional />
          </label>
          <input className="input" id="personalWebsiteUrl" name="personalWebsiteUrl" type="text" maxLength={200} placeholder="yourpractice.co.uk" autoComplete="url" value={values.personalWebsiteUrl} onChange={set('personalWebsiteUrl')} />
        </div>
        <div className="field-row">
          <div>
            <label htmlFor="linkedInUrl">
              LinkedIn profile URL <Optional />
            </label>
            <input className="input" id="linkedInUrl" name="linkedInUrl" type="text" maxLength={200} placeholder="linkedin.com/in/…" value={values.linkedInUrl} onChange={set('linkedInUrl')} />
          </div>
          <div>
            <label htmlFor="phoneNumber">
              Phone <Optional />
            </label>
            <input className="input" id="phoneNumber" name="phoneNumber" type="tel" maxLength={40} placeholder="07…" autoComplete="tel" value={values.phoneNumber} onChange={set('phoneNumber')} />
          </div>
        </div>
        <div className="hp" aria-hidden="true">
          <label htmlFor="company_website">Leave this empty</label>
          <input id="company_website" name="company_website" type="text" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(event) => setHoneypot(event.target.value)} />
        </div>
        <button type="button" className="btn" onClick={next}>
          Continue <span aria-hidden="true">→</span>
        </button>
      </fieldset>

      <fieldset ref={step === 2 ? stepRef : undefined} hidden={step !== 2} disabled={step !== 2}>
        <legend className="sr-only">Goals and deployment</legend>
        <div>
          <label htmlFor="primaryGoal">
            Primary goal <Req />
          </label>
          <select className="input" id="primaryGoal" name="primaryGoal" required value={values.primaryGoal} onChange={set('primaryGoal')}>
            <option value="">Please choose</option>
            {GOALS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="deploymentPreference">
            Where do you want to deploy first? <Req />
          </label>
          <select className="input" id="deploymentPreference" name="deploymentPreference" required value={values.deploymentPreference} onChange={set('deploymentPreference')}>
            <option value="">Please choose</option>
            {DEPLOYMENTS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="message">
            Anything we should know? <Optional />
          </label>
          <textarea className="input" id="message" name="message" maxLength={2000} placeholder="What do people ask you repeatedly? Any boundaries you want enforced? Key links or PDFs?" value={values.message} onChange={set('message')} />
        </div>
        <label className="checkbox">
          <input type="checkbox" name="consent" required checked={consent} onChange={(event) => setConsent(event.target.checked)} />{' '}
          <span>
            NeuraScaleX can use these details and my public website or content to prepare my request and contact me about it. I’ve read the{' '}
            <a href="/privacy-policy/" target="_blank" rel="noopener">
              Privacy &amp; Cookie Policy
            </a>
            . <Req />
          </span>
        </label>
        <p className="small">Please don’t include any patient information.</p>
        <div className="actions" style={{ marginTop: 0 }}>
          <button type="button" className="btn secondary" onClick={() => setStep(1)}>
            Back
          </button>
          <button type="submit" className="btn" disabled={sending}>
            {sending ? 'Sending…' : 'See my Ask Page'}
          </button>
        </div>
      </fieldset>

      {failed && (
        <div className="form-result result" role="alert">
          <p>
            <strong>{failed}</strong> Your details are still in the form. Send them to us by email instead and we'll reply within one working day.
          </p>
          <div className="actions">
            <a className="btn" href={emailHref()}>
              Email my request
            </a>
            <button type="button" className="btn secondary" onClick={() => formRef.current?.requestSubmit()}>
              Try again
            </button>
          </div>
        </div>
      )}
    </form>
  );
};

export default TrialForm;
