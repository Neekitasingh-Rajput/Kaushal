export const date = (value) => (value ? new Date(value).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '-');
export const label = (value) => String(value || '').replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase());
export const LEVELS = ['Not assessed', 'Awareness', 'With supervision', 'Independent', 'Can mentor'];
