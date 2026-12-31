/**
 * 第1134回全国自治宝くじ（年末ジャンボ宝くじ / 2026年12月31日抽せん）
 * 当せん判定ロジック
 *
 * 一次情報: みずほ銀行 当せん番号案内
 * https://www.mizuhobank.co.jp/takarakuji/check/tsujyo/result.html?type=jumbo&order=1134
 */

export const LOTTERY = Object.freeze({
  round: 1134,
  title: '年末ジャンボ宝くじ 2026',
  officialTitle: '第1134回全国自治宝くじ（年末ジャンボ宝くじ）',
  drawDate: '2026年12月31日',
  paymentPeriod: '2027年1月8日 〜 2028年1月7日',
  officialUrl:
    'https://www.mizuhobank.co.jp/takarakuji/check/tsujyo/result.html?type=jumbo&order=1134',
  ticketPrice: 300,
  sequentialCount: 10,
  sequentialPrice: 3000,
  setRange: [1, 200],
  numberRange: [100000, 199999],
});

export const PRIZE_TABLE = Object.freeze([
  {
    id: '1st',
    name: '1等',
    amount: 700000000,
    condition: '100組 180155番',
    detail: '組・番号がともに一致',
  },
  {
    id: '1st-adjacent',
    name: '1等の前後賞',
    amount: 150000000,
    condition: '100組 180154番 / 180156番',
    detail: '1等の前後の番号（1等と併せて最大10億円）',
  },
  {
    id: '1st-diff-set',
    name: '1等の組違い賞',
    amount: 100000,
    condition: '180155番（100組以外）',
    detail: '番号が1等と同じで組が異なる',
  },
  {
    id: '2nd',
    name: '2等',
    amount: 100000000,
    condition: '82組 116864番',
    detail: '組・番号がともに一致',
  },
  {
    id: '3rd',
    name: '3等',
    amount: 10000000,
    condition: '141組 185369番 / 107組 117167番',
    detail: '組・番号がともに一致',
  },
  {
    id: '4th',
    name: '4等',
    amount: 1000000,
    condition: '組下1ケタ 2組 195393番 / 8組 194820番 / 3組 186793番',
    detail: '組の下1ケタと番号が一致',
  },
  {
    id: '5th',
    name: '5等',
    amount: 10000,
    condition: '下3ケタ 600番 / 206番 / 565番',
    detail: '番号の下3ケタが一致',
  },
  {
    id: '6th',
    name: '6等',
    amount: 3000,
    condition: '下2ケタ 98番',
    detail: '番号の下2ケタが一致',
  },
  {
    id: '7th',
    name: '7等',
    amount: 300,
    condition: '下1ケタ 7番',
    detail: '番号の下1ケタが一致',
  },
]);

const PRIZE_BY_ID = new Map(PRIZE_TABLE.map((p) => [p.id, p]));

/** 「100組 180155番」「100-180155」のような完全なまとめ入力のみ分解する */
export function parseCombinedTicket(raw) {
  const text = String(raw ?? '').normalize('NFKC').trim();
  const m = text.match(/^(\d{1,3})\s*(?:組|[-〜～~ー−–]|\s)\s*(\d{6})(?:番)?$/);
  return m ? { set: m[1], number: m[2] } : null;
}

/** 全角数字を正規化して整数にする。数字以外を含む場合は null */
export function normalizeInt(raw) {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).normalize('NFKC').trim();
  if (!/^\d+$/.test(s)) return null;
  return Number(s);
}

export function validateSet(raw) {
  const value = normalizeInt(raw);
  if (value === null) return { ok: false, error: '組は数字で入力してください（例: 100、01）' };
  const [min, max] = LOTTERY.setRange;
  if (value < min || value > max) {
    return { ok: false, error: `組は ${min}〜${max}組の範囲で入力してください` };
  }
  return { ok: true, value };
}

export function validateNumber(raw) {
  const value = normalizeInt(raw);
  if (value === null) return { ok: false, error: '番号は6桁の数字で入力してください（例: 180155）' };
  const [min, max] = LOTTERY.numberRange;
  if (value < min || value > max) {
    return { ok: false, error: `番号は ${min}〜${max} の6桁で入力してください` };
  }
  return { ok: true, value };
}

/**
 * 連番入力を解釈する。
 * - 単一番号: その番号を含む同組の連続10枚ブロック（下1ケタ 0〜9）に拡張
 * - 範囲指定: "180150〜180159" / "180150-180159" など（ちょうど10枚連続・先頭が0）
 */
export function parseSequentialNumber(raw) {
  const text = String(raw ?? '')
    .normalize('NFKC')
    .trim()
    .replace(/\s+/g, '');
  const parts = text.split(/[〜～~ー−–-]/);

  if (parts.length === 1) {
    const v = validateNumber(parts[0]);
    if (!v.ok) return v;
    const start = Math.floor(v.value / 10) * 10;
    return { ok: true, start, end: start + 9, expanded: true };
  }

  if (parts.length === 2) {
    const a = validateNumber(parts[0]);
    const b = validateNumber(parts[1]);
    if (!a.ok || !b.ok) {
      return { ok: false, error: '番号は6桁の数字で入力してください（例: 180150〜180159）' };
    }
    const [start, end] = a.value <= b.value ? [a.value, b.value] : [b.value, a.value];
    if (end - start !== LOTTERY.sequentialCount - 1) {
      return { ok: false, error: '連番は連続した10枚（例: 180150〜180159）で入力してください' };
    }
    if (start % 10 !== 0) {
      return { ok: false, error: '連番の先頭は下1ケタが0の番号にしてください（例: 180150）' };
    }
    return { ok: true, start, end, expanded: false };
  }

  return { ok: false, error: '番号は1つ、または「180150〜180159」の形式で入力してください' };
}

function assertTicket(set, number) {
  const s = validateSet(set);
  const n = validateNumber(number);
  if (!s.ok || !n.ok) throw new RangeError(s.ok ? n.error : s.error);
  return { set: s.value, number: n.value };
}

/** 1枚のくじに該当するすべての等級を返す（重複当せんは加算） */
export function checkTicket(set, number) {
  ({ set, number } = assertTicket(set, number));
  const hits = [];
  const add = (id, label) => {
    const prize = PRIZE_BY_ID.get(id);
    hits.push({
      id: prize.id,
      name: prize.name,
      amount: prize.amount,
      label: label ?? prize.condition,
    });
  };

  if (set === 100 && number === 180155) add('1st', '100組 180155番');
  if (set === 100 && (number === 180154 || number === 180156)) {
    add('1st-adjacent', `100組 ${number}番`);
  }
  if (number === 180155 && set !== 100) add('1st-diff-set', `${set}組 180155番`);
  if (set === 82 && number === 116864) add('2nd', '82組 116864番');
  if ((set === 141 && number === 185369) || (set === 107 && number === 117167)) {
    add('3rd', `${set}組 ${number}番`);
  }
  if (
    (set % 10 === 2 && number === 195393) ||
    (set % 10 === 8 && number === 194820) ||
    (set % 10 === 3 && number === 186793)
  ) {
    add('4th', `組下1ケタ${set % 10}組 ${number}番`);
  }
  if ([600, 206, 565].includes(number % 1000)) add('5th', `下3ケタ ${String(number % 1000).padStart(3, '0')}番`);
  if (number % 100 === 98) add('6th', '下2ケタ 98番');
  if (number % 10 === 7) add('7th', '下1ケタ 7番');

  return {
    set,
    number,
    prizes: hits,
    total: hits.reduce((sum, p) => sum + p.amount, 0),
  };
}

/** 1枚判定 */
export function checkSingle(set, number) {
  const ticket = checkTicket(set, number); // assertTicket 済み
  return {
    mode: 'single',
    tickets: [ticket],
    total: ticket.total,
    winningCount: ticket.total > 0 ? 1 : 0,
    cost: LOTTERY.ticketPrice,
  };
}

/** 連番（同組・連続10枚 / 3,000円）判定 */
export function checkSequential(set, start) {
  ({ set, number: start } = assertTicket(set, start));
  if (start % 10 !== 0 || start + LOTTERY.sequentialCount - 1 > LOTTERY.numberRange[1]) {
    throw new RangeError('連番の開始番号は下1ケタ0、かつ末尾が199999以下である必要があります');
  }
  const tickets = [];
  for (let i = 0; i < LOTTERY.sequentialCount; i += 1) {
    tickets.push(checkTicket(set, start + i));
  }
  return {
    mode: 'sequential',
    set,
    start,
    end: start + LOTTERY.sequentialCount - 1,
    tickets,
    total: tickets.reduce((sum, t) => sum + t.total, 0),
    winningCount: tickets.filter((t) => t.total > 0).length,
    cost: LOTTERY.sequentialPrice,
  };
}

export function formatYen(amount) {
  return `${amount.toLocaleString('ja-JP')}円`;
}
