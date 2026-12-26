import { decode, isTrustedReferrer, planMove, safeTarget } from './data.js';

const params = new URLSearchParams(location.hash.slice(1));
const target = safeTarget(params.get('to'), location.origin);

try {
  const data = params.get('data');
  if (data && isTrustedReferrer(document.referrer)) {
    const plan = planMove(await decode(data), {
      ranges: localStorage.getItem('rangedeck-ranges'),
      moved: localStorage.getItem('rangedeck-moved'),
      hasSettings: /(?:^|; )rangedeck-settings=/.test(document.cookie),
    });
    if (plan.settings) {
      document.cookie = `rangedeck-settings=${encodeURIComponent(plan.settings)};path=/;max-age=31536000;SameSite=Lax`;
    }
    if (plan.ranges) localStorage.setItem('rangedeck-ranges', plan.ranges);
    if (plan.moved) localStorage.setItem('rangedeck-moved', plan.moved);
  }
} catch (error) {
  // Nothing is lost: the old address still has the data and sends it again on the next visit.
  console.error('Could not bring the saved ranges over:', error);
}
location.replace(target);
