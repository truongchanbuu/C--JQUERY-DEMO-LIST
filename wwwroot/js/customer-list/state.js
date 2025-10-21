const USER_STATE_KEY = "customerListUserState";

let allCustomers = [];
let sortOrder = "none";
let originalOrder = [];
let selectedFilters = [];
let filteredData = [];
let currentFilter = "appointment";
let visibleColumns = ["name", "customerSource"];
let columnFilters = {};
let customerPagination = null;
let statsPagination = null;

const availableColumns = {
  name: {
    label: "Tên khách hàng",
    type: "text",
    filterable: true,
    icon: "fa-user",
  },
  code: {
    label: "Mã khách hàng",
    type: "text",
    filterable: true,
    icon: "fa-hashtag",
  },
  phone: {
    label: "Số điện thoại",
    type: "text",
    filterable: true,
    icon: "fa-phone",
  },
  email: {
    label: "Email",
    type: "text",
    filterable: true,
    icon: "fa-envelope",
  },
  customerSource: {
    label: "Nguồn",
    type: "text",
    filterable: true,
    icon: "fa-source",
  },
  customerGroup: {
    label: "Nhóm khách hàng",
    type: "text",
    filterable: true,
    icon: "fa-users",
  },
  gender: {
    label: "Giới tính",
    type: "text",
    filterable: true,
    icon: "fa-venus-mars",
  },
  city: { label: "Thành phố", type: "text", filterable: true, icon: "fa-city" },
  district: {
    label: "Quận/Huyện",
    type: "text",
    filterable: true,
    icon: "fa-map-marker",
  },
  caringStaffCode: {
    label: "Nhân viên chăm sóc",
    type: "text",
    filterable: true,
    icon: "fa-user-tie",
  },
  staffCode: {
    label: "Nhân viên tư vấn",
    type: "text",
    filterable: true,
    icon: "fa-user-check",
  },
  createdDate: {
    label: "Ngày tạo",
    type: "date",
    filterable: true,
    icon: "fa-calendar-plus",
  },
  firstPaid: {
    label: "Ngày thanh toán đầu tiên",
    type: "date",
    filterable: false,
    icon: "fa-credit-card",
  },
  lastCheckin: {
    label: "Lần check-in cuối",
    type: "date",
    filterable: false,
    icon: "fa-calendar-check",
  },
  lastTreatment: {
    label: "Điều trị cuối",
    type: "date",
    filterable: false,
    icon: "fa-stethoscope",
  },
};

const subTitleMap = {
  appointment: "Đã check-in",
  service: "Chốt dịch vụ",
  treatment: "Điều trị",
  payment: "Thanh toán",
  profile: "Tạo hồ sơ",
};

const customerCache = {};

function saveUserState() {
  const state = {
    currentFilter: currentFilter,
    selectedFilters: selectedFilters,
    dateFrom: $("#dateFrom").val(),
    dateTo: $("#dateTo").val(),
    quickRange: getCurrentQuickRange(),
    visibleColumns: visibleColumns,
    columnFilters: columnFilters,
    timestamp: Date.now(),
  };

  console.log("💾 Saving user state:", state);
  localStorage.setItem(USER_STATE_KEY, JSON.stringify(state));
  console.log("💾 Saved user state:", state);
}

function loadUserState() {
  try {
    const saved = localStorage.getItem(USER_STATE_KEY);
    if (!saved) return null;

    const state = JSON.parse(saved);
    console.log(`state: ${state}`);

    const maxAge = 24 * 60 * 60 * 1000;
    if (Date.now() - state.timestamp > maxAge) {
      console.log("🗑️ User state expired, clearing...");
      localStorage.removeItem(USER_STATE_KEY);
      return null;
    }

    console.log("📂 Loaded user state:", state);
    return state;
  } catch (error) {
    console.error("❌ Error loading user state:", error);
    localStorage.removeItem(USER_STATE_KEY);
    return null;
  }
}

function getCurrentQuickRange() {
  const btnText = $("#date-range-btn").text().trim();
  const rangeMap = {
    "Hôm nay": "today",
    "1 tháng": "1month",
    "3 tháng": "3months",
    "6 tháng": "6months",
    "1 năm": "1year",
  };
  return rangeMap[btnText] || "today";
}

function applyUserState(state) {
  if (!state) return;

  if (state.currentFilter) {
    currentFilter = state.currentFilter;
    $(".filter-btn")
      .removeClass("active btn-outline-success")
      .addClass("btn-outline-secondary");
    $(`.filter-btn[data-filter="${currentFilter}"]`)
      .removeClass("btn-outline-secondary")
      .addClass("active btn-outline-success");
    $(".list-subtitle").text(subTitleMap[currentFilter]);
  }

  if (state.selectedFilters) {
    selectedFilters = state.selectedFilters;
  }

  if (state.dateFrom && state.dateTo) {
    const fromDate = new Date(state.dateFrom);
    const toDate = new Date(state.dateTo);
    setRange(fromDate, toDate, false);

    if (window.datePicker) {
      datePicker.selectDate([fromDate, toDate]);
    }
  }

  if (state.quickRange) {
    const rangeLabels = {
      today: "Hôm nay",
      "1month": "1 tháng",
      "3months": "3 tháng",
      "6months": "6 tháng",
      "1year": "1 năm",
    };
    $("#date-range-btn").text(rangeLabels[state.quickRange] || "Hôm nay");
  }

  if (state.visibleColumns && Array.isArray(state.visibleColumns)) {
    visibleColumns = state.visibleColumns;
  }

  if (state.columnFilters) {
    columnFilters = state.columnFilters;
  }

  console.log("✅ Applied user state successfully");
}

function clearUserState() {
  localStorage.removeItem(USER_STATE_KEY);
  console.log("🗑️ Cleared user state");
}

function loadColumnConfig() {
  const saved = localStorage.getItem("customerColumns");
  if (saved) {
    visibleColumns = JSON.parse(saved);
  }
}

function saveColumnConfig() {
  localStorage.setItem("customerColumns", JSON.stringify(visibleColumns));
}

window.CustomerListState = {
  allCustomers,
  sortOrder,
  originalOrder,
  selectedFilters,
  filteredData,
  currentFilter,
  visibleColumns,
  columnFilters,
  availableColumns,
  subTitleMap,
  customerCache,
  customerPagination,
  statsPagination,

  saveUserState,
  loadUserState,
  getCurrentQuickRange,
  applyUserState,
  clearUserState,
  loadColumnConfig,
  saveColumnConfig,
};
