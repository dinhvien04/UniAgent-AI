// Synthetic public sample workspace; no real student records or secrets.
export const TODAY='2026-12-26',TOMORROW='2026-12-27';
const q=(question,options,answer)=>({question,options,answer,source:'AI-generated (verify)'});
export const toolCases=[
 ['create_task','tao cv doc sach ngay mai 45p uu tien cao',{title:'doc sach',date:TOMORROW,priority:'high',minutes:45,courseId:''},{date:TOMORROW,priority:'high',minutes:45}],
 ['edit_task','Sửa task Review smart contract architecture thành 30 phút, chỉ sửa thời lượng.',{taskId:'t1',minutes:30},{taskId:'t1',minutes:30}],
 ['set_task_status','Đánh dấu task Review smart contract architecture đã hoàn thành.',{taskId:'t1',done:true},{taskId:'t1',done:true}],
 ['remove_task','Xóa task Practice chart selection.',{taskId:'t3'},{taskId:'t3'}],
 ['reschedule_day','Dời tất cả task hôm nay sang ngày mai.',{fromDate:TODAY,toDate:TOMORROW,courseId:''},{fromDate:TODAY,toDate:TOMORROW}],
 ['create_course','Thêm môn học mới có tên Xác suất, mã STAT101, 3 tín chỉ.',{courseName:'Xác suất',code:'STAT101',credits:3},{credits:3,code:'STAT101'}],
 ['edit_course','Đổi điểm môn Blockchain & Applications thành 3.8.',{courseId:'c1',grade:3.8},{courseId:'c1',grade:3.8}],
 ['remove_course','Xóa môn Information Systems.',{courseId:'c2'},{courseId:'c2'}],
 ['create_study_plan','Lập kế hoạch ôn tập môn Blockchain & Applications đến ngày 2026-12-30, mỗi ngày 120 phút.',{topic:'Blockchain & Applications',courseId:'c1',deadline:'2026-12-30',minutes:120},{courseId:'c1',deadline:'2026-12-30',minutes:120}],
 ['add_material','Lưu tài liệu tên Ghi chú ôn tập, nội dung: “Đồ thị có các đỉnh và cạnh.”',{title:'Ghi chú ôn tập',text:'Đồ thị có các đỉnh và cạnh.',courseId:''},{text:'Đồ thị có các đỉnh và cạnh.'}],
 ['edit_material','Sửa tài liệu Blockchain fundamentals (sample), đổi tiêu đề thành Blockchain recap.',{materialId:'d1',title:'Blockchain recap'},{materialId:'d1',title:'Blockchain recap'}],
 ['remove_material','Xóa tài liệu Information systems (sample).',{materialId:'d2'},{materialId:'d2'}],
 ['create_practice','Tạo 2 câu hỏi trắc nghiệm về đệ quy, mỗi câu 2 đáp án.',{questions:[q('Điều kiện dừng là gì?',['Base case','Vòng lặp vô hạn'],'Base case'),q('Đệ quy gọi hàm nào?',['Chính nó','Không hàm nào'],'Chính nó')]},{}],
 ['create_flashcards','Tạo 2 flashcard về đồ thị.',{cards:[{question:'Đỉnh là gì?',answer:'Một nút trong đồ thị'},{question:'Cạnh là gì?',answer:'Liên kết giữa hai đỉnh'}]},{}],
 ['generate_from_material','Tạo 3 flashcard từ toàn bộ tài liệu Blockchain fundamentals (sample), dùng nguyên văn tài liệu đã lưu.',{materialId:'d1',kind:'flashcards',count:3},{materialId:'d1',kind:'flashcards',count:3}],
 ['log_study_time','Ghi hôm nay đã học 25 phút.',{date:TODAY,minutes:25},{date:TODAY,minutes:25}],
 ['open_page','Mở trang Tasks.',{page:'tasks'},{page:'tasks'}],
 ['set_theme','Đổi sang chế độ tối.',{theme:'dark'},{theme:'dark'}],
 ['export_backup','Xuất backup.',{},{}]
].map(([name,prompt,args,required])=>({name,prompt,args,required}));
export function matchesExpected(action,c){
 return action?.name===c.name&&Object.entries(c.required).every(([k,v])=>action[k]===v)&&
  (c.name!=='create_practice'||action.questions.length===2)&&(c.name!=='create_flashcards'||action.cards.length===2);
}
