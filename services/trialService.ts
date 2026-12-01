import { nsxConfig } from '../lib/nsxConfig';

/** Fields accepted by the .NET `Registration_NoKey/RequestTrial` endpoint. */
export interface TrialRequest {
  firstName: string;
  lastName: string;
  personalEmailId: string;
  speciality: string;
  personalWebsiteUrl: string;
  linkedInUrl: string;
  phoneNumber: string;
  country: string;
  primaryGoal: string;
  deploymentPreference: string;
  message: string;
}

const withProtocol = (value: string) => {
  const text = value.trim();
  if (!text) return '';
  return /^https?:\/\//i.test(text) ? text : `https://${text}`;
};

/** Trim everything and add https:// to the two URL fields. */
export const normaliseTrial = (values: TrialRequest): TrialRequest => ({
  firstName: values.firstName.trim(),
  lastName: values.lastName.trim(),
  personalEmailId: values.personalEmailId.trim(),
  speciality: values.speciality.trim(),
  personalWebsiteUrl: withProtocol(values.personalWebsiteUrl),
  linkedInUrl: withProtocol(values.linkedInUrl),
  phoneNumber: values.phoneNumber.trim(),
  country: values.country.trim(),
  primaryGoal: values.primaryGoal.trim(),
  deploymentPreference: values.deploymentPreference.trim(),
  message: values.message.trim(),
});

/**
 * POST the trial request. Throws if the endpoint is not configured, times out or returns a non-2xx status.
 * Only `Content-Type` and `accept` are sent: the API's CORS policy rejects any other custom header.
 */
export async function requestTrial(values: TrialRequest): Promise<TrialRequest> {
  const body = normaliseTrial(values);
  const endpoint = nsxConfig.trialEndpoint;
  if (!endpoint) throw new Error('Trial endpoint is not configured');

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', accept: 'text/plain' },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (!response.ok) {
      console.error(`[trial] RequestTrial failed: HTTP ${response.status}`);
      throw new Error(`Request failed (${response.status})`);
    }
    console.info(`[trial] RequestTrial accepted: HTTP ${response.status}`);
    return body;
  } finally {
    clearTimeout(timer);
  }
}
