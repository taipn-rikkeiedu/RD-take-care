# Bàn chăm sóc sinh viên

Ứng dụng web giúp người chăm sóc (trợ giảng, giảng viên, cố vấn học tập) biết **hôm nay gọi ai trước, nói gì, và đã giúp kịp chưa**.

Bản mẫu nghiên cứu. Toàn bộ sinh viên, điểm danh và tình huống là **dữ liệu dựng**, không lấy từ người thật hay hệ thống nào.

## Chạy

    npm install
    npm run dev      # http://localhost:4400
    npm test         # kiểm thử quy tắc
    npm run build    # đóng gói vào dist/

Cần Node 22.18 trở lên. Không cần máy chủ, khóa hay cơ sở dữ liệu: dữ liệu vừa ghi nằm trong trình duyệt, sang ngày mới thì dựng lại.

## Ứng dụng làm gì

- **Xếp theo còn kịp hay không.** Ai còn ít buổi được nghỉ nhất và sắp có tiết thì đứng trước. Mỗi ngày 10 người, luôn chừa 2 chỗ cho người đã quá số buổi.
- **Một sinh viên, một hồ sơ**, dù đáng lo ở mấy môn.
- **Thấy từng buổi có mặt hay vắng**, thay vì một con số phần trăm.
- **Hẹn đúng một buổi học.** Đến ngày thì đối chiếu điểm danh: giữ hẹn thì tự chuyển sang theo dõi, vắng thì được ưu tiên hơn.
- **Gợi ý nội dung trao đổi** theo 14 tình huống, kèm điều không nên làm.
- **Hai chiều:** sinh viên tự nêu lý do, hỏi quy chế. Tin có dấu hiệu khẩn cấp lên đầu danh sách.
- **Nhắn nhắc cả nhóm** sắp hết buổi mà chưa đến lượt gọi; người chăm sóc duyệt từng tin.
- **Giảng viên báo dấu hiệu, phiếu hỗ trợ có hạn, chuyển người phụ trách.**
- **Đóng hồ sơ bằng kết quả thật.** Chưa liên hệ được hoặc chưa ổn định đủ 7 ngày thì không ghi "Đã cải thiện" được.
- **Hiệu quả:** liên hệ có kịp không, lời hẹn có được giữ không.

## Mã nguồn

| Tệp | Nội dung |
|---|---|
| `src/logic.ts` | Mọi quy tắc nghiệp vụ, hàm thuần |
| `src/logic.test.ts` | Kiểm thử các quy tắc |
| `src/content.ts` | Kịch bản, nhãn, quy chế mẫu và các con số chỉnh được |
| `src/seed.ts` | Dữ liệu dựng |
| `src/App.tsx`, `StudentView.tsx`, `Panels.tsx`, `ui.tsx` | Giao diện |

## Giới hạn

- Các số 10 người mỗi ngày, 2 chỗ chừa, mốc 1 buổi, 7 ngày ổn định do người làm đặt, chưa kiểm chứng.
- Mức dự lớp tối thiểu 80% và câu trả lời quy chế lấy theo một quy chế mẫu; mỗi trường phải thay bằng quy chế của mình.
- Kịch bản do người làm soạn, chưa có chuyên gia duyệt. Dò tin khẩn cấp theo từ khóa nên có thể sót.
- Chưa có đăng nhập, phân quyền, gửi tin ra ngoài. Muốn dùng thật cần nối điểm danh từng buổi và lịch học của trường.
