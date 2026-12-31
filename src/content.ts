import type { Channel, OutcomeCode, ReplyCode, SignalCode, TicketKind } from "./model.ts";

/** Các con số dưới đây do người làm đặt, chưa kiểm chứng: mỗi trường đổi theo sức người và quy chế của mình. */
export const DAILY = 10; // một ngày liên hệ được bấy nhiêu sinh viên
export const DAILY_LOST = 2; // trong đó chừa chỗ cho sinh viên đã quá số buổi
export const NEAR = 1; // còn từng này buổi trở xuống là sát mức
export const STABLE_DAYS = 7; // đi học lại đủ từng này ngày mới coi là cải thiện
export const CONTACT_DAYS = 7; // hạn liên hệ được sau khi giảng viên báo
export const ROLE_DAYS = 3; // hạn xử lý của mỗi người phụ trách

export const ROLES = ["Trợ giảng", "Giảng viên", "Cố vấn học tập", "Phòng đào tạo"];

export const CHANNELS: Record<Channel, { label: string; ok: string; miss?: string }> = {
    call: { label: "Gọi điện", ok: "Đã liên hệ được", miss: "Không nghe máy" },
    message: { label: "Nhắn tin", ok: "Đã nhắn tin" },
    meeting: { label: "Gặp mặt", ok: "Đã gặp", miss: "Sinh viên không đến" },
    parent: { label: "Phụ huynh", ok: "Đã trao đổi với phụ huynh" },
};

export const REPLIES: Record<ReplyCode, string> = {
    co_ly_do: "Ốm hoặc gia đình có việc",
    trung_lich: "Trùng lịch thi, lịch học khác",
    viec_lam: "Đi làm thêm, không kịp giờ học",
    hoc_tap: "Hổng kiến thức, không theo kịp",
    bo_cuoc: "Nghỉ nhiều, lo không đủ điều kiện dự thi",
    muon_dung: "Dự định bảo lưu, đổi ngành hoặc thôi học",
    rieng_tu: "Có việc riêng, cần trao đổi trực tiếp",
};

export const SIGNALS: Record<SignalCode, string> = {
    vang: "Vắng liên tiếp",
    bai_tap: "Thiếu nhiều bài tập",
    diem_thap: "Điểm kiểm tra thấp",
    it_tuong_tac: "Ít tham gia trong lớp",
};

export const TICKETS: Record<TicketKind, { label: string; office: string; example: string }> = {
    hoc_vu: { label: "Điều kiện thi, bảo lưu, học lại", office: "Phòng đào tạo", example: "Ví dụ: cho biết giấy tờ bảo lưu cần nộp" },
    hoc_phi: { label: "Học phí", office: "Phòng đào tạo", example: "Ví dụ: sinh viên xin đóng trễ, cần biết hạn cuối" },
    chuyen_mon: { label: "Phụ đạo", office: "Giảng viên", example: "Ví dụ: ôn lại phần kiến thức còn hổng" },
    doi_song: { label: "Tư vấn riêng, gặp phụ huynh", office: "Cố vấn học tập", example: "Ví dụ: hẹn gặp sinh viên. Không ghi chuyện riêng của sinh viên ở đây" },
};
export const TICKET_FOR: Partial<Record<ReplyCode, TicketKind>> = { viec_lam: "doi_song", hoc_tap: "chuyen_mon", rieng_tu: "doi_song", bo_cuoc: "hoc_vu", muon_dung: "hoc_vu" };

/** Bốn nhóm thống kê theo Thông tư 83/2026 (tiêu chí 5.2). */
export const OUTCOME_GROUPS = {
    tiep_tuc: "Tiếp tục học",
    tam_nghi: "Nghỉ tạm thời, chuyển ngành, chuyển trường",
    thoi_hoc: "Thôi học",
    chua_ro: "Chưa xác định",
};
export const OUTCOMES: Record<OutcomeCode, { label: string; hint: string; group: keyof typeof OUTCOME_GROUPS }> = {
    cai_thien: { label: "Đã cải thiện", hint: `Đi học lại ổn định đủ ${STABLE_DAYS} ngày`, group: "tiep_tuc" },
    hoc_lai: { label: "Phải học lại môn", hint: "Cảnh báo đúng nhưng chưa giữ được", group: "tiep_tuc" },
    bao_luu: { label: "Bảo lưu, chuyển đi", hint: "Không tính là thôi học", group: "tam_nghi" },
    thoi_hoc: { label: "Thôi học", hint: "Bắt buộc ghi lý do hoặc hồ sơ", group: "thoi_hoc" },
    bo_sot: { label: "Liên hệ quá muộn", hint: "Khi liên hệ được thì môn đã kết thúc", group: "chua_ro" },
    bao_nham: { label: "Báo nhầm", hint: "Sinh viên không gặp vấn đề", group: "tiep_tuc" },
    sai_du_lieu: { label: "Sai dữ liệu", hint: "Điểm danh hoặc bài tập ghi sai", group: "tiep_tuc" },
    chua_xac_minh: { label: "Chưa xác minh", hint: "Chưa biết kết quả, thống kê riêng", group: "chua_ro" },
};

export type ScriptCode = ReplyCode | "nguy_cap" | "nhac_hen" | "da_di_hoc" | "theo_lai" | "khong_lien_lac" | "thieu_bai" | "chua_ro";
export interface Script {
    title: string;
    channel: Channel;
    days: number; // gợi ý mấy ngày nữa xem lại
    say: string; // việc cần trao đổi, cho người chăm sóc đọc
    message: string; // tin gửi sinh viên
    ask: string[];
    cases: [when: string, act: string][];
    todo: string[];
    avoid: string[];
}

/** Kịch bản do người làm soạn, chưa có chuyên gia duyệt. {mon} được thay bằng tên môn. */
export const SCRIPTS: Record<ScriptCode, Script> = {
    nguy_cap: {
        title: "Tin nhắn có dấu hiệu khẩn cấp",
        channel: "call",
        days: 1,
        say: "Gọi ngay. Xác định sinh viên đang ở đâu, có người bên cạnh không và có an toàn không.",
        message: "Chào bạn, chúng tôi đã đọc tin nhắn và rất muốn hỗ trợ bạn. Bạn đang ở đâu, có ai bên cạnh không? Vui lòng nghe máy, chúng tôi gọi cho bạn ngay.",
        ask: ["Hiện sinh viên có an toàn không", "Sinh viên có ý định làm đau bản thân không: hỏi thẳng, bình tĩnh", "Ai có thể đến với sinh viên lúc này"],
        cases: [["Sinh viên nói chỉ đùa", "Ghi nhận, vẫn trò chuyện thêm vài phút để chắc chắn sinh viên ổn."]],
        todo: ["Giữ liên lạc, không để sinh viên ở một mình", "Nguy hiểm trước mắt: gọi 115, báo người ở gần", "Báo cố vấn học tập ngay"],
        avoid: ["Chỉ nhắn tin rồi chờ", "Hứa giữ bí mật tuyệt đối", "Nhắc điểm danh, bài tập lúc này"],
    },
    nhac_hen: {
        title: "Hôm nay có buổi hẹn đi học",
        channel: "message",
        days: 1,
        say: "Nhắc buổi học môn {mon} hôm nay, xác nhận sinh viên sẽ có mặt.",
        message: "Chào bạn, hôm nay có buổi học môn {mon} mà bạn đã hẹn tham gia. Bạn vui lòng xác nhận sẽ có mặt. Nếu có trở ngại, hãy báo ngay để chúng tôi hỗ trợ.",
        ask: ["Giờ sinh viên dự định đến lớp"],
        cases: [["Báo không đến được", "Hỏi lý do, hướng dẫn gửi đơn xin nghỉ, chốt ngay buổi kế tiếp."]],
        todo: ["Xem điểm danh sau buổi học"],
        avoid: ["Chờ hết tuần mới kiểm tra"],
    },
    da_di_hoc: {
        title: "Đã đi học lại, đang theo dõi",
        channel: "message",
        days: 3,
        say: "Ghi nhận sinh viên đã đi học lại, hỏi phần bài còn thiếu của môn {mon}.",
        message: "Chào bạn, chúng tôi ghi nhận bạn đã đi học lại môn {mon}. Bạn còn phần nào chưa theo kịp để chúng tôi sắp xếp hỗ trợ?",
        ask: ["Phần bài sinh viên thấy khó nhất", "Buổi học tới có vướng gì không"],
        cases: [["Nói đã theo kịp", "Đề nghị sinh viên nộp một bài còn thiếu để kiểm chứng."]],
        todo: [`Đủ ${STABLE_DAYS} ngày ổn định thì đóng hồ sơ`],
        avoid: ["Ngừng để ý ngay khi sinh viên vừa trở lại"],
    },
    theo_lai: {
        title: "Đã trao đổi nhưng chưa cải thiện",
        channel: "call",
        days: 2,
        say: "Nhắc lại điều đã thống nhất lần trước, tìm hiểu điều gì cản trở, chốt một buổi học cụ thể.",
        message: "Chào bạn, lần trước chúng ta đã trao đổi về môn {mon}. Hiện bạn còn vướng điều gì? Vui lòng phản hồi để chúng tôi hỗ trợ.",
        ask: ["Khó khăn hiện tại có khác lần trước không", "Khả năng tham gia buổi học tới"],
        cases: [
            ["Hẹn chung chung, để tuần sau", "Mở lịch học, đề nghị chọn đúng một buổi và ghi lại."],
            ["Cho rằng đã nói ở lần trước", "Đọc lại điều đã ghi, chỉ hỏi phần thay đổi."],
        ],
        todo: ["Đọc lại lần trao đổi trước", "Hai lần không giữ hẹn: gặp trực tiếp hoặc chuyển người phụ trách"],
        avoid: ["Hỏi lại từ đầu như chưa từng trao đổi"],
    },
    khong_lien_lac: {
        title: "Nhiều lần chưa liên hệ được",
        channel: "message",
        days: 1,
        say: "Đổi khung giờ hoặc hình thức liên hệ.",
        message: "Chào bạn, chúng tôi đã gọi nhưng chưa liên hệ được. Khi đọc được tin này, bạn vui lòng cho biết giờ nào thuận tiện để trao đổi.",
        ask: ["Giờ sinh viên thường nghe máy"],
        cases: [["Sinh viên nói không thấy cuộc gọi", "Hỏi giờ thuận tiện, hẹn gọi lại trong ngày."]],
        todo: ["Đổi giờ gọi so với các lần trước", "Sinh viên có mặt ở lớp khác: gặp tại lớp", "Vẫn không được: liên hệ phụ huynh"],
        avoid: ["Gọi mãi một khung giờ", "Đóng hồ sơ vì không liên hệ được"],
    },
    thieu_bai: {
        title: "Đi học đều nhưng thiếu bài",
        channel: "message",
        days: 3,
        say: "Tìm hiểu vì sao thiếu bài môn {mon}, chọn một bài làm trước.",
        message: "Chào bạn, môn {mon} bạn còn thiếu một số bài tập. Bạn đang vướng ở phần nào? Vui lòng phản hồi để chúng tôi hỗ trợ.",
        ask: ["Thiếu bài do không hiểu hay do thiếu thời gian", "Bài sinh viên có thể nộp trước"],
        cases: [["Hẹn làm bù tất cả cuối tuần", "Đề nghị chọn một bài và giờ nộp cụ thể."]],
        todo: ["Báo giảng viên phần sinh viên chưa hiểu"],
        avoid: ["Yêu cầu nộp hết bài cùng lúc"],
    },
    chua_ro: {
        title: "Vắng học, chưa rõ lý do",
        channel: "call",
        days: 2,
        say: "Tìm hiểu lý do vắng môn {mon}, xác nhận khả năng tham gia buổi học tới.",
        message: "Chào bạn, gần đây bạn vắng một số buổi môn {mon}. Bạn đang gặp khó khăn gì không? Vui lòng phản hồi để chúng tôi hỗ trợ.",
        ask: ["Lý do vắng và dự kiến nghỉ đến khi nào", "Khả năng tham gia buổi học tới"],
        cases: [
            ["Báo bận, xin gọi lại sau", "Chốt giờ gọi lại ngay trong ngày."],
            ["Trả lời chung chung", "Hỏi về đúng buổi vắng gần nhất thay vì hỏi cả kỳ."],
        ],
        todo: ["Kiểm tra điểm danh có ghi đúng không", "Kiểm tra đơn xin nghỉ đang chờ duyệt"],
        avoid: ["Mở đầu bằng cảnh báo cấm thi"],
    },
    co_ly_do: {
        title: REPLIES.co_ly_do,
        channel: "message",
        days: 3,
        say: "Hỏi thăm ngắn, xác nhận ngày trở lại lớp môn {mon} và đơn xin nghỉ.",
        message: "Chào bạn, chúng tôi đã nhận thông tin. Bạn dự kiến học lại môn {mon} từ buổi nào? Nếu chưa gửi đơn xin nghỉ, bạn vui lòng gửi để được ghi nhận.",
        ask: ["Ngày dự kiến trở lại", "Đơn xin nghỉ đã gửi chưa"],
        cases: [["Chưa biết khi nào trở lại", "Hẹn ngày liên hệ lại, hướng dẫn cách theo bài tại nhà."]],
        todo: ["Gửi bài của những buổi đã nghỉ"],
        avoid: ["Hỏi sâu về bệnh hoặc chuyện gia đình"],
    },
    trung_lich: {
        title: REPLIES.trung_lich,
        channel: "message",
        days: 7,
        say: "Lấy lịch trùng cả đợt một lần, hướng dẫn gửi một đơn cho nhiều buổi.",
        message: "Chào bạn, bạn vui lòng gửi lịch thi hoặc lịch học bị trùng với môn {mon}. Chúng tôi sẽ hướng dẫn làm đơn một lần cho các buổi này.",
        ask: ["Các ngày bị trùng", "Buổi đầu tiên có thể đi học lại"],
        cases: [["Lịch trùng kéo dài cả kỳ", "Tạo phiếu nhờ phòng đào tạo xem khả năng đổi lớp."]],
        todo: ["Ghi các ngày trùng vào hồ sơ"],
        avoid: ["Để sinh viên xin nghỉ từng buổi sát giờ"],
    },
    viec_lam: {
        title: REPLIES.viec_lam,
        channel: "meeting",
        days: 5,
        say: "Đặt lịch làm cạnh lịch học môn {mon}, tìm ca có thể đổi.",
        message: "Chào bạn, bạn vui lòng cho biết lịch làm tuần này. Chúng tôi muốn cùng bạn sắp xếp để không trùng buổi học môn {mon}.",
        ask: ["Ca làm nào trùng giờ học", "Có đổi được ca không"],
        cases: [["Cần tiền, không nghỉ làm được", "Tạo phiếu nhờ cố vấn tư vấn học bổng, học phí. Không yêu cầu bỏ việc."]],
        todo: ["Ghi ca làm trùng giờ học"],
        avoid: ["Khuyên nghỉ làm khi chưa hỏi hoàn cảnh"],
    },
    hoc_tap: {
        title: REPLIES.hoc_tap,
        channel: "meeting",
        days: 5,
        say: "Xác định đúng phần kiến thức môn {mon} bị hổng, hẹn một buổi phụ đạo.",
        message: "Chào bạn, bạn thấy khó từ phần nào của môn {mon}? Chúng tôi sẽ sắp xếp giảng viên hỗ trợ đúng phần đó.",
        ask: ["Bắt đầu không hiểu từ bài nào", "Buổi có thể học phụ đạo"],
        cases: [["Nói không hiểu gì cả", "Mở bài gần nhất, hỏi sinh viên dừng ở bước nào."]],
        todo: ["Tạo phiếu phụ đạo cho giảng viên"],
        avoid: ["Chỉ khuyên cố gắng hơn"],
    },
    bo_cuoc: {
        title: REPLIES.bo_cuoc,
        channel: "call",
        days: 2,
        say: "Nêu đúng số buổi đã vắng của môn {mon} và phương án học lại nếu đã quá mức.",
        message: "Chào bạn, chúng tôi muốn trao đổi về điều kiện dự thi môn {mon} và các phương án còn lại. Hôm nay bạn nghe máy được lúc nào?",
        ask: ["Sinh viên hiểu thế nào về điều kiện dự thi", "Các môn còn lại sinh viên có học tiếp không"],
        cases: [
            ["Cho rằng đã mất điều kiện nên nghỉ hẳn", "Đọc đúng số buổi còn lại. Nếu đã quá mức: nói rõ cách học lại và giữ các môn khác."],
            ["Hỏi có xin dự thi được không", "Không hứa. Tạo phiếu nhờ phòng đào tạo trả lời."],
        ],
        todo: ["Đối chiếu số buổi vắng trước khi gọi"],
        avoid: ["Hứa sinh viên được dự thi"],
    },
    muon_dung: {
        title: REPLIES.muon_dung,
        channel: "meeting",
        days: 3,
        say: "Lắng nghe lý do, cung cấp đủ phương án và hệ quả, không thúc ép quyết định.",
        message: "Chào bạn, chúng tôi muốn hẹn gặp để cùng bạn xem các phương án trước khi quyết định. Bạn thuận tiện hôm nào?",
        ask: ["Điều gì khiến sinh viên muốn dừng", "Gia đình đã biết chưa"],
        cases: [["Đã quyết định rồi", "Hướng dẫn thủ tục, nêu điều kiện quay lại học, hẹn một lần xem lại."]],
        todo: ["Tạo phiếu hỏi thủ tục bảo lưu"],
        avoid: ["Báo gia đình khi chưa hỏi sinh viên", "Đóng hồ sơ khi chưa có quyết định"],
    },
    rieng_tu: {
        title: REPLIES.rieng_tu,
        channel: "call",
        days: 2,
        say: "Gọi trong ngày. Hỏi sinh viên muốn trao đổi với ai và ở đâu.",
        message: "Chào bạn, chúng tôi đã nhận thông tin. Bạn muốn trao đổi trực tiếp hay qua điện thoại, vào lúc nào?",
        ask: ["Sinh viên muốn nói chuyện với ai", "Có cần hỗ trợ ngay hôm nay không"],
        cases: [["Chưa muốn nói", "Tôn trọng, để lại cách liên hệ và hẹn ngày hỏi thăm lại."]],
        todo: ["Chỉ ghi việc cần làm, không ghi chuyện riêng"],
        avoid: ["Hỏi chi tiết qua tin nhắn", "Kể lại cho người không liên quan"],
    },
};

/** Tình huống soạn để minh họa, không phải sinh viên thật. `back`: sinh viên có đi học lại không. */
export const STORIES: { why: ReplyCode[]; signals: SignalCode[]; said: string; did: string; then: string; back: boolean; lesson: string }[] = [
    { why: ["viec_lam"], signals: ["vang"], said: "Ca làm tối kết thúc muộn", did: "Gặp mặt, đặt lịch làm cạnh lịch học, đổi một ca", then: "Đi học đủ hai tuần sau", back: true, lesson: "Đổi đúng ca trùng dễ hơn khuyên nghỉ làm." },
    { why: ["viec_lam"], signals: ["vang", "bai_tap"], said: "Hứa sẽ sắp xếp lại lịch làm", did: "Gọi một lần, không chốt buổi nào", then: "Tuần sau tiếp tục vắng", back: false, lesson: "Chốt một buổi học cụ thể thay vì nhận lời hứa chung." },
    { why: ["bo_cuoc"], signals: ["vang"], said: "Tưởng đã bị cấm thi nên nghỉ luôn", did: "Đọc số buổi: thực ra còn hai buổi được nghỉ", then: "Đi học lại ngay tuần đó", back: true, lesson: "Kiểm tra số buổi trước khi gọi. Hiểu nhầm có thể làm mất cả môn." },
    { why: ["bo_cuoc"], signals: ["vang", "bai_tap"], said: "Quá nhiều buổi rồi, học cũng không được thi", did: "Liên hệ khi môn gần kết thúc", then: "Phải học lại môn", back: false, lesson: "Gọi khi còn một, hai buổi, đừng chờ quá mức." },
    { why: ["hoc_tap"], signals: ["bai_tap"], said: "Không hiểu từ chương 3", did: "Giảng viên ôn lại đúng chương 3 trong một buổi", then: "Nộp được ba bài còn thiếu", back: true, lesson: "Hỏi dừng ở bài nào rồi mới xếp phụ đạo." },
    { why: ["hoc_tap"], signals: ["vang", "bai_tap"], said: "Đến lớp không hiểu nên ngại đến", did: "Khuyên cố gắng hơn", then: "Vẫn vắng", back: false, lesson: "Cần người giúp bù phần hổng, lời động viên chưa đủ." },
    { why: ["co_ly_do"], signals: ["vang"], said: "Ốm một tuần", did: "Nhắn tin hỏi thăm, gửi bài đã nghỉ", then: "Đi học lại đúng ngày hẹn", back: true, lesson: "Gửi sẵn bài đã nghỉ giúp sinh viên đỡ ngại trở lại." },
    { why: ["co_ly_do"], signals: ["vang"], said: "Báo ốm nhiều lần", did: "Mỗi lần chỉ ghi nhận đơn", then: "Hết số buổi được nghỉ", back: false, lesson: "Từ lần thứ ba cần gọi, hỏi thêm về giờ giấc và công việc." },
    { why: ["trung_lich"], signals: ["vang"], said: "Trùng lịch thi môn khác", did: "Lấy lịch cả đợt, hướng dẫn một đơn chung", then: "Đi học đủ sau đợt thi", back: true, lesson: "Hỏi cả đợt một lần, khỏi xin từng buổi." },
    { why: ["muon_dung"], signals: ["vang", "bai_tap"], said: "Thấy không hợp ngành", did: "Gặp cùng cố vấn, xem điều kiện chuyển ngành", then: "Học hết kỳ rồi chuyển ngành", back: true, lesson: "Cho sinh viên thấy đủ phương án, không ép quyết định." },
    { why: ["muon_dung"], signals: ["vang"], said: "Muốn nghỉ một kỳ", did: "Không hỏi thủ tục kịp hạn", then: "Tự nghỉ, không có quyết định bảo lưu", back: false, lesson: "Hỏi thủ tục bảo lưu ngay hôm sinh viên nêu ý định." },
    { why: ["rieng_tu"], signals: ["vang"], said: "Có chuyện riêng, chưa muốn nói", did: "Hẹn gặp cố vấn ở phòng riêng", then: "Nhận hỗ trợ, đi học lại dần", back: true, lesson: "Hỏi muốn nói với ai trước khi hỏi chuyện gì." },
    { why: ["rieng_tu"], signals: ["vang", "bai_tap"], said: "Không muốn nói qua tin nhắn", did: "Nhắn hỏi nhiều lần", then: "Ngừng phản hồi", back: false, lesson: "Chuyển sang gặp trực tiếp từ lần đầu." },
];

export const RULES_SOURCE = {
    name: "Quy chế đào tạo số 1348/QC-ĐHTĐN (2025), Trường ĐH Trần Đại Nghĩa",
    url: "https://backend.tdnu.edu.vn/uploads/Quy_che_Daotao_2025_f9f96dcad7.pdf",
};
/** Tóm tắt theo quy chế mẫu ở trên. Áp dụng thật phải thay bằng quy chế của trường mình. */
export const RULES: { cite: string; keys: string[]; text: string }[] = [
    { cite: "Điều 10, khoản 1", keys: ["cấm thi", "vắng mấy buổi", "vắng bao nhiêu", "nghỉ mấy buổi", "nghỉ bao nhiêu", "được vắng", "được nghỉ", "điều kiện dự thi", "đủ điều kiện thi", "chuyên cần"], text: "Phải tham gia ít nhất 80% số giờ lên lớp của học phần." },
    { cite: "Điều 10, khoản 3", keys: ["học lại", "rớt môn", "trượt môn", "trượt", "rớt", "không đạt", "học kỳ phụ"], text: "Học phần không đạt, kể cả do không đủ điều kiện dự thi, thì phải đăng ký học lại ở kỳ sau hoặc học kỳ phụ." },
    { cite: "Điều 11, khoản 5", keys: ["bỏ thi", "không đi thi", "vắng thi không phép"], text: "Vắng thi cuối kỳ không có lý do chính đáng thì nhận điểm F và phải học lại." },
    { cite: "Điều 11, khoản 6", keys: ["hoãn thi", "vắng thi", "ốm ngày thi", "thi bù", "trùng lịch thi"], text: "Vắng thi có lý do chính đáng, được xác nhận và cho phép, thì được dự kỳ thi kế tiếp; điểm vẫn tính là thi lần đầu." },
    { cite: "Điều 18, khoản 1", keys: ["bảo lưu", "nghỉ học tạm thời", "tạm nghỉ", "nghỉ một kỳ", "nghỉ 1 kỳ"], text: "Được nghỉ học tạm thời khi phải điều trị dài ngày có giấy xác nhận, hoặc vì lý do cá nhân nếu đã học ít nhất một học kỳ và không thuộc diện bị buộc thôi học, kỷ luật." },
    { cite: "Điều 18, khoản 4", keys: ["học phí khi bảo lưu", "nợ học phí", "bảo lưu có phải đóng học phí"], text: "Phải hoàn thành học phí trước khi được xét nghỉ học tạm thời." },
    { cite: "Điều 18, khoản 5", keys: ["đi học trở lại", "quay lại học", "trở lại học", "hết bảo lưu"], text: "Muốn học lại sau bảo lưu phải gửi đơn ít nhất 4 tuần trước khi học kỳ mới bắt đầu." },
    { cite: "Điều 18, khoản 3", keys: ["xin thôi học", "muốn thôi học", "nghỉ hẳn", "bỏ học"], text: "Đã xin thôi học thì muốn quay lại phải dự tuyển đầu vào như thí sinh khác." },
];
