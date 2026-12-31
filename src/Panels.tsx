import { useState } from "react";
import { CONTACT_DAYS, OUTCOMES, OUTCOME_GROUPS, REPLIES, SIGNALS, TICKETS } from "./content.ts";
import { dayOf, firstReached, impactOf, daysBetween, report, reportWait, showDay, workTicket } from "./logic.ts";
import type { OutcomeCode, ReplyCode, SignalCode, Student } from "./model.ts";
import { ticketState } from "./StudentView.tsx";
import { Modal } from "./ui.tsx";

interface Props {
    students: Student[];
    today: string;
    onClose: () => void;
}
type Change = (code: string, work: (s: Student) => Student, done?: string) => boolean;

export function ReportForm({ students, today, change, onOpen, onClose }: Props & { change: Change; onOpen: (code: string) => void }) {
    const [code, setCode] = useState("");
    const [course, setCourse] = useState("");
    const [signals, setSignals] = useState<SignalCode[]>([]);
    const [prolonged, setProlonged] = useState(false);
    const [result, setResult] = useState<{ code: string; forwarded: boolean }>();
    const student = students.find((s) => s.code === code);
    const sent = students.filter((s) => s.report).sort((a, b) => Date.parse(b.report!.at) - Date.parse(a.report!.at));
    if (result)
        return (
            <Modal title="Giảng viên báo dấu hiệu" onClose={onClose}>
                <p className="say">{result.forwarded ? `Đã chuyển cố vấn học tập. Hạn liên hệ: ${CONTACT_DAYS} ngày.` : "Đã ghi nhận. Mới có một dấu hiệu lẻ nên giảng viên theo dõi thêm, chưa chuyển cố vấn."}</p>
                {result.forwarded && (
                    <button type="button" className="main" onClick={() => onOpen(result.code)}>
                        Mở hồ sơ
                    </button>
                )}
                <button type="button" className="soft wide" onClick={() => { setResult(undefined); setCode(""); setCourse(""); setSignals([]); setProlonged(false); }}>
                    Báo sinh viên khác
                </button>
            </Modal>
        );
    return (
        <Modal title="Giảng viên báo dấu hiệu" onClose={onClose}>
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    let forwarded = false;
                    if (change(code, (s) => { const r = report(s, { course, signals, prolonged }); forwarded = r.forwarded; return r.student; })) setResult({ code, forwarded });
                }}
            >
                <label>
                    Sinh viên
                    <select autoFocus value={code} onChange={(e) => { setCode(e.target.value); setCourse(""); }}>
                        <option value="">Chọn sinh viên</option>
                        {students.map((s) => (
                            <option key={s.code} value={s.code}>{`${s.code}, ${s.group}`}</option>
                        ))}
                    </select>
                </label>
                {student && (
                    <label>
                        Môn
                        <select value={course} onChange={(e) => setCourse(e.target.value)}>
                            <option value="">Chọn môn</option>
                            {student.courses.map((c) => (
                                <option key={c.name}>{c.name}</option>
                            ))}
                        </select>
                    </label>
                )}
                <fieldset>
                    <legend>Dấu hiệu thấy trong tuần</legend>
                    {(Object.keys(SIGNALS) as SignalCode[]).map((k) => (
                        <label key={k} className="check">
                            <input type="checkbox" checked={signals.includes(k)} onChange={() => setSignals(signals.includes(k) ? signals.filter((x) => x !== k) : [...signals, k])} />
                            <span>{SIGNALS[k]}</span>
                        </label>
                    ))}
                    <label className="check">
                        <input type="checkbox" checked={prolonged} onChange={() => setProlonged(!prolonged)} />
                        <span>Đã kéo dài từ 2 tuần</span>
                    </label>
                </fieldset>
                <small>Một dấu hiệu lẻ thì giảng viên theo dõi thêm. Kéo dài, từ hai dấu hiệu, hoặc chỉ còn 0 đến 1 buổi được nghỉ thì chuyển cố vấn ngay.</small>
                <button type="submit" className="main" disabled={!course || !signals.length}>
                    Gửi báo cáo
                </button>
            </form>
            <details>
                <summary>{`Báo cáo đã gửi và kết quả (${sent.length})`}</summary>
                {sent.map((s) => {
                    const at = firstReached(s, Date.parse(s.report!.at));
                    const waited = reportWait(s, today);
                    return (
                        <p key={s.code} className="box">
                            <b>{s.code}</b>
                            {`, ${s.report!.course}, báo ${showDay(dayOf(s.report!.at))}. `}
                            <span className={waited != null && waited >= CONTACT_DAYS ? "bad" : ""}>{s.closed ? `Đã đóng: ${OUTCOMES[s.closed.outcome].label}` : at ? `Liên hệ được sau ${daysBetween(dayOf(s.report!.at), dayOf(at))} ngày` : `Chưa liên hệ được, đã ${waited} ngày`}</span>
                        </p>
                    );
                })}
            </details>
        </Modal>
    );
}

/** Nơi nhận phiếu chỉ thấy việc cần làm và hạn. */
export function TicketBoard({ students, today, change, onClose }: Props & { change: Change }) {
    const [office, setOffice] = useState("");
    const [results, setResults] = useState<Record<number, string>>({});
    const all = students
        .flatMap((s) => s.tickets.map((t) => ({ t, s })))
        .filter(({ t }) => !office || TICKETS[t.kind].office === office)
        .sort((a, b) => Number(Boolean(a.t.doneAt)) - Number(Boolean(b.t.doneAt)) || a.t.due.localeCompare(b.t.due));
    return (
        <Modal title="Phiếu hỗ trợ" onClose={onClose}>
            <p className="muted">Nơi nhận chỉ thấy việc cần làm và hạn, không thấy lý do riêng hay lịch sử chăm sóc của sinh viên.</p>
            <select value={office} onChange={(e) => setOffice(e.target.value)} aria-label="Nơi nhận">
                <option value="">Tất cả nơi nhận</option>
                {[...new Set(Object.values(TICKETS).map((t) => t.office))].map((o) => (
                    <option key={o}>{o}</option>
                ))}
            </select>
            {!all.length && <p className="muted">Không có phiếu nào</p>}
            {all.map(({ t, s }) => {
                const [label, tone] = ticketState(t, today);
                return (
                    <form key={t.id} className="box" onSubmit={(e) => { e.preventDefault(); change(s.code, (x) => workTicket(x, t.id, results[t.id]), "Đã báo kết quả về hồ sơ"); }}>
                        <div>
                            <b>{t.need}</b> <span className={`pill ${tone}`}>{label}</span>
                            <br />
                            <small>{`${TICKETS[t.kind].office}, hạn ${showDay(t.due)}. ${s.code}, ${s.group}`}</small>
                        </div>
                        {t.doneAt ? (
                            <p className="good">{t.result}</p>
                        ) : t.receivedAt ? (
                            <div className="inline">
                                <input aria-label="Kết quả xử lý" placeholder="Kết quả xử lý" maxLength={300} value={results[t.id] ?? ""} onChange={(e) => setResults({ ...results, [t.id]: e.target.value })} />
                                <button type="submit" className="soft" disabled={!results[t.id]?.trim()}>
                                    Hoàn tất
                                </button>
                            </div>
                        ) : (
                            <button type="button" className="soft" onClick={() => change(s.code, (x) => workTicket(x, t.id), "Đã tiếp nhận phiếu")}>
                                Tiếp nhận
                            </button>
                        )}
                    </form>
                );
            })}
        </Modal>
    );
}

export function Impact({ students, today, onClose }: Props) {
    const n = impactOf(students, today);
    const row = (label: string, value: number, of?: number) => (
        <div className="stat" key={label}>
            <span>{label}</span>
            <b>{of == null ? value : `${value} trên ${of}`}</b>
            {of != null && <meter min={0} max={of || 1} value={value} aria-hidden="true" />}
        </div>
    );
    return (
        <Modal title="Hiệu quả" onClose={onClose}>
            <p className="muted">Đếm trên dữ liệu minh họa, chưa đủ để kết luận.</p>
            <h3>Hỗ trợ có kịp không</h3>
            {row("Liên hệ được khi còn môn cứu kịp", n.inTime, n.contacted)}
            {row("Giữ đúng buổi đã hẹn đi học", n.kept, n.kept + n.broken)}
            {row(`Giảng viên báo, liên hệ được trong ${CONTACT_DAYS} ngày`, n.reports.onTime, n.reports.total)}
            {row("Hồ sơ đang mở chưa ai liên hệ", n.untouched, n.open)}
            <h3>Hồ sơ đã đóng, theo 4 nhóm của Thông tư 83/2026</h3>
            {(Object.keys(OUTCOME_GROUPS) as (keyof typeof OUTCOME_GROUPS)[]).map((g) => row(OUTCOME_GROUPS[g], (Object.keys(OUTCOMES) as OutcomeCode[]).filter((k) => OUTCOMES[k].group === g).reduce((sum, k) => sum + (n.outcomes[k] ?? 0), 0)))}
            <h3>Lý do sinh viên tự phản hồi</h3>
            {(Object.keys(REPLIES) as ReplyCode[]).filter((k) => n.replies[k]).sort((a, b) => n.replies[b]! - n.replies[a]!).map((k) => row(REPLIES[k], n.replies[k]!))}
            <h3>Phiếu hỗ trợ</h3>
            {row("Đã hoàn tất", n.tickets.done, n.tickets.total)}
            {row("Quá hạn", n.tickets.late, n.tickets.total)}
        </Modal>
    );
}
