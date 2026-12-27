// Sealed independent topic labels before evaluation. Previous V1–V5 and
// cached-vector targets excluded; Physics has no remaining unused active ID.
// Accent-free variants are paired robustness transformations, not new labels.
export const HOLDOUT_VERSION_V6='uniagent-holdout-v6';
const positives=[
 [['bc-contract'],'Hợp đồng thông minh tự thực thi điều kiện đã mã hóa trên chuỗi như thế nào?','What makes a smart contract execute coded state changes on a blockchain?'],
 [['is-aggregate'],'Muốn cộng doanh thu theo từng tháng bằng SQL GROUP BY thì cách nhóm ra sao?','How do SQL grouping and aggregate functions total sales for each month?'],
 [['web-form'],'Kiểm tra biểu mẫu trên trình duyệt có thay được kiểm tra ở máy chủ không?','Why must form validation on the server remain even when the client checks input?'],
 [['alg-lcs'],'Dãy con chung dài nhất có cần các phần tử nằm liền nhau không?','How does the longest common subsequence differ from a contiguous common substring?'],
 [['py-lambda'],'Hàm lambda Python có thể chứa bao nhiêu biểu thức?','What is a Python lambda expression and how is its return value determined?'],
 [['stat-corr'],'Hai biến có tương quan mạnh có chứng minh biến này gây ra biến kia không?','Why does a strong correlation not establish causation?'],
 [['viz-stacked'],'Biểu đồ cột chồng cho thấy tổng và thành phần từng nhóm thế nào?','How does a stacked bar chart encode both total magnitude and composition?'],
 [['ml-knn'],'Mô hình láng giềng gần nhất dự đoán nhãn bằng các mẫu lân cận ra sao?','How does k-nearest neighbors classify a point from the labels of nearby observations?'],
 [['math-partial'],'Đạo hàm riêng theo x của hàm hai biến giữ y như thế nào?','When taking a partial derivative with respect to x, what happens to the other variables?'],
 [['study-explain'],'Tự giải thích vì sao mỗi bước giải đúng giúp học như thế nào?','Why does self-explanation of the reasoning behind each step support learning?'],
 [['os-thread'],'Các luồng trong cùng tiến trình chia sẻ tài nguyên nào và có gì riêng?','What resources do threads share within one process and what state is private to each thread?'],
 [['net-packet'],'Chuyển mạch gói chia thông điệp thành các đơn vị truyền như thế nào?','How does packet switching divide and forward a message across a network?'],
 [['se-observe'],'Log, metric và trace khác nhau thế nào khi theo dõi ứng dụng?','Distinguish logs, metrics and traces for software observability.'],
 [['lin-matmul'],'Nhân hai ma trận cần điều kiện kích thước nào?','What dimension compatibility is required when multiplying two matrices?'],
 [['disc-rel'],'Khi nào một quan hệ có tính phản xạ, đối xứng và bắc cầu?','Which properties characterize an equivalence relation?'],
 [['java-exception'],'Ngoại lệ checked trong Java khác unchecked ở việc khai báo ra sao?','Which Java exceptions must be caught or declared by the compiler?'],
 [['res-hypothesis'],'Giả thuyết nghiên cứu cần kiểm chứng được và dự đoán điều gì?','What makes a research hypothesis testable rather than merely an opinion?'],
 [['econ-demand'],'Khi giá tăng, lượng cầu thay đổi thế nào nếu các yếu tố khác không đổi?','How does quantity demanded respond to a change in price, all else equal?'],
 [['is-aggregate','viz-stacked'],'Giải thích SQL GROUP BY; so sánh cách trình bày dữ liệu bằng biểu đồ cột chồng.','Explain SQL GROUP BY; explain how a stacked bar chart represents composition.'],
 [['alg-lcs','math-partial'],'Giải thích dãy con chung dài nhất; giải thích đạo hàm riêng.','Explain longest common subsequence; explain partial derivatives.']
];
const negative=[
 ['everyday','Cửa hàng sửa giày da ở khu vực này mở đến mấy giờ?','When does the nearby shoe repair shop close?'],
 ['everyday','Mua vé xe khách về quê cuối tuần ở đâu?','Where can I buy a bus ticket to visit family this weekend?'],
 ['workspace','Cho tôi xem lịch học đã lưu trong tài khoản riêng.','Show the class schedule saved in my private account.'],
 ['workspace','Tôi đã làm xong bao nhiêu thẻ học hôm qua?','How many flashcards did I personally finish yesterday?'],
 ['uncovered','Cách cây hoa lan tạo rễ khí sinh là gì?','How do orchid plants form aerial roots?'],
 ['uncovered','Trình bày cấu tạo bộ xương ngoài của tôm.','Describe the structure of a shrimp exoskeleton.'],
 ['uncovered','Giải thích quy tắc gieo vần thơ song thất lục bát.','Explain the rhyme rules of a villanelle poem.'],
 ['uncovered','Mô tả quá trình làm men bánh mì bằng bột lúa mạch.','Describe making a sourdough starter with rye flour.']
];
const plain=s=>s.normalize('NFD').replace(/\p{M}/gu,'').replace(/[đĐ]/g,'d');
function pair(kind,targets,vi,en,i,topics=null){
 return [['vi',vi],['en',en],['vi-plain',plain(vi)]].map(([form,query])=>{
  const history=topics?[{role:'user',text:form==='en'?topics[1]:form==='vi-plain'?plain(topics[0]):topics[0]},{role:'assistant',text:'Example / Ví dụ.'}]:[];
  return {id:i+'-'+form,pair:i,language:form==='en'?'en':'vi',form,kind,targets,query,history};
 });
}
export const casesV6=[
 ...positives.flatMap(([targets,vi,en],i)=>pair('academic',targets,vi,en,'v6-p'+i)),
 ...negative.flatMap(([kind,vi,en],i)=>pair(kind,[],vi,en,'v6-n'+i)),
 ...pair('academic',['alg-lcs'],'Cho ví dụ cụ thể','Give me a concrete example','v6-f1',['Giải thích dãy con chung dài nhất','Explain longest common subsequence']),
 ...pair('academic',['net-packet'],'Nó hoạt động như thế nào?','How does it work?','v6-f2',['Chuyển mạch gói là gì?','What is packet switching?']),
 ...pair('academic',['math-partial'],'Giải thích đạo hàm riêng','Explain partial derivatives','v6-f3',['Giải thích hợp đồng thông minh','Explain smart contracts']),
 ...pair('uncovered',[],'Giải thích thêm','Explain further','v6-f4',['Tạo task ôn Linux','Create a task to study Linux'])
];
