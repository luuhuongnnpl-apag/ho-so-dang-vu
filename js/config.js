/* PHÚC NGUYÊN · HỒ SƠ ĐẢNG VỤ — cấu hình chung.
   Sau khi tạo dự án Firebase riêng, dán khối firebaseConfig vào FIREBASE (xem README, bước 2). */
window.PN_CONFIG = {
  FIREBASE: {
    apiKey: "AIzaSyBgKWBEEAY_KdJot_tXa-Pgr6nz1cZnyQg",
    authDomain: "hsdangvu.firebaseapp.com",
    projectId: "hsdangvu",
    storageBucket: "hsdangvu.firebasestorage.app",
    messagingSenderId: "685136725866",
    appId: "1:685136725866:web:f0f9e344783cf6efc28713"
  },

  // Quản trị viên gốc (phải trùng với isOwner() trong firestore.rules). Chủ thư mục Drive: luuhuong.dhnv
  OWNER_EMAILS: ["luuhuong.dhnv@gmail.com", "luuhuong.nnpl@gmail.com"],

  // Thư mục "HỒ SƠ ĐẢNG VỤ 2025-2027"
  DRIVE_ROOT: "1nAQmb48CsFn2SoE2fY0puWkV4gFYNMuX",

  // Mục 5, 6: không đồng bộ, không hiển thị, không lưu vào (sếp quyết 23/11/2026)
  BLOCKED_FOLDERS: ["1Km8z-gsOkQP_4xadwYjcAxJjou4HB9Xk", "1HOxOE6veVjb-uZBYidlwQJmw6OR2nVyB"],

  // Danh mục = thư mục Drive. tiers: cấp tài khoản được xem (phải khớp firestore.rules).
  // no 0 = tệp nằm ngay ở thư mục gốc; no 17 = thư mục "BÁO CÁO CÁC LOẠI" (chưa đánh số trên Drive).
  CATEGORIES: [
    { no: 0,  id: "1nAQmb48CsFn2SoE2fY0puWkV4gFYNMuX", name: "Sổ sách chung (thư mục gốc)", tiers: ["admin", "chiuy"] },
    { no: 1,  id: "1alvKZ9Jx6m8LXnG7HHRGuw6u1B7ELsbN", name: "Biên bản họp Chi ủy",        tiers: ["admin", "chiuy"] },
    { no: 2,  id: "14wm2sf1enyxlWwuHOVw6lZFM902__DcF", name: "Biên bản họp Chi bộ",        tiers: ["admin", "chiuy"] },
    { no: 3,  id: "1yLog1ytjUZ6fGOP3IzvfiKHVruc3TH7f", name: "Sổ công văn đến",            tiers: ["admin", "chiuy"] },
    { no: 4,  id: "1NA9ce-3iEI2B59aGuQzhmRgFFrLD6znx", name: "Sổ công văn đi",             tiers: ["admin", "chiuy"] },
    { no: 7,  id: "11gvlE33vVwP56mJRarVVyRcaRdplNYDn", name: "Sổ ghi danh sách đảng viên", tiers: ["admin", "chiuy"] },
    { no: 8,  id: "1Cs2KBZcXYJXLgBJ3hOxfkPo21SAv90cd", name: "Hồ sơ kiểm tra, giám sát",   tiers: ["admin", "chiuy"] },
    { no: 9,  id: "1sTc-RWEjlBRkcm8RQr_rJEFZd6zgnTFW", name: "Sinh hoạt chuyên đề",        tiers: ["admin", "chiuy", "dangvien"] },
    { no: 10, id: "19JijJUvVMgwWGzXwnEdmwrIXZSicZBpo", name: "Chương trình công tác năm",  tiers: ["admin", "chiuy", "dangvien"] },
    { no: 11, id: "1X0jOyKuab5T8XezHlZrnuWxgmis3enPH", name: "Công tác thu chi đảng",      tiers: ["admin", "chiuy"] },
    { no: 12, id: "1WsSfPffaecMsKZ9xNkDeK8JtuFSrOJRg", name: "Chương trình hành động",     tiers: ["admin", "chiuy", "dangvien"] },
    { no: 13, id: "169bOeTCAm7T5W-NiwFKi-n6KpyrecPaI", name: "Công tác tổng kết năm",      tiers: ["admin", "chiuy"] },
    { no: 14, id: "1EoCb5xBIL3GP9Ly-q498_g4nIJuRYcZA", name: "Hoạt động khác",             tiers: ["admin", "chiuy", "dangvien"] },
    { no: 15, id: "1UeBC028VunSXVX24M8Gxa7GgJZPrrJi-", name: "Hướng dẫn công tác đảng",    tiers: ["admin", "chiuy", "dangvien"] },
    { no: 16, id: "1yzuQHbM7IFDBkQOPwTZTQKm7lgXxdaC0", name: "Cuộc thi chính luận",        tiers: ["admin", "chiuy", "dangvien"] },
    { no: 17, id: "15LEyDykcRmttGT_nOMeshs8ADrH-WNVB", name: "Báo cáo các loại",           tiers: ["admin", "chiuy"] }
  ],

  ROLE_LABEL: { admin: "Quản trị viên", chiuy: "Chi ủy", dangvien: "Đảng viên" },

  // Giới hạn chữ lưu để tìm toàn văn (mỗi văn bản)
  TEXT_LIMIT: 60000,

  // Tự phân loại văn bản: người phụ trách mặc định khi tạo việc; nhắc trước hạn bao nhiêu ngày (sếp quyết 09/12/2026)
  NGUOI_PHU_TRACH: "Quản trị viên",
  NHAC_HAN_NGAY: 3
};
