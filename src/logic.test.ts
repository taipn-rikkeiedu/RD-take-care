import assert from "node:assert/strict";
import { test } from "node:test";
import { DAILY } from "./content.ts";
import { absenceLeft, addDays, addTicket, ask, buildQueue, close, closeError, contact, doneToday, findRule, firstReached, follow, groupOf, handOver, impactOf, isUrgent, nudgesOf, promiseState, report, rescueOf, scriptCode, settle, showDay, stableDays, streak, studentReply, workTicket } from "./logic.ts";
import type { Student } from "./model.ts";
import { seed } from "./seed.ts";

const T = "2026-12-31";
const now = (h = 9) => `${T}T${String(h).padStart(2, "0")}:00:00+07:00`;
const make = (marks: string, more: Partial<Student> = {}, total = 30, minPct = 80): Student => ({
    code: "SV-1", group: "Lớp A", role: 0, deadline: T, openedAt: "2026-12-01", log: [], tickets: [],
    courses: [{ name: "Toán", total, minPct, homework: 0, next: ["2027-01-02", "2027-01-05"], marks: [...marks].map((m, i) => ({ d: addDays(T, i - marks.length), here: m === "." })) }],
    ...more,
});
const talked = (s: Student, promise?: string) => contact(s, { channel: "call", reached: true, text: "x", reviewAt: "2027-01-03", promise: promise ? { day: promise, course: "Toán" } : undefined }, now());

test("số buổi còn được nghỉ và chuỗi vắng", () => {
    assert.equal(absenceLeft(make("..xx.xx").courses[0]), 2); // 20% của 30 là 6
    assert.equal(streak(make("..xx.xx").courses[0]), 2);
    assert.equal(streak(make("...").courses[0]), 0);
    assert.equal(absenceLeft(make("x", {}, 24, 100).courses[0]), null);
    assert.equal(rescueOf(make("....")), null);
    assert.equal(showDay("2027-01-03"), "chủ nhật, 3/1");
});
test("còn kịp đứng trước đã quá mức, câu hỏi khẩn cấp đứng đầu", () => {
    const q = buildQueue([make("xxxxxxxx", { code: "qua" }), make(".....xxxxx", { code: "con1" }), make("xxxxxx....", { code: "con0" }), make("....", { code: "khan", question: { text: "", at: now(), urgent: true } })], T);
    assert.deepEqual(q.map((i) => i.s.code), ["khan", "con0", "con1", "qua"]);
});
test("mỗi ngày vừa sức gọi, vẫn chừa chỗ cho người đã quá mức", () => {
    const many = Array.from({ length: 30 }, (_, i) => make(i < 20 ? "xxxxx....." : "xxxxxxxx", { code: `S${i}` }));
    const picked = buildQueue(many, T).filter((i) => i.today);
    assert.equal(picked.length, DAILY);
    assert.equal(picked.filter((i) => i.lost).length, 2);
    many[0] = talked(many[0]);
    assert.equal(doneToday(many, T), 1);
    assert.equal(buildQueue(many, T).filter((i) => i.today).length, DAILY - 1);
});
test("hẹn đi học: giữ, lỡ, hôm nay, chưa tới", () => {
    const on = (day: string) => promiseState(make("..x.", { promise: { day, course: "Toán" } }), T);
    assert.deepEqual([on(addDays(T, -1)), on(addDays(T, -2)), on(T), on("2027-01-02")], ["kept", "broken", "today", "waiting"]);
    const s = talked(make("xxxx."), "2027-01-02");
    assert.equal(s.reviewAt, "2027-01-02");
    assert.equal(groupOf(s, T), "done");
    assert.equal(groupOf(s, addDays(T, 1)), "wait");
    assert.equal(groupOf(s, "2027-01-02"), "call");
    assert.equal(talked(s).promise, undefined);
});
test("đi học lại: phải liên hệ được trước, vắng lại thì quay về hàng chờ", () => {
    assert.throws(() => follow(make("xx"), true), /liên hệ được/);
    const s = follow(talked(make("xxx.")), true, now());
    assert.equal(groupOf(s, T), "follow");
    assert.equal(stableDays(s, addDays(T, 7)), 7);
    s.courses[0].marks.push({ d: "2027-01-02", here: false });
    assert.equal(stableDays(s, addDays(T, 7)), 0);
    assert.equal(groupOf(s, "2027-01-03"), "call");
});
test("giữ hẹn thì tự chuyển sang theo dõi, vắng lại thì không", () => {
    const at = (n: number) => ({ promise: { day: addDays(T, n), course: "Toán" } });
    assert.equal(settle(make("xx..", at(-2)), T).followSince, addDays(T, -2));
    assert.equal(settle(make("xx.x", at(-2)), T).followSince, undefined);
});
test("sinh viên báo chuyện riêng thì có mặt hôm nay dù danh sách đã đầy", () => {
    const many = Array.from({ length: 20 }, (_, i) => make("xxxxxx", { code: `S${i}` }));
    const quiet = studentReply(make("x....", { code: "rieng" }), "rieng_tu", now());
    assert.ok(buildQueue([...many, quiet], T).find((i) => i.s.code === "rieng")!.today);
});
test("gọi hụt người đang hỏi: câu thường để mai, khẩn cấp vẫn đứng đầu", () => {
    const miss = (urgent: boolean) => contact(make("xx", { question: { text: "", at: now(8), urgent } }), { channel: "call", reached: false, text: "x", reviewAt: addDays(T, 1) }, now());
    assert.equal(groupOf(miss(false), T), "done");
    assert.equal(groupOf(miss(false), addDays(T, 1)), "call");
    assert.equal(groupOf(miss(true), T), "call");
});
test("chỉ gặp phụ huynh hoặc gọi hụt thì chưa tính là liên hệ được", () => {
    const base = { text: "x", reviewAt: T };
    assert.equal(firstReached(contact(make("x"), { ...base, channel: "parent", reached: true }, now())), undefined);
    assert.equal(firstReached(contact(make("x"), { ...base, channel: "call", reached: false }, now())), undefined);
});
test("đóng hồ sơ theo kết quả thật", () => {
    const s = make("xxx");
    assert.match(closeError(s, "hoc_lai", "", T)!, /Chưa liên hệ/);
    assert.match(closeError(s, "bao_luu", " ", T)!, /căn cứ/);
    assert.equal(closeError(s, "bao_luu", "Quyết định số 5", T), null);
    assert.equal(closeError(s, "chua_xac_minh", "", T), null);
    assert.match(closeError(talked(s), "cai_thien", "", T)!, /0\/7/);
    assert.match(closeError(talked(s), "thoi_hoc", "", T)!, /lý do/);
    assert.throws(() => close(s, "hoc_lai", ""));
    assert.equal(buildQueue([close(talked(s), "hoc_lai", "", now())], T).length, 0);
    const steady = follow(talked(make("xx....")), true, `${addDays(T, -8)}T09:00:00+07:00`);
    assert.equal(closeError({ ...steady, courses: make("......").courses }, "cai_thien", "", T), null);
});
test("giảng viên báo: dấu hiệu lẻ chờ thêm, cộng dồn hai dấu hiệu hoặc sát mức thì chuyển", () => {
    const s = make(".....x", { openedAt: undefined });
    const one = report(s, { course: "Toán", signals: ["bai_tap"], prolonged: false }, now());
    assert.equal(one.forwarded, false);
    assert.equal(buildQueue([one.student], T).length, 0);
    const two = report(one.student, { course: "Toán", signals: ["diem_thap"], prolonged: false }, now());
    assert.equal(two.forwarded, true);
    assert.equal(two.student.role, 2);
    assert.equal(buildQueue([two.student], T)[0].group, "call");
    assert.equal(report(make("xxxxx."), { course: "Toán", signals: ["vang"], prolonged: false }).forwarded, true);
    assert.throws(() => report(s, { course: "Toán", signals: [], prolonged: true }));
});
test("sinh viên hỏi: quy chế trả lời, khẩn cấp và câu lạ chuyển người", () => {
    assert.equal(findRule("nghỉ mấy buổi thì bị cấm thi?")?.cite, "Điều 10, khoản 1");
    assert.ok(isUrgent("Em không muốn sống nữa") && isUrgent("em muon chet"));
    assert.ok(isUrgent("máy em muốn chết rồi")); // thà báo nhầm còn hơn sót
    assert.equal(ask(make("x"), "bảo lưu thế nào", now()).student.question, undefined);
    assert.equal(ask(make("x"), "phòng học ở đâu", now()).student.question?.urgent, false);
    assert.equal(scriptCode(ask(make("x"), "em bị đánh", now()).student, "Toán", T), "nguy_cap");
});
test("nội dung trao đổi đổi theo tình trạng", () => {
    assert.equal(scriptCode(make("..xx"), "Toán", T), "chua_ro");
    assert.equal(scriptCode(studentReply(make("..xx"), "viec_lam", now()), "Toán", T), "viec_lam");
    assert.equal(scriptCode(talked(studentReply(make("..xx"), "viec_lam", now(8))), "Toán", T), "theo_lai");
    assert.equal(scriptCode(talked(studentReply(make("..xx"), "rieng_tu", now(8))), "Toán", T), "rieng_tu");
    assert.equal(groupOf(studentReply(talked(make("..xx")), "rieng_tu", now(10)), T), "call"); // có tin mới sau khi vừa gọi
});
test("chuyển người phụ trách và phiếu hỗ trợ", () => {
    assert.throws(() => handOver(make("x"), " "));
    assert.throws(() => handOver(make("x", { role: 3 }), "a"));
    assert.equal(handOver(make("x"), "Đã gọi 2 lần", now()).role, 1);
    assert.throws(() => addTicket(make("x"), { kind: "hoc_vu", need: "a", due: "2026-12-30" }, 1, now()));
    let s = addTicket(make("x"), { kind: "hoc_vu", need: "a", due: T }, 1, now());
    s = workTicket(s, 1, undefined, now());
    assert.ok(s.tickets[0].receivedAt && !s.tickets[0].doneAt);
    assert.equal(workTicket(s, 1, "xong", now()).tickets[0].result, "xong");
});
test("nhắn nhắc: đúng người, không tính là một lượt chăm sóc", () => {
    const many = Array.from({ length: 14 }, (_, i) => make("xxxxx.....", { code: `S${i}`, reply: i === 13 ? { code: "rieng_tu", at: "2026-12-20T09:00:00+07:00" } : undefined }));
    const nudges = nudgesOf(buildQueue(many, T));
    assert.ok(nudges.length >= 3 && nudges.every((i) => i.s.reply?.code !== "rieng_tu"));
    const sent = contact(nudges[0].s, { channel: "message", text: "a", bulk: true, reviewAt: addDays(T, 1) }, now());
    assert.equal(groupOf(sent, T), "wait");
    assert.equal(doneToday([sent], T), 0);
});
test("dữ liệu dựng hợp lý ở mọi ngày trong tuần, đủ các tình huống", () => {
    for (let i = 0; i < 14; i++) {
        const today = addDays("2026-12-28", i);
        const all = seed(today);
        assert.equal(new Set(all.map((s) => s.code)).size, all.length);
        for (const s of all) for (const c of s.courses) {
            assert.ok(c.marks.every((m) => m.d < today) && c.next.every((d) => d >= today) && c.marks.length + c.next.length <= c.total, s.code);
        }
        const q = buildQueue(all, today);
        assert.equal(q.filter((x) => x.today).length, DAILY, today);
        assert.ok(nudgesOf(q).length > 0 && q.some((x) => x.group === "follow") && q.some((x) => x.group === "wait"));
        const n = impactOf(all, today);
        assert.ok(n.inTime < n.contacted && n.broken > 0 && n.kept > 0 && n.tickets.late === 1);
        assert.equal(closeError(all.find((s) => s.code === "SV-2188")!, "cai_thien", "", today), null);
    }
});
