// AI-001 v1. Authored as a new, paired VI/EN evaluation set before scoring.
// Target notes were selected from corpus topics absent from the tuned 40-query
// semantic development fixture. Scenarios and relevance judgments are hand-authored;
// not an externally annotated or statistically representative dataset.
// Once evaluated, keep v1 frozen; use a fresh holdout for later ranking changes.
export const HOLDOUT_VERSION = 'rag-holdout-v1';
export const positives = [
  // Blockchain
  {id:'bc-01',targets:['bc-oracle'],vi:'Một chương trình trên chuỗi cần biết tỷ giá ngoài đời trước khi thanh toán. Nó lấy thông tin đó qua cơ chế nào?',en:'A program on a blockchain needs the real-world exchange rate before paying. How can it obtain that information?'},
  {id:'bc-02',targets:['bc-finality'],vi:'Giao dịch đã xuất hiện trong một khối nhưng ví vẫn yêu cầu chờ thêm. Vì sao lịch sử vừa thấy có thể chưa được chốt?',en:'A payment is already in a block, yet the wallet asks me to wait. Why might the observed history still change?'},
  // Information systems
  {id:'is-01',targets:['is-normal3'],vi:'Bảng nhân viên có mã phòng và tên phòng; tên chỉ phụ thuộc mã phòng. Nên tách dữ liệu thế nào để đổi tên không phải sửa nhiều dòng?',en:'An employee table stores a department code and name; the code determines the name. How should I restructure it to avoid updating many rows?'},
  {id:'is-02',targets:['is-null'],vi:'Trong SQL, cột ngày giao hàng chưa có giá trị. Vì sao so sánh bằng dấu bằng không tìm được các hàng còn thiếu?',en:'An SQL delivery date has no value yet. Why does an equality comparison fail to find the missing entries?'},
  // Web development
  {id:'web-01',targets:['web-cache'],vi:'Trình duyệt tải lần hai mà máy chủ chỉ gửi mã 304, không gửi lại nội dung. Cơ chế nào giúp tiết kiệm băng thông?',en:'On a second visit the server sends 304 without resending the response body. What mechanism saves that bandwidth?'},
  {id:'web-02',targets:['web-cors'],vi:'Trang ở tên miền A gọi API tên miền B, trình duyệt chặn đọc phản hồi dù máy chủ vẫn chạy. Cần kiểm tra chính sách nào?',en:'A page at origin A calls an API at origin B; the browser refuses to let it read the response although the server is running. Which policy matters?'},
  // Algorithms
  {id:'alg-01',targets:['alg-bellman'],vi:'Đồ thị có cạnh mang chi phí âm. Tôi muốn tìm đường ngắn nhất từ một nguồn và nhận biết vòng lặp làm chi phí giảm mãi.',en:'Some graph edges have negative cost. I need shortest paths from one source and detection of loops that keep reducing the cost.'},
  {id:'alg-02',targets:['alg-stability'],vi:'Sau khi sắp danh sách theo điểm, tôi muốn các sinh viên cùng điểm vẫn giữ đúng thứ tự nhập ban đầu. Thuộc tính nào cần có?',en:'After sorting a roster by score, students with equal scores must stay in their original order. What property should the sort have?'},
  // Python
  {id:'py-01',targets:['py-context'],vi:'Đọc tệp trong Python, tôi muốn nó tự được đóng ngay cả khi đoạn xử lý phát sinh lỗi. Cấu trúc ngôn ngữ nào phù hợp?',en:'When reading a file in Python I want it closed even if processing raises an error. Which language construct is appropriate?'},
  {id:'py-02',targets:['py-mutable'],vi:'Python: gán b = a rồi thêm phần tử vào b, danh sách a cũng đổi. Tôi hiểu sai điều gì về phép gán và sao chép?',en:'In Python I assign b = a and append to b; list a changes too. What have I misunderstood about assignment and copying?'},
  // Statistics
  {id:'stat-01',targets:['stat-confounding'],vi:'Nhóm uống cà phê có điểm cao hơn nhưng cũng ngủ nhiều hơn nhóm còn lại. Yếu tố thứ ba có thể làm lệch kết luận như thế nào?',en:'Coffee drinkers score higher but also sleep more than the others. How could a third factor distort the conclusion?'},
  {id:'stat-02',targets:['stat-se'],vi:'Nếu cỡ mẫu tăng gấp bốn nhưng độ lệch chuẩn giữ nguyên, độ dao động của trung bình giữa các mẫu thay đổi thế nào?',en:'If sample size quadruples while its standard deviation stays the same, how does the variability of the mean across samples change?'},
  // Data visualization
  {id:'viz-01',targets:['viz-dual'],vi:'Đồ thị doanh thu bằng đồng và nhiệt độ bằng độ C dùng hai thang tung; kéo giới hạn thang làm hai đường trông giống nhau. Vì sao nguy hiểm?',en:'Revenue in currency and temperature in degrees share a chart with separate vertical scales. Changing their limits makes the curves look alike. Why is that misleading?'},
  {id:'viz-02',targets:['viz-uncertainty'],vi:'Trên biểu đồ trung bình có các vạch kéo lên xuống. Làm sao biết chúng thể hiện độ lệch chuẩn hay khoảng tin cậy, và có thể kết luận gì?',en:'A plot of means has whiskers above and below each estimate. How do I distinguish standard deviation from confidence intervals and interpret them?'},
  // Machine learning
  {id:'ml-01',targets:['ml-calibration'],vi:'Mô hình gán xác suất 80% cho nhiều ca; trong nhóm đó chỉ 50% xảy ra thật. Đánh giá chất lượng xác suất bằng khái niệm nào?',en:'A model assigns 80% probability to many cases, but only 50% actually occur. What property of its probability estimates should I assess?'},
  {id:'ml-02',targets:['ml-crossval'],vi:'Tập dữ liệu nhỏ; tôi muốn lần lượt dành mỗi phần làm tập kiểm tra, rồi lấy trung bình kết quả. Cần tránh rò rỉ ở bước chuẩn hóa ra sao?',en:'My dataset is small; I want each partition to serve as the evaluation partition once, then average the scores. How should preprocessing avoid leakage?'},
  // Calculus
  {id:'math-01',targets:['math-implicit'],vi:'Biết x² + y² = 25 nhưng chưa giải y theo x. Làm sao tìm dy/dx tại một điểm trên đường tròn?',en:'Given x² + y² = 25 without solving for y as a function of x, how do I find dy/dx at a point on the circle?'},
  {id:'math-02',targets:['math-taylor'],vi:'Tôi muốn thay e^x gần x = 0 bằng đa thức bậc thấp từ các đạo hàm tại 0. Phần sai số phải được hiểu thế nào?',en:'I want to replace e^x near zero with a low-degree polynomial built from derivatives at zero. How should I understand the approximation error?'},
  // Study skills
  {id:'study-01',targets:['study-mix'],vi:'Khi ôn toán, làm một loạt bài y hệt khiến tôi nhớ mẹo nhưng không biết chọn phương pháp ở đề hỗn hợp. Nên sắp xếp bài luyện ra sao?',en:'Working through identical math exercises teaches me a trick, but I cannot choose a method on mixed exams. How should I arrange practice?'},
  {id:'study-02',targets:['study-feedback'],vi:'Sau khi nhận bài kiểm tra đã chấm, tôi muốn biến các câu sai thành lần luyện tiếp theo thay vì chỉ đọc đáp án. Làm thế nào?',en:'After receiving a marked exam, I want my errors to guide the next practice session rather than simply reading the solutions. How?'},
  // Operating systems
  {id:'os-01',targets:['os-page'],vi:'Hệ điều hành chia địa chỉ chương trình thành khối kích thước cố định để ánh xạ sang các khung RAM. Cơ chế đó hoạt động ra sao?',en:'The operating system divides program addresses into fixed-size blocks mapped to frames in RAM. How does that mechanism work?'},
  {id:'os-02',targets:['os-replace'],vi:'RAM đầy, hệ điều hành cần đưa một khung vào cho yêu cầu mới. Chọn phần đã vào lâu nhất và phần ít được dùng gần đây khác nhau thế nào?',en:'RAM is full and the OS needs a frame for a new request. How do choosing the oldest loaded item and the least recently used item differ?'},
  // Networks
  {id:'net-01',targets:['net-tls'],vi:'Khi truy cập HTTPS qua Wi-Fi công cộng, giao thức nào bảo vệ nội dung trao đổi và giúp kiểm tra danh tính máy chủ?',en:'When using HTTPS on public Wi-Fi, which protocol protects the exchanged contents and helps authenticate the server?'},
  {id:'net-02',targets:['net-flow'],vi:'Trong TCP, giảm tốc độ vì máy nhận sắp đầy bộ đệm khác gì với giảm tốc độ vì các bộ định tuyến đang quá tải?',en:'In TCP, how does slowing down because the receiver buffer is filling differ from slowing down because routers are overloaded?'},
  // Software engineering
  {id:'se-01',targets:['se-boundary'],vi:'Biểu mẫu chấp nhận tuổi từ 18 đến 65. Tôi chỉ có thời gian viết vài ca kiểm thử, nên chọn những tuổi nào có giá trị nhất?',en:'A form accepts ages 18 through 65. With time for only a few test cases, which input ages are most valuable to check?'},
  {id:'se-02',targets:['se-regression'],vi:'Vừa sửa lỗi tính điểm, tôi muốn bảo đảm tính năng xuất báo cáo cũ không hỏng và lỗi này không xuất hiện lại. Cần loại kiểm thử gì?',en:'I just fixed a grading bug and want to ensure existing report exports still work and the bug cannot return. What type of testing is needed?'},
  // Linear algebra
  {id:'lin-01',targets:['lin-eigen'],vi:'Một phép nhân ma trận biến véc-tơ khác 0 thành véc-tơ cùng đường thẳng, chỉ đổi hệ số. Đại lượng và hướng đó gọi là gì?',en:'Multiplying a nonzero vector by a matrix leaves it on the same line, only rescaled. What are that factor and direction called?'},
  {id:'lin-02',targets:['lin-proj'],vi:'Trong mặt phẳng, làm sao tìm thành phần của véc-tơ a dọc theo b sao cho phần còn lại vuông góc b?',en:'In a plane, how do I find the component of vector a along b so that the remaining component is perpendicular to b?'},
  // Discrete mathematics
  {id:'disc-01',targets:['disc-pigeon'],vi:'Có 25 sinh viên chia vào 6 nhóm. Không biết cách chia, tôi có thể chắc chắn có một nhóm ít nhất bao nhiêu người không?',en:'There are 25 students assigned to six groups. Without knowing the assignments, what minimum group size can I guarantee exists?'},
  {id:'disc-02',targets:['disc-gcd'],vi:'Cần tìm số nguyên lớn nhất chia hết cả 252 và 105 bằng cách liên tục lấy số dư. Thuật toán là gì?',en:'I need the greatest integer dividing both 252 and 105 by repeatedly taking remainders. Which algorithm does this?'},
  // Java & OOP
  {id:'java-01',targets:['java-equals'],vi:'Hai đối tượng Java được coi bằng nhau theo nội dung nhưng đưa vào HashSet lại không tìm đúng. Cặp phương thức nào phải nhất quán?',en:'Two Java objects compare equal by content but a HashSet lookup fails. Which pair of methods must agree?'},
  {id:'java-02',targets:['java-generics'],vi:'Tại sao khai báo List<String> có thể báo lỗi ngay lúc biên dịch nếu tôi thêm số nguyên, thay vì đến lúc đọc phần tử?',en:'Why can declaring List<String> catch an attempt to insert an integer at compile time instead of when reading an element?'},
  // Research
  {id:'res-01',targets:['res-validity'],vi:'Một phiếu khảo sát cho kết quả rất nhất quán nhưng lại đo nhầm khái niệm tôi nghiên cứu. Hai tiêu chí chất lượng nào cần phân biệt?',en:'A questionnaire gives consistent results but measures the wrong concept. Which two quality criteria should I distinguish?'},
  {id:'res-02',targets:['res-reproduce'],vi:'Tôi muốn nhóm nghiên cứu khác có thể chạy lại thí nghiệm và thu được kết quả từ cùng dữ liệu. Cần ghi lại và chia sẻ những gì?',en:'Another research group should be able to rerun my experiment and obtain results from the same data. What must I record and share?'},
  // Economics
  {id:'econ-01',targets:['econ-marginal'],vi:'Một cửa hàng cân nhắc sản xuất thêm đúng một sản phẩm; nên so sánh lợi ích thêm và chi phí thêm như thế nào?',en:'A store is deciding whether to produce exactly one more unit. How should it compare the additional benefit and additional cost?'},
  {id:'econ-02',targets:['econ-elastic'],vi:'Giá tăng 10% nhưng lượng khách mua giảm 20%. Đo mức nhạy của nhu cầu với giá bằng chỉ số nào?',en:'Price rises by 10% and quantity bought falls by 20%. Which measure captures the responsiveness of demand to price?'},
  // Physics
  {id:'phys-01',targets:['phys-momentum'],vi:'Hai xe trượt va vào nhau rồi dính lại trên mặt phẳng gần như không ma sát. Đại lượng nào của cả hệ vẫn giữ nguyên nếu bỏ qua lực ngoài?',en:'Two carts collide and stick together on an almost frictionless track. What quantity of the whole system stays constant if external forces are negligible?'},
  {id:'phys-02',targets:['phys-torque'],vi:'Vì sao đẩy cánh cửa sát bản lề khó hơn đẩy ở tay nắm dù dùng cùng độ lớn lực?',en:'Why is pushing a door close to its hinges harder than pushing at the handle with the same force?'}
];
export const negatives = [
  {id:'neg-01',kind:'everyday',vi:'Nhà hàng nào còn bàn trống tối thứ bảy?',en:'Which restaurant has an empty table on Saturday evening?'},
  {id:'neg-02',kind:'everyday',vi:'Tư vấn chọn quà sinh nhật cho một người thích trồng cây.',en:'Suggest a birthday present for someone who enjoys gardening.'},
  {id:'neg-03',kind:'everyday',vi:'Lời chúc mừng tân gia ngắn gọn nên viết gì?',en:'What is a short housewarming greeting I could write?'},
  {id:'neg-04',kind:'workspace',vi:'Liệt kê những môn học của tôi trong học kỳ này.',en:'List my courses for this semester.'},
  {id:'neg-05',kind:'workspace',vi:'Deadline nào của tôi rơi vào ngày mai?',en:'Which of my deadlines are tomorrow?'},
  {id:'neg-06',kind:'uncovered',vi:'Ti thể tổng hợp ATP qua chuỗi truyền electron như thế nào?',en:'How do mitochondria synthesize ATP through the electron transport chain?'},
  {id:'neg-07',kind:'uncovered',vi:'Hãy phân tích hình tượng người lính trong bài thơ Đồng chí.',en:'Analyze the symbolism of the soldier in the Vietnamese poem Dong chi.'},
  {id:'neg-08',kind:'uncovered',vi:'Cấu hình electron của nguyên tử clo ở trạng thái cơ bản là gì?',en:'What is the ground-state electron configuration of a chlorine atom?'}
];

export const cases = [
  ...positives.flatMap(({id, targets, vi, en}) => [
    {id:id+'-vi',pair:id,language:'vi',kind:'academic',query:vi,targets},
    {id:id+'-en',pair:id,language:'en',kind:'academic',query:en,targets}
  ]),
  ...negatives.flatMap(({id, kind, vi, en}) => [
    {id:id+'-vi',pair:id,language:'vi',kind,query:vi,targets:[]},
    {id:id+'-en',pair:id,language:'en',kind,query:en,targets:[]}
  ])
];
