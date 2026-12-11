export function formatDate(value, options = {}) {
  return new Intl.DateTimeFormat(undefined, options).format(new Date(value));
}

export function formatTime(value) {
  return new Date(value).toISOString().slice(11, 16);
}
