// Application pipeline as a directed state graph: Applied -> OA -> Interview -> Offer / Rejected
const STATUSES = ['Applied', 'OA', 'Interview', 'Offer', 'Rejected'];
const TRANSITIONS = {
  Applied: ['OA', 'Interview', 'Offer', 'Rejected'],
  OA: ['Interview', 'Offer', 'Rejected'],
  Interview: ['Offer', 'Rejected'],
  Offer: ['Rejected'],
  Rejected: ['Applied'] // re-open
};
const canMove = (from, to) => from === to || TRANSITIONS[from].includes(to);
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const httpError = (status, message) => Object.assign(new Error(message), { status });

module.exports = { STATUSES, TRANSITIONS, canMove, wrap, httpError };
