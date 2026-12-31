import {
  PRIZE_TABLE,
  checkSequential,
  checkSingle,
  formatYen,
  parseCombinedTicket,
  parseSequentialNumber,
  validateNumber,
  validateSet,
} from './prize.js';

const $ = (id) => document.getElementById(id);
const setInput = $('set-input');
const numberInput = $('number-input');
const setError = $('set-error');
const numberError = $('number-error');
const submitLabel = $('submit-label');
const result = $('result');
const tabs = Array.from(document.querySelectorAll('.mode-tab'));

let mode = 'single';

function svg(paths, className = '') {
  const ns = 'http://www.w3.org/2000/svg';
  const el = document.createElementNS(ns, 'svg');
  el.setAttribute('viewBox', '0 0 24 24');
  el.setAttribute('fill', 'none');
  el.setAttribute('aria-hidden', 'true');
  if (className) el.setAttribute('class', className);
  for (const d of paths) {
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('d', d);
    p.setAttribute('stroke', 'currentColor');
    p.setAttribute('stroke-width', '2');
    p.setAttribute('stroke-linecap', 'round');
    p.setAttribute('stroke-linejoin', 'round');
    el.appendChild(p);
  }
  return el;
}

function setFieldError(input, errorEl, message) {
  if (message) {
    errorEl.textContent = message;
    errorEl.hidden = false;
    input.setAttribute('aria-invalid', 'true');
  } else {
    errorEl.textContent = '';
    errorEl.hidden = true;
    input.removeAttribute('aria-invalid');
  }
}

function setMode(next) {
  mode = next;
  for (const tab of tabs) {
    const active = tab.dataset.mode === mode;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
  }
  const isSeq = mode === 'sequential';
  numberInput.placeholder = isSeq ? '180150' : '180155';
  submitLabel.textContent = isSeq ? '連番10枚を確認する' : '当選を確認する';
  setFieldError(setInput, setError, '');
  setFieldError(numberInput, numberError, '');
  result.hidden = true;
  result.replaceChildren();
}

function renderResult(report) {
  result.replaceChildren();
  result.hidden = false;

  const won = report.total > 0;
  const summary = document.createElement('div');
  summary.className = `result-summary${won ? ' is-win' : ''}`;

  const status = document.createElement('div');
  status.className = 'result-status';
  status.appendChild(
    svg(
      won
        ? ['M20 6 9 17l-5-5']
        : ['M12 9v4', 'M12 17h.01', 'M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z'],
    ),
  );
  const statusText = document.createElement('span');
  statusText.textContent = won ? '当選' : 'ハズレ';
  status.appendChild(statusText);
  summary.appendChild(status);

  const amount = document.createElement('p');
  amount.className = 'result-amount';
  amount.textContent = formatYen(report.total);
  summary.appendChild(amount);

  const meta = document.createElement('p');
  meta.className = 'result-meta';
  const items = [['購入代金', formatYen(report.cost)]];
  if (won) items.push(['差引', formatYen(report.total - report.cost)]);
  for (const [label, value] of items) {
    const span = document.createElement('span');
    span.append(`${label} `);
    const strong = document.createElement('strong');
    strong.textContent = value;
    span.appendChild(strong);
    meta.appendChild(span);
  }
  summary.appendChild(meta);
  result.appendChild(summary);

  const title = document.createElement('h3');
  title.className = 'result-section-title';
  title.id = 'result-heading';
  title.textContent = report.mode === 'sequential' ? '内訳' : '判定結果';
  result.appendChild(title);

  const list = document.createElement('ul');
  list.className = 'ticket-list';
  for (const ticket of report.tickets) {
    const li = document.createElement('li');
    li.className = `ticket-item${ticket.total > 0 ? ' is-win' : ''}`;

    const num = document.createElement('span');
    num.className = 'ticket-number';
    num.textContent = `${ticket.set}組 ${ticket.number}番`;
    li.appendChild(num);

    const prizes = document.createElement('span');
    prizes.className = 'ticket-prizes';
    if (ticket.prizes.length === 0) {
      const none = document.createElement('span');
      none.className = 'ticket-no-hit';
      none.textContent = '該当なし';
      prizes.appendChild(none);
    } else {
      for (const prize of ticket.prizes) {
        const badge = document.createElement('span');
        badge.className = 'prize-badge';
        badge.textContent = prize.name;
        badge.title = prize.label;
        prizes.appendChild(badge);
      }
      const amt = document.createElement('span');
      amt.className = 'ticket-amount';
      amt.textContent = formatYen(ticket.total);
      prizes.appendChild(amt);
    }
    li.appendChild(prizes);
    list.appendChild(li);
  }
  result.appendChild(list);

  result.focus({ preventScroll: true });
}

function runCheck() {
  let setRaw = setInput.value.trim();
  let numberRaw = numberInput.value.trim();
  let expanded = null;

  // 「100組 180155番」のようなまとめ入力を組欄単独で受け取った場合のみ展開
  const combined = parseCombinedTicket(setRaw);
  if (combined && !numberRaw) {
    expanded = combined;
    setRaw = combined.set;
    numberRaw = combined.number;
  }

  const setResult = validateSet(setRaw);
  const numberResult =
    mode === 'sequential' ? parseSequentialNumber(numberRaw) : validateNumber(numberRaw);

  setFieldError(setInput, setError, setResult.ok ? '' : setResult.error);
  setFieldError(numberInput, numberError, numberResult.ok ? '' : numberResult.error);

  if (!setResult.ok || !numberResult.ok) {
    result.hidden = true;
    result.replaceChildren();
    (!setResult.ok ? setInput : numberInput).focus();
    return;
  }

  if (expanded) {
    setInput.value = expanded.set;
    numberInput.value = expanded.number;
  }

  const report =
    mode === 'sequential'
      ? checkSequential(setResult.value, numberResult.start)
      : checkSingle(setResult.value, numberResult.value);

  renderResult(report);
}

function renderPrizeTable() {
  const tbody = $('prize-table-body');
  tbody.replaceChildren();
  for (const prize of PRIZE_TABLE) {
    const tr = document.createElement('tr');
    for (const text of [prize.name, formatYen(prize.amount), prize.condition]) {
      const td = document.createElement('td');
      td.textContent = text;
      tr.appendChild(td);
    }
    tbody.appendChild(tr);
  }
}

for (const tab of tabs) {
  tab.addEventListener('click', () => setMode(tab.dataset.mode));
  tab.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const next = tabs.find((t) => t.dataset.mode !== mode);
    setMode(next.dataset.mode);
    next.focus();
  });
}

setInput.addEventListener('blur', () => {
  if (setInput.value.trim()) {
    const r = validateSet(setInput.value);
    setFieldError(setInput, setError, r.ok ? '' : r.error);
  }
});
numberInput.addEventListener('blur', () => {
  if (numberInput.value.trim()) {
    const r =
      mode === 'sequential' ? parseSequentialNumber(numberInput.value) : validateNumber(numberInput.value);
    setFieldError(numberInput, numberError, r.ok ? '' : r.error);
  }
});
setInput.addEventListener('input', () => setFieldError(setInput, setError, ''));
numberInput.addEventListener('input', () => setFieldError(numberInput, numberError, ''));

$('check-form').addEventListener('submit', (e) => {
  e.preventDefault();
  runCheck();
});

renderPrizeTable();
setMode('single');
