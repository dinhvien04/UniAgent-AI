// Topic-disjoint, sealed evaluation. Labels are hand-judged against the 304-note
// active corpus; no staged expansion topics and no earlier development targets.
// Multi-topic labels require retrieving every listed relevant note, not just one.
export const HOLDOUT_VERSION_V4='uniagent-holdout-v4';
const positive=[
 [['bc-permission'],'Blockchain permissioned khác gì mạng mở cho mọi người tham gia?','Can a distributed ledger restrict participation to approved organizations, unlike an open network?'],
 [['web-event'],'Vì sao sự kiện bubbling đi từ phần tử con về phần tử cha?','Why does clicking a child HTML element also invoke a handler on its containing element?'],
 [['alg-dijkstra'],'Tìm đường ngắn nhất từ một đỉnh khi mọi trọng số cạnh không âm bằng cách nào?','When can Dijkstra find shortest paths from one vertex, and what constraint applies to edge weights?'],
 [['py-decorator'],'decorator trong python boc quanh ham de them hanh vi nhu the nao','How can a Python callable wrap another callable to extend its behavior without rewriting its implementation?'],
 [['stat-binomial'],'Có 12 lần thử độc lập với xác suất thành công cố định, cần mô hình hóa số lần thành công.','What assumptions must hold to model success counts with a binomial distribution?'],
 [['viz-maps'],'Bản đồ tô màu theo tỷ lệ thất nghiệp từng tỉnh nên dùng tỷ lệ hay tổng số?','Why should a choropleth map use a normalized rate rather than regional raw totals?'],
 [['ml-attention'],'Cơ chế attention trong mô hình ngôn ngữ dùng trọng số để làm gì?','What mechanism weights information from other tokens when computing a context-dependent representation?'],
 [['math-meanvalue'],'Khi nào tồn tại một điểm có đạo hàm bằng độ dốc dây cung nối hai đầu đoạn?','What continuity and differentiability assumptions are needed for the mean value theorem?'],
 [['study-recall'],'Em che đáp án rồi tự nhớ lại kiến thức trước khi xem sách, cách ôn này có tên gì?','How does active recall differ from simply rereading notes?'],
 [['os-persist'],'Nhật ký hệ thống tệp giúp khôi phục sự nhất quán sau mất điện như thế nào?','How does recording pending filesystem operations before applying them help recovery from a crash?'],
 [['java-poly'],'Biến kiểu lớp cha trỏ tới đối tượng lớp con, khi gọi phương thức Java chọn bản cài đặt nào?','Explain polymorphism and dynamic dispatch in Java.'],
 [['econ-gdp'],'Tổng giá trị hàng hóa dịch vụ cuối cùng được sản xuất trong nước trong một năm gọi là gì?','Why does GDP measure final domestic production rather than counting every intermediate transaction?'],
 [['phys-work'],'Nếu lực không đổi vuông góc với độ dời của vật thì công bằng bao nhiêu?','How does the work–energy relationship connect net work to a change in kinetic energy?'],
 [['disc-recur'],'he thuc truy hoi bieu dien so hang thu n dua tren cac so hang truoc nhu the nao','How can a formula for a sequence specify its next value in terms of earlier terms and starting values?'],
 [['is-erd','is-key'],'Giải thích sơ đồ ERD và khóa chính khóa ngoại khi mô hình hóa sinh viên với lớp học.','Explain entity relationship diagrams; explain primary and foreign keys for connecting student and course records.'],
 [['net-nat','net-delay'],'NAT chuyển địa chỉ IP như thế nào; độ trễ và băng thông khác nhau ra sao?','Explain network address translation; distinguish network latency from bandwidth.'],
 [['se-merge','se-ci'],'So sánh merge với rebase trong Git; CI tự động kiểm tra tích hợp ra sao?','Compare Git merge versus rebase; describe continuous integration checks.'],
 [['lin-det','lin-orth'],'Định thức bằng 0 có ý nghĩa gì; hai vectơ trực giao khi nào?','Explain determinant zero; how can I tell whether vectors are orthogonal?'],
 [['res-question','res-report'],'Viết câu hỏi nghiên cứu rõ phạm vi; báo cáo đồ án kỹ thuật nên tổ chức ra sao?','What makes a focused research question, and how should a technical project report be structured?'],
 [['math-chain','ml-backprop'],'Quy tắc dây chuyền của đạo hàm liên quan thế nào đến lan truyền ngược trong mạng nơ-ron?','Explain the chain rule and its use in backpropagation.']
];
const negative=[
 ['everyday','Tìm cây ATM nộp tiền mặt gần trường còn hoạt động tối nay.','Find a cash-deposit ATM near campus that is open tonight.'],
 ['everyday','Tỉ số bóng đá trực tiếp trận tối hôm nay là bao nhiêu?','What is the live football score this evening?'],
 ['everyday','Mua một đôi giày chạy bộ size 42 giao đến nhà ở đâu?','Where can I buy running shoes in size 42 for home delivery?'],
 ['workspace','Xem điểm thi cuối kỳ vừa công bố cho từng môn của mình.','Show the final exam marks just released for each of my courses.'],
 ['workspace','Lịch học cá nhân tháng sau của tôi có thay đổi không?','Has my personal class schedule changed for next month?'],
 ['workspace','Tôi còn bao nhiêu bài tập chưa nộp trên tài khoản?','How many assignments are still unsubmitted in my account?'],
 ['uncovered','Cơ chế phản ứng ngưng tụ aldol trong hóa hữu cơ là gì?','Explain the aldol condensation mechanism in organic chemistry.'],
 ['uncovered','Mảng kiến tạo đại dương hút chìm dưới lục địa gây hiện tượng địa chất nào?','Which geological phenomena follow when an oceanic tectonic plate subducts beneath a continent?'],
 ['uncovered','So sánh kiến trúc Gothic và Romanesque trong lịch sử nghệ thuật Trung cổ.','Compare Gothic and Romanesque architecture in medieval European art history.'],
 ['uncovered','Cách làm nước mắm chấm gỏi cuốn tại nhà?','How do I prepare a dipping sauce for fresh spring rolls at home?']
];
const pair=(kind,targets,vi,en,id)=>['vi','en'].map((language,j)=>({id:id+'-'+language,pair:id,language,kind,targets,query:j?en:vi}));
export const casesV4=[
 ...positive.flatMap(([targets,vi,en],i)=>pair('academic',targets,vi,en,'v4-p'+i)),
 ...negative.flatMap(([kind,vi,en],i)=>pair(kind,[],vi,en,'v4-n'+i))
];
