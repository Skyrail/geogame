// Small pure helpers shared across modules. No DOM.

// A plain object: not null, not an array.
export const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

// plural(1, 'try', 'tries') → '1 try'; plural(3, 'try', 'tries') → '3 tries'.
export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// A rounded distance with thousands separators: 1240.4 → '1,240'.
export const formatKmNumber = (km) => Math.round(km).toLocaleString('en-GB');
