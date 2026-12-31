import type { Channel, Course, Entry, OutcomeCode, ReplyCode, SignalCode, Student, TicketKind } from "./model.ts";
import { addDays, settle } from "./logic.ts";

/** Dữ liệu DỰNG để minh họa, không lấy từ sinh viên hay hệ thống nào. Mọi ngày tính lùi từ `today` để lúc nào mở cũng hợp lý. */
const COURSES: [name: string, total: number, minPct: number][] = [
    ["Cơ sở dữ liệu", 30, 80],
    ["Cấu trúc dữ liệu", 30, 80],
    ["Giải tích 1", 30, 80],
    ["Xác suất thống kê", 24, 80],
    ["Mạng máy tính", 30, 80],
    ["Kinh tế vi mô", 24, 80],
    ["Tiếng Anh 2", 30, 80],
    ["Thí nghiệm vật lý", 24, 100],
];
type Talk = [daysAgo: number, hour: number, channel: Channel, reached: boolean | undefined, text: string];
interface Row {
    code: string;
    group: string;
    /** [môn, chuỗi điểm danh, % bài còn thiếu]: "." có mặt, "x" vắng, mới nhất ở cuối. */
    courses: [course: number, marks: string, homework: number][];
    role?: number;
    due?: number; // hạn của người phụ trách, tính từ hôm nay
    opened?: number | null; // mở hồ sơ mấy ngày trước; null là chưa mở
    talks?: Talk[];
    reply?: [ReplyCode, daysAgo: number];
    question?: string;
    review?: number;
    promise?: number; // buổi thứ mấy của môn đầu: -1 là buổi gần nhất, 0 là buổi tới
    follow?: number;
    report?: [daysAgo: number, SignalCode[]];
    tickets?: [TicketKind, need: string, due: number, received?: boolean, result?: string][];
    closed?: [OutcomeCode, daysAgo: number, reason?: string];
}

const ROWS: Row[] = [
    { code: "SV-2107", group: "Lớp A", courses: [[0, "......x.....x..xxxx", 60], [3, "........x......", 20]], talks: [[9, 10, "call", true, "Báo mệt, hẹn đi học lại tuần này"]], promise: -1, role: 1 },
    { code: "SV-2114", group: "Lớp A", courses: [[1, "........x....x.x.xx", 40], [6, "....x..........x..", 10]], talks: [[6, 10, "call", false, "Không nghe máy"], [3, 10, "call", false, "Không nghe máy"]], due: -1 },
    { code: "SV-2120", group: "Lớp B", courses: [[4, "...x.....x...x..xx", 55], [2, "...........x...", 30]], reply: ["bo_cuoc", 1] },
    { code: "SV-2133", group: "Lớp B", courses: [[3, "...x....x..xx", 35]], reply: ["viec_lam", 2], role: 1 },
    { code: "SV-2141", group: "Lớp C", courses: [[0, "....x....xx..xx.x", 70], [5, "....x.....x..", 40]], report: [9, ["vang", "bai_tap"]], role: 2, due: -2 },
    { code: "SV-2156", group: "Lớp C", courses: [[2, "..x......x..x....", 80]], reply: ["hoc_tap", 6], talks: [[5, 14, "meeting", true, "Không hiểu từ chương tích phân, đồng ý học phụ đạo"]], tickets: [["chuyen_mon", "Ôn lại phần tích phân trước buổi tới", -1, true]], role: 1 },
    { code: "SV-2162", group: "Lớp D", courses: [[5, "....x..x.xx..", 30], [1, "..............x", 0]], talks: [[4, 19, "call", true, "Trùng ca làm, sẽ xin đổi ca"]], reply: ["viec_lam", 5], promise: 0 },
    { code: "SV-2175", group: "Lớp D", courses: [[7, ".....x...xx", 20], [4, "......x....x....", 25]], question: "Em nghỉ buổi thí nghiệm thì có được làm bù không ạ" },
    { code: "SV-2188", group: "Lớp A", courses: [[1, "..x....xx.........", 20]], talks: [[12, 9, "call", true, "Gia đình có việc, đã xong, đi học lại"]], reply: ["co_ly_do", 13], follow: 9 },
    { code: "SV-2193", group: "Lớp B", courses: [[6, "...x..xx........", 10]], talks: [[5, 15, "message", undefined, "Hỏi thăm, gửi bài đã nghỉ"], [4, 9, "call", true, "Hết ốm, đã đi học"]], reply: ["co_ly_do", 5], promise: -1 },
    { code: "SV-2204", group: "Lớp C", courses: [[4, "....x...x...x..x", 45]], talks: [[10, 9, "call", true, "Hứa đi học đều"]], follow: 8, role: 1 },
    { code: "SV-2219", group: "Lớp D", courses: [[0, "..x.x..xxx.xxxx", 85], [2, ".x..xx.xxx.xxx", 90]], reply: ["muon_dung", 3], role: 2, talks: [[2, 14, "meeting", true, "Muốn đổi ngành, cần biết thủ tục"]], tickets: [["hoc_vu", "Cho biết điều kiện và giấy tờ chuyển ngành", 2]] },
    { code: "SV-2226", group: "Lớp A", courses: [[3, "..x.xx.xxxxx", 75]], talks: [[8, 9, "call", false, "Không nghe máy"], [5, 9, "call", false, "Không nghe máy"], [4, 20, "parent", undefined, "Gia đình tưởng vẫn đi học"]], role: 2, due: -3 },
    { code: "SV-2231", group: "Lớp B", courses: [[5, ".x..xx.xx.xx", 60]], reply: ["bo_cuoc", 4] },
    { code: "SV-2247", group: "Lớp C", courses: [[1, ".x.xx..xxx.xxx.x", 95]], report: [3, ["vang", "it_tuong_tac"]], role: 2 },
    { code: "SV-2250", group: "Lớp D", courses: [[2, "................", 70]] },
    { code: "SV-2268", group: "Lớp A", courses: [[4, "...............x.", 65]], report: [2, ["bai_tap", "diem_thap"]], role: 2, talks: [[1, 10, "call", true, "Bận dự án nhóm, sẽ nộp bài 4 trước"]], review: 2 },
    { code: "SV-2272", group: "Lớp B", courses: [[0, ".....x...x....xx..", 40]], talks: [[2, 16, "call", true, "Trùng lịch thi, đã gửi lịch"]], reply: ["trung_lich", 3], review: 4 },
    { code: "SV-2289", group: "Lớp C", courses: [[6, "...x....x...x.x.xx", 30]], reply: ["rieng_tu", 1], role: 2 },
    { code: "SV-2296", group: "Lớp D", courses: [[3, ".....x....x.x", 25]] , talks: [[1, 14, "meeting", true, "Đi làm tối, đã đổi một ca"]], reply: ["viec_lam", 2], review: 3 },
    // Chưa mở hồ sơ: để thử "Báo dấu hiệu"
    { code: "SV-2301", group: "Lớp A", opened: null, courses: [[1, "...x...x..x..x.x.", 20], [6, "...............", 0]] },
    { code: "SV-2308", group: "Lớp B", opened: null, courses: [[2, "...........x....", 30]] },
    { code: "SV-2315", group: "Lớp C", opened: null, courses: [[5, ".............", 45]] },
    // Đã đóng: có số cho bảng Hiệu quả
    { code: "SV-2322", group: "Lớp A", courses: [[0, "...xx............", 10]], talks: [[30, 9, "call", true, "Ốm, đã khỏe"]], closed: ["cai_thien", 14] },
    { code: "SV-2329", group: "Lớp B", courses: [[4, "..x.x............", 0]], talks: [[28, 15, "meeting", true, "Đổi được ca làm"]], reply: ["viec_lam", 29], closed: ["cai_thien", 12] },
    { code: "SV-2336", group: "Lớp C", courses: [[3, "xx.xxx.xxx.xx", 90]], talks: [[8, 9, "call", true, "Biết đã quá số buổi"]], reply: ["bo_cuoc", 9], closed: ["hoc_lai", 6] },
    { code: "SV-2343", group: "Lớp D", courses: [[2, "...xxxxxxxxxxxx", 100]], talks: [[25, 14, "meeting", true, "Có quyết định bảo lưu"]], reply: ["muon_dung", 26], closed: ["bao_luu", 20, "Đã có quyết định bảo lưu"] },
    { code: "SV-2350", group: "Lớp A", courses: [[1, ".xxxxxxxxxxxxx", 100]], talks: [[20, 9, "call", false, "Không nghe máy"]], closed: ["chua_xac_minh", 10] },
];

/** Sinh viên dựng thêm để hàng chờ đông hơn sức gọi một ngày: [môn, chuỗi điểm danh, % thiếu bài]. */
const MORE: Row["courses"] = [
    [0, "...x....x..x..x.x", 30], [1, "......x..x..x.xxx", 45], [2, "...x..x...x..xx.x", 50], [3, ".....x...x..x", 20],
    [4, "....x...x.x...x..x", 35], [5, "...x...x...x.", 40], [6, "..x....x..x...x.x", 25], [0, ".....x..x...x.x.", 55],
    [1, "...x......x..x..", 65], [2, ".......x....x.x.", 60], [3, "....x....x...", 15], [4, "...x...x.....x...", 55],
    [5, "......x...xx", 50], [6, ".x..x..xx.x.xx.x", 70], [0, "..x.xx..xx.xx.xx", 80], [2, "............x..", 75],
];

const at = (day: string, hour: number) => `${day}T${String(hour).padStart(2, "0")}:15:00+07:00`;

export function seed(today: string): Student[] {
    const course = ([i, text, homework]: Row["courses"][number], group: string): Course => {
        const [name, total, minPct] = COURSES[i];
        const first = 1 + ((i + group.charCodeAt(4)) % 3); // mỗi môn hai buổi một tuần, cách nhau ba ngày
        const isClass = (d: string) => [first, first + 3].includes(new Date(d).getUTCDay()) && !d.endsWith("-01-01");
        const past: string[] = [];
        for (let d = addDays(today, -1); past.length < text.length; d = addDays(d, -1)) if (isClass(d)) past.unshift(d);
        const next: string[] = [];
        for (let d = today; next.length < Math.min(6, total - text.length); d = addDays(d, 1)) if (isClass(d)) next.push(d);
        return { name, total, minPct, homework, next, marks: past.map((d, k) => ({ d, here: text[k] === "." })) };
    };
    const more: Row[] = MORE.map((c, i) => ({ code: `SV-${2401 + i * 7}`, group: `Lớp ${"ABCD"[i % 4]}`, courses: [c, [(c[0] + 3) % 7, "........x.....", 10]], opened: 3 + (i % 4) }));
    let id = 1;
    return [...ROWS, ...more].map((r) => {
        const courses = r.courses.map((c) => course(c, r.group));
        const own = courses[0];
        const back = r.follow != null ? addDays(today, -r.follow) : undefined;
        if (back) for (const c of courses) for (const m of c.marks) if (m.d >= back && r.code !== "SV-2204") m.here = true; // SV-2204 minh họa đi học lại rồi lại vắng
        const talks: Entry[] = (r.talks ?? []).map(([ago, hour, channel, reached, text]) => ({ at: at(addDays(today, -ago), hour), by: "Người chăm sóc", channel, reached, text }));
        const reply = r.reply && { code: r.reply[0], at: at(addDays(today, -r.reply[1]), 8) };
        const asked = r.question ? at(addDays(today, -1), 20) : "";
        const report = r.report && { at: at(addDays(today, -r.report[0]), 11), by: `Giảng viên môn ${own.name}`, course: own.name, signals: r.report[1] };
        const student: Student = {
            code: r.code,
            group: r.group,
            courses,
            openedAt: r.opened === null ? undefined : addDays(today, -(r.opened ?? 14)),
            role: r.role ?? 0,
            deadline: addDays(today, r.due ?? 2),
            log: [
                ...talks,
                ...(reply ? [{ at: reply.at, by: "Sinh viên", text: "Phản hồi lý do qua ứng dụng" }] : []),
                ...(report ? [{ at: report.at, by: "Giảng viên", text: `Báo dấu hiệu môn ${own.name}` }] : []),
                ...(asked ? [{ at: asked, by: "Sinh viên", text: "Có câu hỏi chờ trả lời" }] : []),
                ...(r.closed ? [{ at: at(addDays(today, -r.closed[1]), 16), by: "Người chăm sóc", text: "Đóng hồ sơ" }] : []),
            ].sort((a, b) => a.at.localeCompare(b.at)),
            tickets: (r.tickets ?? []).map(([kind, need, due, received, result]) => ({ id: id++, kind, need, due: addDays(today, due), receivedAt: received ? addDays(today, -3) : undefined, ...(result && { doneAt: addDays(today, -1), result }) })),
            reply,
            question: r.question ? { text: r.question, at: asked, urgent: false } : undefined,
            reviewAt: r.review != null ? addDays(today, r.review) : r.promise === 0 ? own.next[0] : undefined,
            promise: r.promise == null ? undefined : { course: own.name, day: r.promise < 0 ? own.marks.at(r.promise)!.d : own.next[r.promise] },
            followSince: back,
            report,
            closed: r.closed && { outcome: r.closed[0], at: at(addDays(today, -r.closed[1]), 16), reason: r.closed[2] ?? "" },
        };
        return settle(student, today);
    });
}
