import { useEffect, useMemo, useRef, useState } from "react";
import { DAILY } from "./content.ts";
import { buildQueue, contact, addDays, dayOf, doneToday, focusOf, isLate, nudgesOf, nudgeText, type Item } from "./logic.ts";
import type { Student } from "./model.ts";
import { Impact, ReportForm, TicketBoard } from "./Panels.tsx";
import { seed } from "./seed.ts";
import { StudentView } from "./StudentView.tsx";
import { Modal } from "./ui.tsx";

const KEY = "cham-soc-sinh-vien";
/** Dữ liệu nằm trong trình duyệt của người xem. Sang ngày khác thì dựng lại, vì mọi ngày trong dữ liệu mẫu tính theo hôm nay. */
function load(today: string): Student[] {
    try {
        const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
        if (saved?.day === today) return saved.students;
    } catch {
        // dữ liệu cất bị hỏng thì dựng lại
    }
    return seed(today);
}

export function App() {
    const [today] = useState(() => dayOf(Date.now())); // shortcut: để mở qua nửa đêm thì vẫn là hôm qua, tải lại trang là đúng
    const [students, setStudents] = useState(() => load(today));
    const [code, setCode] = useState(() => decodeURIComponent(location.hash.slice(1)));
    const [popup, setPopup] = useState<"" | "report" | "tickets" | "impact" | "nudge">("");
    const [find, setFind] = useState("");
    const [toast, setToast] = useState("");
    const toastRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        try {
            localStorage.setItem(KEY, JSON.stringify({ day: today, students }));
        } catch {
            setToast("Trình duyệt không cho lưu: tải lại trang sẽ mất phần vừa ghi");
        }
    }, [students, today]);
    useEffect(() => {
        const read = () => setCode(decodeURIComponent(location.hash.slice(1)));
        addEventListener("hashchange", read);
        return () => removeEventListener("hashchange", read);
    }, []);
    useEffect(() => {
        const el = toastRef.current!;
        if (el.matches(":popover-open")) el.hidePopover();
        if (!toast) return;
        el.showPopover(); // lớp trên cùng, để báo lỗi không bị cửa sổ che
        const t = setTimeout(() => setToast(""), 4000);
        return () => clearTimeout(t);
    }, [toast]);

    const queue = useMemo(() => buildQueue(students, today), [students, today]);
    const picked = students.find((s) => s.code === code);
    const shown = picked ?? queue.find((i) => i.today)?.s ?? queue[0]?.s;
    const open = (c: string) => {
        location.hash = c;
        setPopup("");
    };
    /** Làm một thao tác trên hồ sơ. Thao tác không hợp lệ thì báo lý do và giữ nguyên. */
    const change = (c: string, work: (s: Student) => Student, done?: string, next = false) => {
        try {
            const list = students.map((s) => (s.code === c ? work(s) : s));
            setStudents(list);
            if (done) setToast(done);
            if (next) open(buildQueue(list, today).find((i) => i.today && i.s.code !== c)?.s.code ?? c);
            return true;
        } catch (e) {
            setToast((e as Error).message);
            return false;
        }
    };

    const text = find.trim().toLowerCase();
    const list = text ? queue.filter((i) => [i.s.code, i.s.group, ...i.s.courses.map((c) => c.name)].join(" ").toLowerCase().includes(text)) : queue;
    const done = doneToday(students, today);
    const nudges = nudgesOf(queue);
    const late = students.flatMap((s) => s.tickets).filter((t) => isLate(t, today)).length;
    const groups: [string, Item[]][] = [
        ["Chưa đến lượt", list.filter((i) => i.group === "call" && !i.today && !i.lost)],
        ["Đã quá số buổi, tư vấn học lại", list.filter((i) => i.group === "call" && !i.today && i.lost)],
        ["Chờ đến hẹn", list.filter((i) => i.group === "wait")],
        ["Đang theo dõi", list.filter((i) => i.group === "follow")],
        ["Đã xử lý hôm nay", list.filter((i) => i.group === "done")],
    ];
    const rows = (items: Item[]) => (
        <ul>
            {items.map((i) => (
                <li key={i.s.code}>
                    <button type="button" className="row" aria-current={i.s.code === shown?.code} onClick={() => open(i.s.code)}>
                        <b>{i.s.code}</b>
                        {i.rescue && <span className={`pill ${i.rescue.left < 0 ? "" : i.rescue.left <= 1 ? "red" : "amber"}`}>{i.rescue.left < 0 ? `Quá ${-i.rescue.left} buổi` : i.rescue.left === 0 ? "Hết buổi nghỉ" : `Còn ${i.rescue.left} buổi`}</span>}
                        <small className={i.urgent ? "bad" : ""}>{i.reason}</small>
                    </button>
                </li>
            ))}
        </ul>
    );
    const first = list.filter((i) => i.today);

    return (
        <div className={`desk ${picked ? "picked" : ""}`}>
            <nav aria-label="Hàng chờ">
                <header>
                    <h1>Bàn chăm sóc</h1>
                    <span>{`${done}/${DAILY} hôm nay`}</span>
                    <progress max={DAILY} value={done} aria-label="Đã xử lý hôm nay" />
                    <input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Tìm theo mã, lớp, môn" aria-label="Tìm theo mã, lớp, môn" />
                </header>
                <div className="scroll">
                    {text && !list.length && <p className="muted">Không tìm thấy sinh viên phù hợp</p>}
                    {(first.length > 0 || !text) && <h2>Cần liên hệ hôm nay</h2>}
                    {!text && !first.length && <p className="muted">Đã hoàn thành danh sách hôm nay</p>}
                    {rows(first)}
                    {!text && nudges.length > 0 && (
                        <button type="button" className="soft wide" onClick={() => setPopup("nudge")}>
                            {`Nhắn nhắc ${nudges.length} sinh viên sắp hết buổi`}
                        </button>
                    )}
                    {groups.map(([title, items]) =>
                        items.length ? (
                            <details key={title + Boolean(text)} open={Boolean(text)}>
                                <summary>{`${title} (${items.length})`}</summary>
                                {rows(items)}
                            </details>
                        ) : null,
                    )}
                </div>
                <footer>
                    <button type="button" onClick={() => setPopup("report")}>
                        Báo dấu hiệu
                    </button>
                    <button type="button" onClick={() => setPopup("tickets")}>
                        Phiếu hỗ trợ{late > 0 && <em aria-label={`${late} phiếu quá hạn`}>{late}</em>}
                    </button>
                    <button type="button" onClick={() => setPopup("impact")}>
                        Hiệu quả
                    </button>
                    <p>
                        Dữ liệu minh họa.{" "}
                        <button
                            type="button"
                            className="link"
                            onClick={() => {
                                setStudents(seed(today));
                                history.replaceState(null, "", location.pathname);
                                setCode("");
                                setToast("Đã khôi phục dữ liệu ban đầu");
                            }}
                        >
                            Khôi phục ban đầu
                        </button>
                    </p>
                </footer>
            </nav>
            <main>
                <button type="button" className="back link" onClick={() => { history.replaceState(null, "", location.pathname); setCode(""); }}>
                    ‹ Hàng chờ
                </button>
                {shown ? <StudentView key={shown.code} s={shown} focus={focusOf(shown, today)} today={today} change={(...a) => change(shown.code, ...a)} /> : <p className="card">Không còn hồ sơ nào đang mở</p>}
            </main>

            {popup === "nudge" && (
                <Nudge
                    items={nudges}
                    onClose={() => setPopup("")}
                    onSend={(codes) => {
                        const now = new Date().toISOString();
                        setStudents(students.map((s) => (codes.includes(s.code) ? contact(s, { channel: "message", bulk: true, text: nudgeText(nudges.find((i) => i.s === s)!.rescue!), reviewAt: addDays(today, 1) }, now) : s)));
                        setToast(`Đã gửi ${codes.length} tin nhắn`);
                        setPopup("");
                    }}
                />
            )}
            {popup === "report" && <ReportForm students={students} today={today} change={change} onOpen={open} onClose={() => setPopup("")} />}
            {popup === "tickets" && <TicketBoard students={students} today={today} change={change} onClose={() => setPopup("")} />}
            {popup === "impact" && <Impact students={students} today={today} onClose={() => setPopup("")} />}
            <div role="status" className="toast" popover="manual" ref={toastRef}>
                {toast}
            </div>
        </div>
    );
}

function Nudge({ items, onSend, onClose }: { items: Item[]; onSend: (codes: string[]) => void; onClose: () => void }) {
    const [skip, setSkip] = useState<string[]>([]);
    const codes = items.map((i) => i.s.code).filter((c) => !skip.includes(c));
    return (
        <Modal title="Nhắn nhắc trước buổi học tới" onClose={onClose}>
            <p className="muted">Các sinh viên này chưa đến lượt liên hệ hôm nay nhưng chỉ còn 0 đến 1 buổi được nghỉ. Ngày mai các sinh viên này trở lại danh sách. Bỏ chọn sinh viên không cần nhắn.</p>
            {items.map(({ s, rescue }) => (
                <label key={s.code} className="check box">
                    <input type="checkbox" checked={!skip.includes(s.code)} onChange={() => setSkip(skip.includes(s.code) ? skip.filter((c) => c !== s.code) : [...skip, s.code])} />
                    <span>
                        <b>{s.code}</b>
                        <br />
                        {nudgeText(rescue!)}
                    </span>
                </label>
            ))}
            <button type="button" className="main sticky" disabled={!codes.length} onClick={() => onSend(codes)}>
                {`Gửi ${codes.length} tin nhắn`}
            </button>
        </Modal>
    );
}
