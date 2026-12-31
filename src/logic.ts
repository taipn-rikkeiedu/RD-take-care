import { CHANNELS, CONTACT_DAYS, DAILY, DAILY_LOST, NEAR, OUTCOMES, REPLIES, ROLES, ROLE_DAYS, RULES, SCRIPTS, SIGNALS, STABLE_DAYS, STORIES, TICKETS, type Script, type ScriptCode } from "./content.ts";
import type { Channel, Course, Entry, OutcomeCode, ReplyCode, SignalCode, Student, Ticket } from "./model.ts";

/* Ngày tháng */
const VN = { timeZone: "Asia/Ho_Chi_Minh" };
export const dayOf = (at: string | number) => new Date(at).toLocaleDateString("sv", VN);
export const addDays = (day: string, n: number) => new Date(Date.parse(day) + n * 86_400_000).toISOString().slice(0, 10);
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
export const showDay = (day: string) => {
    const w = new Date(day).getUTCDay();
    return `${w ? `thứ ${w + 1}` : "chủ nhật"}, ${Number(day.slice(8))}/${Number(day.slice(5, 7))}`;
};
export const showHour = (at: string) => new Date(at).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", ...VN });
export const showTime = (at: string) => `${showHour(at)} ${showDay(dayOf(at))}`;

/* Điểm danh */
export const absences = (c: Course) => c.marks.filter((m) => !m.here).length;
export const absentPct = (c: Course) => (c.marks.length ? Math.round((absences(c) / c.marks.length) * 100) : 0);
/** Số buổi còn được nghỉ, âm là đã quá mức. Môn phải dự đủ mọi buổi thì xin học bù được nên không có con số này. */
export const absenceLeft = (c: Course) => (c.minPct >= 100 ? null : Math.floor((c.total * (100 - c.minPct)) / 100) - absences(c));
export const streak = (c: Course) => c.marks.length - 1 - c.marks.findLastIndex((m) => m.here);
/** Môn đáng lo: đã vắng và gần hết số buổi, hoặc vắng từ một phần tư, hoặc thiếu nửa số bài. */
const risky = (c: Course) => (absences(c) > 0 && ((absenceLeft(c) ?? 99) <= NEAR + 1 || absentPct(c) >= 25)) || c.homework >= 50;

export interface Rescue {
    course: string;
    left: number;
    next: string;
}
/** Môn gần mất điều kiện dự thi nhất mà vẫn còn kịp; `left` âm là mọi môn đáng lo đều đã quá mức. */
export function rescueOf(s: Student): Rescue | null {
    const all = s.courses.flatMap((c) => {
        const left = absenceLeft(c);
        return left == null || !absences(c) || !risky(c) ? [] : [{ course: c.name, left, next: c.next[0] ?? "" }];
    });
    const soon = (a: Rescue, b: Rescue) => a.left - b.left || (a.next || "9").localeCompare(b.next || "9");
    return all.filter((r) => r.left >= 0).sort(soon)[0] ?? all.sort((a, b) => b.left - a.left)[0] ?? null;
}

/* Tình trạng hồ sơ */
export const isOpen = (s: Student) => Boolean(s.openedAt && !s.closed);
const contacts = (s: Student) => s.log.filter((e) => e.channel);
const lastContact = (s: Student) => contacts(s).at(-1);
/** Lần nói chuyện được đầu tiên: người chăm sóc liên hệ được, hoặc sinh viên tự trả lời. Chỉ gặp phụ huynh thì chưa tính. */
export const firstReached = (s: Student, from = 0) =>
    [...s.log.filter((e) => e.reached).map((e) => e.at), ...(s.reply ? [s.reply.at] : [])].filter((at) => Date.parse(at) >= from).sort((a, b) => Date.parse(a) - Date.parse(b))[0];
export const promiseState = (s: Student, today: string) => {
    if (!s.promise) return null;
    const mark = s.courses.find((c) => c.name === s.promise!.course)?.marks.find((m) => m.d === s.promise!.day);
    if (mark) return mark.here ? "kept" : "broken";
    return s.promise.day === today ? "today" : "waiting";
};
/** Buổi vắng đầu tiên kể từ khi đi học lại. */
export const relapseOf = (s: Student) => (s.followSince ? s.courses.flatMap((c) => c.marks.filter((m) => !m.here && m.d >= s.followSince!).map((m) => m.d)).sort()[0] : undefined);
export const stableDays = (s: Student, today: string) => (s.followSince && !relapseOf(s) ? Math.max(0, daysBetween(s.followSince, today)) : 0);
export const isLate = (t: Ticket, today: string) => !t.doneAt && t.due < today;
/** Giảng viên đã báo mà chưa ai liên hệ được: số ngày đã chờ, null là không chờ. */
export const reportWait = (s: Student, today: string) => (s.report && !firstReached(s, Date.parse(s.report.at)) ? daysBetween(dayOf(s.report.at), today) : null);
/** Các giờ đã gọi hụt kể từ lần nói chuyện được gần nhất. */
export const missedHours = (s: Student) => {
    const acts = contacts(s);
    return [...new Set(acts.slice(acts.findLastIndex((e) => e.reached) + 1).filter((e) => e.channel === "call" && e.reached === false).map((e) => showHour(e.at)))];
};

/* Hàng chờ */
export type Group = "call" | "wait" | "done" | "follow";
export interface Item {
    s: Student;
    group: Group;
    reason: string;
    urgent: boolean;
    today: boolean;
    lost: boolean;
    rescue: Rescue | null;
    focus: string; // môn nên trao đổi trước
}

export function groupOf(s: Student, today: string): Group {
    const last = lastContact(s);
    const since = last ? Date.parse(last.at) : 0;
    // Câu hỏi thường mà hôm nay đã gọi hụt thì để mai gọi lại; khẩn cấp thì còn nguyên cho tới khi nói chuyện được.
    if (s.question && (s.question.urgent || !last || dayOf(last.at) !== today || Date.parse(s.question.at) > since)) return "call";
    const relapse = relapseOf(s);
    if (relapse && (!last || relapse > dayOf(last.at))) return "call";
    if (s.followSince && !relapse) return "follow";
    if (s.reply && !s.reply.byStaff && Date.parse(s.reply.at) > since) return "call";
    if (s.report && reportWait(s, today) != null && Date.parse(s.report.at) > since) return "call";
    if (last && dayOf(last.at) === today) return last.bulk ? "wait" : "done";
    if (s.tickets.some((t) => isLate(t, today))) return "call";
    return s.reviewAt && s.reviewAt > today ? "wait" : "call";
}

/** Lý do gấp nhất cần liên hệ. `must`: phải có mặt trong danh sách hôm nay dù đã đủ chỗ. */
function whyCall(s: Student, today: string): { reason: string; urgent?: boolean; must?: boolean } {
    if (s.question) return s.question.urgent ? { reason: "Khẩn cấp, cần gọi ngay", urgent: true, must: true } : { reason: "Câu hỏi chờ trả lời", must: true };
    const late = s.tickets.find((t) => isLate(t, today));
    if (late) return { reason: `${TICKETS[late.kind].office} quá hạn trả lời`, urgent: true, must: true };
    const relapse = relapseOf(s);
    if (relapse) return { reason: `Đi học lại rồi lại vắng ${showDay(relapse)}`, urgent: true, must: true };
    const promise = promiseState(s, today);
    if (promise === "today") return { reason: "Hôm nay có buổi đã hẹn đi học", must: true };
    const waited = reportWait(s, today);
    if (waited != null && waited >= CONTACT_DAYS) return { reason: `Giảng viên báo ${waited} ngày, chưa liên hệ được`, urgent: true, must: true };
    // Sinh viên vừa nói có chuyện riêng, hoặc sắp bỏ môn vì tưởng hết cơ hội: phải gọi trong ngày, không chờ đến lượt.
    const fresh = s.reply && !s.reply.byStaff && Date.parse(s.reply.at) > Date.parse(lastContact(s)?.at ?? "1970-01-01");
    if (fresh && (s.reply!.code === "rieng_tu" || (s.reply!.code === "bo_cuoc" && (rescueOf(s)?.left ?? -1) >= 0))) return { reason: REPLIES[s.reply!.code], must: true };
    if (promise === "broken") return { reason: `Hẹn đi học ${showDay(s.promise!.day)} nhưng vắng`, urgent: true };
    if (s.reviewAt && s.reviewAt <= today) return { reason: "Đến hẹn xem lại" };
    if (s.reply) return { reason: REPLIES[s.reply.code] };
    if (waited != null) return { reason: "Giảng viên báo, chưa liên hệ" };
    const rescue = rescueOf(s);
    if (rescue?.next) return { reason: `Buổi tới ${showDay(rescue.next)}, ${rescue.course}` };
    const c = s.courses.find(risky);
    return { reason: c ? `${c.name}: thiếu ${c.homework}% bài tập` : "Cần tìm hiểu thêm" };
}

function whyRest(s: Student, group: Group, today: string) {
    if (group === "follow") {
        const n = stableDays(s, today);
        return n >= STABLE_DAYS ? `Đã ổn định ${n} ngày, có thể đóng hồ sơ` : `Đi học lại, theo dõi ${n}/${STABLE_DAYS} ngày`;
    }
    const until = s.reviewAt ? `xem lại ${showDay(s.reviewAt)}` : "";
    const last = lastContact(s);
    if (group === "wait" || !last) return until ? until[0].toUpperCase() + until.slice(1) : "Đã nhắn nhắc";
    const did = last.reached === false ? CHANNELS[last.channel!].miss : CHANNELS[last.channel!].ok;
    return [did, until].filter(Boolean).join(", ");
}

/** Môn nên nói trước: môn đã hẹn, môn sắp hết buổi, môn giảng viên báo, rồi môn vắng nhiều nhất. */
export function focusOf(s: Student, today: string) {
    if (["broken", "today"].includes(promiseState(s, today) ?? "")) return s.promise!.course;
    return rescueOf(s)?.course ?? s.report?.course ?? [...s.courses].sort((a, b) => absentPct(b) + b.homework - absentPct(a) - a.homework)[0].name;
}

/**
 * Xếp theo "còn kịp hay không", không theo ai rủi ro cao nhất: người đang chờ trả lời, rồi người còn ít buổi được nghỉ nhất,
 * rồi buổi học tới gần nhất. Đã hẹn mà vắng tính như mất thêm một buổi. Người đã quá mức xếp cuối nhưng luôn được chừa chỗ.
 */
export function buildQueue(students: Student[], today: string): Item[] {
    const rows = students.filter(isOpen).map((s) => {
        const group = groupOf(s, today);
        const rescue = rescueOf(s);
        const why = group === "call" ? whyCall(s, today) : { reason: whyRest(s, group, today) };
        const broken = promiseState(s, today) === "broken";
        return { s, group, rescue, must: false, urgent: false, ...why, lost: rescue != null && rescue.left < 0, near: (rescue?.left ?? 99) - (broken ? 1 : 0), focus: focusOf(s, today) };
    });
    type Row = (typeof rows)[number];
    const rank = (r: Row) => (r.s.question?.urgent ? 0 : r.s.question ? 1 : r.lost ? 3 : 2);
    const worst = (r: Row) => Math.max(...r.s.courses.map(absentPct));
    rows.sort((a, b) => rank(a) - rank(b) || a.near - b.near || Number(b.must) - Number(a.must) || (a.rescue?.next || "9").localeCompare(b.rescue?.next || "9") || worst(b) - worst(a) || a.s.code.localeCompare(b.s.code));

    const calls = rows.filter((r) => r.group === "call");
    const must = calls.filter((r) => r.must);
    const lost = calls.filter((r) => !r.must && r.lost);
    const room = Math.max(0, DAILY - doneToday(students, today) - must.length);
    const kept = Math.min(DAILY_LOST, lost.length, room);
    const picked = new Set([...must, ...[...calls.filter((r) => !r.must && !r.lost).slice(0, room - kept), ...lost].slice(0, room)]);
    return rows.map((r) => ({ s: r.s, group: r.group, reason: r.reason, urgent: r.urgent, lost: r.lost, rescue: r.rescue, focus: r.focus, today: picked.has(r) }));
}
export const doneToday = (students: Student[], today: string) => students.filter((s) => (s.closed ? dayOf(s.closed.at) === today : isOpen(s) && groupOf(s, today) === "done")).length;

/** Chưa đến lượt hôm nay nhưng sắp hết buổi: nhắn nhắc trước buổi tới. Chuyện riêng, chuyện bảo lưu thì không nhắn hàng loạt. */
export const nudgesOf = (items: Item[]) =>
    items.filter((i) => i.group === "call" && !i.today && !i.lost && i.rescue?.next && i.rescue.left <= NEAR && !["rieng_tu", "muon_dung"].includes(i.s.reply?.code ?? ""));
export const nudgeText = ({ course, left, next }: Rescue) =>
    `Chào bạn, môn ${course} ${left === 0 ? "đã hết số buổi được nghỉ" : `chỉ còn được nghỉ ${left} buổi`}. Buổi học tới là ${showDay(next)}, bạn vui lòng tham gia đầy đủ. Nếu có trở ngại, hãy phản hồi để chúng tôi hỗ trợ.`;

/* Nội dung trao đổi */
export function scriptCode(s: Student, course: string, today: string): ScriptCode {
    const c = s.courses.find((x) => x.name === course)!;
    const left = absenceLeft(c);
    const promise = promiseState(s, today);
    const reached = s.log.findLast((e) => e.reached);
    if (s.question?.urgent) return "nguy_cap";
    if (promise === "today") return "nhac_hen";
    if (s.followSince && !relapseOf(s)) return "da_di_hoc";
    if (promise === "broken" && !(left != null && left < 0)) return "theo_lai";
    if (s.reply) {
        // Đã nói về lý do này rồi thì hỏi tiếp, trừ chuyện riêng và chuyện muốn dừng cần giữ cách nói nhẹ.
        const talked = reached && Date.parse(reached.at) >= Date.parse(s.reply.at) && !["muon_dung", "rieng_tu"].includes(s.reply.code);
        return talked ? "theo_lai" : s.reply.code;
    }
    if (!reached && contacts(s).length >= 2) return "khong_lien_lac";
    if (left != null && left < 0) return "bo_cuoc";
    if (reached) return "theo_lai";
    return absentPct(c) < 25 && c.homework >= 50 ? "thieu_bai" : "chua_ro";
}
export function scriptOf(s: Student, course: string, today: string): Script & { code: ScriptCode } {
    const code = scriptCode(s, course, today);
    const base = SCRIPTS[code];
    const left = absenceLeft(s.courses.find((c) => c.name === course)!);
    const fill = (t: string) => t.replaceAll("{mon}", course);
    const script = { ...base, code, say: fill(base.say), message: fill(base.message) };
    if (code === "bo_cuoc" && left != null && left > 0) {
        script.say = `Thông báo môn ${course} còn được nghỉ ${left} buổi, chưa mất điều kiện dự thi. Chốt buổi đi học lại.`;
        script.message = `Chào bạn, môn ${course} bạn còn được nghỉ ${left} buổi, chưa mất điều kiện dự thi. Buổi học tới bạn tham gia được không?`;
    }
    if (code === "theo_lai" && promiseState(s, today) === "broken") {
        const day = showDay(s.promise!.day);
        script.say = `Sinh viên đã hẹn đi học ${day} nhưng vắng. Tìm hiểu điều gì cản trở, chốt lại một buổi cụ thể.`;
        script.message = `Chào bạn, bạn đã hẹn tham gia buổi học môn ${s.promise!.course} ${day} nhưng chưa có mặt. Bạn đang gặp khó khăn gì? Vui lòng phản hồi để chúng tôi hỗ trợ.`;
    }
    return script;
}
/** Điều cần xem trước khi liên hệ, rút từ chính hồ sơ. */
export function checksOf(s: Student, course: string, today: string) {
    const c = s.courses.find((x) => x.name === course)!;
    const left = absenceLeft(c);
    const others = s.courses.filter((x) => x !== c && risky(x)).map((x) => x.name);
    const late = s.tickets.find((t) => isLate(t, today));
    return [
        !firstReached(s) && "Kiểm tra số liệu: sinh viên còn học lớp này không, có đơn nghỉ đang chờ duyệt không",
        c.minPct >= 100 ? "Môn phải dự đủ mọi buổi: hỏi trước lịch học bù" : left! < 0 ? `Đã vắng quá mức ${-left!} buổi: không hứa còn được dự thi` : left === 0 && "Hết số buổi được nghỉ: vắng thêm là quá mức",
        c.marks.length <= 5 && c.marks.length > 0 && `Môn mới học ${c.marks.length} buổi: tỉ lệ vắng dễ cao hơn thực tế`,
        others.length > 0 && `Nên hỏi luôn về ${others.join(", ")}, tránh gọi thêm lần nữa`,
        late && `${TICKETS[late.kind].office} đang quá hạn trả lời: hỏi lại trước khi hẹn sinh viên`,
    ].filter((x): x is string => Boolean(x));
}
export function similarTo(s: Student, course: string) {
    const c = s.courses.find((x) => x.name === course)!;
    const signals: SignalCode[] = [...(absentPct(c) >= 25 ? (["vang"] as const) : []), ...(c.homework >= 50 ? (["bai_tap"] as const) : [])];
    const all = STORIES.filter((x) => (s.reply ? x.why.includes(s.reply.code) : signals.length > 0 && signals.every((k) => x.signals.includes(k))));
    return [...all.filter((x) => x.back).slice(0, 1), ...all.filter((x) => !x.back).slice(0, 2)];
}

/* Thao tác. Mỗi hàm trả về hồ sơ mới, không sửa hồ sơ cũ. */
const ME = "Người chăm sóc";
const note = (s: Student, by: string, text: string, at: string): Entry[] => [...s.log, { at, by, text }];

export interface Contact {
    channel: Channel;
    reached?: boolean;
    text: string;
    reviewAt: string;
    bulk?: boolean;
    reply?: ReplyCode | "";
    promise?: { day: string; course: string };
}
export function contact(s: Student, c: Contact, now = new Date().toISOString()): Student {
    const reached = c.reached && c.channel !== "parent" ? true : c.reached === false ? false : undefined;
    const next: Student = { ...s, reviewAt: c.promise?.day ?? c.reviewAt, log: [...s.log, { at: now, by: ME, channel: c.channel, reached, bulk: c.bulk, text: [c.text, c.promise && `Hẹn đi học ${showDay(c.promise.day)}, ${c.promise.course}`].filter(Boolean).join(". ") }] };
    if (c.channel === "message") Object.assign(next, { message: c.text, question: undefined });
    if (reached) {
        // Đã nói chuyện lại: câu hỏi coi như đã trả lời, lời hẹn cũ thay bằng lời hẹn mới (hoặc bỏ).
        Object.assign(next, { question: undefined, promise: c.promise });
        if (c.reply && c.reply !== s.reply?.code) next.reply = { code: c.reply, at: now, byStaff: true };
    }
    return next;
}
export function follow(s: Student, on: boolean, now = new Date().toISOString()): Student {
    if (on && !firstReached(s)) throw new Error("Phải liên hệ được với sinh viên trước");
    return { ...s, followSince: on ? dayOf(now) : undefined, promise: on ? s.promise : undefined, log: note(s, ME, on ? `Đã đi học lại, theo dõi ${STABLE_DAYS} ngày` : "Ngừng theo dõi, chăm sóc tiếp", now) };
}
/** Điểm danh cho thấy đã giữ hẹn và chưa vắng lại: tự chuyển sang theo dõi, không bắt người chăm sóc bấm. */
export function settle(s: Student, today: string): Student {
    if (s.followSince || promiseState(s, today) !== "kept") return s;
    const back = { ...s, followSince: s.promise!.day, reviewAt: undefined };
    return relapseOf(back) ? s : back;
}
export function handOver(s: Student, text: string, now = new Date().toISOString()): Student {
    if (!ROLES[s.role + 1]) throw new Error("Không còn người phụ trách cao hơn");
    if (!text.trim()) throw new Error("Ghi một câu cho người nhận");
    return { ...s, role: s.role + 1, deadline: addDays(dayOf(now), ROLE_DAYS), log: note(s, ME, `Chuyển cho ${ROLES[s.role + 1]}: ${text.trim()}`, now) };
}
/** Vì sao chưa đóng được với kết quả này; null là đóng được. */
export function closeError(s: Student, outcome: OutcomeCode, reason: string, today: string) {
    if (outcome === "chua_xac_minh") return null;
    if (!firstReached(s)) {
        if (outcome !== "sai_du_lieu" && outcome !== "bao_luu") return "Chưa liên hệ được với sinh viên";
        if (!reason.trim()) return "Chưa liên hệ được thì phải ghi căn cứ";
    }
    if (outcome === "cai_thien" && stableDays(s, today) < STABLE_DAYS) return `Cần ổn định ${STABLE_DAYS} ngày, hiện ${stableDays(s, today)}/${STABLE_DAYS}`;
    return outcome === "thoi_hoc" && !reason.trim() ? "Thôi học phải ghi lý do hoặc hồ sơ" : null;
}
export function close(s: Student, outcome: OutcomeCode, reason: string, now = new Date().toISOString()): Student {
    const error = closeError(s, outcome, reason, dayOf(now));
    if (error) throw new Error(error);
    return { ...s, closed: { outcome, reason: reason.trim(), at: now }, question: undefined, reviewAt: undefined, log: note(s, ME, `Đóng hồ sơ: ${OUTCOMES[outcome].label}${reason.trim() ? `. ${reason.trim()}` : ""}`, now) };
}
export function addTicket(s: Student, t: Pick<Ticket, "kind" | "need" | "due">, id: number, now = new Date().toISOString()): Student {
    if (!t.need.trim()) throw new Error("Chưa ghi việc cần làm");
    if (!t.due || t.due < dayOf(now)) throw new Error("Hạn phải từ hôm nay trở đi");
    return { ...s, tickets: [...s.tickets, { id, kind: t.kind, need: t.need.trim(), due: t.due }], log: note(s, ME, `Gửi phiếu cho ${TICKETS[t.kind].office}: ${t.need.trim()}`, now) };
}
/** Nơi nhận phiếu: chưa có kết quả là tiếp nhận, có kết quả là hoàn tất và báo về hồ sơ. */
export function workTicket(s: Student, id: number, result?: string, now = new Date().toISOString()): Student {
    const today = dayOf(now);
    const t = s.tickets.find((x) => x.id === id)!;
    const done = result?.trim();
    return { ...s, tickets: s.tickets.map((x) => (x === t ? { ...t, receivedAt: t.receivedAt ?? today, ...(done && { doneAt: today, result: done }) } : x)), log: done ? note(s, TICKETS[t.kind].office, `Kết quả phiếu hỗ trợ: ${done}`, now) : s.log };
}
/** Giảng viên báo: một dấu hiệu lẻ thì theo dõi thêm; kéo dài, từ hai dấu hiệu, hoặc sắp hết buổi được nghỉ thì chuyển cố vấn. */
export function report(s: Student, r: { course: string; signals: SignalCode[]; prolonged: boolean }, now = new Date().toISOString()): { student: Student; forwarded: boolean } {
    const c = s.courses.find((x) => x.name === r.course);
    if (!c || !r.signals.length) throw new Error("Chọn môn và ít nhất một dấu hiệu");
    const signals = [...new Set([...(s.watching?.[r.course] ?? []), ...r.signals])];
    const near = absences(c) > 0 && (absenceLeft(c) ?? 99) <= NEAR;
    if (signals.length < 2 && !r.prolonged && !near) return { forwarded: false, student: { ...s, watching: { ...s.watching, [r.course]: signals } } };
    const today = dayOf(now);
    const text = `Giảng viên báo môn ${r.course}: ${signals.map((k) => SIGNALS[k].toLowerCase()).join(", ")}`;
    return {
        forwarded: true,
        student: {
            ...s,
            openedAt: isOpen(s) ? s.openedAt : today,
            closed: undefined, // shortcut: báo lại sinh viên đã đóng thì kết quả cũ chỉ còn trong lịch sử, cần thống kê nhiều đợt thì lưu thành danh sách
            role: Math.max(isOpen(s) ? s.role : 0, 2),
            deadline: addDays(today, ROLE_DAYS),
            followSince: undefined,
            watching: { ...s.watching, [r.course]: [] },
            report: { at: isOpen(s) && s.report && reportWait(s, today) != null ? s.report.at : now, by: `Giảng viên môn ${r.course}`, course: r.course, signals }, // chưa ai liên hệ mà báo lại thì giữ mốc đầu
            log: note(s, "Giảng viên", text, now),
        },
    };
}

/* Sinh viên */
export const studentReply = (s: Student, code: ReplyCode, now = new Date().toISOString()): Student => ({ ...s, reply: { code, at: now }, log: note(s, "Sinh viên", `Phản hồi: ${REPLIES[code]}`, now) });

const plain = (t: string) => ` ${t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;
/** shortcut: dò theo từ khóa nên có thể sót, cần chuyên viên tâm lý duyệt danh sách trước khi dùng thật. */
const URGENT = ["tự tử", "tự sát", "tự hại", "tự làm đau", "muốn chết", "không muốn sống", "chẳng muốn sống", "quấy rối", "xâm hại", "bạo lực", "bị đánh"].map(plain);
export const isUrgent = (text: string) => URGENT.some((k) => plain(text).includes(k));
export const findRule = (text: string) => {
    const q = plain(text);
    const score = (r: (typeof RULES)[number]) => r.keys.filter((k) => q.includes(plain(k))).reduce((n, k) => n + k.split(" ").length, 0);
    const best = RULES.map((r) => ({ r, n: score(r) })).sort((a, b) => b.n - a.n)[0];
    return best.n > 0 ? best.r : null;
};
/** Nguy cấp thì chuyển người ngay; khớp quy chế thì trả lời kèm điều khoản; còn lại chuyển người. */
export function ask(s: Student, text: string, now = new Date().toISOString()): { student: Student; answer: string; cite?: string } {
    const urgent = isUrgent(text);
    const rule = urgent ? null : findRule(text);
    if (rule) return { student: { ...s, log: note(s, "Sinh viên", `Hỏi quy chế, hệ thống trả lời theo ${rule.cite}`, now) }, answer: rule.text, cite: rule.cite };
    return {
        student: { ...s, question: { text, at: now, urgent }, log: note(s, "Sinh viên", urgent ? "Tin nhắn có dấu hiệu khẩn cấp, cần gọi ngay" : "Có câu hỏi chờ trả lời", now) },
        answer: urgent ? "Cảm ơn bạn đã chia sẻ. Tin nhắn đã được chuyển đến người phụ trách để gọi cho bạn. Nếu bạn đang gặp nguy hiểm, hãy gọi 115 hoặc báo ngay cho người ở gần." : "Câu hỏi này cần người phụ trách trả lời. Hệ thống đã chuyển câu hỏi của bạn.",
    };
}

/* Hiệu quả */
export function impactOf(students: Student[], today: string) {
    const cared = students.filter((s) => s.openedAt);
    const first = cared.flatMap((s) => (firstReached(s) ? [{ s, day: dayOf(firstReached(s)) }] : []));
    // Kịp: đến ngày liên hệ được lần đầu, còn ít nhất một môn đáng lo chưa quá số buổi được nghỉ.
    const inTime = first.filter(({ s, day }) => s.courses.some((c) => c.minPct < 100 && risky(c) && c.marks.filter((m) => !m.here && m.d <= day).length <= absenceLeft(c)! + absences(c)));
    const states = cared.map((s) => promiseState(s, today));
    const reports = cared.filter((s) => s.report);
    const waited = reports.flatMap((s) => {
        const at = firstReached(s, Date.parse(s.report!.at));
        return at ? [daysBetween(dayOf(s.report!.at), dayOf(at))] : [];
    });
    const tickets = cared.flatMap((s) => s.tickets);
    const count = <T extends string>(xs: (T | undefined)[]) => xs.reduce<Partial<Record<T, number>>>((n, x) => (x ? { ...n, [x]: (n[x] ?? 0) + 1 } : n), {});
    return {
        open: cared.filter(isOpen).length,
        untouched: cared.filter((s) => isOpen(s) && !contacts(s).length).length,
        contacted: first.length,
        inTime: inTime.length,
        kept: states.filter((x) => x === "kept").length,
        broken: states.filter((x) => x === "broken").length,
        outcomes: count(cared.map((s) => s.closed?.outcome)),
        replies: count(cared.map((s) => (s.reply?.byStaff ? undefined : s.reply?.code))),
        reports: { total: reports.length, contacted: waited.length, onTime: waited.filter((n) => n <= CONTACT_DAYS).length },
        tickets: { total: tickets.length, done: tickets.filter((t) => t.doneAt).length, late: tickets.filter((t) => isLate(t, today)).length },
    };
}
