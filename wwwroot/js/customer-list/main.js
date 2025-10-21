let datePicker;

function initPicker(defaultFrom, defaultTo) {
  return new AirDatepicker("#date-range-display", {
    range: true,
    autoClose: true,
    dateFormat: "dd.MM.yyyy",
    multipleDatesSeparator: " đến ",
    locale: AirDatepicker.locales.vi,
    selectedDates: [defaultFrom, defaultTo],
    onSelect({ datepicker }) {
      const dates = datepicker.selectedDates;
      if (dates.length === 2) {
        setRange(dates[0], dates[1]);
        loadStats();
        loadCustomers();
      }
    },
  });
}

function updateRange(range) {
  const today = CustomerListUtils.stripTime(new Date());
  let from = today,
    to = today;
  if (range === "1month")
    from = new Date(today.getFullYear(), today.getMonth() - 1, today.getDate());
  else if (range === "3months")
    from = new Date(today.getFullYear(), today.getMonth() - 3, today.getDate());
  else if (range === "6months")
    from = new Date(today.getFullYear(), today.getMonth() - 6, today.getDate());
  else if (range === "1year")
    from = new Date(today.getFullYear() - 1, today.getMonth(), today.getDate());
  CustomerListState.saveUserState();
}

function setRange(from, to, shouldSave = true) {
  if (
    !(from instanceof Date) ||
    !(to instanceof Date) ||
    isNaN(from) ||
    isNaN(to)
  ) {
    return;
  }

  $("#dateFrom").val(CustomerListUtils.apiDate(from));
  $("#dateTo").val(CustomerListUtils.apiDate(to));
  $("#date-range-display").val(
    `${CustomerListUtils.fmt(from)} đến ${CustomerListUtils.fmt(to)}`
  );
  $("#checkin-date-from").text(CustomerListUtils.fmt(from));

  if (from.getTime() !== to.getTime()) {
    $("#checkin-date-separator").show();
    $("#checkin-date-to").text(CustomerListUtils.fmt(to)).show();
  } else {
    $("#checkin-date-separator").hide();
    $("#checkin-date-to").text("").hide();
  }

  if (shouldSave) CustomerListState.saveUserState();
}

function loadStats(offset = 0, limit = 31) {
  const df = $("#dateFrom").val(),
    dt = $("#dateTo").val();

  console.log("🔍 LoadStats Debug - Sending dates:", {
    DateFrom: df,
    DateTo: dt,
    Offset: offset,
    Limit: limit,
  });

  $.ajax({
    url: `?handler=LoadStats&filter=${encodeURIComponent(
      CustomerListState.currentFilter
    )}&offset=${offset}&limit=${limit}`,
    method: "POST",
    contentType: "application/json",
    headers: {
      RequestVerificationToken: $(
        "input[name='__RequestVerificationToken']"
      ).val(),
    },
    data: JSON.stringify({ DateFrom: df, DateTo: dt }),
    success: (r) => {
      if (r?.error) {
        const errorMsg = r.suggestion ? `${r.error}. ${r.suggestion}` : r.error;
        console.warn("Load stats failed:", r);
        alert(`Lỗi tải thống kê: ${errorMsg}`);
        $("#stat-profile").text(0);
        $("#stat-checkin").text(0);
        $("#checkedin-percent").text(0);
        $("#total-appointments").text(0);
        $("#stat-revenue").text("0");
        $("#stat-income").text("0");
      } else {
        // Format numbers with "+" for large values
        const formatNumber = (num) => {
          if (num >= 1000) return `${Math.floor(num / 1000)}K+`;
          if (num >= 100) return `${num}+`;
          return num.toString();
        };

        $("#stat-profile").text(formatNumber(r.profileTotal ?? 0));
        $("#stat-checkin").text(formatNumber(r.checkedIn ?? 0));
        $("#checkedin-percent").text(r.checkedInPercent ?? 0);
        $("#total-appointments").text(formatNumber(r.totalAppointments ?? 0));
        $("#stat-revenue").text(CustomerListUtils.vndShort(r.revenueTotal));
        $("#stat-income").text(CustomerListUtils.vndShort(r.incomeTotal));

        // Store pagination info
        CustomerListState.statsPagination = {
          hasMore: r.hasMore || false,
          currentOffset: r.currentOffset || 0,
          nextOffset: r.nextOffset || 0,
          totalDays: r.totalDays || 0,
          loadedDays: r.loadedDays || 0,
        };

        // Show/hide load more button
        updateLoadMoreButton();
      }
    },
    error: (err) => {
      console.error("Load stats error:", err);
      alert("Lỗi kết nối khi tải thống kê");
    },
  });
}

function loadCustomers(forceRefresh = false, offset = 0, limit = 31) {
  console.log(
    "🔄 loadCustomers called with forceRefresh:",
    forceRefresh,
    "offset:",
    offset,
    "limit:",
    limit
  );
  const df = $("#dateFrom").val();
  const dt = $("#dateTo").val();

  console.log("🔍 LoadCustomers Debug - Sending dates:", {
    DateFrom: df,
    DateTo: dt,
    Filter: CustomerListState.currentFilter,
    Offset: offset,
    Limit: limit,
  });

  const key = `${CustomerListState.currentFilter}_${df}_${dt}_${offset}_${limit}`;
  const now = Date.now();

  console.log("📊 Request params:", {
    df,
    dt,
    key,
    currentFilter: CustomerListState.currentFilter,
    offset,
    limit,
  });

  const cached = CustomerListState.customerCache[key];
  console.log(`cached: ${JSON.stringify(cached)}`);
  if (
    !forceRefresh &&
    cached &&
    now - cached.timestamp < 300000 &&
    cached.isSuccess
  ) {
    console.log("⚡ Dùng cache FE:", key);
    if (offset === 0) {
      CustomerListState.allCustomers = cached.data;
    } else {
      // Append to existing data for pagination
      CustomerListState.allCustomers = [
        ...(CustomerListState.allCustomers || []),
        ...cached.data,
      ];
    }
    console.log(`all: ${JSON.stringify(CustomerListState.allCustomers)}`);
    CustomerListFilters.applyAllFilters();
    CustomerListFilters.buildFilterList();

    // Store pagination info
    CustomerListState.customerPagination = {
      hasMore: cached.hasMore || false,
      currentOffset: cached.currentOffset || 0,
      nextOffset: cached.nextOffset || 0,
      totalDays: cached.totalDays || 0,
      loadedDays: cached.loadedDays || 0,
    };

    updateLoadMoreButton();
    return;
  }

  if (cached && (!cached.isSuccess || now - cached.timestamp >= 300000)) {
    console.log("Delete invalid cache:", key);
    delete CustomerListState.customerCache[key];
  }

  $.ajax({
    url: `?handler=LoadCustomerList&filter=${encodeURIComponent(
      CustomerListState.currentFilter
    )}&offset=${offset}&limit=${limit}&forceRefresh=${forceRefresh}`,
    method: "POST",
    contentType: "application/json",
    headers: {
      RequestVerificationToken: $(
        "input[name='__RequestVerificationToken']"
      ).val(),
    },
    data: JSON.stringify({ DateFrom: df, DateTo: dt }),
    success: (r) => {
      console.log(`res: ${JSON.stringify(r)}`);
      if (r?.success && r.data?.length) {
        if (offset === 0) {
          CustomerListState.allCustomers = r.data;
        } else {
          // Append to existing data for pagination
          CustomerListState.allCustomers = [
            ...(CustomerListState.allCustomers || []),
            ...r.data,
          ];
        }

        CustomerListState.customerCache[key] = {
          timestamp: Date.now(),
          data: r.data,
          count: r.count,
          isSuccess: true,
          hasMore: r.hasMore || false,
          currentOffset: r.currentOffset || 0,
          nextOffset: r.nextOffset || 0,
          totalDays: r.totalDays || 0,
          loadedDays: r.loadedDays || 0,
        };

        // Store pagination info
        CustomerListState.customerPagination = {
          hasMore: r.hasMore || false,
          currentOffset: r.currentOffset || 0,
          nextOffset: r.nextOffset || 0,
          totalDays: r.totalDays || 0,
          loadedDays: r.loadedDays || 0,
        };

        CustomerListFilters.applyAllFilters();
        CustomerListFilters.buildFilterList();
        updateLoadMoreButton();
      } else if (r?.success && r.data?.length === 0) {
        if (offset === 0) {
          CustomerListState.allCustomers = [];
          CustomerListState.filteredData = [];
        }
        CustomerListFilters.applyAllFilters();
        CustomerListFilters.buildFilterList();
        $("#customer-count").text(CustomerListState.filteredData?.length || 0);
        console.log("No data found for this date range");
        updateLoadMoreButton();
      } else {
        if (offset === 0) {
          CustomerListState.allCustomers = [];
          CustomerListState.filteredData = [];
        }
        CustomerListFilters.applyAllFilters();
        CustomerListFilters.buildFilterList();
        $("#customer-count").text(CustomerListState.filteredData?.length || 0);

        if (r?.error) {
          const errorMsg = r.suggestion
            ? `${r.error}. ${r.suggestion}`
            : r.error;
          console.warn("Load customers failed:", r);
          alert(`Lỗi tải dữ liệu: ${errorMsg}`);
        } else {
          console.warn("Load customers failed:", r);
        }

        delete CustomerListState.customerCache[key];
        updateLoadMoreButton();
      }
    },
    error: (xhr, status, error) => {
      console.error("AJAX Error:", { xhr, status, error });
      if (offset === 0) {
        CustomerListState.allCustomers = [];
        CustomerListState.filteredData = [];
      }
      CustomerListFilters.applyAllFilters();
      CustomerListFilters.buildFilterList();
      $("#customer-count").text(CustomerListState.filteredData?.length || 0);
      delete CustomerListState.customerCache[key];
      updateLoadMoreButton();
    },
  });
}

function bindDateRangeEvents() {
  $(document).on("click", ".date-range-option", function (e) {
    e.preventDefault();
    e.stopPropagation();

    const range = $(this).data("range");
    const label = $(this).text().trim();

    $("#date-range-btn").text(label);

    const today = CustomerListUtils.stripTime(new Date());
    let from = today,
      to = today;

    switch (range) {
      case "1month":
        from = new Date(
          today.getFullYear(),
          today.getMonth() - 1,
          today.getDate()
        );
        break;
      case "3months":
        from = new Date(
          today.getFullYear(),
          today.getMonth() - 3,
          today.getDate()
        );
        break;
      case "6months":
        from = new Date(
          today.getFullYear(),
          today.getMonth() - 6,
          today.getDate()
        );
        break;
      case "1year":
        from = new Date(
          today.getFullYear() - 1,
          today.getMonth(),
          today.getDate()
        );
        break;
      default:
        from = today;
        to = today;
        break;
    }

    const daysDifference = Math.ceil((to - from) / (1000 * 60 * 60 * 24));
    console.log(`📅 Date Range: ${range}`, {
      from: from.toLocaleDateString("vi-VN"),
      to: to.toLocaleDateString("vi-VN"),
      days: daysDifference,
      exceeds31: daysDifference > 31 ? "❌ YES" : "✅ NO",
    });

    setRange(from, to, true);

    if (window.datePicker) {
      datePicker.selectDate([from, to]);
    }

    loadStats();
    loadCustomers();

    setTimeout(() => {
      $(".dropdown-menu").removeClass("show");
      $(".btn-group").removeClass("show");
    }, 150);
  });

  $(document).on("click", function (e) {
    if (!$(e.target).closest(".btn-group").length) {
      $(".dropdown-menu").removeClass("show");
      $(".btn-group").removeClass("show");
    }
  });
}

function bindFilterEvents() {
  $(document).on("click", "#filterIcon", function (e) {
    e.stopPropagation();
    $("#filterDropdown").toggleClass("show");
  });

  $(document).on("click", "#closeFilter", function (e) {
    e.stopPropagation();
    $("#filterDropdown").removeClass("show");
  });

  $(document).on("click", function (e) {
    if (!$(e.target).closest(".filter-header-cell").length) {
      $("#filterDropdown").removeClass("show");
    }
  });

  $(document).on("click", "#filterDropdown", function (e) {
    e.stopPropagation();
  });

  $(document).on("input", "#filterSearch", function () {
    const searchTerm = $(this).val();
    CustomerListFilters.buildFilterList(searchTerm);
  });

  $(document).on("change", ".filter-checkbox", function () {
    CustomerListFilters.applyCurrentFilter();
    CustomerListState.saveUserState();
  });
}

function bindColumnManagerEvents() {
  $(document).on("click", "#column-manager-btn", function () {
    CustomerListTable.populateColumnManager();
    $("#columnManagerModal").modal("show");
  });

  $(document).on("click", ".column-item", function () {
    const columnKey = $(this).data("column");
    CustomerListTable.toggleColumn(columnKey);
  });

  $(document).on("click", "#apply-columns", function () {
    CustomerListState.saveColumnConfig();
    CustomerListTable.renderTable(CustomerListState.filteredData);
    CustomerListState.saveUserState();
    $("#columnManagerModal").modal("hide");
  });

  $(document).on("click", "#refresh-data-btn", function () {
    const df = $("#dateFrom").val();
    const dt = $("#dateTo").val();
    const key = `${CustomerListState.currentFilter}_${df}_${dt}`;

    delete CustomerListState.customerCache[key];
    console.log("Cleared cache for:", key);

    $(this)
      .prop("disabled", true)
      .html(
        '<i class="fa-solid fa-spinner fa-spin me-1 text-success"></i>Đang tải...'
      );

    loadCustomers(true);

    setTimeout(() => {
      $(this)
        .prop("disabled", false)
        .html('<i class="fa-solid fa-refresh me-1"></i>Làm mới');
    }, 2000);
  });

  $(document).on("click", "#load-more-btn", function () {
    loadMoreData();
  });

  $(document).on("click", "#load-more-bottom-btn", function () {
    loadMoreData();
  });
}

$(document).on("click", ".filter-btn", function () {
  $(".filter-btn")
    .removeClass("active btn-outline-success")
    .addClass("btn-outline-secondary");
  $(this)
    .removeClass("btn-outline-secondary")
    .addClass("active btn-outline-success");
  CustomerListState.currentFilter = $(this).data("filter");
  $(".list-subtitle").text(
    CustomerListState.subTitleMap[CustomerListState.currentFilter]
  );
  loadStats();
  loadCustomers();
  CustomerListState.saveUserState();
});

function updateLoadMoreButton() {
  const pagination =
    CustomerListState.customerPagination || CustomerListState.statsPagination;

  if (!pagination) {
    $("#load-more-btn").hide();
    $("#load-more-section").hide();
    return;
  }

  if (pagination.hasMore) {
    // Bottom section
    $("#load-more-section").show();
    $("#load-more-text").text(
      `Xem thêm dữ liệu (${pagination.loadedDays}/${pagination.totalDays} ngày)`
    );
    $("#load-more-progress").text(
      `Đã tải ${pagination.loadedDays} ngày trong tổng số ${pagination.totalDays} ngày`
    );
  } else {
    $("#load-more-btn").hide();
    $("#load-more-section").hide();
  }
}

function loadMoreData() {
  const pagination = CustomerListState.customerPagination;

  if (!pagination || !pagination.hasMore) {
    return;
  }

  // Disable both buttons
  const headerBtn = $("#load-more-btn");
  const bottomBtn = $("#load-more-bottom-btn");

  headerBtn
    .prop("disabled", true)
    .html('<i class="fa-solid fa-spinner fa-spin me-1"></i>Đang tải...');

  bottomBtn
    .prop("disabled", true)
    .html('<i class="fa-solid fa-spinner fa-spin me-2"></i>Đang tải...');

  loadCustomers(false, pagination.nextOffset, 31);
  loadStats(pagination.nextOffset, 31);

  setTimeout(() => {
    headerBtn.prop("disabled", false);
    bottomBtn.prop("disabled", false);
  }, 2000);
}

function addClearStateButton() {
  console.log("Clear state button functionality can be added here");
}

function initializeCustomerList() {
  try {
    console.log("🚀 Initializing CustomerList...");

    $(".modal").modal("hide");
    $(".dynamic-filter-dropdown").remove();

    const userState = CustomerListState.loadUserState();
    let from = new Date();
    let to = new Date();

    if (userState?.dateFrom && userState?.dateTo) {
      from = new Date(userState.dateFrom);
      to = new Date(userState.dateTo);
      console.log("📦 Restored range from state:", { from, to });
    } else {
      console.log("🆕 No saved range found, using today");
    }

    datePicker = initPicker(from, to);

    if (userState) {
      CustomerListState.applyUserState(userState);
    } else {
      updateRange("today");
    }

    CustomerListState.loadColumnConfig();
    CustomerListTable.renderTable(CustomerListState.filteredData);
    CustomerListFilters.buildFilterList();
    $("#customer-count").text(CustomerListState.filteredData.length);

    bindDateRangeEvents();
    bindFilterEvents();
    bindColumnManagerEvents();
    addClearStateButton();
    CustomerListTable.initCustomerTable();

    console.log("📡 Calling BE with date range:", {
      from: $("#dateFrom").val(),
      to: $("#dateTo").val(),
    });

    loadStats();
    loadCustomers();
  } catch (error) {
    console.error("❌ Error during initialization:", error);
    updateRange("today");
    loadCustomers();
  }
}

window.testApiLimits = async function () {
  console.log("🧪 Testing VTTECH API Date Range Limits...");

  const testCases = [
    {
      name: "Same month, 15 days",
      from: "2025-01-01",
      to: "2025-01-15",
      days: 14,
    },
    {
      name: "Cross month, 31 days",
      from: "2025-01-01",
      to: "2025-02-01",
      days: 31,
    },
    {
      name: "Same month, full month",
      from: "2025-01-01",
      to: "2025-01-31",
      days: 30,
    },
    {
      name: "Cross month, 32 days",
      from: "2025-01-01",
      to: "2025-02-02",
      days: 32,
    },
    {
      name: "Cross month, 45 days",
      from: "2025-01-01",
      to: "2025-02-15",
      days: 45,
    },
  ];

  for (const testCase of testCases) {
    console.log(`\n🧪 Testing: ${testCase.name} (${testCase.days} days)`);

    try {
      const response = await fetch(
        `/Customers/CustomerList?handler=LoadStats`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            DateFrom: testCase.from,
            DateTo: testCase.to,
          }),
        }
      );

      const data = await response.json();

      if (data.error) {
        console.log(`❌ ${testCase.name}: ${data.error}`);
        if (data.apiResponse) {
          console.log(`   API Response: ${data.apiResponse}`);
        }
      } else {
        console.log(
          `✅ ${testCase.name}: SUCCESS - API accepted ${testCase.days} days`
        );
      }
    } catch (error) {
      console.log(`❌ ${testCase.name}: NETWORK ERROR - ${error.message}`);
    }

    await new Promise((resolve) => setTimeout(resolve, 4000));
  }

  console.log("\n🧪 Test completed!");
};

window.CustomerListMain = {
  initPicker,
  updateRange,
  setRange,
  loadStats,
  loadCustomers,
  bindDateRangeEvents,
  bindFilterEvents,
  bindColumnManagerEvents,
  addClearStateButton,
  initializeCustomerList,
  updateLoadMoreButton,
  loadMoreData,
  testApiLimits: window.testApiLimits,
};
