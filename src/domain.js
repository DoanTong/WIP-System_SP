export const KINDS = ['yarn', 'greige', 'dye', 'other']

const nav = {
  yarn: ['Dệt · Sợi', '织造中心–织造（纱线）'],
  greige: ['Dệt · Vải mộc', '织造中心–织造（胚布）'],
  dye: ['Nhuộm & hoàn tất', '染整中心'],
  other: ['Vật liệu khác', '其他物料盘点'],
}
const pages = {
  yarn: ['Kiểm kê sợi dệt', '织造纱线盘点'],
  greige: ['Kiểm kê vải mộc', '织造胚布盘点'],
  dye: ['Kiểm kê nhuộm & hoàn tất', '染整中心盘点'],
  other: ['Kiểm kê vật liệu khác', '其他物料盘点'],
}
const history = {
  yarn: ['Lịch sử kiểm kê sợi', '织造纱线盘点记录'],
  greige: ['Lịch sử kiểm kê vải mộc', '织造胚布盘点记录'],
  dye: ['Lịch sử kiểm kê nhuộm', '染整中心盘点记录'],
}

export const dictionary = {
  ...Object.fromEntries(Object.entries(nav).map(([key, value]) => [key + 'Nav', value])),
  ...Object.fromEntries(Object.entries(pages).map(([key, value]) => [key + 'Page', value])),
  ...Object.fromEntries(Object.entries(history).map(([key, value]) => [key + 'History', value])),
  appTitle: ['Kiểm kê WIP', '在制品盘点'],
  systemLabel: ['Hệ thống kiểm kê nội bộ', '内部盘点系统'],
  inputSection: ['Kiểm kê', '现场盘点'],
  historySection: ['Lịch sử kiểm kê', '盘点记录'],
  openMenu: ['Mở danh mục', '打开菜单'],
  language: ['Ngôn ngữ', '语言'],
  yarnDescription: ['Tra cứu lệnh dệt và ghi nhận lượng sợi dở dang theo lô.', '查询织造工单，按批号录入纱线在制数量。'],
  greigeDescription: ['Quét từng phiếu vải để lập danh sách kiểm kê vải mộc.', '扫描布票，建立胚布盘点明细。'],
  dyeDescription: ['Tra cứu mã mẻ nhuộm và ghi nhận số lượng theo bộ phận.', '查询缸号，按部门录入在制数量。'],
  otherDescription: ['Chọn loại vật liệu để nhập và tra cứu số liệu kiểm kê.', '选择物料类型后录入与查询盘点数据。'],
  historyDescription: ['Tra cứu, cập nhật và xác nhận các dòng kiểm kê theo kỳ.', '按盘点年月查询、编辑与确认盘点记录。'],
  scan: ['Quét mã & thông tin lệnh', '扫码与工单信息'],
  scanGreige: ['Quét phiếu vải', '扫描布票'],
  scanDye: ['Quét mã mẻ nhuộm', '扫描缸号'],
  scanHelp: ['Quét mã bằng máy quét hoặc nhập tay rồi nhấn Enter.', '使用扫码枪，或手动输入后按 Enter。'],
  dyeScanHelp: [
    'Vui lòng chọn tháng kiểm kê và bộ phận trước khi nhập hoặc quét mã mẻ nhuộm.',
    '请先选择盘点年月和部门，再输入或扫描缸号。',
  ],
  scanPlaceholder: ['Nhập hoặc quét mã', '请输入或扫描条码'],
  selectMaterialBeforeSave: [
    'Vui lòng chọn mã vật liệu từ kết quả tìm kiếm cho từng dòng.',
    '请从搜索结果中为每一行选择物料编码。',
  ],
  yarnLookupFailed: ['Không thể tra cứu dữ liệu dệt.', '无法查询织造数据。'],
  find: ['Tra cứu', '查询'],
  month: ['Tháng kiểm kê', '盘点年月'],
  barcode: ['Mã vạch lệnh dệt', '织造工单条码'],
  workOrder: ['Lệnh gia công dệt', '织造加工工单'],
  clothCode: ['Mã vải', '布编码'],
  clothName: ['Tên vải', '布名称'],
  productionOrder: ['Lệnh sản xuất', '生产单号'],
  orderDetails: ['Chi tiết lệnh dệt', '织单明细'],
  yarnDetails: ['Chi tiết sử dụng sợi', '用纱明细'],
  greigeDetails: ['Chi tiết vải mộc', '胚布明细'],
  dyeDetails: ['Số lượng & vị trí', '数量与存储位置'],
  orderCount: ['lệnh sản xuất', '条生产工单'],
  itemCount: ['dòng', '条明细'],
  issued: ['Số lượng cấp', '发料数'],
  received: ['Số lượng nhập kho', '入库数'],
  totalIssued: ['Tổng lượng cấp', '总发料数'],
  totalReceived: ['Tổng nhập kho', '总入库数'],
  totalWip: ['Tổng WIP kiểm kê', '总在制品数'],
  quantity: ['Số lượng', '数量'],
  wip: ['Số lượng WIP', '在制品数量'],
  materialCategory: ['Phân loại', '分类'],
  operatedDate: ['Ngày thao tác', '操作日期'],
  yarnCode: ['Mã sợi', '纱线编码'],
  yarnName: ['Tên sợi', '纱线名称'],
  brand: ['Nhãn sợi', '纱牌'],
  supplierLot: ['Lô nhà cung cấp', '供应商批号'],
  factoryLot: ['Lô nội bộ', '本厂批号'],
  unit: ['Đơn vị', '单位'],
  location: ['Vị trí lưu kho', '存储位置'],
  note: ['Ghi chú', '备注'],
  ticket: ['Số phiếu vải', '布票号'],
  vat: ['Mã mẻ nhuộm', '缸号'],
  dyeOrder: ['Lệnh gia công nhuộm', '染整加工工单'],
  composition: ['Thành phần vải', '布成份'],
  factoryColor: ['Mã màu nội bộ', '本厂色号'],
  customerColor: ['Mã màu khách hàng', '客户色号'],
  color: ['Tên màu nội bộ', '本厂色名'],
  dyeColor: ['Màu sắc', '颜色'],
  increase: ['Tăng', '增加'],
  decrease: ['Giảm', '减少'],
  department: ['Bộ phận', '部门'],
  materialType: ['Loại vật liệu', '物料类型'],
  materialCode: ['Mã vật liệu', '物料编码'],
  materialName: ['Tên vật liệu', '物料名称'],
  spec: ['Mẫu/Thông số kỹ thuật', '规格型号'],
  new: ['Mới', '新增'],
  otherEntry: ['Thêm dòng kiểm kê', '新增盘点明细'],
  otherRecords: ['Bản ghi vật liệu', '物料盘点记录'],
  select: ['Chọn một mục', '请选择'],
  all: ['Tất cả', '全部'],
  status: ['Trạng thái', '状态'],
  draft: ['Chờ xác nhận', '待确认'],
  confirmed: ['Đã xác nhận', '已确认'],
  notCounted: ['Chưa kiểm kê', '未盘点'],
  createdBy: ['Người tạo', '创建用户'],
  createdAt: ['Thời gian tạo', '创建时间'],
  operatedBy: ['Nhân viên thao tác', '操作员工'],
  operatedAt: ['Thời gian thao tác', '操作时间'],
  confirmedBy: ['Người xác nhận', '确认用户'],
  confirmedAt: ['Thời gian xác nhận', '确认时间'],
  actions: ['Thao tác', '操作'],
  save: ['Lưu kiểm kê', '保存盘点'],
  saveChanges: ['Lưu chỉnh sửa', '保存编辑'],
  discardChanges: ['Bỏ chỉnh sửa', '取消编辑'],
  add: ['Thêm kiểm kê', '新增盘点'],
  confirm: ['Xác nhận', '确认'],
  delete: ['Xóa', '删除'],
  removeRow: ['Xóa', '移除'],
  removeRow: ['Xóa', '移除'],
  reset: ['Đặt lại', '重置'],
  clearEntry: ['Xóa dữ liệu đang nhập', '清除录入'],
  columns: ['Cột hiển thị', '显示列'],
  export: ['Xuất báo cáo', '导出盘点报表'],
  exportExcel: ['Xuất báo cáo Excel', '导出 Excel 报表'],
  exportExcelBusy: ['Đang xuất…', '正在导出…'],
  exportExcelEmpty: ['Không có dữ liệu theo bộ lọc đã chọn.', '所选筛选条件下暂无数据。'],
  exportExcelDone: ['Đã tải báo cáo Excel.', 'Excel 报表已下载。'],
  exportExcelFailed: ['Xuất báo cáo thất bại. Vui lòng thử lại.', '导出失败，请重试。'],
  search: ['Tìm kiếm', '查询'],
  filters: ['Bộ lọc', '筛选条件'],
  codeFilterHelp: ['Nhập hoặc quét để lọc', '输入或扫描以筛选'],
  noRows: ['Chưa có dữ liệu', '暂无数据'],
  noRecordsHelp: ['Thử thay đổi bộ lọc hoặc thêm bản ghi kiểm kê.', '请调整筛选条件或新增盘点记录。'],
  noEntryHelp: ['Quét mã ở phía trên để nạp dữ liệu.', '请扫描上方条码以加载数据。'],
  chooseMaterialHelp: ['Chọn loại vật liệu để mở biểu mẫu kiểm kê.', '请选择物料类型以打开盘点表单。'],
  recordCount: ['bản ghi', '条记录'],
  selected: ['đã chọn', '条已选'],
  rowsPerPage: ['Dòng/trang', '每页条数'],
  prev: ['Trang trước', '上一页'],
  next: ['Trang sau', '下一页'],
  row: ['Dòng', '行'],
  selectPage: ['Chọn các dòng có thể thao tác trên trang', '选择本页可操作记录'],
  emptyCode: ['Vui lòng nhập hoặc quét mã.', '请输入或扫描条码。'],
  invalidMonth: ['Vui lòng chọn tháng kiểm kê hợp lệ.', '请选择有效盘点年月。'],
  otherMonthDepartmentRequired: ['Vui lòng chọn tháng kiểm kê và bộ phận.', '请选择盘点年月和部门。'],
  otherDepartmentRequired: ['Vui lòng chọn bộ phận kiểm kê.', '请选择盘点部门。'],
  notFound: ['Không tìm thấy mã.', '未找到该条码。'],
  apiNotConfigured: ['Chưa cấu hình kết nối API kiểm kê.', '尚未配置盘点 API 连接。'],
  duplicateScan: ['Mã này đã có trong lô đang nhập.', '此条码已在当前盘点批次中。'],
  duplicateRecord: ['Đã có dòng kiểm kê trùng mã trong tháng này.', '本月已有相同键值的盘点记录。'],
  duplicateMatchedFields: ['Trùng theo', '重复条件'],
  duplicateSavedRow: ['Bản ghi đã lưu', '已保存记录'],
  duplicateBatchRow: ['Trùng với dòng đang nhập số', '与本次录入的以下行重复'],
  duplicateOtherTitle: ['Dòng {row} trùng mã {code}', '第 {row} 行的物料编码 {code} 重复'],
  otherMissingFields: ['Dòng {row} — thiếu {fields}.', '第 {row} 行缺少{fields}。'],
  otherSelectMaterial: ['Dòng {row} — chọn mã vật liệu từ danh sách.', '请从列表中选择第 {row} 行的物料编码。'],
  otherInvalidQuantity: ['Dòng {row} — nhập số lượng từ 0 trở lên.', '第 {row} 行的数量必须大于或等于 0。'],
  duplicateOtherSaved: ['Dòng {row} trùng bản ghi đã lưu (mã {code}, {location}).', '第 {row} 行与已保存记录重复（物料编码 {code}，{location}）。'],
  duplicateOtherBatch: ['Dòng {row} trùng dòng {previousRow} (mã {code}, {location}).', '第 {row} 行与第 {previousRow} 行重复（物料编码 {code}，{location}）。'],
  duplicateLocation: ['vị trí {value}', '存储位置 {value}'],
  duplicateEmptyLocation: ['vị trí lưu kho trống', '存储位置为空'],
  missingRows: ['Thêm ít nhất một dòng trước khi lưu.', '请至少添加一条明细再保存。'],
  requiredFields: ['Hãy điền các trường bắt buộc.', '请填写必填字段。'],
  invalidQuantity: ['Số lượng phải là số từ 0 trở lên.', '数量必须为大于或等于 0 的数字。'],
  saved: ['Đã lưu kiểm kê.', '盘点已保存。'],
  changesSaved: ['Đã lưu chỉnh sửa.', '编辑已保存。'],
  deleted: ['Đã xóa các dòng đã chọn.', '已删除选中的明细。'],
  confirmedMessage: ['Đã xác nhận các bản ghi đã chọn.', '已确认选中的记录。'],
  confirmHelp: ['Các dòng này sẽ được khóa chỉnh sửa sau khi xác nhận.', '确认后，这些记录将被锁定。'],
  deleteHelp: ['Thao tác này sẽ xóa các dòng đã chọn.', '此操作将删除选中的记录。'],
  discardEntryHelp: ['Các thay đổi chưa lưu trên màn hình này sẽ bị bỏ.', '此页面未保存的更改将被放弃。'],
  switchMaterial: ['Đổi loại vật liệu', '切换物料类型'],
  cancel: ['Hủy', '取消'],
  backToEntry: ['Về màn nhập kiểm kê', '返回盘点录入'],
  match: ['Đã tìm thấy', '已匹配'],
  decimalHint: ['Nhập số thập phân bằng dấu chấm.', '请输入小数，使用小数点。'],
  editHint: ['Có thể sửa trực tiếp các cột có biểu tượng bút.', '带笔图标的列可直接编辑。'],
  unsaved: ['Có chỉnh sửa chưa lưu', '有未保存的编辑'],
  recordChanged: ['Bản ghi đã thay đổi. Hãy bỏ chỉnh sửa và tải lại dữ liệu.', '记录已更新，请取消编辑后重新载入数据。'],
  storageUnavailable: ['Không thể lưu kiểm kê trên máy chủ.', '无法在服务器上保存盘点记录。'],
  storageReadError: ['Không tải được lịch sử kiểm kê từ máy chủ.', '无法从服务器加载盘点记录。'],
  otherErpHistoryUnavailable: [
    'Chưa tải được lịch sử từ ERP. Bảng đang hiển thị dữ liệu đã lưu trên WIP.',
    '暂时无法加载 ERP 历史盘点记录。表格仅显示 WIP 系统已保存的记录。',
  ],
  materialCatalogNotConfigured: ['Chưa cấu hình danh mục thuốc nhuộm và hóa chất từ ERP.', '尚未配置 ERP 染化料目录。'],
  materialLookupFailed: ['Không tra cứu được danh mục vật liệu từ ERP.', '无法查询 ERP 物料目录。'],
  exported: ['Đã tạo báo cáo CSV theo bộ lọc.', '已按筛选条件生成 CSV 报表。'],
  departmentWeaving: ['Dệt', '织造'],
  departmentDyeing: ['Nhuộm', '染色'],
  departmentFinishing: ['Hoàn tất', '整理'],
  departmentInspection: ['Kiểm vải', '验布'],
  otherDeptWeaving: ['Trung tâm dệt – Dệt may', '织造中心–织造'],
  otherDeptDyeing: ['Bộ phận Tẩy nhuộm', '漂染部'],
  otherDeptEditing: ['Bộ phận Hoàn tất', '整理部'],
  otherDeptInspection: ['Bộ phận QC', 'QC部'],
  otherDeptQualityControl: ['Bộ phận QA', 'QA部'],
  otherDeptColor: ['Bộ phận Duyệt màu', '批色部'],
  otherDeptWarehouse: ['Bộ phận Kho', '仓务部'],
  dyeDeptPlanning: ['Bộ phận Kế hoạch', '计划部'],
  dyeDeptTechnical: ['Bộ phận Kỹ thuật', '技术部'],
  dyeDeptLaboratory: ['Phòng thí nghiệm', '化验室'],
  materialDye: ['Thuốc nhuộm và hóa chất', '染化料'],
  materialProductionSupplies: ['Vật liệu phụ trợ sản xuất', '生产辅料'],
  materialEquipmentHardware: ['Thiết bị/Phần cứng', '设备/硬件'],
  materialOldNeedles: ['Kim đan (cũ)', '旧织针'],
  materialNewNeedles: ['Kim đan (mới)', '新织针'],
  materialPackaging: ['Bao bì', '包装材料'],
  materialSupplies: ['Vật tư phụ', '辅助物料'],
}

export function makeTranslator(language) {
  return key => dictionary[key]?.[language === 'zh' ? 1 : 0] ?? key
}
export const departments = [
  'otherDeptDyeing',
  'otherDeptEditing',
  'otherDeptInspection',
  'otherDeptQualityControl',
  'otherDeptColor',
  'otherDeptWarehouse',
  'dyeDeptPlanning',
  'dyeDeptTechnical',
  'dyeDeptLaboratory',
]
export const otherDepartments = departments
export const materialTypes = [
  'materialDye',
  'materialProductionSupplies',
  'materialEquipmentHardware',
  'materialOldNeedles',
  'materialNewNeedles',
]
export const scanField = { yarn: 'barcode', greige: 'ticket', dye: 'vat' }
export const scanHeading = { yarn: 'scan', greige: 'scanGreige', dye: 'scanDye' }
export const historyField = { yarn: 'workOrder', greige: 'workOrder', dye: 'vat', other: 'materialCode' }

export const editableHistory = {
  yarn: ['wip', 'location', 'note'],
  greige: ['quantity', 'location', 'note'],
  dye: ['wip', 'note'],
  other: ['materialName', 'quantity', 'unit', 'location', 'note'],
}


export const otherColumns = [
  'status', 'materialCode', 'materialCategory', 'materialName', 'unit',
  'spec', 'quantity', 'location', 'department', 'note', 'month',
  'createdBy', 'createdAt', 'operatedBy', 'operatedAt', 'operatedDate',
]
export const historyColumns = {
  yarn: ['status', 'productionOrder', 'workOrder', 'yarnCode', 'yarnName', 'month', 'factoryLot',
    'supplierLot', 'brand', 'wip', 'unit', 'location', 'note', 'createdBy', 'createdAt', 'operatedBy', 'operatedAt', 'confirmedBy', 'confirmedAt'],
  greige: ['status', 'productionOrder', 'workOrder', 'ticket', 'clothCode', 'clothName', 'month',
    'quantity', 'unit', 'location', 'note', 'createdBy', 'createdAt', 'operatedBy', 'operatedAt', 'confirmedBy', 'confirmedAt'],
  dye: ['status', 'productionOrder', 'vat', 'workOrder', 'clothCode', 'clothName', 'month',
    'factoryColor', 'color', 'wip', 'unit', 'note', 'department', 'location', 'issued', 'createdBy',
    'createdAt', 'operatedBy', 'operatedAt', 'confirmedBy', 'confirmedAt'],
  other: otherColumns,
}

export const orderColumns = ['productionOrder', 'clothCode', 'clothName', 'quantity']
export const yarnColumns = ['yarnCode', 'yarnName', 'brand', 'supplierLot', 'factoryLot', 'quantity', 'wip', 'unit', 'location', 'note']
export const greigeColumns = ['workOrder', 'ticket', 'clothName', 'quantity', 'unit', 'location', 'note']
// export const otherColumns = ['materialCode', 'materialName', 'spec', 'quantity', 'unit', 'location', 'note']
export const numberFields = new Set(['quantity', 'wip', 'received', 'issued'])
export const wideFields = new Set(['clothName', 'yarnName', 'materialName', 'note', 'createdAt', 'operatedAt', 'confirmedAt'])
export const labelFields = new Set(['status', 'department', 'materialType'])
export function localMonth(date = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit',
  }).format(date)
}

export function normalize(value) {
  return String(value ?? '').trim().normalize('NFKC').toUpperCase()
}

export function validMonth(value) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
}

export function validQuantity(value) {
  return (typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')) &&
    Number.isFinite(Number(value)) && Number(value) >= 0
}

export function recordKey(row) {
  const keys = {
    yarn: ['workOrder', 'productionOrder', 'yarnCode', 'factoryLot', 'supplierLot'],
    greige: ['ticket'],
    dye: ['vat', 'department'],
    other: normalize(row.materialCode)
      ? ['materialType', 'materialCode', 'location']
      : ['materialType', 'materialCode', 'location', 'materialName'],
  }
  return JSON.stringify([row.kind, row.month, ...keys[row.kind].map(key => normalize(row[key]))])
}
