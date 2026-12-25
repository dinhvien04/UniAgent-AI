// Hand-authored Vietnamese practice, deliberately independent of model output.
// Each question carries a stable knowledge note ID and one unambiguous answer.
import {KNOWLEDGE,REFERENCES,searchKnowledge} from '../public/knowledge.js';
import {fold,validateAction} from '../public/workspace-agent.js';
const bank=[
 ['bc-ledger','Điểm gì giúp phát hiện dữ liệu của khối cũ bị thay đổi?','Liên kết băm giữa các khối','Số thứ tự của khối, không cần băm','Địa chỉ công khai của một nút','Việc các bản ghi có cùng kích thước'],
 ['bc-hash','Hàm băm khác mã hóa có thể giải mã ở điểm nào?','Không được thiết kế để khôi phục đầu vào từ giá trị băm','Luôn tạo đầu ra giống đầu vào','Luôn giữ bí mật bằng một khóa giải mã','Không bao giờ có hai đầu vào cùng đầu ra'],
 ['bc-consensus','Đồng thuận trong blockchain có vai trò chính gì?','Thống nhất trạng thái hoặc bản ghi được mạng chấp nhận','Tạo khóa riêng cho từng ví','Giữ bí mật toàn bộ nội dung giao dịch','Thay thế quy tắc xác thực giao dịch'],
 ['bc-pos','Trong Ethereum PoS, validator dùng gì làm tài sản đặt cọc?','ETH','Một lượng bitcoin','Một giá trị băm đã giải được','Số lần xác nhận trước đó'],
 ['bc-contract','Smart contract cấp bằng cần kiểm tra điều gì trước khi cấp?','Quyền của người gọi và điều kiện nghiệp vụ','Chỉ kiểm tra người nhận có ví','Chỉ kiểm tra mã bằng chưa trùng','Không cần kiểm tra nếu giao dịch được ký'],
 ['bc-gas','Gas limit của giao dịch biểu thị điều gì?','Ngân sách gas tối đa của giao dịch','Giá tối đa của một đơn vị gas','Lượng gas thực tế luôn bằng gas limit','Tổng lượng ETH đang lưu hành'],
 ['bc-sign','Chữ ký số được kiểm tra bằng khóa nào?','Khóa công khai tương ứng của người ký','Khóa riêng của người ký phải được tiết lộ','Khóa công khai của người nhận bất kỳ','Hàm băm của toàn bộ sổ cái thay cho khóa'],
 ['bc-oracle','Oracle giải quyết vấn đề nào cho hợp đồng thông minh?','Cung cấp dữ liệu ngoài chuỗi qua cơ chế xác định','Đảm bảo dữ liệu ngoài chuỗi luôn chính xác tuyệt đối','Tự đổi quy tắc đồng thuận','Lưu mọi dữ liệu của Internet trên chuỗi'],
 ['is-usecase','Trong mô hình use case, actor thể hiện điều gì?','Vai trò bên ngoài tương tác với hệ thống','Một lớp nội bộ bất kỳ','Một luồng xử lý trong hệ thống','Một bảng dữ liệu trong hệ thống'],
 ['is-class','Bội số 1..* trong quan hệ lớp có ý nghĩa gì?','Một hoặc nhiều đối tượng ở đầu quan hệ tương ứng','Chính xác không đối tượng','Tối đa một đối tượng','Mọi đối tượng đều là lớp cha'],
 ['is-sequence','Sơ đồ tuần tự thích hợp nhất để thể hiện điều gì?','Thứ tự trao đổi thông điệp giữa các đối tượng','Quan hệ kế thừa và thuộc tính tĩnh','Các thực thể và khóa ngoại','Quan hệ khái quát giữa các actor'],
 ['is-activity','Swimlane trong sơ đồ hoạt động giúp làm gì?','Phân công hoạt động theo vai trò hoặc bộ phận','Thể hiện bội số giữa hai lớp','Mô tả khóa chính và khóa ngoại','Biểu diễn trạng thái của một đối tượng'],
 ['is-req','Yêu cầu thời gian phản hồi dưới hai giây thuộc nhóm nào?','Yêu cầu phi chức năng','Yêu cầu chức năng tạo đơn','Yêu cầu chức năng tìm kiếm đơn','Luồng thay thế khi thanh toán'],
 ['is-erd','Bảng OrderItem thường biểu diễn liên kết nào?','Đơn hàng và sản phẩm','Đơn hàng và khách hàng','Khách hàng và địa chỉ nhận hàng','Sản phẩm và danh mục'],
 ['is-key','Khóa ngoại hỗ trợ đảm bảo điều gì?','Tính toàn vẹn tham chiếu giữa các bảng','Mỗi bản ghi luôn có duy nhất một khóa ngoại','Mọi dòng trong bảng đều khác nhau hoàn toàn','Mỗi khóa ngoại phải là duy nhất'],
 ['is-join','LEFT JOIN giữ những dòng nào của bảng bên trái?','Tất cả dòng, kể cả không có kết quả khớp','Chỉ dòng không khớp','Chỉ dòng có kết quả khớp','Không dòng nào'],
 ['is-aggregate','HAVING được dùng ở giai đoạn nào?','Lọc kết quả sau khi nhóm','Lọc từng dòng trước khi GROUP BY','Chọn cột trước khi WHERE','Sắp xếp dòng sau ORDER BY'],
 ['is-acid','Atomicity trong ACID nghĩa là gì?','Các thao tác trong giao dịch thành công cùng nhau hoặc được hoàn tác','Các giao dịch đồng thời không ảnh hưởng kết quả theo mức cô lập','Dữ liệu đã commit tồn tại khi mất điện theo bảo đảm hệ thống','Dữ liệu đáp ứng mọi ràng buộc toàn vẹn'],
 ['viz-bar','Biểu đồ nào phù hợp để so sánh số sinh viên giữa các khoa?','Biểu đồ cột','Biểu đồ phân tán hai biến liên tục','Biểu đồ đường theo thời gian','Biểu đồ hộp phân phối điểm'],
 ['viz-line','Biểu đồ nào thường phù hợp với xu hướng doanh thu theo tháng?','Biểu đồ đường','Histogram của phân phối doanh thu','Biểu đồ tròn cơ cấu doanh thu một tháng','Scatter plot của doanh thu và chi phí'],
 ['viz-scatter','Muốn xem liên hệ giữa số giờ học và điểm thi, chọn gì?','Biểu đồ phân tán','Biểu đồ tròn','Histogram của điểm thi riêng lẻ','Box plot của điểm thi riêng lẻ'],
 ['viz-hist','Histogram khác bar chart cơ bản ở điểm nào?','Histogram nhóm giá trị số theo khoảng liên tiếp','Histogram luôn thể hiện tỷ lệ cộng thành 100%','Histogram chỉ dùng cho dữ liệu phân loại','Histogram không có trục'],
 ['viz-box','IQR được tính bằng công thức nào?','Q3 − Q1','Q1 − Q3','Q3 + Q1','Q2 × Q3'],
 ['viz-pie','Biểu đồ tròn phù hợp nhất với dữ liệu nào?','Các phần của một tổng có ý nghĩa','Hai biến số liên tục độc lập','Một chuỗi thời gian dài','Một tập giá trị âm và dương tùy ý'],
 ['viz-ethics','Tại sao biểu đồ cột thường cần đường cơ sở 0?','Để chiều dài thanh phản ánh tỷ lệ độ lớn','Để tối đa hóa khác biệt nhỏ giữa các nhóm','Để tất cả cột có chiều dài bằng nhau','Để thay thế nhãn đơn vị đo'],
 ['alg-search','Tìm kiếm nhị phân trên mảng đã sắp xếp có độ phức tạp nào?','O(log n)','O(n²)','O(2ⁿ)','O(n!)'],
 ['alg-graph','BFS tìm đường ít cạnh nhất trong trường hợp nào?','Đồ thị không trọng số','Mọi đồ thị có trọng số âm','Mọi đồ thị có trọng số khác nhau','Chỉ đồ thị có đúng hai đỉnh'],
 ['alg-dijkstra','Điều kiện cơ bản của Dijkstra là gì?','Trọng số cạnh không âm','Đồ thị phải có cạnh âm','Mọi đỉnh phải có bậc 1','Đồ thị phải là cây nhị phân'],
 ['alg-dp','Quy hoạch động tận dụng đặc điểm nào?','Kết quả bài toán con chồng lặp','Tất cả bài toán con hoàn toàn khác nhau','Chỉ cần dữ liệu ngẫu nhiên','Bỏ qua trường hợp cơ sở'],
 ['py-types','Kiểu dữ liệu Python nào ánh xạ khóa sang giá trị?','dict','tuple','set','float'],
 ['py-ex','finally được dùng phổ biến cho việc gì?','Dọn dẹp tài nguyên khi rời khối try','Tạo đối tượng class tự động','Đổi số thành chuỗi','Sắp xếp danh sách'],
 ['stat-center','Đại lượng nào thường ít nhạy với ngoại lệ hơn trung bình?','Trung vị','Tổng','Phương sai','Giá trị lớn nhất'],
 ['stat-prob','Nếu P(B)>0, P(A|B) bằng gì?','P(A∩B)/P(B)','P(A)/P(B) luôn đúng','P(A∪B)/P(A)','P(B|A) luôn đúng'],
 ['stat-test','Phát biểu nào là cách diễn giải SAI về p-value?','p-value bằng xác suất H₀ đúng khi đã quan sát dữ liệu','p-value được tính với giả định H₀ đúng','p-value phụ thuộc vào thống kê và giả định kiểm định','p-value không cho biết trực tiếp độ lớn hiệu ứng'],
 ['ml-split','Tập test nên dùng ở giai đoạn nào?','Đánh giá cuối sau khi chọn mô hình','Chọn từng tham số trong quá trình huấn luyện','Fit bộ chuẩn hóa trước train','Tạo nhãn từ kết quả dự báo'],
 ['ml-overfit','Dấu hiệu quá khớp thường gặp là gì?','Train rất tốt nhưng validation kém','Train và validation đều đạt hoàn hảo trên mọi dữ liệu','Train không có nhãn trong bài hồi quy có giám sát','Tất cả đặc trưng có cùng đơn vị'],
 ['ml-metrics','Recall được tính bằng công thức nào?','TP/(TP+FN)','TP/(TP+FP)','TN/(TN+FN)','FP/(FP+TP)'],
 ['web-http','HTTP GET thường dùng để làm gì?','Đọc tài nguyên','Bắt buộc xóa tài nguyên','Tạo khóa riêng','Huấn luyện mô hình'],
 ['web-css','CSS Grid thuận tiện cho việc gì?','Bố trí theo hàng và cột','Tạo cơ sở dữ liệu quan hệ','Xử lý chữ ký số','Thống kê kiểm định'],
 ['math-derivative','Đạo hàm của f(x)=x² là gì?','2x','x³/3','x','2'],
 ['math-chain','Đạo hàm của (3x+1)² là gì?','6(3x+1)','2(3x+1)','3x²+1','6x'],
 ['study-recall','Active recall yêu cầu người học làm gì?','Tự nhớ và trả lời trước khi kiểm tra tài liệu','Chỉ đọc lại liên tục','Chỉ tô màu văn bản','Xem đáp án trước mọi câu hỏi'],
 ['study-spaced','Ôn cách quãng tổ chức thời gian học như thế nào?','Phân bố nhiều lượt ôn theo thời gian','Dồn tất cả vào một lượt dài','Chỉ học nội dung đã thuộc','Không bao giờ xem lại'],
];
export const PRACTICE_COUNT=bank.length;
const catTerms={
 'Blockchain':/\b(blockchain|chuoi khoi)\b/,
 'Information systems':/\b(he thong thong tin|information systems)\b/,
 'Data visualization':/\b(truc quan hoa du lieu|data visualization|data visualisation)\b/,
 'Algorithms':/\b(thuat toan|cau truc du lieu|algorithms|data structures)\b/,
 'Python':/\b(python)\b/,
 'Statistics':/\b(thong ke|statistics)\b/,
 'Machine learning':/\b(machine learning|hoc may)\b/,
 'Web development':/\b(lap trinh web|web development)\b/,
 'Calculus':/\b(giai tich|calculus)\b/,
 'Study skills':/\b(phuong phap hoc|study skills)\b/
};
export function bankProposal(prompt,ctx,route){
 if(!route.tools.includes('create_practice')&&!route.tools.includes('create_flashcards'))return null;
 const q=fold(prompt);
 if(!/[ăâđêôơưÀ-ỹ]/u.test(prompt)||/\b(english|tieng anh|trinh do|nang cao|kho|de thi|theo tai lieu|tu tai lieu|ghi chu|file|code cua|ghi chep|trong tai lieu|sang tao|tu luan)\b/.test(q))return null;
 // Only auto-select the authored bank for simple requests with an explicit count and one broad subject.
 const count=Number(q.match(/\b(\d{1,2})\s*(?:cau(?: hoi)?|quiz|flashcard|the)\b/)?.[1]);
 if(!Number.isInteger(count)||count<1||count>12)return null;
 const requestedOptions=q.match(/\b(\d+)\s*(?:lua chon|dap an|options)\b/);
 if(requestedOptions&&Number(requestedOptions[1])!==4)return null;
 const categories=Object.entries(catTerms).filter(([,p])=>p.test(q)).map(([c])=>c);
 if(categories.length!==1)return null;
 const category=categories[0],top=searchKnowledge(prompt,{limit:3});
 // Do not silently change a specific requested subtopic into a broad subject.
 if(top.some(h=>h.category!==category)||top.some(h=>h.id!=='bc-ledger'&&h.score>=10))return null;
 const notes=KNOWLEDGE.filter(k=>k.category===category);
 if(route.tools.includes('create_flashcards')&&!route.tools.includes('create_practice')&&notes.length>=count){
   const cards=notes.slice(0,count).map(k=>({question:'Giải thích '+k.title,answer:k.text,source:k.title+' · '+REFERENCES[k.reference].name}));
   return validateAction('create_flashcards',{cards},ctx);
 }
 if(!route.tools.includes('create_practice')||route.tools.includes('create_flashcards'))return null;
 const rows=bank.filter(r=>notes.some(k=>k.id===r[0]));
 if(rows.length<count)return null;
 const questions=rows.slice(0,count).map(([id,question,answer,...other],i)=>{
  const k=notes.find(k=>k.id===id),options=[answer,...other],offset=(i+2)%4;
  return {question,options:[...options.slice(offset),...options.slice(0,offset)],answer,source:k.title+' · '+REFERENCES[k.reference].name};
 });
 return validateAction('create_practice',{questions},ctx);
}
