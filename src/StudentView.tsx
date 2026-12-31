import { useState } from "react";
import { CHANNELS, OUTCOMES, REPLIES, ROLES, RULES_SOURCE, SCRIPTS, SIGNALS, STABLE_DAYS, STORIES, TICKETS, TICKET_FOR } from "./content.ts";
import { absenceLeft, addDays, addTicket, ask, checksOf, close, closeError, contact, firstReached, follow, handOver, isLate, isOpen, missedHours, promiseState, relapseOf, reportWait, scriptOf, showDay, showTime, similarTo, stableDays, streak, studentReply, type Contact } from "./logic.ts";
import type { Channel, OutcomeCode, ReplyCode, Student, Ticket, TicketKind } from "./model.ts";
import { Choice, Modal } from "./ui.tsx";

type Change = (work: (s: Student) => Student, done?: string, next?: boolean) => boolean;
interface Props {
    s: Student;
    today: string;
    change: Change;
}
type Story = (typeof STORIES)[number];

export function StudentView({ s, focus, today, change }: Props & { focus: string }) {
    const [popup, setPopup] = useState<"" | "student" | "log" | "tickets" | "similar" | "move" | "close">("");
    const [picked, setCourse] = useState("");
    const [story, setStory] = useState<Story>();
    const [text, setText] = useState("");
    const course = picked || focus;
    const open = isOpen(s);
    const shut = () => setPopup("");
    const last = s.log.findLast((e) => e.channel);
    const missed = missedHours(s);
    const waited = reportWait(s, today);
    const promise = promiseState(s, today);
    const relapse = relapseOf(s);
    const late = s.tickets.filter((t) => isLate(t, today)).length;
    const pending = s.tickets.filter((t) => !t.doneAt).length;
    const similar = similarTo(s, course);
    const script = scriptOf(s, course, today);
    const status = relapse
        ? `Đi học lại rồi lại vắng ${showDay(relapse)}.`
        : s.followSince
          ? `Đã đi học lại, ổn định ${stableDays(s, today)}/${STABLE_DAYS} ngày.`
          : { broken: `Hẹn đi học ${showDay(s.promise?.day ?? today)} nhưng vắng.`, today: "Hôm nay có buổi đã hẹn đi học.", waiting: `Hẹn đi học ${showDay(s.promise?.day ?? today)}.`, kept: "" }[promise ?? "kept"];

    return (
        <article>
            <header className="card">
                <div className="top">
                    <div>
                        <h2>
                            {s.code} <small>{s.group}</small>
                        </h2>
                        <p className={open && s.deadline < today ? "bad" : "muted"}>{open ? `Phụ trách: ${ROLES[s.role]}, ${s.deadline < today ? "quá hạn từ" : "hạn"} ${showDay(s.deadline)}` : s.closed ? `Đã đóng: ${OUTCOMES[s.closed.outcome].label}` : "Chưa có hồ sơ chăm sóc"}</p>
                    </div>
                    {open && (
                        <div className="actions">
                            <button type="button" className="soft" onClick={() => change((x) => follow(x, !s.followSince), s.followSince ? "Đã ngừng theo dõi" : "Đã chuyển sang theo dõi")}>
                                {s.followSince ? "Ngừng theo dõi" : "Đã đi học lại"}
                            </button>
                            {ROLES[s.role + 1] && (
                                <button type="button" className="soft" onClick={() => setPopup("move")}>{`Chuyển ${ROLES[s.role + 1]}`}</button>
                            )}
                            <button type="button" className="soft bad" onClick={() => setPopup("close")}>
                                Đóng hồ sơ
                            </button>
                        </div>
                    )}
                </div>
                {waited != null && <p className={waited > 6 ? "bad" : ""}>{`${s.report!.by} báo ${s.report!.signals.map((k) => SIGNALS[k].toLowerCase()).join(", ")}. ${waited ? `Đã ${waited} ngày` : "Mới báo"}, chưa liên hệ được.`}</p>}
                <div className="top">
                    <p className="story">
                        {status && <b className={promise === "broken" || relapse ? "bad" : "good"}>{status} </b>}
                        {last ? `Gần nhất ${showTime(last.at)}: ${last.text}` : "Chưa có lượt liên hệ nào"}
                        {missed.length > 0 && <strong>{`Đã gọi không được lúc ${missed.join(", ")}. Nên đổi khung giờ.`}</strong>}
                    </p>
                    <div className="links">
                        <button type="button" className="link" onClick={() => setPopup("log")}>{`Lịch sử (${s.log.length})`}</button>
                        <button type="button" className={`link ${late ? "bad" : ""}`} onClick={() => setPopup("tickets")}>{`Phiếu hỗ trợ${late ? `: ${late} quá hạn` : pending ? `: ${pending} đang chờ` : ""}`}</button>
                        {similar.length > 0 && (
                            <button type="button" className="link" onClick={() => setPopup("similar")}>
                                Tình huống tương tự
                            </button>
                        )}
                    </div>
                </div>
            </header>

            <section className="card courses" aria-label="Điểm danh từng môn">
                {s.courses.map((c) => {
                    const left = absenceLeft(c);
                    const missing = c.marks.filter((m) => !m.here).length;
                    const facts = [streak(c) > 1 && `vắng ${streak(c)} buổi liền`, c.homework > 0 && `thiếu ${c.homework}% bài tập`, c.next[0] && `buổi tới ${showDay(c.next[0])}`].filter(Boolean).join(", ");
                    return (
                        <button type="button" key={c.name} className="course" aria-pressed={c.name === course} title="Trao đổi về môn này" onClick={() => setCourse(c.name)}>
                            <span>
                                <b>{c.name}</b>
                                <small>{facts}</small>
                            </span>
                            <span className="marks" role="img" aria-label={`Vắng ${missing} trong ${c.marks.length} buổi đã học`} title="Vạch thấp: có mặt. Vạch cao: vắng.">
                                {c.marks.map((m) => (
                                    <i key={m.d} className={m.here ? "" : "x"} title={`${showDay(m.d)}: ${m.here ? "có mặt" : "vắng"}`} />
                                ))}
                            </span>
                            <span className={left != null && missing && left <= 1 ? "bad" : ""}>{left == null ? "Phải dự đủ" : left < 0 ? `Quá ${-left} buổi` : left === 0 ? "Hết buổi nghỉ" : `Còn ${left} buổi`}</span>
                        </button>
                    );
                })}
            </section>

            {open ? <Work key={`${course}${script.code}${s.reply?.code}${story?.said}`} s={s} course={course} today={today} change={change} story={story} onPhone={() => setPopup("student")} /> : <p className="card muted">{s.closed ? "Hồ sơ đã đóng. Giảng viên báo dấu hiệu mới thì hồ sơ tự mở lại." : "Dùng nút Báo dấu hiệu nếu sinh viên cần được chăm sóc."}</p>}

            {popup === "student" && <Phone s={s} course={course} change={change} onClose={shut} />}
            {popup === "log" && (
                <Modal title="Lịch sử chăm sóc" onClose={shut}>
                    {!s.log.length && <p className="muted">Chưa có ghi nhận nào</p>}
                    {s.log.toReversed().map((e, i) => (
                        <p key={i} className="box">
                            <small>{[showTime(e.at), e.by, e.channel && CHANNELS[e.channel].label.toLowerCase(), e.reached === false && "không liên hệ được"].filter(Boolean).join(", ")}</small>
                            {e.text}
                        </p>
                    ))}
                </Modal>
            )}
            {popup === "tickets" && (
                <Modal title="Phiếu hỗ trợ" onClose={shut}>
                    <Tickets s={s} today={today} change={change} />
                </Modal>
            )}
            {popup === "similar" && (
                <Modal title="Tình huống tương tự" onClose={shut}>
                    <p className="muted">Tình huống soạn để minh họa, không phải sinh viên thật.</p>
                    {similar.map((x) => (
                        <section key={x.said} className="box">
                            <h3>{x.said}</h3>
                            <p>{`Đã thực hiện: ${x.did}.`}</p>
                            <p className={x.back ? "good" : "bad"}>{`Kết quả: ${x.then}.`}</p>
                            <p>
                                <b>{x.lesson}</b>
                            </p>
                            {open && (
                                <button type="button" className="link" onClick={() => { setStory(x); shut(); }}>
                                    Tham khảo tình huống này
                                </button>
                            )}
                        </section>
                    ))}
                </Modal>
            )}
            {popup === "move" && (
                <Modal title={`Chuyển ${ROLES[s.role + 1]}`} onClose={shut}>
                    <form onSubmit={(e) => { e.preventDefault(); if (change((x) => handOver(x, text), `Đã chuyển cho ${ROLES[s.role + 1]}`)) { setText(""); shut(); } }}>
                        <label>
                            Nội dung bàn giao
                            <textarea autoFocus rows={3} maxLength={300} value={text} onChange={(e) => setText(e.target.value)} placeholder="Ví dụ: đã gọi 2 lần buổi sáng, sinh viên đi làm buổi tối" />
                        </label>
                        <button type="submit" className="main" disabled={!text.trim()}>
                            Chuyển hồ sơ
                        </button>
                    </form>
                </Modal>
            )}
            {popup === "close" && (
                <Modal title="Đóng hồ sơ: chọn kết quả thực tế" onClose={shut}>
                    <Close s={s} today={today} change={change} />
                </Modal>
            )}
        </article>
    );
}

function Work({ s, course, today, change, story, onPhone }: Props & { course: string; story?: Story; onPhone: () => void }) {
    const script = scriptOf(s, course, today);
    const checks = checksOf(s, course, today);
    const classes = s.courses.find((c) => c.name === course)!.next.slice(0, 3);
    const [channel, setChannel] = useState<Channel>(script.channel);
    const [popup, setPopup] = useState<"" | "record" | "hints">("");
    const [draft, setDraft] = useState(script.message);
    const [reply, setReply] = useState<ReplyCode | "">(s.reply?.code ?? "");
    const [promise, setPromise] = useState("");
    const [days, setDays] = useState(script.days);
    const [note, setNote] = useState("");
    const [did, setDid] = useState<string[]>([]);
    const meta = CHANNELS[channel];
    const writing = channel === "message";
    const parent = channel === "parent";
    const talking = !writing && !parent;

    const save = (c: Omit<Contact, "channel">) => change((x) => contact(x, { channel, ...c }), `Đã lưu ${s.code}, xem lại ${showDay(c.promise?.day ?? c.reviewAt)}`, true);
    const submit = () => {
        const reviewAt = addDays(today, days);
        if (writing) return save({ text: draft.trim(), reviewAt });
        if (parent) return save({ text: note.trim(), reviewAt });
        save({ reached: true, text: [reply ? REPLIES[reply] : "Đã trao đổi, chưa rõ lý do", ...did, note.trim()].filter(Boolean).join(". "), reviewAt, reply, promise: promise ? { day: promise, course } : undefined });
    };

    return (
        <section className="card work">
            <div className="tabs">
                <div className="choice" role="group" aria-label="Hình thức liên hệ">
                    {(Object.keys(CHANNELS) as Channel[]).map((k) => (
                        <button type="button" key={k} aria-pressed={k === channel} onClick={() => { setChannel(k); setDays(k === "parent" ? 1 : script.days); }}>
                            {CHANNELS[k].label}
                        </button>
                    ))}
                </div>
                <button type="button" className="hint" onClick={() => setPopup("hints")}>
                    Lưu ý
                </button>
            </div>
            <div className="scroll">
                {story && (
                    <p className="box">
                        {`Tham khảo “${story.said}”: `}
                        <b>{story.lesson}</b>
                    </p>
                )}
                <div className="two">
                    <div>
                        {s.question && !parent && (
                            <>
                                <h3>Sinh viên đang chờ trả lời</h3>
                                <p className={s.question.urgent ? "warn" : "box"}>
                                    <b>{s.question.text}</b>
                                </p>
                            </>
                        )}
                        <h3>{parent ? "Nội dung trao đổi với phụ huynh" : writing ? "Nội dung tin nhắn" : "Nội dung cần trao đổi"}</h3>
                        <p className="say">{parent ? `Thông báo tình hình học tập gần đây của sinh viên ${s.code}, đề nghị gia đình trao đổi và thống nhất thời điểm liên hệ lại.` : writing ? draft : script.say}</p>
                        {talking && (
                            <ul className="dots">
                                {script.ask.map((x) => (
                                    <li key={x}>{x}</li>
                                ))}
                            </ul>
                        )}
                        {parent && ["rieng_tu", "muon_dung"].includes(s.reply?.code ?? "") && <p className="warn">Gia đình có thể chưa biết sự việc. Hỏi ý kiến sinh viên trước khi liên hệ, không tiết lộ lý do sinh viên đã nêu.</p>}
                        {!parent && (
                            <>
                                <h3>Lý do sinh viên phản hồi</h3>
                                <p>
                                    <b>{s.reply ? REPLIES[s.reply.code] : "Chưa có phản hồi"}</b>
                                    {s.reply?.byStaff && <small> Ghi nhận khi liên hệ</small>}
                                </p>
                                <button type="button" className="link" onClick={onPhone}>
                                    Giao diện sinh viên
                                </button>
                            </>
                        )}
                    </div>
                    {talking && (
                        <div>
                            <h3>Tình huống thường gặp và cách xử lý</h3>
                            {script.cases.map(([when, act]) => (
                                <details key={when} name="case" className="box">
                                    <summary>{when}</summary>
                                    <p>{act}</p>
                                </details>
                            ))}
                        </div>
                    )}
                </div>
            </div>
            <div className="foot">
                {talking && (
                    <button type="button" className="miss" title="Ghi ngay, ngày mai liên hệ lại" onClick={() => save({ reached: false, text: meta.miss!, reviewAt: addDays(today, 1) })}>
                        {meta.miss}
                    </button>
                )}
                <button type="button" className="main" onClick={() => setPopup("record")}>
                    {writing ? "Soạn tin nhắn" : parent ? "Ghi nhận trao đổi" : meta.ok}
                </button>
            </div>

            {popup === "hints" && (
                <Modal title="Lưu ý" onClose={() => setPopup("")}>
                    {checks.length > 0 && (
                        <section className="box">
                            <h3>Cần xem trước</h3>
                            <ul className="dots">
                                {checks.map((x) => (
                                    <li key={x}>{x}</li>
                                ))}
                            </ul>
                        </section>
                    )}
                    <section className="warn">
                        <h3>Không nên</h3>
                        <ul className="dots">
                            {script.avoid.map((x) => (
                                <li key={x}>{x}</li>
                            ))}
                        </ul>
                    </section>
                    <p className="muted">Gợi ý do người thực hiện biên soạn, chưa được chuyên gia duyệt.</p>
                </Modal>
            )}
            {popup === "record" && (
                <Modal title={`${s.code}: ${(writing ? "Soạn tin nhắn" : parent ? "Ghi nhận trao đổi với phụ huynh" : meta.ok).toLowerCase()}`} onClose={() => setPopup("")}>
                    <form onSubmit={(e) => { e.preventDefault(); submit(); }}>
                        {writing && (
                            <label>
                                Nội dung tin nhắn
                                <textarea autoFocus rows={6} maxLength={1000} value={draft} onChange={(e) => setDraft(e.target.value)} />
                                <small>Bản mẫu: tin chỉ hiện ở “Giao diện sinh viên”, không gửi ra ngoài.</small>
                            </label>
                        )}
                        {talking && (
                            <>
                                <label>
                                    Lý do sinh viên nêu
                                    <select autoFocus value={reply} onChange={(e) => setReply(e.target.value as ReplyCode)}>
                                        <option value="">Chưa xác định</option>
                                        {Object.entries(REPLIES).map(([k, label]) => (
                                            <option key={k} value={k}>
                                                {label}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                                {classes.length > 0 && <Choice label="Buổi sinh viên hẹn đi học" name="promise" value={promise} onChange={setPromise} options={[...classes.map((d): [string, string] => [d, showDay(d)]), ["", "Chưa hẹn"]]} />}
                                {promise && <small>Đến buổi này hệ thống đối chiếu điểm danh. Nếu vắng, sinh viên được xếp ưu tiên hơn.</small>}
                            </>
                        )}
                        {!writing && (
                            <label>
                                {parent ? "Ý kiến của phụ huynh" : "Ghi chú (không ghi thông tin riêng tư)"}
                                <input value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} placeholder={parent ? "Không liên hệ được thì ghi: không nghe máy" : "Ví dụ: chỉ nghe máy sau 18 giờ"} />
                            </label>
                        )}
                        {talking && (
                            <fieldset>
                                <legend>Công việc đã thực hiện</legend>
                                {SCRIPTS[script.code].todo.map((x) => (
                                    <label key={x} className="check">
                                        <input type="checkbox" checked={did.includes(x)} onChange={() => setDid(did.includes(x) ? did.filter((d) => d !== x) : [...did, x])} />
                                        <span>{x}</span>
                                    </label>
                                ))}
                            </fieldset>
                        )}
                        {!promise && <Choice label="Ngày xem lại" name="review" value={days} onChange={setDays} options={[...new Set([1, script.days, 7, 3])].slice(0, 3).sort((a, b) => a - b).map((n): [number, string] => [n, showDay(addDays(today, n))])} />}
                        <button type="submit" className="main" disabled={(writing && !draft.trim()) || (parent && !note.trim())}>
                            {writing ? "Gửi và chuyển tiếp" : "Lưu và chuyển tiếp"}
                        </button>
                    </form>
                </Modal>
            )}
        </section>
    );
}

/** Phía sinh viên: đọc tin, chọn lý do, hỏi quy chế. */
function Phone({ s, course, change, onClose }: { s: Student; course: string; change: Change; onClose: () => void }) {
    const [text, setText] = useState("");
    const [answer, setAnswer] = useState<{ q: string; answer: string; cite?: string }>();
    const [sent, setSent] = useState(false);
    return (
        <Modal title="Giao diện sinh viên" onClose={onClose}>
            <p className="say">{s.message ?? `Chào bạn, gần đây bạn có gặp khó khăn gì với môn ${course} không? Vui lòng chọn một lý do dưới đây để bộ phận phụ trách hỗ trợ.`}</p>
            {sent ? (
                <p className="good" role="status">
                    Đã ghi nhận và chuyển đến người phụ trách.
                </p>
            ) : (
                <fieldset>
                    <legend>Lý do vắng học hoặc thiếu bài</legend>
                    {(Object.keys(REPLIES) as ReplyCode[]).map((k) => (
                        <button type="button" key={k} className="soft wide" aria-pressed={s.reply?.code === k} onClick={() => setSent(change((x) => studentReply(x, k)))}>
                            {REPLIES[k]}
                        </button>
                    ))}
                </fieldset>
            )}
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    const { student, ...a } = ask(s, text.trim());
                    if (change(() => student)) setAnswer({ q: text.trim(), ...a });
                    setText("");
                }}
            >
                <label>
                    Câu hỏi về quy chế hoặc nội dung cần hỗ trợ
                    <input value={text} maxLength={500} onChange={(e) => setText(e.target.value)} placeholder="Ví dụ: Nghỉ mấy buổi thì bị cấm thi?" />
                </label>
                <button type="submit" className="main" disabled={!text.trim()}>
                    Gửi câu hỏi
                </button>
            </form>
            {answer && (
                <div className="box" role="status">
                    <b>{answer.q}</b>
                    <p>{answer.answer}</p>
                    {answer.cite && (
                        <small>
                            {`${answer.cite}, tóm tắt từ `}
                            <a href={RULES_SOURCE.url} target="_blank" rel="noreferrer">
                                {RULES_SOURCE.name}
                            </a>
                        </small>
                    )}
                </div>
            )}
        </Modal>
    );
}

export function ticketState(t: Ticket, today: string): [string, string] {
    return t.doneAt ? ["Hoàn tất", "green"] : isLate(t, today) ? ["Quá hạn", "red"] : t.receivedAt ? ["Đang xử lý", "amber"] : ["Chờ tiếp nhận", ""];
}
function Tickets({ s, today, change }: Props) {
    const [adding, setAdding] = useState(false);
    const [kind, setKind] = useState<TicketKind>((s.reply && TICKET_FOR[s.reply.code]) ?? "chuyen_mon");
    const [need, setNeed] = useState("");
    const [due, setDue] = useState(addDays(today, 3));
    if (adding)
        return (
            <form onSubmit={(e) => { e.preventDefault(); if (change((x) => addTicket(x, { kind, need, due }, Date.now()), `Đã gửi phiếu cho ${TICKETS[kind].office}`)) setAdding(false); }}>
                <label>
                    Nội dung cần hỗ trợ
                    <select value={kind} onChange={(e) => setKind(e.target.value as TicketKind)}>
                        {Object.entries(TICKETS).map(([k, t]) => (
                            <option key={k} value={k}>
                                {t.label}
                            </option>
                        ))}
                    </select>
                    <small>{`Phiếu gửi tới: ${TICKETS[kind].office}`}</small>
                </label>
                <label>
                    Mô tả công việc
                    <textarea autoFocus rows={2} maxLength={300} value={need} onChange={(e) => setNeed(e.target.value)} placeholder={TICKETS[kind].example} />
                </label>
                <label>
                    Hạn hoàn thành
                    <input type="date" required min={today} value={due} onChange={(e) => setDue(e.target.value)} />
                </label>
                <button type="submit" className="main" disabled={!need.trim()}>
                    Gửi phiếu
                </button>
            </form>
        );
    return (
        <>
            {!s.tickets.length && <p className="muted">Chưa có phiếu hỗ trợ</p>}
            {s.tickets.map((t) => {
                const [label, tone] = ticketState(t, today);
                return (
                    <div key={t.id} className="box">
                        <b>{TICKETS[t.kind].office}</b> <span className={`pill ${tone}`}>{label}</span>
                        <p>{`${t.need}${t.doneAt ? "" : `, hạn ${showDay(t.due)}`}`}</p>
                        {t.result && <p className="good">{t.result}</p>}
                    </div>
                );
            })}
            {isOpen(s) && (
                <button type="button" className="main" onClick={() => setAdding(true)}>
                    Tạo phiếu hỗ trợ
                </button>
            )}
        </>
    );
}

function Close({ s, today, change }: Props) {
    const [code, setCode] = useState<OutcomeCode | "">("");
    const [reason, setReason] = useState("");
    const pending = s.tickets.filter((t) => !t.doneAt).length;
    const error = code && closeError(s, code, reason, today);
    return (
        <form onSubmit={(e) => { e.preventDefault(); if (code) change((x) => close(x, code, reason), `Đã đóng hồ sơ ${s.code}`, true); }}>
            {!firstReached(s) && <p className="warn">Chưa liên hệ được với sinh viên. Chỉ đóng được là “Chưa xác minh”, hoặc “Sai dữ liệu”, “Bảo lưu, chuyển đi” khi ghi căn cứ.</p>}
            {pending > 0 && <p className="warn">{`Còn ${pending} phiếu hỗ trợ chưa xong. Nơi nhận vẫn thấy phiếu sau khi đóng hồ sơ.`}</p>}
            <div className="outcomes">
                {(Object.keys(OUTCOMES) as OutcomeCode[]).map((k) => {
                    const lock = closeError(s, k, "có ghi chú", today); // chỉ khóa khi ghi chú cũng không cứu được
                    return (
                        <label key={k} className="check box">
                            <input type="radio" name="outcome" disabled={Boolean(lock)} checked={code === k} onChange={() => setCode(k)} />
                            <span>
                                <b>{OUTCOMES[k].label}</b>
                                <br />
                                <small>{lock ?? OUTCOMES[k].hint}</small>
                            </span>
                        </label>
                    );
                })}
            </div>
            <label>
                {error || "Ghi chú kết luận (không bắt buộc)"}
                <input value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} />
            </label>
            <button type="submit" className="main danger" disabled={!code || Boolean(error)}>
                Đóng hồ sơ
            </button>
        </form>
    );
}
