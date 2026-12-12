export function getCheckDetail(check, status) {
  if (check.id === 'screen' && status === 'fail') return 'Desktop stream not captured';
  return check.detail;
}
