// Luật nghiệp vụ: hàm thuần, không đọc ghi file, không gọi mạng.
'use strict';

const OUTCOMES = {
  cai_thien:     { label: 'Cải thiện, đã xác minh', truePositive: true },
  hoc_lai:       { label: 'Trượt, bỏ môn, phải học lại', truePositive: true },
  bao_luu:       { label: 'Bảo lưu, rời lớp, thôi học', truePositive: true },
  bo_sot:        { label: 'Bỏ sót', truePositive: true },
  bao_gia_that:  { label: 'Báo giả thật', truePositive: false },
  sai_du_lieu:   { label: 'Sai dữ liệu', truePositive: false },
  chua_xac_minh: { label: 'Chưa xác minh', truePositive: null },
};

const REPLY_EFFECTS = {
  co_ly_do:  { label: 'Em nghỉ có phép hoặc có lý do', rootCause: null, delta: -30,
               hint: 'Chờ minh chứng, sau đó đóng ca với nhãn "Báo giả thật".' },
  viec_lam:  { label: 'Em đang đi làm thêm hoặc trùng lịch', rootCause: 'viec_lam', delta: 15,
               hint: 'Gặp trực tiếp, bàn lịch học và hạn nộp.' },
  hoc_tap:   { label: 'Em cần giúp môn này', rootCause: 'hoc_tap', delta: 20,
               hint: 'Chuyển giảng viên kèm chuyên môn.' },
  rieng_tu:  { label: 'Em gặp chuyện riêng, muốn nói chuyện', rootCause: 'gia_dinh', delta: 25,
               hint: 'Cố vấn gọi trong 24 giờ.' },
};

const ACTIONS = { call: 'Gọi điện', message: 'Nhắn tin', meeting: 'Gặp mặt', parent: 'Báo phụ huynh' };
const RESULTS = { reached: 'Liên hệ được', no_answer: 'Không nghe máy' };
const SIGNALS = { vang: 'vắng học', bai_tap: 'thiếu bài tập', elearning: 'trễ e-learning', hoc_vu: 'cảnh báo học vụ' };
const BAD_PAST = ['hoc_lai', 'bao_luu', 'bo_sot'];
const STABLE_DAYS = 7;
const SEVERE_ABSENCE = 70; // vắng từ mức này ở một môn khác là rất nặng
const BANDS = { severe: 'Rất nặng', watch: 'Cần để ý', first: 'Mới phát sinh' };
const MIN_N = 10;
const ROOT_CAUSES = { hoc_tap: 'Học tập', dong_luc: 'Động lực', suc_khoe: 'Sức khỏe', gia_dinh: 'Gia đình, cá nhân',
  tai_chinh: 'Tài chính', viec_lam: 'Đi làm thêm, trùng lịch', dinh_huong: 'Định hướng', thai_do: 'Thái độ', khac: 'Khác' };

const daysBetween = (from, to) => Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / 86400000));
const logOf = (data, id) => (data.log || []).filter((l) => l.caseId === id);
const isClosed = (data, id) => logOf(data, id).some((l) => l.kind === 'close');

// Ca đang mở kèm mọi thứ cần để tính: hồ sơ, hành động, câu trả lời.
function getCase(data, id) {
  const base = data.cases.find((c) => c.id === id);
  const extra = data.open.find((c) => c.id === id);
  if (!base || !extra) return null;
  const added = logOf(data, id).filter((l) => l.kind === 'action')
    .map((l) => ({ type: l.actionType, result: l.contactResult, date: l.at }));
  const reply = data.replies[id] || null;
  return {
    ...base, ...extra,
    actions: extra.actions.concat(added),
    closed: logOf(data, id).find((l) => l.kind === 'close')?.outcome || null,
    reply,
    rootCause: (reply && REPLY_EFFECTS[reply.reason]?.rootCause) || null,
  };
}

// Các ca trước của cùng học viên, kèm kết quả thật nếu đã biết.
function history(data, row) {
  return data.cases
    .filter((c) => c.student === row.student && c.id !== row.id && c.openedAt <= row.openedAt)
    .map((c) => {
      const sample = data.sample.find((s) => s.id === c.id);
      const closed = logOf(data, c.id).find((l) => l.kind === 'close');
      return { id: c.id, course: c.course, openedAt: c.openedAt, status: c.status, risk: c.risk,
        realOutcome: closed?.outcome || sample?.realOutcome || null, summary: sample?.summary || '' };
    })
    .sort((a, b) => b.openedAt.localeCompare(a.openedAt));
}

function daysWithoutContact(row, today) {
  const reached = row.actions.filter((a) => a.result === 'reached').map((a) => a.date).sort().pop();
  return daysBetween(reached || row.openedAt, today);
}

// Mọi môn đáng lo của học viên: môn đang có ca, cộng các môn hệ thống chấm cao nhưng chưa mở ca.
function concerns(row) {
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  const current = { course: row.course, absencePct: pct(row.absent, row.held), missingPct: pct(row.notDone, row.hwTotal),
    elearningLate: row.elearningLate, sessions: `${row.absent}/${row.held} buổi`, hasCase: true };
  return [current, ...row.other.map((o) => ({ ...o, hasCase: false }))];
}

function band(row) {
  if (row.other.some((o) => o.absencePct >= SEVERE_ABSENCE)) return 'severe';
  // Môn đang có ca mới học vài buổi thì tỉ lệ vắng chưa nói lên nhiều.
  return row.other.length || row.held >= 4 ? 'watch' : 'first';
}

function priority(row, past, today) {
  const reasons = [{ text: 'Điểm rủi ro hiện tại', points: row.risk }];
  for (const o of row.other) {
    reasons.push({ text: `${o.course.split(' · ').pop()} cũng rủi ro cao (vắng ${o.absencePct}%)`,
      points: o.absencePct >= SEVERE_ABSENCE ? 20 : 8 });
  }
  const effect = row.reply && REPLY_EFFECTS[row.reply.reason];
  if (effect) reasons.push({ text: `Học viên trả lời: ${effect.label}`, points: effect.delta });
  const days = daysWithoutContact(row, today);
  if (days > 0) reasons.push({ text: `${days} ngày chưa liên hệ được`, points: Math.min(30, days * 5) });
  if (past.some((p) => BAD_PAST.includes(p.realOutcome))) {
    reasons.push({ text: 'Có ca trước phải học lại, bảo lưu hoặc bị bỏ sót', points: 20 });
  }
  const warning = past.some((p) => p.realOutcome === 'bao_luu')
    ? 'Học viên đã làm thủ tục bảo lưu ở ca trước. Kiểm tra trước khi liên hệ.' : null;
  if (warning) reasons.push({ text: 'Đã bảo lưu hoặc rời lớp', points: -40 });
  return { score: reasons.reduce((sum, r) => sum + r.points, 0), reasons, warning };
}

function signalsOf(row) {
  if (row.signal !== undefined) { // ca mẫu: tín hiệu là chữ
    const text = row.signal.toLowerCase();
    return [
      text.includes('vắng') && 'vang',
      /nộp bài|thiếu .*bài/.test(text) && 'bai_tap',
      /e-learning|nộp trễ/.test(text) && 'elearning',
      text.includes('học vụ') && 'hoc_vu',
    ].filter(Boolean);
  }
  return [row.absent > 0 && 'vang', row.notDone > 0 && 'bai_tap', row.elearningLate > 0 && 'elearning'].filter(Boolean);
}

function similar(row, sample) {
  const mine = signalsOf(row);
  return sample
    .filter((s) => s.id !== row.id && s.student !== row.student && s.realOutcome !== 'chua_xac_minh')
    .map((s) => {
      const why = [];
      let score = 0;
      const shared = signalsOf(s).filter((x) => mine.includes(x));
      if (shared.length) { score += 3; why.push('cùng tín hiệu ' + shared.map((x) => SIGNALS[x]).join(', ')); }
      if (row.rootCause && s.rootCause === row.rootCause) { score += 2; why.push('cùng nguyên nhân'); }
      if (s.course === row.course) { score += 1; why.push('cùng môn'); }
      const gap = Math.abs(s.openRisk - row.risk);
      if (gap < 15) { score += 1; why.push('mức rủi ro gần nhau'); }
      return { ...s, score, gap, why };
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score || a.gap - b.gap)
    .slice(0, 3);
}

function suggest(row, past, today) {
  const out = [];
  if (past.some((p) => p.realOutcome === 'bao_luu')) {
    out.push('Kiểm tra danh sách lớp; nếu đã bảo lưu thì đóng ca với nhãn "Bảo lưu, rời lớp, thôi học".');
  }
  if (row.other.length) out.push(`Liên hệ một lần cho cả ${row.other.length + 1} môn, không nhắc riêng từng môn.`);
  if (row.reply) out.push(REPLY_EFFECTS[row.reply.reason]?.hint);
  const days = daysWithoutContact(row, today);
  if (days > 3) out.push(`Đã ${days} ngày chưa liên hệ được: gọi điện hôm nay.`);
  if (past.some((p) => p.realOutcome === 'bo_sot')) out.push('Ca trước đã bị bỏ sót: gọi điện hôm nay.');
  if (past.some((p) => p.realOutcome === 'hoc_lai')) out.push('Đã từng phải học lại: chuyển cố vấn, không chỉ nhắn tin.');
  if (!out.filter(Boolean).length) out.push('Nhắn tin hỏi thăm và ghi nhận tình hình ban đầu.');
  return out.filter(Boolean);
}

function canClose(outcome, stableDays) {
  if (!Object.hasOwn(OUTCOMES, outcome)) return false;
  return outcome !== 'cai_thien' || stableDays >= STABLE_DAYS;
}

function queue(data) {
  return data.open
    .map((c) => getCase(data, c.id))
    .filter((row) => !row.closed || (row.closed !== 'bao_luu' && row.other.length > 0))
    .map((row) => ({ ...row, band: band(row), courses: concerns(row), ...priority(row, history(data, row), data.generatedAt) }))
    .sort((a, b) => b.score - a.score || b.id - a.id);
}

// Nhãn cũ đúng khi: "báo giả" mà đúng là không có vấn đề, "cải thiện" mà đã xác minh.
function labelWasRight(s) {
  return s.label === 'dismissed'
    ? OUTCOMES[s.realOutcome].truePositive === false
    : s.realOutcome === 'cai_thien';
}

function median(values) {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function overview(data) {
  const closed = data.cases.filter((c) => c.status === 'dismissed' || c.status === 'resolved');
  const dismissed = closed.filter((c) => c.status === 'dismissed').length;
  return {
    total: data.cases.length,
    closed: closed.length,
    dismissed,
    dismissedPct: closed.length ? Math.round((dismissed / closed.length) * 100) : 0,
    sampleSize: data.sample.length,
    mislabeled: data.sample.filter((s) => !labelWasRight(s)).length,
    medianDays: median(data.sample.map((s) => s.daysToFirstContact).filter((d) => d !== null)),
    neverContacted: data.sample.filter((s) => s.daysToFirstContact === null).length,
    rows: data.sample.map((s) => ({
      id: s.id, student: s.student, course: s.course, oldLabel: s.label === 'dismissed' ? 'Báo giả' : 'Cải thiện',
      realOutcome: OUTCOMES[s.realOutcome].label, summary: s.summary, right: labelWasRight(s),
    })),
  };
}

// Ca đã biết kết quả thật: 11 ca mẫu cộng các ca vừa đóng trong bản demo.
function knownCases(data) {
  const closed = data.log.filter((l) => l.kind === 'close').map((l) => {
    const row = getCase(data, l.caseId);
    const first = row.actions.map((a) => a.date).sort()[0];
    return { realOutcome: l.outcome, rootCause: row.rootCause, actions: row.actions.map((a) => a.type),
      daysToFirstContact: first ? daysBetween(row.openedAt, first) : null };
  });
  return data.sample.map((s) => ({ ...s, actions: s.actions.map((a) => a.split(':')[0]) })).concat(closed);
}

function tally(name, cases) {
  return { name, n: cases.length,
    outcomes: Object.entries(OUTCOMES)
      .map(([code, o]) => ({ label: o.label, count: cases.filter((c) => c.realOutcome === code).length }))
      .filter((o) => o.count > 0) };
}

function impact(data) {
  const known = knownCases(data);
  const by = (name, test) => tally(name, known.filter(test));
  const days = (c) => c.daysToFirstContact;
  return {
    total: known.length,
    fromDemo: known.length - data.sample.length,
    minN: MIN_N,
    groups: [
      { title: 'Theo thời gian đến lần liên hệ đầu', rows: [
        by('Trong 3 ngày', (c) => days(c) !== null && days(c) <= 3),
        by('4 đến 7 ngày', (c) => days(c) > 3 && days(c) <= 7),
        by('Trên 7 ngày', (c) => days(c) > 7),
        by('Không liên hệ', (c) => days(c) === null),
      ] },
      { title: 'Theo cách hỗ trợ đã dùng (một ca có thể dùng nhiều cách)', rows: [
        ...Object.entries(ACTIONS).map(([code, label]) => by(label, (c) => c.actions.includes(code))),
        by('Không có hành động', (c) => !c.actions.length),
      ] },
      { title: 'Theo nguyên nhân gốc', rows: [
        ...Object.entries(ROOT_CAUSES).map(([code, label]) => by(label, (c) => c.rootCause === code)),
        by('Chưa ghi nguyên nhân', (c) => !c.rootCause),
      ] },
    ].map((g) => ({ ...g, rows: g.rows.filter((r) => r.n > 0) })),
    oldLabels: [
      { label: 'Báo giả', count: data.sample.filter((s) => s.label === 'dismissed').length },
      { label: 'Cải thiện', count: data.sample.filter((s) => s.label !== 'dismissed').length },
    ],
    newLabels: tally('', data.sample).outcomes,
  };
}

// Mẫu soạn sẵn: dùng khi không cấu hình AI hoặc AI lỗi.
function template(kind, row = {}) {
  const course = (row.course || '').split(' · ').pop();
  const signal = [
    row.absent > 0 && `vắng ${row.absent}/${row.held} buổi`,
    row.notDone > 0 && `còn ${row.notDone}/${row.hwTotal} bài chưa làm`,
    row.elearningLate > 0 && `trễ ${row.elearningLate} bài e-learning`,
  ].filter(Boolean).join(', ');
  const absent = (row.other || []).filter((o) => o.absencePct >= 25).map((o) => o.course.split(' · ').pop());
  const also = absent.length ? `Thầy cô cũng thấy bạn đang vắng nhiều ở môn ${absent.join(', ')}. ` : '';
  if (kind === 'student') {
    const left = row.planned - row.held;
    return `Chào bạn, ở môn ${course} hiện bạn ${signal}. `
      + (left > 0 ? `Môn còn ${left} buổi nên vẫn kịp theo lại. ` : '') + also
      + 'Nhiều bạn cũng từng gặp chuyện này và nhà trường hỗ trợ được. Bạn cho thầy cô biết chuyện gì đang xảy ra nhé.';
  }
  if (kind === 'advisor') {
    const ask = {
      viec_lam: 'Thầy/cô muốn cùng bạn sắp lại lịch học và hạn nộp. Bạn rảnh lúc nào để mình gặp nhau?',
      hoc_tap: 'Thầy/cô sẽ nhờ giảng viên kèm thêm phần bạn đang vướng. Bạn thấy khó nhất ở đâu?',
      gia_dinh: 'Khi nào tiện, bạn cho thầy/cô gọi vài phút nhé. Chuyện bạn chia sẻ được giữ kín.',
    }[row.rootCause] || 'Bạn đang gặp khó khăn gì không? Thầy/cô muốn hỗ trợ bạn theo kịp môn.';
    return `Chào bạn, thầy/cô thấy ở môn ${course} bạn ${signal}. ${also}${ask}`;
  }
  if (kind === 'forward') return 'Câu hỏi của bạn đã được chuyển cho thầy cô phụ trách. Thầy cô sẽ trả lời bạn sớm.';
  const effect = row.reply && REPLY_EFFECTS[row.reply.reason];
  return `Môn ${course}: học viên ${signal}. `
    + (effect ? `Học viên trả lời: "${effect.label}". ` : 'Học viên chưa trả lời. ')
    + (row.actions.length ? `Đã có ${row.actions.length} lần hành động.` : 'Chưa có hành động nào.');
}

module.exports = {
  OUTCOMES, REPLY_EFFECTS, ACTIONS, RESULTS, STABLE_DAYS, BANDS, concerns, band,
  getCase, history, priority, similar, suggest, canClose, queue, overview, impact, template, signalsOf,
};
