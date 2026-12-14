export const date = (value) => new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
export const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
export const ROUND_NAMES = {
  technical: 'Resume technical',
  hr: 'HR',
  behavioural: 'Behavioural',
  new_thinking: 'New thinking',
};
/** YouTube titles arrive with HTML entities such as &#39; */
export const decode = (text) => new DOMParser().parseFromString(text, 'text/html').documentElement.textContent;
