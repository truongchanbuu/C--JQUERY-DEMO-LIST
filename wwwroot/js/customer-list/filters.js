function applyCurrentFilter() {
  CustomerListState.selectedFilters = [];
  $(".filter-checkbox:checked").each(function () {
    CustomerListState.selectedFilters.push($(this).val());
  });

  let filtered = [...CustomerListState.allCustomers];

  if (CustomerListState.selectedFilters.length > 0) {
    filtered = filtered.filter((customer) => {
      const source = customer.customerSource || "(blank)";
      return CustomerListState.selectedFilters.includes(source);
    });
  }

  // Apply column filters
  Object.keys(CustomerListState.columnFilters).forEach((columnKey) => {
    const selectedValues = CustomerListState.columnFilters[columnKey];
    if (selectedValues.length > 0) {
      filtered = filtered.filter((customer) => {
        const value = CustomerListTable.getCustomerFieldValue(
          customer,
          columnKey
        );
        const displayValue = value || "(blank)";
        return selectedValues.includes(displayValue);
      });
    }
  });

  CustomerListState.filteredData = filtered;
  CustomerListTable.renderTable(CustomerListState.filteredData);
  buildFilterList();
  $("#customer-count").text(CustomerListState.filteredData.length);
}

function applyAllFilters() {
  let filtered = [...CustomerListState.allCustomers];

  if (CustomerListState.selectedFilters.length > 0) {
    filtered = filtered.filter((customer) => {
      const source = customer.customerSource || "(blank)";
      return CustomerListState.selectedFilters.includes(source);
    });
  }

  Object.keys(CustomerListState.columnFilters).forEach((columnKey) => {
    const selectedValues = CustomerListState.columnFilters[columnKey];
    if (selectedValues.length > 0) {
      filtered = filtered.filter((customer) => {
        const value = CustomerListTable.getCustomerFieldValue(
          customer,
          columnKey
        );
        const displayValue = value || "(blank)";
        return selectedValues.includes(displayValue);
      });
    }
  });

  CustomerListState.filteredData = filtered;
  CustomerListTable.renderTable(CustomerListState.filteredData);
  $("#customer-count").text(CustomerListState.filteredData.length);
}

function buildFilterList(searchTerm = "") {
  console.log("Sample customer:", CustomerListState.allCustomers[0]);

  const sources = {};
  CustomerListState.allCustomers.forEach((customer) => {
    const source = customer.customerSource || "(blank)";
    sources[source] = (sources[source] || 0) + 1;
  });

  const filterList = $("#filterList");
  filterList.empty();

  const sortedSources = Object.keys(sources).sort((a, b) => {
    if (a === "(blank)") return 1;
    if (b === "(blank)") return -1;
    return a.localeCompare(b);
  });

  const filteredSources = sortedSources.filter((source) =>
    source.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (filteredSources.length === 0) {
    filterList.append(`
            <div class="text-center py-3 text-muted" style="font-size: 13px;">
                <i class="fas fa-search mb-2"></i>
                <div>Không tìm thấy kết quả</div>
            </div>
        `);
    return;
  }

  filteredSources.forEach((source) => {
    const checked = CustomerListState.selectedFilters.includes(source)
      ? "checked"
      : "";
    console.log(source);
    const displaySource =
      source === "(blank)"
        ? '<em style="color: #6c757d;">(blank)</em>'
        : source;
    const item = `
            <div class="filter-item">
                <input type="checkbox" value="${source}" ${checked} class="filter-checkbox" id="filter-${source.replace(
      /\s+/g,
      "-"
    )}">
                <label for="filter-${source.replace(
                  /\s+/g,
                  "-"
                )}">${displaySource}</label>
                <span class="filter-count">${sources[source]}</span>
            </div>
        `;
    filterList.append(item);
  });

  if (CustomerListState.selectedFilters.length > 0) {
    $("#filterIcon").addClass("active");
  } else {
    $("#filterIcon").removeClass("active");
  }
}

function bindDynamicFilterEvents() {
  $(document).off("click", ".filter-icon[data-column]");
  $(document).on("click", ".filter-icon[data-column]", function (e) {
    e.stopPropagation();
    const columnKey = $(this).data("column");
    showDynamicFilter(columnKey, $(this));
  });

  $(document).on("click", function (e) {
    if (!$(e.target).closest(".dynamic-filter-dropdown").length) {
      $(".dynamic-filter-dropdown").removeClass("show");
    }
  });
}

function showDynamicFilter(columnKey, triggerElement) {
  $(".dynamic-filter-dropdown").remove();

  const column = CustomerListState.availableColumns[columnKey];
  const values = getUniqueValuesForColumn(columnKey);

  const dropdown = $(`
        <div class="dynamic-filter-dropdown show">
            <div class="dynamic-filter-header">
                <span><i class="fa-solid ${column.icon} me-1"></i>Lọc theo ${
    column.label
  }</span>
                <i class="fas fa-times close-icon" style="cursor:pointer;"></i>
            </div>
            <div class="dynamic-filter-search">
                <input type="text" class="form-control form-control-sm" placeholder="Tìm kiếm..." data-column="${columnKey}">
            </div>
            <div class="dynamic-filter-list" data-column="${columnKey}">
                ${generateFilterItems(values, columnKey)}
            </div>
        </div>
    `);

  const triggerOffset = triggerElement.offset();
  const triggerHeight = triggerElement.outerHeight();

  dropdown.css({
    position: "absolute",
    top: triggerOffset.top + triggerHeight + 5,
    left: triggerOffset.left,
    minWidth: "200px",
  });

  $("body").append(dropdown);

  dropdown.find(".close-icon").on("click", function () {
    dropdown.remove();
  });

  dropdown.find("input").on("input", function () {
    const searchTerm = $(this).val();
    filterDynamicFilterItems(columnKey, searchTerm);
  });

  dropdown
    .find('.dynamic-filter-item input[type="checkbox"]')
    .on("change", function () {
      applyDynamicColumnFilter(columnKey);
    });
}

function getUniqueValuesForColumn(columnKey) {
  const values = {};
  CustomerListState.allCustomers.forEach((customer) => {
    const value = CustomerListTable.getCustomerFieldValue(customer, columnKey);
    const displayValue = value || "(blank)";
    values[displayValue] = (values[displayValue] || 0) + 1;
  });
  return values;
}

function generateFilterItems(values, columnKey) {
  const sortedValues = Object.keys(values).sort((a, b) => {
    if (a === "(blank)") return 1;
    if (b === "(blank)") return -1;
    return a.localeCompare(b);
  });

  return sortedValues
    .map((value) => {
      const checked =
        CustomerListState.columnFilters[columnKey] &&
        CustomerListState.columnFilters[columnKey].includes(value)
          ? "checked"
          : "";
      const displayValue =
        value === "(blank)"
          ? '<em style="color: #6c757d;">(blank)</em>'
          : value;

      return `
            <div class="dynamic-filter-item">
                <label style="cursor:pointer; margin:0; flex:1;">
                    <input type="checkbox" value="${value}" ${checked} data-column="${columnKey}">
                    ${displayValue}
                </label>
                <span class="dynamic-filter-count">${values[value]}</span>
            </div>
        `;
    })
    .join("");
}

function filterDynamicFilterItems(columnKey, searchTerm) {
  const container = $(`.dynamic-filter-list[data-column="${columnKey}"]`);
  const items = container.find(".dynamic-filter-item");

  items.each(function () {
    const text = $(this).text().toLowerCase();
    const matches = text.includes(searchTerm.toLowerCase());
    $(this).toggle(matches);
  });
}

function applyDynamicColumnFilter(columnKey) {
  const checkedValues = $(
    `.dynamic-filter-dropdown input[data-column="${columnKey}"]:checked`
  )
    .map(function () {
      return $(this).val();
    })
    .get();

  if (!CustomerListState.columnFilters[columnKey]) {
    CustomerListState.columnFilters[columnKey] = [];
  }

  if (checkedValues.length === 0) {
    delete CustomerListState.columnFilters[columnKey];
  } else {
    CustomerListState.columnFilters[columnKey] = checkedValues;
  }

  applyAllFilters();
  CustomerListState.saveUserState();
}

window.CustomerListFilters = {
  applyCurrentFilter,
  applyAllFilters,
  buildFilterList,
  bindDynamicFilterEvents,
  showDynamicFilter,
  getUniqueValuesForColumn,
  generateFilterItems,
  filterDynamicFilterItems,
  applyDynamicColumnFilter,
};
