// Sealed before evaluation. New target IDs across 19 subjects, disjoint from
// V1–V4 and cached/development targets. VI plain is a robustness transformation
// of the same prompt, not an independent semantic judgement.
export const HOLDOUT_VERSION_V5='uniagent-holdout-v5';
const positives=[
 [['bc-pos'],'Trong Ethereum cơ chế xác nhận khối bằng tài sản đặt cọc hoạt động thế nào?','Why do Ethereum validators lock funds to participate in block confirmation?'],
 [['is-acid'],'Nếu mất điện ngay sau khi cơ sở dữ liệu xác nhận commit, tính chất ACID nào bảo vệ dữ liệu?','Which transaction guarantees cover all-or-nothing updates and durability after commit?'],
 [['web-status'],'Mã trạng thái HTTP 401 và 403 khác nhau ở điểm nào?','Distinguish authentication failure from forbidden access using HTTP response status codes.'],
 [['alg-knapsack'],'Với bài toán ba lô, mỗi món hàng chỉ được chọn một lần và túi có sức chứa cố định, làm sao tối ưu giá trị?','How can dynamic programming maximize value in a capacity-limited 0/1 knapsack?'],
 [['py-slice'],'Cú pháp cắt dãy Python a[1:7:2] lấy những chỉ số nào?','In Python what do the start, stop and step fields of a slice determine?'],
 [['stat-z'],'Điểm chuẩn hóa z biểu thị một quan sát cách trung bình bao nhiêu độ lệch chuẩn?','How can I express a measurement as a number of standard deviations from its mean?'],
 [['viz-box'],'Trong biểu đồ hộp khoảng giữa Q1 và Q3 thể hiện gì?','In a boxplot what does the box between the first and third quartile represent?'],
 [['ml-kmeans'],'Thuật toán phân cụm cập nhật tâm bằng trung bình các điểm vừa được gán như thế nào?','Which clustering method repeatedly assigns observations to their nearest centroid and recomputes centroids?'],
 [['math-product'],'Đạo hàm tích của hai hàm khả vi được tính theo công thức nào?','How do I differentiate a product of two differentiable functions?'],
 [['study-goal'],'Mục tiêu học cụ thể và đo được thay cho lời hứa học chăm hơn nên viết thế nào?','How can a vague study intention be converted into a measurable time-bounded SMART goal?'],
 [['os-process'],'Tiến trình khác chương trình lưu trên ổ đĩa ở điểm nào?','What distinguishes an executing process with its own address space from a static program?'],
 [['net-lan'],'Switch mạng cục bộ học địa chỉ MAC của máy gửi để chuyển khung ra sao?','How does an Ethernet switch learn which port should receive a frame addressed to a MAC?'],
 [['se-mvc'],'Mô hình MVC phân chia trách nhiệm dữ liệu, hiển thị và điều phối thế nào?','In model view controller, which component handles the domain logic and which presents it?'],
 [['lin-dot'],'Tích vô hướng của hai véc-tơ thực có liên hệ gì với góc giữa chúng?','How is the dot product related to the angle between two real vectors?'],
 [['disc-proof'],'Phương pháp chứng minh phản chứng bắt đầu bằng giả định nào?','How does proof by contradiction use the negation of the desired conclusion?'],
 [['java-collections'],'Trong Java nên chọn bộ sưu tập nào để không lưu các phần tử trùng nhau?','Compare Java collections that preserve order, eliminate duplicates or map keys to values.'],
 [['res-method'],'Phần phương pháp nghiên cứu cần mô tả việc chọn mẫu và thu thập dữ liệu chi tiết đến đâu?','What should a research methods section disclose so someone can assess sampling and data collection?'],
 [['econ-market'],'Thị trường độc quyền và cạnh tranh hoàn hảo khác nhau thế nào về số người bán?','How do monopoly and perfect competition differ in seller concentration and pricing power?'],
 [['phys-position'],'Với gia tốc không đổi, vị trí thay đổi theo thời gian theo phương trình nào?','How are position, velocity and acceleration related for constant acceleration?'],
 [['is-acid','os-process'],'Giải thích giao dịch cơ sở dữ liệu ACID; giải thích tiến trình hệ điều hành.','Explain database transaction ACID guarantees; describe an operating system process.'],
 [['lin-dot','math-product'],'Giải thích tích vô hướng; quy tắc đạo hàm tích của hai hàm.','Explain dot product; explain the derivative product rule.']
];
const negatives=[
 ['everyday','Mua bộ nồi chống dính giá rẻ để nấu ăn ở đâu?','Where can I buy an inexpensive nonstick cookware set?'],
 ['everyday','Tối nay rạp phim gần nhà chiếu phim nào?','Which movies are showing at my nearby cinema tonight?'],
 ['workspace','Liệt kê ghi chú riêng tư trong tài khoản của tôi.','List the private notes stored in my account.'],
 ['workspace','Điểm bài thi vừa chấm của tôi là bao nhiêu?','What score did I get on the exam that was just marked?'],
 ['uncovered','Tìm hiểu cơ chế phản ứng este hóa trong hóa hữu cơ.','Describe the mechanism of Fischer esterification in organic chemistry.'],
 ['uncovered','Vì sao cây xương rồng có gai thay vì lá rộng?','Why do cacti have spines instead of broad leaves?'],
 ['uncovered','Nêu đặc điểm cấu trúc của một bài thơ lục bát.','Describe the rhyme scheme of a Shakespearean sonnet.'],
 ['uncovered','Phương pháp bảo quản măng tươi tránh bị hư như thế nào?','How can I store fresh bamboo shoots to prevent spoilage?']
];
const plain=s=>s.normalize('NFD').replace(/\p{M}/gu,'').replace(/[đĐ]/g,'d');
const group=(kind,targets,vi,en,i)=>[
 {id:i+'-vi',pair:i,language:'vi',form:'vi',kind,targets,query:vi},
 {id:i+'-en',pair:i,language:'en',form:'en',kind,targets,query:en},
 {id:i+'-plain',pair:i,language:'vi',form:'vi-plain',kind,targets,query:plain(vi)}
];
export const casesV5=[...positives.flatMap(([targets,vi,en],i)=>group('academic',targets,vi,en,'v5-p'+i)),...negatives.flatMap(([kind,vi,en],i)=>group(kind,[],vi,en,'v5-n'+i))];
