// New hand-authored scenarios after candidate implementation; no queries or target IDs
// overlap v1 or the tuned semantic fixture. No tuning against this set.
export const HOLDOUT_VERSION_V2='uniagent-holdout-v2';
const pairs=[
 ['bc-sign','Một người nhận được giao dịch muốn biết đúng chủ ví đã đồng ý mà không biết bí mật của họ; cơ chế xác minh nào?','How can a recipient verify a wallet owner approved a transaction without learning their secret?'],
 ['is-sequence','ve hinh nao de thay thu tu goi qua lai giua cac doi tuong theo chieu thoi gian?','Which UML view represents messages exchanged among objects in temporal order?'],
 ['web-async','Neu cho tai du lieu qua mang ma khong khoa nut bam thi dung co che gi trong JavaScript?','Which JavaScript mechanism coordinates a network operation without blocking interaction?'],
 ['alg-stack','Trinh soan thao can hoan tac thay doi gan nhat truoc, nen dung cau truc nao?','Which data structure supports undoing the most recent edit before earlier edits?'],
 ['py-comprehension','Cach viet gon tao danh sach binh phuong tu cac so chan trong Python?','What concise Python syntax builds a list of squares from only even inputs?'],
 ['stat-ci','Từ một mẫu, muốn báo khoảng ước lượng trung bình kèm mức tin cậy thì gọi là gì?','What interval accompanies a sample estimate to communicate uncertainty about a population mean?'],
 ['viz-ethics','Hai cột khác nhau rất ít nhưng trục tung bị cắt làm chênh lệch cực lớn; cần xem lại nguyên tắc nào?','A truncated vertical axis exaggerates tiny differences between bars; what visualization principle is at stake?'],
 ['ml-loss','Khi huấn luyện mô hình cần đại lượng đo mức sai giữa dự đoán và nhãn thật, gọi là gì?','What quantity measures prediction error against targets during model training?'],
 ['math-quotient','Dao ham cua ty so hai ham so tinh theo quy tac nao?','Which differentiation rule applies to the ratio of two differentiable functions?'],
 ['study-load','Doc qua nhieu thong tin cung luc kho nho, nen chia nho noi dung de giam ganh nang gi?','Why does splitting complex study material reduce the burden on working memory?'],
 ['os-context','CPU tam dung chuong trinh A, luu thanh ghi roi chay B; thao tac do goi la gi?','Saving one running program’s registers and restoring another program’s execution state is called what?'],
 ['net-subnet','Can chia mang 192.168.1.0 thanh nhieu mang con theo so bit tin hieu nao?','What addressing notation describes the prefix length when dividing an IP network into smaller networks?'],
 ['se-mock','Kiem thu mot ham ma khong muon goi dich vu that thi thay phu thuoc bang gi?','What test doubles replace a real external dependency when testing a function in isolation?'],
 ['lin-transpose','doi hang thanh cot cua ma tran la phep toan gi?','Which matrix operation exchanges the rows and columns?'],
 ['disc-quant','Ky hieu noi moi phan tu thoa menh de va ton tai it nhat mot phan tu la gi?','Which logical operators express that every element or at least one element satisfies a predicate?'],
 ['java-access','Trong Java, muon chan truy cap truc tiep vao du lieu cua doi tuong va chi cho sua qua phuong thuc thi dung nguyen ly nao?','Which OOP principle hides an object’s internal state behind controlled methods?'],
 ['res-limit','Trong bao cao nghien cuu nen viet o dau ve mau nho va sai lech co the anh huong ket qua?','Which section of a study discusses constraints such as a small sample and potential bias?'],
 ['econ-shift','Khi gia banh mi tang thi luong mua giam, khac voi viec luong mua thay doi vi thu nhap tang the nao?','How does a change in a good’s own price differ from a change in consumer income on a demand curve?'],
 ['phys-pressure','Cung luc tac dung nhung dien tich tiep xuc nho hon, dai luong nao tang?','Which physical quantity increases when the same force acts over a smaller contact area?']
];
const negatives=[
 ['everyday','Bưu điện gần đây có mở vào chủ nhật không?','Is the nearby post office open this Sunday?'],
 ['everyday','hom nay gia ve tau tu da nang di hue bao nhieu','What is the train ticket price from Da Nang to Hue today?'],
 ['workspace','toi con bao nhieu task chua xong tuan nay','How many unfinished tasks do I have this week?'],
 ['workspace','liet ke nhung mon toi dang hoc','List the courses I am taking.'],
 ['uncovered','cach chon loai son mong tay phu hop','How do I choose a suitable nail polish?'],
 ['uncovered','cach u ca phe bang phin inox','How do I brew coffee with a metal Vietnamese coffee filter?']
];
export const casesV2=[
 ...pairs.flatMap(([target,vi,en],i)=>[{id:'v2-p'+i+'-vi',pair:'v2-p'+i,language:'vi',kind:'academic',query:vi,targets:[target]},{id:'v2-p'+i+'-en',pair:'v2-p'+i,language:'en',kind:'academic',query:en,targets:[target]}]),
 ...negatives.flatMap(([kind,vi,en],i)=>[{id:'v2-n'+i+'-vi',pair:'v2-n'+i,language:'vi',kind,query:vi,targets:[]},{id:'v2-n'+i+'-en',pair:'v2-n'+i,language:'en',kind,query:en,targets:[]}])
].map(Object.freeze);
Object.freeze(casesV2);
