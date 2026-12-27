# UniAgent AI — Cosmo Hacks 2026 judge walkthrough

**Suggested duration:** 2–3 minutes, excluding variable AI response time. No sign-in, API key or real student records are needed for the public demo. Final deployment/live inference acceptance is owned by the Tech Lead.

[Open Guided Demo](https://uniagent-ai-mu.vercel.app/?demo=1#dashboard) · [Repository](https://github.com/dinhvien04/UniAgent-AI)

The guided tour uses a clearly marked sample workspace in this tab. All changes are isolated from your normal local workspace and reset on reload. Start fresh by reloading the demo URL; close or use **Exit demo** when finished. The app supports English/Vietnamese and dark/light themes (mobile: language in navigation menu). No automatically generated success or scores are shown.

## 2–3 minute judge route

| Time | What to do | What to observe |
| --- | --- | --- |
| 0:00–0:25 | **Overview.** Read Today's focus, Study activity, Weekly study goal, Week ahead and Learning pulse. Expand Daily minutes · both periods to see exact recorded daily minutes. | Metrics come from labeled sample records, not fabricated performance. Learning pulse reports real completed tasks, practice interactions and due/new reviews. |
| 0:25–1:00 | **Planner.** Select **Set availability**, change Available minutes per day from 90 to 120; select Update preview. Optionally set the exam/target date, or in Exam review goal by course choose the sample Blockchain course and Preview exam reviews. | For a fresh sample the 10-minute known deadline shortfall disappears at 120. Capacity bars, risk explanations and goal forecast come from the independent Study Intelligence module. The alternative exam preview reports eight distinct current items and planned opportunities, not eight successes; do not combine it with ordinary review capacity. No tasks/deadlines change by previewing. |
| 1:00–1:35 | **Practice.** Select **Try a quiz question**, answer it; reveal and rate a flashcard (Known or Review again). Use the next review card or Learning evidence shortcut to inspect the real queue and linked outcomes. | Quiz answers and self-ratings remain distinct. The schedule and learning evidence update from actual recorded attempts, not an invented mastery score. |
| 1:35–2:50 | **Assistant.** Select **Prepare source question** (or type “Explain binary search”). Send explicitly. Inspect returned source and retrieval status; use Latest reply to return to a long answer’s start. Select **Prepare task proposal** (or type “Create a task called Demo revision tomorrow for 30 minutes priority high”). Send explicitly. Check the pending proposal; choose Approve & apply only if correct. | Public AI calls real Cloudflare Workers AI when available, with a limited shared quota. Sources/returned notes and further reading are distinguished; exact inline citation buttons focus a matching source. A proposal does not change the workspace until explicit approval and validation. Return to Overview and see the new pending task and recorded practice. |

The **actions experienced** checklist reports four actual events from this isolated session: a successful adaptive preview update, recorded practice, a connected AI response with returned sources, and an applied proposal. It is not an achievement score or a required gate to navigate. Visiting a page alone does not mark its action complete.

### Optional advanced demonstration — when time and quota permit

- In Assistant, ask for two flashcards on graphs. Review the proposed answers and exact source labels before approving replacement of the current set. The labels alone do not establish factual correctness.
- Ask to rename “Blockchain fundamentals (sample)” to “Blockchain revision”. The title-only preview explicitly retains its original text and course. Approve only after checking it.
- In Planner, select a target up to 30 days ahead; use the recorded goal progress, cumulative capacity risk and free-slot suggestions. Suggestions are not automatically booked or logged. The rolling seven-day dashboard goal is separate from this session-only exam target. Choose a course, exam deadline and optional distinct-item count in the alternative exam preview. A latest error-free recorded item-day within the goal counts as progress; planned opportunities do not. Compare topic history only when exact comparable evidence exists.
- In Library, choose a small text-based PDF or DOCX in **Private PDF / DOCX**. Check exact page/paragraph and extracted text; browse every excerpt in pages of five, submit a keyword search and preview extractive sentences/cloze cards from that submitted search (up to five matches). Try multiple topics separated by a semicolon; if only some have returned evidence, show the partial-coverage notice. Displayed headings are optional extracted metadata, while actual page/paragraph is the authoritative location. Nothing is retained or sent to AI automatically. If useful, review and explicitly save one excerpt as a normal material; future AI requests can share relevant saved notes. Choose Local tools to keep chat on-device. Scans need OCR first; layout, formulas and tables may not extract faithfully. On the offline HTML or unsupported browsers, paste already extracted text instead.
- For grounded exam advice when public AI is available, name the course, provide an explicit exam date, daily budget and review minutes per item (e.g. “Plan exam revision for Blockchain & Applications on [actual YYYY-MM-DD], daily 40 minutes, per item 5 minutes”). Compare the advice with actual recorded practice and the existing planner; never present conditional opportunities as completed reviews. Send only after reviewing the draft.
- Switch theme or display language to demonstrate responsive Folio; original notes, model responses and authored records preserve their language.

### If public AI is unavailable

The API may return quota, timeout, or connection errors. Do not claim a generated answer was received; show the actual status, wait duration and suggested retry time if the server returned Retry-After. Restore question only restores the draft; it never automatically resends. Do not hammer the service or use private credentials. Continue independent dashboard/planner/practice operations. If desired, explicitly select **Settings → Local tools (no API) → Save session settings**, then return to Assistant to demonstrate deterministic local search and proposals. This is local mode, not a live AI response. The app never silently falls back.

## Hướng dẫn nhanh cho giám khảo (VI)

1. **0:00–0:25 — Tổng quan:** xem hạn nộp, thời gian đã ghi, mục tiêu và Learning Pulse. Mở bảng số phút từng ngày để đối chiếu hai giai đoạn. Dữ liệu mẫu có nhãn rõ ràng.
2. **0:25–1:00 — Lịch học:** bấm **Đặt thời gian rảnh**, đổi từ 90 lên 120 phút/ngày, bấm cập nhật bản xem trước. Trên dữ liệu mẫu mới, cảnh báo thiếu 10 phút biến mất. Có thể chọn ngày thi, mục tiêu thời gian học hoặc xem trước mục tiêu ôn thi theo môn Blockchain. Lượt ôn dự kiến không phải lượt ôn thành công, không cộng với kế hoạch chung; bản xem trước không tự thêm công việc.
3. **1:00–1:35 — Luyện tập:** bấm **Thử một câu trắc nghiệm**, trả lời, lật thẻ và tự đánh giá. Xem lịch ôn và bằng chứng học tập cập nhật từ thao tác thực; không phải điểm thông thạo suy đoán.
4. **1:35–2:50 — Trợ lý:** bấm **Soạn câu hỏi có nguồn**, chủ động gửi “Giải thích tìm kiếm nhị phân”, xem nguồn trả về. Bấm **Soạn yêu cầu thêm việc**, chủ động gửi “Tạo công việc Demo revision ngày mai 30 phút ưu tiên cao”. Kiểm tra đề xuất và chỉ bấm phê duyệt nếu đúng. Quay về Tổng quan để thấy công việc mới.

Danh sách “đã trải nghiệm” chỉ đánh dấu các thao tác thực tế. Thay đổi trong demo chỉ tồn tại trong tab và đặt lại khi tải lại. AI công khai có hạn mức; nếu lỗi, tiếp tục các công cụ học tập hoặc chủ động chọn chế độ cục bộ trong Cài đặt. Không tự nhận là AI đã trả lời. Có thể thử **PDF / DOCX riêng tư** trong Tài liệu: chọn tệp có văn bản, tìm từ khóa, xem trang/đoạn nguồn và thẻ điền khuyết. Không tự lưu hoặc gửi AI. Chỉ lưu đoạn đã kiểm tra nếu muốn; nội dung lưu có thể được chia sẻ trong yêu cầu AI sau. Bản quét cần OCR, định dạng/bảng/công thức có thể thiếu; ở trình duyệt không hỗ trợ hoặc bản HTML offline, dán văn bản đã trích xuất.

## Competition video checklist — College+

Use the real deployed product only after the Tech Lead has verified that the intended main commit is READY. Record an actual browser session; the following is a suggested shot list, not a claim of completed production acceptance. Confirm the competition's official submission rules and video duration separately.

| Shot | Suggested screen time | Show on camera |
| --- | ---: | --- |
| 1. Problem + product | 0:00–0:15 | “Students juggle deadlines, notes and recall. UniAgent brings the planning and learning feedback loop into one local-first workspace.” Open the labeled Guided Demo, no login. |
| 2. Dashboard + plan | 0:15–0:50 | Show real sample deadlines, recorded study data, change availability and preview; distinguish planned minutes from recorded progress. |
| 3. Recall + evidence | 0:50–1:20 | Answer one quiz, rate a flashcard; show next review and linked evidence, not a fabricated mastery estimate. |
| 4. Real assistant + approval | 1:20–2:15 | Send the source question, capture the real reply and returned sources; send the task proposal, show pending approval before applying, then return to Overview. If using a long answer, use Latest reply/Latest message and copy the original response. Do not hide quota or error states. |
| 5. Privacy + closing | 2:15–2:40 | Optional small non-private text PDF/DOCX: show local excerpt/page source and review-before-save, or switch to mobile/VI mode. End with the user value and repository/demo URL. |

Before recording:
- [ ] Tech Lead confirmed intended production SHA, real public Cloudflare response, genuine sources, quota/partial and approval behavior; no credentials in frame.
- [ ] Fresh isolated demo, sample label visible, no personal student data, notifications, tokens or access codes.
- [ ] Check microphone/captions, desktop text legibility, mobile viewport, and EN/VI labels; no cuts that imply an operation succeeded if it failed.
- [ ] Capture real interaction before/after, not a mock provider fixture; ensure counts reflect the shown actions. Source labels do not certify correctness.
- [ ] Show the native formula renderer only with a real supported explicit TeX expression; complex/unsupported equations remain literal, and Copy response preserves original text. Check the formula itself before using it in a video.
- [ ] Optional PDF/DOCX uses a small original or permitted text file, no private data. OCR/layout extraction is not promised. Do not imply extractive cloze is a live AI action.
- [ ] If quota/connection fails, record the real failure or continue the independent learning tools; never insert a staged reply to represent real AI. Local tools must be explicitly labeled if selected.
- [ ] Check official upload requirements separately, then time a rehearsal. No performance/winner/learning-effect claim without measured evidence.

**Checklist VI:** Xác nhận deployment/AI thật với Tech Lead; mở demo mới có nhãn; ghi màn hình thao tác thật; quay cảnh trước/sau phê duyệt; phân biệt điểm ghi nhận với dự báo; không hiển thị dữ liệu riêng tư hoặc bí mật; nếu lỗi thì thể hiện đúng lỗi; kiểm tra phụ đề, thời lượng và điều lệ chính thức trước khi nộp.

## What distinguishes UniAgent

- A local-first workspace joins real study records, deadline-capacity planning, practice evidence and source-backed assistance.
- The independent learning module makes transparent recommendations, not a black-box mastery estimate. Local PDF/DOCX extraction exposes source locations and inspectable extractive practice without an AI request.
- Model suggestions are staged, inspectable and validated against current records before the student approves.
- Folio is an original bilingual, keyboard-accessible academic interface with local Vietnamese-capable typography and responsive light/dark layouts.

This walkthrough is an illustrative timing plan, not measured judge completion time, a claim of perfect AI answers, whole-system accessibility certification, or production acceptance.
