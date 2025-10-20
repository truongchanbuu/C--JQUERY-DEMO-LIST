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

function loadStats() {
  const df = $("#dateFrom").val(),
    dt = $("#dateTo").val();
  $.ajax({
    url: "?handler=LoadStats",
    method: "POST",
    contentType: "application/json",
    headers: {
      RequestVerificationToken: $(
        "input[name='__RequestVerificationToken']"
      ).val(),
    },
    data: JSON.stringify({ DateFrom: df, DateTo: dt }),
    success: (r) => {
      $("#stat-profile").text(r.profileTotal ?? 0);
      $("#stat-checkin").text(r.checkedIn ?? 0);
      $("#checkedin-percent").text(r.checkedInPercent ?? 0);
      $("#total-appointments").text(r.totalAppointments ?? 0);
      $("#stat-revenue").text(CustomerListUtils.vndShort(r.revenueTotal));
      $("#stat-income").text(CustomerListUtils.vndShort(r.incomeTotal));
    },
    error: (err) => {
      console.error("Load stats error:", err);
    },
  });
}

function loadCustomers(forceRefresh = false) {
  console.log("🔄 loadCustomers called with forceRefresh:", forceRefresh);
  const df = $("#dateFrom").val();
  const dt = $("#dateTo").val();
  const key = `${CustomerListState.currentFilter}_${df}_${dt}`;
  const now = Date.now();

  console.log("📊 Request params:", {
    df,
    dt,
    key,
    currentFilter: CustomerListState.currentFilter,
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
    CustomerListState.allCustomers = cached.data;
    console.log(`all: ${JSON.stringify(CustomerListState.allCustomers)}`);
    CustomerListFilters.applyAllFilters();
    CustomerListFilters.buildFilterList();
    return;
  }

  if (cached && (!cached.isSuccess || now - cached.timestamp >= 300000)) {
    console.log("Delete invalid cache:", key);
    delete CustomerListState.customerCache[key];
  }

  $.ajax({
    url: `?handler=LoadCustomerList&filter=${encodeURIComponent(
      CustomerListState.currentFilter
    )}&forceRefresh=${forceRefresh}`,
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
        CustomerListState.allCustomers = r.data;
        CustomerListState.customerCache[key] = {
          timestamp: Date.now(),
          data: r.data,
          count: r.count,
          isSuccess: true,
        };
        CustomerListFilters.applyAllFilters();
        CustomerListFilters.buildFilterList();
      } else if (r?.success && r.data?.length === 0) {
        CustomerListState.allCustomers = [];
        CustomerListState.filteredData = [];
        CustomerListFilters.applyAllFilters();
        CustomerListFilters.buildFilterList();
        $("#customer-count").text(0);
        console.log("No data found for this date range");
      } else {
        CustomerListState.allCustomers = [];
        CustomerListState.filteredData = [];
        CustomerListFilters.applyAllFilters();
        CustomerListFilters.buildFilterList();
        $("#customer-count").text(0);
        console.warn("Load customers failed:", r);
        delete CustomerListState.customerCache[key];
      }
    },
    error: (xhr, status, error) => {
      console.error("AJAX Error:", { xhr, status, error });
      CustomerListState.allCustomers = [];
      CustomerListState.filteredData = [];
      CustomerListFilters.applyAllFilters();
      CustomerListFilters.buildFilterList();
      $("#customer-count").text(0);
      delete CustomerListState.customerCache[key];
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
};
