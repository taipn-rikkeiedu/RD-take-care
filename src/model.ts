export type Channel = "call" | "message" | "meeting" | "parent";
export type ReplyCode = "co_ly_do" | "trung_lich" | "viec_lam" | "hoc_tap" | "bo_cuoc" | "muon_dung" | "rieng_tu";
export type SignalCode = "vang" | "bai_tap" | "diem_thap" | "it_tuong_tac";
export type TicketKind = "hoc_vu" | "hoc_phi" | "chuyen_mon" | "doi_song";
export type OutcomeCode = "cai_thien" | "hoc_lai" | "bao_luu" | "thoi_hoc" | "bo_sot" | "bao_nham" | "sai_du_lieu" | "chua_xac_minh";

/** Ngày luôn ở dạng 2026-12-31 theo giờ Việt Nam; mốc giờ (`at`) là chuỗi ISO. */
export interface Course {
    name: string;
    total: number; // tổng số buổi cả kỳ
    minPct: number; // phải dự tối thiểu bao nhiêu phần trăm mới được dự thi
    marks: { d: string; here: boolean }[]; // các buổi đã học, mới nhất ở cuối
    next: string[]; // các buổi sắp tới, tính cả hôm nay
    homework: number; // phần trăm bài tập còn thiếu
}
export interface Entry {
    at: string;
    by: string;
    text: string;
    channel?: Channel; // không có: ghi chú, không phải một lần liên hệ
    reached?: boolean; // đã nói chuyện được với chính sinh viên
    bulk?: boolean; // tin nhắc hàng loạt, chưa tính là một lượt chăm sóc
}
export interface Ticket {
    id: number;
    kind: TicketKind;
    need: string;
    due: string;
    receivedAt?: string;
    doneAt?: string;
    result?: string;
}
/** Một sinh viên có đúng một hồ sơ, dù đáng lo ở mấy môn. Chưa có `openedAt` là chưa cần chăm sóc. */
export interface Student {
    code: string;
    group: string;
    courses: Course[];
    openedAt?: string;
    role: number; // ai đang phụ trách, vị trí trong ROLES
    deadline: string;
    log: Entry[];
    tickets: Ticket[];
    reply?: { code: ReplyCode; at: string; byStaff?: boolean };
    question?: { text: string; at: string; urgent: boolean };
    message?: string; // tin gần nhất gửi sinh viên
    reviewAt?: string;
    promise?: { day: string; course: string };
    followSince?: string;
    report?: { at: string; by: string; course: string; signals: SignalCode[] };
    watching?: Record<string, SignalCode[]>; // dấu hiệu lẻ theo từng môn, chưa chuyển cố vấn
    closed?: { outcome: OutcomeCode; reason: string; at: string };
}
