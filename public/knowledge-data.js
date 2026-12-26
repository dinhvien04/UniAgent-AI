import {EXTRA_REFERENCES,EXTRA_GROUPS} from './knowledge-extra.js';
// Original bilingual study notes, not copied textbook passages. Links are further reading.
// Each record: stable ID, topic, aliases (| separated), short study explanation, source key.
export const KNOWLEDGE_VERSION='2026-12-25-v4';
export const REFERENCES={
 ...EXTRA_REFERENCES,
 blockchain:{name:'NIST — Blockchain Technology Overview (IR 8202)',url:'https://csrc.nist.gov/pubs/ir/8202/final'},
 gas:{name:'Ethereum — Gas and fees',url:'https://ethereum.org/developers/docs/gas/'},
 pos:{name:'Ethereum — Gasper / proof of stake',url:'https://ethereum.org/developers/docs/consensus-mechanisms/pos/gasper/'},
 uml:{name:'Object Management Group — UML',url:'https://www.omg.org/technology/readingroom/UML.htm'},
 web:{name:'MDN — Core learning modules',url:'https://developer.mozilla.org/en-US/docs/Learn_web_development/Core'},
 sql:{name:'PostgreSQL — SQL tutorial',url:'https://www.postgresql.org/docs/current/tutorial.html'},
 algo:{name:'MIT OpenCourseWare — Introduction to Algorithms',url:'https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-fall-2011/video_galleries/lecture-videos/'},
 python:{name:'Python — Official tutorial',url:'https://docs.python.org/3/tutorial/index.html'},
 stats:{name:'OpenStax — Introductory Statistics',url:'https://assets.openstax.org/oscms-prodcms/media/documents/IntroductoryStatistics-OP_i6tAI7e.pdf'},
 calc:{name:'OpenStax — Calculus Volume 1',url:'https://openstax.org/books/calculus-volume-1/pages/1-introduction'},
 viz:{name:'UK Government Analysis Function — Data visualisation: charts',url:'https://analysisfunction.civilservice.gov.uk/policy-store/data-visualisation-charts/'},
 ml:{name:'Google — Machine Learning Crash Course',url:'https://developers.google.com/machine-learning/crash-course/exercises'},
 classify:{name:'Google — Classification',url:'https://developers.google.com/machine-learning/crash-course/classification/'},
 learning:{name:'Donoghue & Hattie (2021) — Meta-analysis of learning techniques',url:'https://www.frontiersin.org/journals/education/articles/10.3389/feduc.2021.581216/full'}
};
const groups=[
 ['Blockchain',[
 ['bc-ledger','Blockchain / Sổ cái phân tán','blockchain|chuỗi khối|distributed ledger|sổ cái phân tán','Nhiều nút lưu trạng thái sổ cái. Các giao dịch được gom thành khối có liên kết băm. Sửa dữ liệu cũ có thể làm liên kết mất tính nhất quán; mức chống sửa còn phụ thuộc đồng thuận và giả định an toàn.','blockchain'],
 ['bc-hash','Cryptographic hash / Hàm băm','hash|hashing|hàm băm|sha256|băm mật mã','Hàm băm ánh xạ dữ liệu thành mã có độ dài cố định. Thay đổi đầu vào nhỏ thường cho kết quả rất khác. Kháng va chạm không đồng nghĩa không bao giờ có va chạm; hash không phải mã hóa có thể giải mã.','blockchain'],
 ['bc-consensus','Consensus / Đồng thuận','consensus|đồng thuận|cơ chế đồng thuận|proof of work|pow','Nút mạng dùng quy tắc chung để thống nhất bản ghi được chấp nhận. PoW dùng chi phí tính toán làm cơ chế chống việc tạo nhiều danh tính giả; PoS sử dụng tài sản đặt cọc. Không phải mọi blockchain dùng cùng cơ chế.','blockchain'],
 ['bc-pos','Proof of Stake / Bằng chứng cổ phần','proof of stake|pos|validator|staking|bằng chứng cổ phần','Trong Ethereum PoS, validator đặt cọc ETH, tham gia đề xuất và xác nhận khối. Quy tắc lựa chọn nhánh và tính cuối cùng phối hợp để thống nhất chuỗi; có thưởng và hình phạt cho hành vi theo giao thức.','pos'],
 ['bc-contract','Smart contract / Hợp đồng thông minh','smart contract|hợp đồng thông minh|solidity|contract','Chương trình chạy theo quy tắc trên blockchain, có thể quản lý trạng thái và quyền gọi hàm. Viết quy tắc cấp chứng chỉ, kiểm tra người cấp và trạng thái thu hồi; không tự xác minh sự kiện ngoài chuỗi.','blockchain'],
 ['bc-gas','Ethereum gas / Phí thực thi','gas|gas fee|gas limit|phí gas|evm','Gas đo công việc thực thi. Phí phụ thuộc lượng gas tiêu thụ và giá mỗi đơn vị; gas limit là ngân sách gas tối đa của giao dịch. Giao dịch thất bại vẫn có thể mất phí thực thi.','gas'],
 ['bc-sign','Chữ ký số / Digital signature','chữ ký số|digital signature|public key|private key|khóa công khai|khóa riêng','Người ký dùng khóa riêng tạo chữ ký và người xác minh dùng khóa công khai kiểm tra. Chữ ký hỗ trợ xác thực và toàn vẹn, nhưng không giữ bí mật nội dung. Không chia sẻ khóa riêng.','blockchain'],
 ['bc-oracle','Oracle / Dữ liệu ngoài chuỗi','oracle|off chain|on chain|ngoài chuỗi','Smart contract không tự truy cập tùy ý nguồn bên ngoài. Oracle cung cấp dữ liệu theo một cơ chế tin cậy; độ đúng của quyết định còn phụ thuộc chất lượng nguồn.','blockchain'],
 ['bc-permission','Permissioned vs permissionless','permissioned|permissionless|public blockchain|private blockchain|blockchain công khai','Mạng có cấp quyền giới hạn ai tham gia hoặc xác nhận; mạng mở cho phép tham gia theo quy tắc công khai. Mỗi mô hình có đánh đổi về quản trị, khả năng kiểm tra và phân tán.','blockchain']
 ]],
 ['Information systems',[
 ['is-usecase','Use case / Ca sử dụng','use case|usecase|ca sử dụng|tác nhân|actor','Ca sử dụng mô tả mục tiêu và tương tác mang lại kết quả cho tác nhân ngoài hệ thống. Ví dụ khách hàng đặt hàng: chọn hàng, xác nhận giỏ, gửi đơn; mô tả thêm nhánh hết hàng và lỗi.','uml'],
 ['is-class','Class diagram / Sơ đồ lớp','class diagram|sơ đồ lớp|uml class|multiplicity|composition','Sơ đồ lớp biểu diễn kiểu đối tượng, thuộc tính, phương thức và liên hệ. Bội số 1..* mô tả số phần tử tham gia quan hệ; composition thể hiện quan hệ toàn thể–bộ phận có quyền sở hữu mạnh.','uml'],
 ['is-sequence','Sequence diagram / Sơ đồ tuần tự','sequence diagram|sơ đồ tuần tự|lifeline|message','Sơ đồ tuần tự cho thấy thông điệp giữa các đối tượng theo thời gian. Ví dụ giao diện gửi lệnh đặt hàng đến service, service kiểm tra kho, lưu đơn và trả kết quả.','uml'],
 ['is-activity','Activity diagram / Sơ đồ hoạt động','activity diagram|sơ đồ hoạt động|workflow|swimlane','Sơ đồ hoạt động mô tả dòng công việc, các điểm lựa chọn, nhánh song song và kết thúc. Swimlane phân tách trách nhiệm của các vai trò.','uml'],
 ['is-req','Yêu cầu chức năng và phi chức năng','functional requirement|non functional|yêu cầu chức năng|phi chức năng|đặc tả yêu cầu','Yêu cầu chức năng mô tả hành vi cần có, như hủy đơn trước xác nhận. Phi chức năng mô tả chất lượng hoặc ràng buộc đo được, như thời gian phản hồi. Tiêu chí nghiệm thu phải kiểm tra được.','uml'],
 ['is-erd','ERD / Mô hình thực thể liên kết','erd|entity relationship|sơ đồ erd|mô hình thực thể|cardinality','ERD biểu diễn thực thể, thuộc tính và quan hệ. Ví dụ Order liên kết Customer; OrderItem liên kết Order và Product để biểu diễn nhiều mặt hàng. Mô hình dữ liệu khác với lớp có hành vi.','sql'],
 ['is-key','Primary key & foreign key / Khóa','primary key|foreign key|khóa chính|khóa ngoại|referential integrity','Khóa chính định danh duy nhất mỗi bản ghi; khóa ngoại tham chiếu khóa hợp lệ của bảng khác, bảo vệ liên kết. Một bảng có thể có nhiều khóa ngoại.','sql'],
 ['is-join','SQL JOIN / Kết bảng','sql join|inner join|left join|kết bảng|join','INNER JOIN chỉ giữ cặp bản ghi khớp. LEFT JOIN giữ mọi bản ghi phía trái; cột bên phải là NULL khi không khớp. Luôn xác định điều kiện kết đúng khóa để tránh nhân dòng ngoài ý muốn.','sql'],
 ['is-aggregate','SQL GROUP BY / Tổng hợp','group by|having|aggregate|count|sum|avg|hàm tổng hợp','GROUP BY gom dòng theo nhóm để tính COUNT, SUM hoặc AVG. WHERE lọc trước khi nhóm; HAVING lọc kết quả nhóm. COUNT(*) đếm dòng; COUNT(cột) bỏ NULL.','sql'],
 ['is-acid','Transaction & ACID / Giao dịch','transaction|acid|atomicity|consistency|isolation|durability|giao dịch cơ sở dữ liệu','Transaction gom thao tác thành một đơn vị. Atomicity là tất cả hoặc không; consistency giữ bất biến; isolation kiểm soát tương tác đồng thời; durability giữ dữ liệu đã commit theo bảo đảm của hệ thống.','sql']
 ]],
 ['Web development',[
 ['web-http','HTTP request / response','http|request|response|status code|http method|giao thức http','Client gửi yêu cầu với phương thức, đường dẫn, header và có thể có body. Server trả mã trạng thái, header và nội dung. GET đọc tài nguyên; POST thường gửi dữ liệu để xử lý.','web'],
 ['web-html','HTML semantic elements','html|semantic html|ngữ nghĩa html|accessibility','HTML mô tả cấu trúc nội dung. Dùng heading đúng cấp, label gắn với input, button cho hành động và link cho điều hướng để tăng khả năng truy cập.','web'],
 ['web-css','CSS layout / bố cục','css|flexbox|grid css|responsive|media query','Flexbox thường bố trí theo một trục; Grid kiểm soát hàng và cột. Thiết kế responsive dựa vào kích thước linh hoạt, media query và kiểm thử ở nhiều màn hình.','web'],
 ['web-js','JavaScript & DOM','javascript|dom|event listener|js|sự kiện','DOM biểu diễn tài liệu thành cây đối tượng. JavaScript có thể đọc và cập nhật DOM, xử lý sự kiện. Dùng textContent hoặc escape cho nội dung do người dùng cung cấp.','web'],
 ['web-async','Async / Promise / fetch','async await|promise|fetch|bất đồng bộ','Promise biểu diễn kết quả có thể đến sau. await tạm dừng hàm async chứ không khóa toàn bộ UI. fetch cần kiểm tra response.ok và xử lý cả lỗi mạng lẫn lỗi HTTP.','web'],
 ['web-api','API / client–server','api|rest api|client server|frontend|backend','API là giao diện trao đổi giữa thành phần. Frontend trình bày và nhận tương tác; backend xác thực, kiểm tra quy tắc, truy cập dữ liệu và trả kết quả. Không đặt bí mật backend trong mã frontend.','web']
 ]],
 ['Algorithms',[
 ['alg-complexity','Big O / Độ phức tạp','big o|độ phức tạp|time complexity|asymptotic|o(n)','Big O mô tả chặn trên tốc độ tăng chi phí theo kích thước đầu vào. Vòng lặp qua n phần tử thường O(n); hai vòng lặp lồng nhau mỗi vòng n thường O(n²). Phân biệt chặn trên với trường hợp xấu nhất.','algo'],
 ['alg-array','Array / Mảng','array|mảng|index|chỉ số','Mảng cho truy cập theo chỉ số với O(1) trong mô hình thông thường. Chèn giữa mảng động thường cần dịch dữ liệu, O(n); append có thể O(1) khấu hao.','algo'],
 ['alg-stack','Stack & Queue / Ngăn xếp và hàng đợi','stack|queue|lifo|fifo|ngăn xếp|hàng đợi','Stack lấy phần tử mới nhất trước (LIFO), phù hợp undo. Queue lấy phần tử vào trước trước (FIFO), phù hợp duyệt theo tầng.','algo'],
 ['alg-search','Binary search / Tìm kiếm nhị phân','binary search|tìm kiếm nhị phân|sorted array','Tìm kiếm nhị phân yêu cầu điều kiện sắp thứ tự hoặc predicate đơn điệu. Mỗi bước loại khoảng một nửa không gian, O(log n) lần kiểm tra.','algo'],
 ['alg-sort','Sorting / Sắp xếp','merge sort|quick sort|heap sort|sorting|sắp xếp','Merge sort chia đôi rồi trộn, O(n log n), thường dùng thêm bộ nhớ. Quick sort có trung bình O(n log n) với pivot thích hợp nhưng có thể O(n²). Heap sort O(n log n).','algo'],
 ['alg-hash','Hash table / Bảng băm','hash table|hash map|bảng băm|dictionary|collision','Bảng băm dùng hàm băm để tìm vị trí khóa, thường O(1) trung bình với phân phối tốt. Cần xử lý va chạm bằng probing hoặc cấu trúc nhóm.','algo'],
 ['alg-graph','BFS & DFS / Duyệt đồ thị','bfs|dfs|breadth first|depth first|duyệt đồ thị|đồ thị','BFS dùng queue, tìm đường đi ít cạnh nhất trong đồ thị không trọng số. DFS đi sâu bằng stack hoặc đệ quy, hữu ích phát hiện chu trình và sắp thứ tự topo. Với danh sách kề: O(V+E).','algo'],
 ['alg-dijkstra','Dijkstra / Đường đi ngắn nhất','dijkstra|shortest path|đường đi ngắn nhất','Dijkstra mở rộng đỉnh có khoảng cách tạm thời nhỏ nhất rồi relax cạnh; yêu cầu trọng số không âm. Đồ thị có cạnh âm cần phương pháp khác.','algo'],
 ['alg-dp','Dynamic programming / Quy hoạch động','dynamic programming|quy hoạch động|memoization|tabulation|dp','Quy hoạch động tái dùng kết quả bài toán con chồng lặp. Định nghĩa trạng thái, chuyển tiếp, trường hợp cơ sở và thứ tự tính. Ví dụ Fibonacci lưu hai giá trị trước.','algo']
 ]],
 ['Python',[
 ['py-types','Python list, tuple, dict, set','python list|tuple|dict|set python|kiểu dữ liệu python','List là dãy thay đổi được; tuple là dãy bất biến; dict ánh xạ khóa sang giá trị; set biểu diễn tập không trùng lặp. Chọn kiểu dữ liệu theo thao tác.','python'],
 ['py-func','Python functions / Hàm','python function|def|hàm python|scope','Hàm đóng gói hành vi bằng tham số và giá trị trả về. Tên cục bộ có phạm vi trong hàm. Tránh dùng list hoặc dict thay đổi được làm giá trị mặc định nếu không muốn chia sẻ giữa các lần gọi.','python'],
 ['py-ex','Exceptions / Xử lý lỗi Python','python exception|try except|finally|ngoại lệ python','try chứa thao tác có thể lỗi; except xử lý loại ngoại lệ cụ thể; finally dùng cho dọn dẹp. Không nên bắt mọi lỗi rồi bỏ qua vì che giấu nguyên nhân.','python'],
 ['py-oop','Object-oriented Python / OOP','python class|oop|lập trình hướng đối tượng|kế thừa|encapsulation','Class định nghĩa dữ liệu và hành vi chung, instance là đối tượng cụ thể. Kế thừa mở rộng lớp đã có, composition kết hợp các thành phần. Dùng phương thức để giữ bất biến trạng thái.','python']
 ]],
 ['Statistics',[
 ['stat-center','Mean, median, mode / Trung tâm','mean|median|mode|trung bình|trung vị|mốt','Trung bình = tổng chia số quan sát; trung vị là vị trí giữa sau sắp xếp; mốt là giá trị xuất hiện nhiều nhất. Trung vị ít nhạy hơn trung bình với ngoại lệ.','stats'],
 ['stat-spread','Variance & standard deviation / Phân tán','variance|standard deviation|phương sai|độ lệch chuẩn','Phương sai dùng bình phương độ lệch quanh trung bình; phương sai mẫu thường chia n−1. Độ lệch chuẩn là căn bậc hai, cùng đơn vị với dữ liệu.','stats'],
 ['stat-prob','Conditional probability / Xác suất có điều kiện','conditional probability|bayes|xác suất có điều kiện|định lý bayes','P(A|B)=P(A∩B)/P(B) khi P(B)>0. Bayes đổi hướng điều kiện: P(A|B)=P(B|A)P(A)/P(B). Hai biến độc lập không đồng nghĩa hai biến loại trừ nhau.','stats'],
 ['stat-sampling','Sampling / Lấy mẫu','sampling|sample bias|population|lấy mẫu|tổng thể|thiên lệch mẫu','Mẫu là tập quan sát lấy từ tổng thể. Tăng kích thước có thể giảm nhiễu ngẫu nhiên nhưng không tự sửa thiên lệch chọn mẫu. Thiết kế mẫu quyết định khả năng khái quát.','stats'],
 ['stat-ci','Confidence interval / Khoảng tin cậy','confidence interval|khoảng tin cậy|95% confidence','Khoảng tin cậy theo tần suất được tạo bằng quy trình có độ bao phủ đã định nếu giả định đúng. Không diễn giải CI 95% là xác suất 95% tham số cố định nằm trong khoảng đã tính.','stats'],
 ['stat-test','Hypothesis testing & p-value','hypothesis testing|p value|p-value|kiểm định giả thuyết|giá trị p','Giả sử H₀ (giả thuyết không) đúng và các giả định kiểm định thỏa mãn. p-value là xác suất thu được thống kê kiểm định ít nhất cực đoan như giá trị quan sát, theo hướng kiểm định. p-value KHÔNG phải P(H₀ đúng | dữ liệu) hay xác suất H₀ sai. Báo cáo cả độ lớn hiệu ứng và bất định.','stats'],
 ['stat-corr','Correlation vs causation / Tương quan','correlation|causation|tương quan|nhân quả|pearson','Tương quan đo mức liên hệ, không tự chứng minh quan hệ nhân quả. Có thể có biến gây nhiễu, thiên lệch hoặc tương quan ngẫu nhiên.','stats'],
 ['stat-reg','Linear regression / Hồi quy tuyến tính','linear regression|hồi quy tuyến tính|least squares|regression','Hồi quy tuyến tính mô tả giá trị kỳ vọng bằng tổng có trọng số các biến. Bình phương tối thiểu chọn hệ số giảm tổng bình phương sai số. Kiểm tra phần dư và không suy diễn xa phạm vi dữ liệu.','stats']
 ]],
 ['Data visualization',[
 ['viz-bar','Bar chart / Biểu đồ cột','bar chart|column chart|biểu đồ cột|biểu đồ thanh','Dùng thanh để so sánh độ lớn giữa nhóm. Đường cơ sở 0 thường cần thiết để chiều dài phản ánh tỷ lệ. Sắp theo giá trị nếu mục tiêu là xếp hạng.','viz'],
 ['viz-line','Line chart / Biểu đồ đường','line chart|time series|biểu đồ đường|chuỗi thời gian','Biểu đồ đường biểu diễn xu hướng trên trục có thứ tự, nhất là thời gian. Hiển thị khoảng thời gian rõ ràng và không ngầm nội suy dữ liệu thiếu nếu không phù hợp.','viz'],
 ['viz-scatter','Scatter plot / Biểu đồ phân tán','scatter plot|biểu đồ phân tán|scatter chart','Mỗi điểm biểu diễn một cặp giá trị số. Dùng để thấy liên hệ, nhóm điểm hoặc ngoại lệ; không suy nhân quả chỉ từ hình dạng.','viz'],
 ['viz-hist','Histogram / Phân phối tần suất','histogram|biểu đồ histogram|tần suất|phân phối','Histogram chia biến số liên tục thành khoảng rồi biểu diễn tần suất hoặc mật độ. Khác bar chart cho nhóm rời rạc; độ rộng bin ảnh hưởng hình dạng.','viz'],
 ['viz-box','Box plot / Biểu đồ hộp','box plot|boxplot|biểu đồ hộp|iqr|tứ phân vị','Hộp thường chứa Q1 đến Q3, đường giữa là median; IQR = Q3−Q1. Whisker và ngoại lệ phụ thuộc quy tắc phần mềm.','viz'],
 ['viz-pie','Pie chart / Biểu đồ tròn','pie chart|donut chart|biểu đồ tròn|tỷ trọng','Dùng khi mỗi phần thuộc một tổng có ý nghĩa và ít nhóm, tỷ lệ cộng thành 100%. Thanh thường dễ so sánh các tỷ lệ gần nhau hơn.','viz'],
 ['viz-ethics','Honest charts / Trực quan trung thực','misleading chart|trục tung|đánh lừa|trực quan trung thực|màu sắc biểu đồ','Chọn thang đo phù hợp, ghi đơn vị và nguồn, thể hiện bất định, tránh 3D làm sai tỷ lệ. Hạn chế màu quá nhiều và không dùng màu làm dấu hiệu duy nhất.','viz']
 ]],
 ['Machine learning',[
 ['ml-supervised','Supervised vs unsupervised learning','supervised learning|unsupervised learning|học có giám sát|học không giám sát','Học có giám sát dùng dữ liệu có nhãn để dự đoán; học không giám sát tìm cấu trúc trong dữ liệu không nhãn. Bài toán hồi quy dự đoán số, phân loại dự đoán lớp.','ml'],
 ['ml-split','Train, validation, test','train test split|validation set|tập huấn luyện|tập kiểm thử|data leakage','Tập train để học tham số, validation để chọn cấu hình, test để đánh giá sau cùng. Tránh thông tin từ test lọt vào train, kể cả khi chuẩn hóa hay lựa chọn đặc trưng.','ml'],
 ['ml-overfit','Overfitting & underfitting','overfitting|underfitting|quá khớp|thiếu khớp|regularization','Quá khớp là mô hình học cả nhiễu train và kém trên dữ liệu mới. Thiếu khớp là mô hình chưa nắm được quy luật. So sánh train/validation; dùng regularization, dữ liệu phù hợp và chọn độ phức tạp.','ml'],
 ['ml-metrics','Precision, recall, F1','precision|recall|f1 score|confusion matrix|ma trận nhầm lẫn','Precision=TP/(TP+FP), recall=TP/(TP+FN), F1 là trung bình điều hòa của precision và recall. Accuracy có thể gây hiểu lầm khi lớp mất cân bằng.','classify'],
 ['ml-logistic','Logistic regression / Hồi quy logistic','logistic regression|hồi quy logistic|classification threshold|ngưỡng phân loại','Hồi quy logistic ước tính xác suất lớp nhị phân từ logit. Chọn ngưỡng để chuyển xác suất thành dự đoán lớp; đổi ngưỡng làm thay đổi trade-off giữa precision và recall.','classify'],
 ['ml-feature','Feature engineering / Đặc trưng','feature engineering|normalization|standardization|chuẩn hóa|đặc trưng','Đặc trưng là đầu vào mô hình. Chuẩn hóa có thể đưa thang đo về tương đương; fit biến đổi trên train và áp dụng cho validation/test. Xử lý giá trị thiếu và biến phân loại phù hợp.','ml']
 ]],
 ['Calculus',[
 ['math-limit','Limit / Giới hạn','limit|giới hạn|continuity|liên tục','Giới hạn mô tả xu hướng của hàm khi đầu vào tiến gần điểm. Giới hạn tồn tại khi hai phía phù hợp; liên tục tại a khi lim f(x)=f(a).','calc'],
 ['math-derivative','Derivative / Đạo hàm','derivative|đạo hàm|slope|tốc độ thay đổi','Đạo hàm là giới hạn tỷ số thay đổi, biểu diễn tốc độ tức thời hoặc hệ số góc tiếp tuyến. Ví dụ f(x)=x² thì f′(x)=2x.','calc'],
 ['math-integral','Integral / Tích phân','integral|tích phân|antiderivative|nguyên hàm','Tích phân xác định là giới hạn tổng có dấu khi chia nhỏ miền; nguyên hàm là hàm có đạo hàm cho trước. Định lý cơ bản liên hệ đạo hàm với tích phân.','calc'],
 ['math-chain','Chain rule / Quy tắc dây chuyền','chain rule|quy tắc dây chuyền|đạo hàm hàm hợp','Nếu y=f(g(x)), thì y′=f′(g(x))g′(x) khi đạo hàm tồn tại. Ví dụ (3x+1)² có đạo hàm 6(3x+1).','calc']
 ]],
 ['Study skills',[
 ['study-recall','Active recall / Luyện truy hồi','active recall|retrieval practice|practice testing|luyện truy hồi|tự kiểm tra','Thay vì chỉ đọc lại, đóng tài liệu và thử nhớ hoặc giải câu hỏi, sau đó kiểm tra đáp án. Luyện truy hồi có phản hồi giúp phát hiện phần chưa hiểu.','learning'],
 ['study-spaced','Spaced practice / Ôn cách quãng','spaced repetition|distributed practice|ôn cách quãng|lặp lại ngắt quãng','Phân bố nhiều lượt ôn cách nhau theo thời gian thay vì dồn một buổi. Tăng khoảng ôn khi nhớ tốt, giảm khi trả lời sai; điều chỉnh theo deadline thực tế.','learning'],
 ['study-mix','Interleaving / Luyện xen kẽ','interleaving|luyện xen kẽ|mixed practice','Xen kẽ các loại bài để luyện nhận biết phương pháp phù hợp, thay vì chỉ làm một dạng liên tục. Hiệu quả phụ thuộc môn và giai đoạn học; vẫn cần nền tảng ban đầu.','learning'],
 ['study-feedback','Feedback / Học từ lỗi','feedback|error log|sổ lỗi|ôn lỗi sai|phản hồi','Sau câu sai, ghi lại lỗi khái niệm, lỗi thao tác hoặc lỗi đọc đề; tự giải lại khi không nhìn đáp án. Kết hợp phản hồi với kiểm tra lại sau một khoảng.','learning']
 ]]
];
const combined=new Map();for(const [name,records] of [...groups,...EXTRA_GROUPS])combined.set(name,[...(combined.get(name)||[]),...records]);
const allGroups=[...combined.entries()];
export const KNOWLEDGE=Object.freeze(allGroups.flatMap(([category,records])=>records.map(([id,title,aliases,text,reference])=>Object.freeze({id,category,title,aliases:aliases.split('|'),text,reference}))));
export const CATEGORIES=allGroups.map(([name,records])=>({name,count:records.length}));
